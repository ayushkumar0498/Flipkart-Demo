"use client";
import { type FormEvent, useState } from "react";
import { Eye, EyeOff, ShieldCheck, LockKeyhole, ArrowRight, ArrowLeft } from "lucide-react";
import { api, go, useShop, finishLogin } from "./state";

function Password({
  label = "Password",
  confirm = false,
  create = false,
  admin = false,
}: {
  label?: string;
  confirm?: boolean;
  create?: boolean;
  admin?: boolean;
}) {
  const [show, toggle] = useState(false);
  const id = confirm ? "confirmation" : "password";
  return (
    <div className="passwordField">
      <label htmlFor={id}>{label}</label>
      <div>
        <input
          id={id}
          required
          type={show ? "text" : "password"}
          name={id}
          autoComplete={create ? "new-password" : "current-password"}
          minLength={admin ? 12 : 6}
          maxLength={128}
          placeholder={
            confirm
              ? "Re-enter your password"
              : !create
                ? "Enter your password"
                : admin
                  ? "At least 12 characters"
                  : "6 or more characters"
          }
        />
        <button
          type="button"
          aria-label={(show ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => toggle(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}
export function Gate({ panel = false }: { panel?: boolean }) {
  const { page, arg, email, registered, panelMode, refresh, unlock, notify } = useShop();
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const signup = page === "signup";
  const reset = page === "forgot";
  const [sent, setSent] = useState("");
  const setup = panel && panelMode === "setup";
  const blocked = panel && panelMode === "none";
  const configure = panel && panelMode === "configure";
  const create = setup || signup || reset;
  const returnTo = ["orders", "cart", "wishlist", "checkout"].includes(page)
    ? page + (arg ? "/" + arg : "")
    : /^(cart|wishlist|orders|product|checkout)(\/\d+)?$/.test(arg)
      ? arg
      : "account";
  const mode = panel
    ? setup
      ? "protect"
      : "unlock"
    : reset
      ? "reset"
      : signup
        ? "signup"
        : "login";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = Object.fromEntries(new FormData(e.currentTarget));
    if (create && form.password !== form.confirmation) return setMessage("Passwords do not match.");
    setBusy(true);
    setMessage("");
    try {
      const r = await api({
        action: mode,
        code: form.code,
        name: form.name,
        email: form.email,
        password: form.password,
      });
      if (reset) {
        notify("Password updated. Sign in with your new password.");
        go("login");
        return;
      }
      if (panel) {
        await unlock(r.token);
        notify("Admin panel unlocked");
      } else {
        await finishLogin(r.ticket);
        await refresh();
        go(returnTo);
        notify(signup ? "Your Flipkart demo account is ready" : "Welcome back");
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  if (!panel && registered)
    return (
      <div className="panel accessCard">
        <ShieldCheck />
        <h1>You’re signed in</h1>
        <p>{email}</p>
        <a href="#account" className="btn primary">
          My account
        </a>
      </div>
    );
  const form = (
    <form key={mode} onSubmit={submit}>
      {!panel && (
        <>
          {signup && (
            <label>
              Full name
              <input
                name="name"
                autoComplete="name"
                minLength={2}
                maxLength={60}
                required
                placeholder="Your full name"
              />
            </label>
          )}
          <label>
            Email address
            <input
              onChange={() => setSent("")}
              name="email"
              autoComplete="username"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={254}
              placeholder="you@example.com"
            />
          </label>
        </>
      )}
      {(reset || signup) && (
        <>
          <button
            className="link"
            type="button"
            disabled={busy}
            onClick={async (e) => {
              const field = e.currentTarget.form!.elements.namedItem("email") as HTMLInputElement;
              if (!field.reportValidity()) return;
              setBusy(true);
              setMessage("");
              try {
                await api({ action: "sendCode", purpose: mode, email: field.value });
                setSent("Check your inbox. Your code expires in 10 minutes.");
              } catch (err) {
                setMessage((err as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {sent ? "Resend code" : "Send email code"}
          </button>
          {sent && <small role="status">{sent}</small>}
          <label>
            Email verification code
            <input
              name="code"
              required
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="6-digit code"
            />
          </label>
        </>
      )}
      <Password
        admin={panel}
        label={panel ? "Admin password" : reset ? "New password" : "Password"}
        create={create}
      />
      {create && <Password admin={panel} create confirm label="Confirm password" />}
      {message && (
        <div role="alert" className="red">
          {message}
        </div>
      )}
      <button disabled={busy} className="btn primary">
        {reset && !busy
          ? "Reset password"
          : busy
            ? "Please wait…"
            : panel
              ? setup
                ? "Set password and unlock"
                : "Unlock panel"
              : signup
                ? "Create account"
                : "Sign in"}
        {!panel && <ArrowRight size={19} />}
      </button>
    </form>
  );
  const back = (
    <a className="returnShop" href="#home">
      <ArrowLeft size={16} /> Back to shopping
    </a>
  );
  if (panel)
    return (
      <div className="panel accessCard ownerGate">
        <span className="accessSymbol">
          <LockKeyhole />
        </span>
        <h1>
          {blocked
            ? "Owner access only"
            : configure
              ? "Admin access is off"
              : setup
                ? "Set an admin password"
                : "Unlock admin panel"}
        </h1>
        {blocked ? (
          <>
            <p>Only the verified store owner can open this panel.</p>
            <a
              className="btn primary"
              target="_top"
              href={"/signin-with-chatgpt?return_to=" + encodeURIComponent("/#admin")}
            >
              Verify owner with ChatGPT
            </a>
          </>
        ) : configure ? (
          <p>
            Set <code>LOCAL_ADMIN_PASSWORD</code> in your local <code>.dev.vars</code> file to at
            least 12 characters, then restart the development server.
          </p>
        ) : (
          <>
            <p>
              {setup
                ? "Choose a separate password to protect orders, stock and store settings."
                : "Enter your admin password. The panel locks when you leave or after 15 minutes."}
            </p>
            {form}
          </>
        )}
        {back}
      </div>
    );
  return (
    <section className="panel authLayout">
      <div className="authIntro">
        <div>
          <h2>{reset ? "Account recovery" : signup ? "New to Flipkart demo?" : "Welcome back!"}</h2>
          <p>
            {reset
              ? "Verify your email to choose a new password."
              : signup
                ? "Save favourites and track orders. Use a unique password for this demo."
                : "Sign in to see your wishlist, cart and latest orders."}
          </p>
        </div>
        <BagArt />
      </div>
      <div className="accessCard customerGate">
        <h1>{reset ? "Forgot password?" : signup ? "Create account" : "Sign in"}</h1>
        {form}
        {!signup && !reset && (
          <p className="alternate">
            <a className="link" href="#forgot">
              Forgot password?
            </a>
          </p>
        )}
        {reset ? (
          <p className="alternate">
            <a className="link" href="#login">
              Back to sign in
            </a>
          </p>
        ) : (
          <p className="alternate">
            {signup ? "Already have an account?" : "New to Flipkart demo?"}{" "}
            <a className="link" href={"#" + (signup ? "login" : "signup") + "/" + returnTo}>
              {signup ? "Sign in" : "Sign up"}
            </a>
          </p>
        )}
        {back}
      </div>
    </section>
  );
}

function BagArt() {
  return (
    <svg className="bagArt" viewBox="0 0 320 268" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="yellowBag" x1="0" y1="0" x2=".7" y2="1">
          <stop stopColor="#fff19e" />
          <stop offset="1" stopColor="#ffcc22" />
        </linearGradient>
        <linearGradient id="whiteBox" x1="0" y1="0" x2=".8" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#c6ddff" />
        </linearGradient>
      </defs>
      <ellipse cx="163" cy="237" rx="135" ry="13" fill="#062797" opacity=".33" />
      <circle cx="159" cy="140" r="115" fill="white" opacity=".08" />
      <circle cx="159" cy="140" r="103" stroke="white" opacity=".21" strokeDasharray="3 6" />
      <path
        d="m35 109 4 12 11 3-11 4-4 11-4-11-11-4 11-3zm223-93 4 12 12 4-12 4-4 12-4-12-12-4 12-4z"
        fill="#ffdf52"
      />
      <path
        d="m84 22 3 8 8 3-8 3-3 8-3-8-8-3 8-3zm202 125 3 8 8 3-8 3-3 8-3-8-8-3 8-3z"
        fill="white"
      />
      <g transform="rotate(-7 147 153)">
        <path
          d="M119 103V73a31 31 0 0 1 62 0v29"
          stroke="#f7ad16"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path d="M85 85h145l9 141-26 6-114-24Z" fill="#efa20b" />
        <path d="M86 85h122l5 147H77z" fill="url(#yellowBag)" />
        <path
          d="M114 100v-29a31 31 0 0 1 62 0v29"
          stroke="#fff3a3"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path d="m144 119-34 44h28l-6 36 45-53h-29l17-27Z" fill="#1653ee" />
      </g>
      <g transform="translate(189 167)">
        <path d="m0 8 63-8 26 14-65 10Z" fill="white" />
        <path d="m0 8 24 16v54L0 60Z" fill="#a4c3fa" />
        <path d="m24 24 65-10v55l-65 9Z" fill="url(#whiteBox)" />
        <path d="m24 5 15-2 28 14v22l-14 2V19Z" fill="#ff9a3d" />
        <path d="m33 61 14-2m-14 7 14-2" stroke="#20448b" strokeWidth="3" />
      </g>
      <g transform="rotate(13 252 103)">
        <rect x="223" y="75" width="57" height="57" rx="18" fill="#fff" />
        <path
          d="M251 119c-4-4-16-11-16-20a9 9 0 0 1 16-6 9 9 0 0 1 16 6c0 9-12 16-16 20"
          fill="#fa4c69"
        />
      </g>
      <g transform="rotate(-15 54 209)">
        <rect x="26" y="180" width="57" height="57" rx="14" fill="#ff763f" />
        <path d="m45 219 19-21" stroke="white" strokeLinecap="round" strokeWidth="5" />
        <circle cx="45" cy="199" r="4" fill="white" />
        <circle cx="64" cy="218" r="4" fill="white" />
      </g>
    </svg>
  );
}
