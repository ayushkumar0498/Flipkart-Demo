import {extras,manage,config} from "./plus";
import {options} from "../../shop";
import { checkoutLimit,identity, accountInfo, accessAction } from "./access";
import { env } from "cloudflare:workers";
import { z } from "zod";
import { categories, stages, totals, type Order, type Product, type Line } from "../../shop";
import { seed } from "./catalog";
import { ShopError } from "./payments";
export const dynamic = "force-dynamic";
const text = (max = 100, min = 1) => z.string().trim().min(min).max(max);
const integer = (max: number, min = 0) => z.number().int().min(min).max(max);
const productId = integer(99999999, 1);
const address = z.object({
  name: text(80, 2),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  line: text(200, 5),
  city: text(60, 2),
  state: text(60, 2),
  pin: z.string().regex(/^[1-9]\d{5}$/),
});
const checkout = z.object({
  items: z
    .array(z.object({ id: productId,variant:text(140).optional(), qty: integer(10, 1), price: integer(1000000, 1) }))
    .min(1)
    .max(40),
  address,
  method: z.literal("online"),
  coupon:z.string().max(18), 
  attempt: z.string().uuid(),
  fromCart: z.boolean(),
});
const product = z.object({
  id: productId.optional(),
  name: text(85, 2),
  category: text().refine((x) => categories.some((c) => c[0] === x)),
  description: text(800, 5),
  price: integer(1000000, 1),
  mrp: integer(1000000, 1),
  stock: integer(99999),
  image: text(1500).refine(
    (x) =>
      /^\/api\/store[?]photo=[a-f0-9-]{36}$/.test(x) ||
      /^\/p\/([1-9]|[12][0-9]|3[0-2])\.webp$/.test(x) ||
      /^https:\/\/[^\s]+$/i.test(x),
  ),
  featured: z.boolean(),gallery:z.array(z.string().max(600).regex(/^https:\/\/[^\s]+$/)).max(5).default([]),
  revision: integer(100000000).optional(),
});
type RawOrder = Omit<Order, "address" | "items"> & { address: string; items: string; uid: string };
const decode = (o: RawOrder): Order => {
  const { uid, ...data } = o;
  return { ...data, items: JSON.parse(o.items), address: JSON.parse(o.address) };
};
const columns =
  "id,uid,created,items,address,total,discount,method,status,gateway,payment,signature,fromCart";
