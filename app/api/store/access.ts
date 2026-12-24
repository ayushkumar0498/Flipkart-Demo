import { env } from "cloudflare:workers";
import {
  createHash,
  createHmac,
  randomInt,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { ShopError } from "./payments";

// Customer sessions never determine owner access. The hosting platform supplies
// the trusted identity only for the store owner, who must also unlock the panel.
const local = import.meta.env.DEV;
const digest = (text: string) => createHash("sha256").update(text).digest("hex");
const db = (q: string, ...args: unknown[]) => env.DB.prepare(q).bind(...args);
const address = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((s) => s.toLowerCase());
const adminPassword = z
  .string()
  .min(12)
  .max(128)
  .refine((s) => s.trim().length >= 12);
const name = z.string().trim().min(2).max(60);
const lifetime = 15 * 60 * 1000;
const localOwner = "swiftkart-local-owner";
type Customer = { uid: string; display_name: string; email: string; password_hash: string | null };
function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const key = scryptSync(password, salt, 32, { N: 16384, r: 8, p: 5, maxmem: 32 * 1024 * 1024 });
  return salt + "." + key.toString("hex");
}
function correct(password: string, hash: string) {
  return timingSafeEqual(
    Buffer.from(hash),
    Buffer.from(hashPassword(password, hash.split(".")[0])),
  );
}
async function grant(account: string, scope: "panel" | "shopper" | "exchange", ms: number) {
  const token = randomBytes(32).toString("hex"),
    expires = Date.now() + ms;
  await env.DB.batch([
    db("DELETE FROM access_grants WHERE expires<=?", Date.now()),
    db("DELETE FROM access_attempts WHERE started<=?", Date.now() - lifetime),
    db(
      "INSERT INTO access_grants(digest,account,scope,expires) VALUES(?,?,?,?)",
      digest(token),
      account,
      scope,
      expires,
    ),
  ]);
  return { token, expires };
}
async function readGrant(token: string, scope: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  return db(
    "SELECT account,expires FROM access_grants WHERE digest=? AND scope=? AND expires>?",
    digest(token),
    scope,
    Date.now(),
  ).first<{ account: string; expires: number }>();
}
async function limit(id: string, maximum = 5) {
  const now = Date.now();
  const row = await db(
    `INSERT INTO access_attempts(identifier,started,attempts) VALUES(?,?,1)
    ON CONFLICT(identifier) DO UPDATE SET
    attempts=CASE WHEN started<=? THEN 1 ELSE attempts+1 END,
    started=CASE WHEN started<=? THEN excluded.started ELSE started END
    RETURNING attempts`,
    id,
    now,
    now - lifetime,
    now - lifetime,
  ).first<{ attempts: number }>();
  if (!row || row.attempts > maximum)
    throw new ShopError("Too many attempts. Try again in 15 minutes.", 429);
}
async function clear(id: string) {
  await db("DELETE FROM access_attempts WHERE identifier=?", id).run();
}
const cookieName = local ? "sk_local" : "__Host-swiftkart";
const sessionTTL = 86400;
const cookie = (token = "") =>
  cookieName +
  "=" +
  token +
  "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
  (token ? sessionTTL : 0) +
  (local ? "" : "; Secure");

export async function identity(req: Request) {
  const cookieToken =
    req.headers
      .get("cookie")
      ?.split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith(cookieName + "="))
      ?.slice(cookieName.length + 1) || "";
  const sessionToken = req.headers.get("x-shopper-session") || cookieToken;
  const guest=req.headers.get("x-guest-id")||"";
 const uid=/^[a-f0-9]{64}$/.test(guest)?"guest:"+digest(guest):"";
  const platformId = req.headers.get("oai-authenticated-user-id") || "";
  const platformEmail = req.headers.get("oai-authenticated-user-email")?.trim().toLowerCase();
  const owner = local
    ? localOwner
    : platformEmail && platformEmail === env.ADMIN_EMAIL?.trim().toLowerCase()
      ? platformId
      : "";
  const visitor = req.headers.get("cf-connecting-ip");
  const panelToken = req.headers.get("x-store-access") || "";
  const unlock = owner ? await readGrant(panelToken, "panel") : null;
  const admin = !!owner && unlock?.account === owner;
  return { platformId,platformEmail,uid, sessionToken, owner, panelToken, admin, demo: local, visitor };
}
type Actor = Awaited<ReturnType<typeof identity>>;
export async function accountInfo(actor: Actor) {
  const { uid, owner } = actor;
  const customer = uid
    ? await db("SELECT display_name,email FROM shoppers WHERE uid=?", uid).first<Customer>()
    : null;
  const hasLock =
    !!owner &&
    !local &&
    !!(await db("SELECT 1 FROM settings WHERE name=?", "lock:" + owner).first());
  return {
    name: customer?.display_name || "",
    email: customer?.email || "",
    registered: !!customer,
    panelMode: !owner
      ? "none"
      : local
        ? env.LOCAL_ADMIN_PASSWORD?.trim() && env.LOCAL_ADMIN_PASSWORD.trim().length >= 12
          ? "unlock"
          : "configure"
        : hasLock
          ? "unlock"
          : "setup",
  };
}
function json(data: unknown, cookie?: string) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return Response.json(data, { headers });
}
export async function accessAction(actor: Actor, body: Record<string, unknown>) {
  const { action } = body;
 if (action === "unlock" || action === "protect" || action === "lock") {
    if (!actor.owner) throw new ShopError("Owner access required.", 403);
    if (action === "lock") {
      if (actor.panelToken)
        await db(
          "DELETE FROM access_grants WHERE digest=? AND account=? AND scope='panel'",
          digest(actor.panelToken),
          actor.owner,
        ).run();
      return json({ ok: true });
    }
    const key = "lock:" + actor.owner;
    const password = z.string().max(128).parse(body.password);
    if (action === "protect") {
      if (local) throw new ShopError("Set the local admin password in .dev.vars.", 403);
      if (!adminPassword.safeParse(password).success)
        throw new ShopError("Use at least 12 characters.");
      const result = await db(
        "INSERT OR IGNORE INTO settings(name,value) VALUES(?,?)",
        key,
        hashPassword(password),
      ).run();
      if (!result.meta.changes)
        throw new ShopError("A password already exists. Sign in instead.", 409);
    } else {
      await limit(key);
      const saved = local
        ? null
        : await db("SELECT value FROM settings WHERE name=?", key).first<{ value: string }>();
      const secret = env.LOCAL_ADMIN_PASSWORD || "";
      const ok = local
        ? secret.trim().length >= 12 &&
          timingSafeEqual(Buffer.from(digest(secret)), Buffer.from(digest(password)))
        : !!saved && correct(password, saved.value);
      if (!ok) throw new ShopError("Incorrect admin password.", 403);
      await clear(key);
    }
    return json(await grant(actor.owner, "panel", lifetime));
  }
  return null;
}

export async function checkoutLimit(ip:string){await limit("checkout:"+digest(ip),30)}