function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}
function error(e: unknown) {
  if (e instanceof ShopError) return reply({ error: e.message }, e.status);
  if (e instanceof z.ZodError || e instanceof SyntaxError)
    return reply({ error: "Check your form details and try again." }, 400);
  if (e instanceof Error && /constraint failed|UNIQUE constraint/i.test(e.message))
    return reply(
      { error: "Stock, price or order status changed. Please refresh and check your orders." },
      409,
    );
  console.error("Store error", e instanceof Error ? e.name : "unknown");
  return reply({ error: "Could not complete the request. Please refresh and try again." }, 503);
}
export async function GET(req: Request) {
  try {
    const db = env.DB;
    const actor = await identity(req);
    const { uid, admin, demo } = actor;
    const photo = new URL(req.url).searchParams.get("photo");
    if (photo) {
      const row = await db
        .prepare("SELECT value FROM settings WHERE name=?")
        .bind("photo:" + z.string().uuid().parse(photo))
        .first<{ value: string }>();
      return row
        ? new Response(Buffer.from(row.value, "base64"), {
            headers: {
              "Content-Type": "image/webp",
              "X-Content-Type-Options": "nosniff",
              "Cache-Control": "public,max-age=86400",
            },
          })
        : new Response(null, { status: 404 });
    }
    await seed(db);
    const params = new URL(req.url).searchParams;
    if (params.has("orders")) {
      const all = params.get("orders") === "all";
      if (all && !admin) throw new ShopError("Owner access required.", 403);
      if (!all && !uid) throw new ShopError("Sign in to see orders.", 401);
      const orders = await db
        .prepare(
          "SELECT " +
            columns +
            " FROM orders " +
            (all ? "" : "WHERE uid=? ") +
            "ORDER BY created DESC LIMIT 200",
        )
        .bind(...(all ? [] : [uid]))
        .all<RawOrder>();
      return reply(orders.results.map(decode));
    }
    const products = await db
      .prepare("SELECT * FROM products " + (admin ? "" : "WHERE active=1 ") + "ORDER BY id")
      .all<Product>();
    const rows = await db
      .prepare(
        "SELECT b.product,b.qty,b.saved FROM baskets b JOIN products p ON p.id=b.product WHERE b.uid=? AND p.active=1",
      )
      .bind(uid)
      .all<{ product: number; qty: number; saved: number }>();
    const cart = Object.fromEntries(
      rows.results.filter((x) => x.qty).map((x) => [x.product, x.qty]),
    );
    const saved = rows.results.filter((x) => x.saved).map((x) => x.product);
    return reply({
      platform:!!actor.platformId,...await extras(uid,admin),products: products.results.map((p:any)=>({...p,gallery:JSON.parse(p.gallery||"[]")})),
      cart,
      saved,
      admin,
      ...(await accountInfo(actor)),
      payments:
        (await db.prepare("SELECT value FROM settings WHERE name='upi'").first<{ value: string }>())
          ?.value || "",
      demo,
      signedIn: !!uid,
    });
  } catch (e) {
    return error(e);
  }
}
export async function POST(req: Request) {
  try {
    if (
      req.headers.get("sec-fetch-site") === "cross-site" ||
      req.headers.get("x-swiftkart") !== "shop" ||
      !req.headers.get("content-type")?.includes("application/json")
    )
      throw new ShopError("Invalid request.", 403);
    const actor = await identity(req);
    const { uid, admin } = actor;
    const db = env.DB;
    const sql = (query: string, ...values: unknown[]) => db.prepare(query).bind(...values);
    const raw = await req.text();
    if (raw.length > (admin ? 700000 : 15000)) throw new ShopError("Request too large.");
    const body = z.record(z.unknown()).parse(JSON.parse(raw));
    const { action } = body;
    if (action === "photo" || action === "upi" || action === "paid") {
      if (!admin) throw new ShopError("Owner only", 403);
      if (action === "photo") {
        const data = z.string().max(680000).parse(body.data);
        const bytes = Buffer.from(data, "base64");
        if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP")
          throw new ShopError("Invalid WebP image.");
        const id = crypto.randomUUID();
        await sql("INSERT INTO settings VALUES(?,?)", "photo:" + id, data).run();
        return reply({ url: "/api/store?photo=" + id });
      }
      if (action === "upi") {
        const value = z
          .string()
          .trim()
          .max(100)
          .regex(/^([a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,})?$/)
          .parse(body.value);
        await sql("INSERT OR REPLACE INTO settings VALUES('upi',?)", value).run();
        return reply({ ok: true });
      }
      const ref = z
        .string()
        .trim()
        .regex(/^\d{12}$/)
        .parse(body.ref);
      const result = await sql(
        "UPDATE orders SET payment=?, status='Confirmed' WHERE id=? AND status='Awaiting payment' AND gateway LIKE 'upi:%' AND NOT EXISTS(SELECT 1 FROM orders WHERE payment=?)",
        ref,
        text(32).parse(body.id),
        ref,
      ).run();
      if (!result.meta.changes) throw new ShopError("Reference already used or order closed.");
      return reply({ ok: true });
    }
    if(await manage(body,admin,uid))return reply({ok:true});
 if(uid&&action==="addresses"){
 const list=z.array(address).max(12).parse(body.list);
 await sql("INSERT OR REPLACE INTO settings VALUES(?,?)","addresses:"+uid,JSON.stringify(list)).run();return reply({ok:true})
 }
 const gate = await accessAction(actor, body);
    if (gate) return gate;
    if ((action === "visibility" || action === "product") && !admin)
      throw new ShopError("Owner access required.", 403);
    if (!uid && !(admin && ["product", "visibility", "status", "recheck"].includes(String(action))))
      throw new ShopError("Reload to start your guest session.", 401);
    if (action === "cart" || action === "save") {
      const id = productId.parse(body.id);
      const count = integer(action === "cart" ? 10 : 1).parse(body.value);
      const p = await sql("SELECT * FROM products WHERE id=? AND active=1", id).first<Product>();
      if (!p || (action === "cart" && count > p.stock))
        throw new ShopError("That quantity is unavailable.", 409);
      const field = action === "cart" ? "qty" : "saved";
      await sql(
        "INSERT INTO baskets(uid,product," +
          field +
          ") VALUES(?,?,?) ON CONFLICT(uid,product) DO UPDATE SET " +
          field +
          "=excluded." +
          field,
        uid,
        id,
        count,
      ).run();
      return reply({ ok: true });
    }
    if (action === "product" || action === "visibility") {
      if (action === "visibility") {
        await sql(
          "UPDATE products SET active=?,revision=revision+1 WHERE id=?",
          integer(1).parse(body.active),
          productId.parse(body.id),
        ).run();
      } else {
        const p = product.parse(body);
        if (p.mrp < p.price) throw new ShopError("MRP must be at least the selling price.");
        const data = [
          p.name,
          p.category,
          p.description,
          p.image,
          p.price,
          p.mrp,
          p.stock,
          +p.featured,JSON.stringify(p.gallery),
        ];
        if (p.id) {
          const r = await sql(
            "UPDATE products SET name=?,category=?,description=?,image=?,price=?,mrp=?,stock=?,featured=?,gallery=?,revision=revision+1 WHERE id=? AND revision=?",
            ...data,
            p.id,
            p.revision ?? -1,
          ).run();
          if (!r.meta.changes)
            throw new ShopError("Inventory changed. Reopen the product and try again.", 409);
        } else
          await sql(
            "INSERT INTO products(name,category,description,image,price,mrp,stock,featured,gallery) VALUES(?,?,?,?,?,?,?,?,?)",
            ...data,
          ).run();
      }
      return reply({ ok: true });
    }
    const orderResponse = (o: Order) => reply({ order: o });
    if (action === "checkout") {
      if(actor.visitor)await checkoutLimit(actor.visitor);
      const b = checkout.parse(body);
      const prior = await sql(
        "SELECT " + columns + " FROM orders WHERE uid=? AND attempt=?",
        uid,
        b.attempt,
      ).first<RawOrder>();
      if (prior) return orderResponse(decode(prior));
      const ids = b.items.map((i) => i.id);
      if (new Set(ids).size !== ids.length) throw new ShopError("Duplicate product.");
      const rows = await sql(
        "SELECT * FROM products WHERE active=1 AND id IN (" + ids.map(() => "?").join(",") + ")",
        ...ids,
      ).all<Product>();
      const items: Line[] = b.items.map((i) => {
        const p = rows.results.find((p) => p.id === i.id);
        if (!p || p.price !== i.price || i.qty > p.stock)
          throw new ShopError("Stock or price changed. Check your cart and try again.", 409);
        if(i.variant&&!options(p).includes(i.variant))throw new ShopError("Check product options.");
 return { id: i.id,variant:i.variant,name:p.name+(i.variant&&i.variant!=="Standard"?" · "+i.variant:""), price: p.price, mrp: p.mrp, image: p.image, qty: i.qty };
      });
      const prefs=await config();if(rows.results.some(p=>prefs.hidden.includes(p.category)))throw new ShopError("Department unavailable.");
 if(b.coupon&&b.coupon!==prefs.code)throw new ShopError("Coupon expired. Refresh and retry.");const { total, discount } = totals(items, !!b.coupon);
      const id = "SK-" + crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
      let gateway: string | null = null;
      if (b.method === "online") {
        const upi = await sql("SELECT value FROM settings WHERE name='upi'").first<{
          value: string;
        }>();
        if (!upi?.value) throw new ShopError("UPI is unavailable.");
 if(body.receiver!==upi.value)throw new ShopError("Receiving UPI ID changed. Refresh before ordering.");
 const pending=await sql("SELECT COUNT(*) n FROM orders WHERE uid=? AND status='Awaiting payment'",uid).first<{n:number}>();
 if((pending?.n||0)>=4)throw new ShopError("Please resolve your pending orders first.");
        gateway = "upi:" + upi.value + ":" + id;
      }
      const o: Order = {
        id,
        created: Date.now(),
        items,
        address: b.address,
        total,
        discount,
        method: b.method,
        status: gateway ? "Awaiting payment" : "Confirmed",
        gateway,
        payment: null,
        fromCart: +b.fromCart,
      };
      // D1 batches run in one transaction. A negative stock check rolls the entire order back.
      const commands = items.map((i) =>
        sql(
          "UPDATE products SET stock=CASE WHEN active=1 AND price=? THEN stock-? ELSE -1 END,revision=revision+1 WHERE id=?",
          i.price,
          i.qty,
          i.id,
        ),
      );
      commands.push(
        sql(
          "INSERT INTO orders(id,uid,created,items,address,total,discount,method,status,gateway,fromCart,attempt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
          id,
          uid,
          o.created,
          JSON.stringify(items),
          JSON.stringify(b.address),
          total,
          discount,
          b.method,
          o.status,
          gateway,
          o.fromCart,
          b.attempt,
        ),
      );
      if (b.fromCart)
        commands.push(
          ...items.map((i) =>
            sql("UPDATE baskets SET qty=0 WHERE uid=? AND product=? AND qty=?", uid, i.id, i.qty),
          ),
        );
      await db.batch(commands);
      return orderResponse(o);
    }
    const id = text(32).parse(body.id);
    const row = await sql("SELECT " + columns + " FROM orders WHERE id=?", id).first<RawOrder>();
    if (!row || (row.uid !== uid && !admin)) throw new ShopError("Order not found.", 404);
    const o = decode(row);
    if(action==="reference"&&row.uid===uid&&o.status==="Awaiting payment"){
 const ref=z.string().regex(/^\d{12}$/).parse(body.ref);
 await sql("UPDATE orders SET signature=? WHERE id=? AND uid=? AND status='Awaiting payment'",ref,id,uid).run();return reply({ok:true})
 }
 if (action === "status") {
 if((body.status==="Return requested"&&o.status==="Delivered")||(admin&&body.status==="Returned"&&o.status==="Return requested")){
 await sql("UPDATE orders SET status=? WHERE id=? AND status=?",body.status,id,o.status).run();return reply({ok:true})
 }
      const status = text(30).parse(body.status);
      if (
        status === "Cancelled" &&
        !o.payment &&
        ["Awaiting payment", "Confirmed", "Packed"].includes(o.status)
      ) {
        if (o.gateway?.startsWith("upi:") && !admin)
          throw new ShopError("Contact the owner to cancel a UPI order.", 403);
        const ops = o.items.map((i) =>
          sql(
            "UPDATE products SET stock=stock+?,revision=revision+1 WHERE id=? AND EXISTS(SELECT 1 FROM orders WHERE id=? AND status=?)",
            i.qty,
            i.id,
            id,
            o.status,
          ),
        );
        ops.push(sql("UPDATE orders SET status='Cancelled' WHERE id=? AND status=?", id, o.status));
        await db.batch(ops);
      } else {
        const index = stages.indexOf(o.status);
        if (!admin || index < 0 || stages[index + 1] !== status)
          throw new ShopError("This status change is unavailable.", 403);
        await sql("UPDATE orders SET status=? WHERE id=? AND status=?", status, id, o.status).run();
      }
      return reply({ ok: true });
    }
    throw new ShopError("Unknown action.");
  } catch (e) {
    return error(e);
  }
}
