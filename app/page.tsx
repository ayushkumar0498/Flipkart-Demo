"use client";
import { useState, useEffect, useRef } from "react";
import {
  ChevronDown,
  LogOut,
  Heart,
  House,
  LockKeyhole,
  UserRoundPlus,
  LayoutGrid,
  Package,
  Search,
  ShoppingCart,
  UserRound,
  X,
  CircleAlert,
} from "lucide-react";
import { Book,read,remember } from "./plus";
import { start, type Session, type Product } from "./shop";
import { api, go, context, useShop, readRoute, grantPanel, lockPanel, setFallback } from "./state";
import {
  Home,
  Browse,
  Details,
  Empty,
  CategoryStrip,
  CategoryDirectory,
  matches,
} from "./storefront";
import { Cart, Checkout, Orders } from "./purchase";
import { Gate } from "./account";
import { Admin } from "./admin";

function AccountLinks() {
  const { name, email, panelMode, demo, signedIn, registered, signOut, busy } = useShop();
  return (
    <div className="accountLinks">
      <div>
        <b>Guest shopping</b><small>Orders are saved in this browser</small>
      </div>
      <a href="#orders">
        <Package />
        My orders
      </a>
      <a href="#wishlist">
        <Heart />
        Wishlist
      </a>
      <a href="#cart">
        <ShoppingCart />
        My cart
      </a>
      {panelMode !== "none" && !demo && (
        <a href="#admin">
          <LockKeyhole />
          Admin panel
        </a>
      )}
    </div>
  );
}
function Header() {
  const { page, arg, visible, cart, registered, panelMode, demo } = useShop();
  const [menu, setMenu] = useState(""),
    [q, setQ] = useState("");
  const total = Object.values(cart).reduce((s, n) => s + n, 0);
  const results = visible.filter((p) => matches(p, q)).slice(0, 5);
  useEffect(() => {
    const hide = (e: Event) => {
      if (
        !(e.target as Element).closest(".popupArea") ||
        (e.target as Element).closest("a,.signOut")
      )
        setMenu("");
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu("");
    };
    document.addEventListener("click", hide);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", hide);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  useEffect(() => {
    setMenu("");
    setQ(page === "search" ? arg : "");
  }, [page, arg]);
  function search() {
    setMenu("");
    if(q.trim())remember("search",q.trim());
    go(q.trim() ? "search/" + encodeURIComponent(q.trim()) : "all");
    (document.activeElement as HTMLElement)?.blur();
  }
  const cartIcon = (
    <span className="count">
      <ShoppingCart />
      {total > 0 && <i>{total}</i>}
    </span>
  );
  return (
    <>
      <header>
        <div className="wrap nav">
          <a className="demoMark" href="#home" aria-label="Flipkart unofficial demo home">
            <img src="/college-wordmark.webp" alt="Flipkart" width="92" height="36" />
          </a>
          <form
            className="search popupArea"
            onSubmit={(e) => {
              e.preventDefault();
              search();
            }}
            role="search"
          >
            <button aria-label="Search">
              <Search />
            </button>
            <input
              aria-label="Search products"
              maxLength={100}
              placeholder="Search products and brands"
              autoComplete="off"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setMenu("search");
              }}
              onFocus={() => setMenu("search")}
            />
            {q && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQ("");
                  setMenu("");
                }}
              >
                <X size={18} />
              </button>
            )}
            {menu==="search"&&!q.trim()&&<div className="suggestions popup">{Array.from(new Set<string>([...read("search"),"Mobiles","Sonic","Fashion"])).slice(0,6).map(x=><a key={x} href={"#search/"+encodeURIComponent(x)}><Search size={15}/>{x}</a>)}</div>}
            {menu === "search" && q.trim() && (
              <div className="suggestions popup">
                {results.map((p) => (
                  <a key={p.id} href={"#product/" + p.id}>
                    <img src={p.image} alt="" />
                    {p.name}
                  </a>
                ))}
                <button>
                  <Search size={17} />
                  Search for “{q.trim()}”
                </button>
              </div>
            )}
          </form>
          <nav>
            <a className="navLink dirLink" href="#categories">
              <LayoutGrid />
              Categories
            </a>
              <div className="popupArea accountNav">
                <button
                  className="navLink"
                  aria-expanded={menu === "account"}
                  onClick={() => setMenu(menu === "account" ? "" : "account")}
                >
                  <UserRound />
                  Account <ChevronDown size={16} />
                </button>
                {menu === "account" && (
                  <div className="popup">
                    <AccountLinks />
                  </div>
                )}
              </div>
            <a className="navLink wishTop" href="#wishlist">
              <Heart />
              Wishlist
            </a>
            <a className="navLink cartTop" href="#cart">
              {cartIcon}Cart
            </a>
            <a className="navLink signupLink" href="#orders">Orders</a>
          </nav>
        </div>
      </header>
      <div className="phoneBar">
        <a className={page === "home" ? "on" : ""} href="#home">
          <House />
          Home
        </a>
        <a
          className={["category", "all", "categories"].includes(page) ? "on" : ""}
          href="#categories"
        >
          <LayoutGrid />
          Categories
        </a>
        <a className={page === "wishlist" ? "on" : ""} href="#wishlist">
          <Heart />
          Wishlist
        </a>
        <a className={page === "cart" ? "on" : ""} href="#cart">
          {cartIcon}Cart
        </a>
        <a className={page === "account" ? "on" : ""} href="#account">
          <UserRound />
          Account
        </a>
      </div>
    </>
  );
}
function Content() {
  const { page, arg, admin, signedIn } = useShop();
  if (page === "admin") return admin ? <Admin /> : <Gate panel />;
  if(page==="help")return <section className="panel pad plus"><h1>Shopping help</h1><h2>Orders and payment</h2><p>Use My orders on this browser. Clearing site data removes access to your guest orders. Pay only once using the UPI ID displayed on your order. The store owner checks the bank credit manually.</p><h2>Returns and support</h2><p>Open a delivered order to request a return. After payment, submit the 12-digit reference on the order. Refunds are handled manually.</p><h2>Privacy</h2><p>Delivery details and payment references are stored with the order and available to the store owner. Use sample addresses for this college demo. Do not enter a PIN or password here.</p><a href="#orders" className="link">My orders</a></section>;
  switch (page) {
    case "home":
      return <Home />;
    case "categories":
      return <CategoryDirectory />;
    case "account":
      return (
        <div className="panel accountPage">
          <AccountLinks /><Book/>
        </div>
      );
    case "cart":
      return <Cart />;
    case "checkout":
      return <Checkout key={arg} />;
    case "orders":
      return <Orders />;
    case "product":
      return <Details key={arg} />;
    case "wishlist":
    case "search":
    case "all":
    case "category":
    case "deals":
    case "sale":
      return <Browse key={page + arg} />;
  }
  return <Empty title="Page unavailable" />;
}
export default function Shop() {
  const [session, setSession] = useState<Session>(start);
  const [{ page, arg }, setRoute] = useState({ page: "home", arg: "" });
  const [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const [busy, setBusy] = useState(false),
    [coupon, setCoupon] = useState(false);
  const [toast, setToast] = useState("");
  const timer = useRef<number>(0),
    lock = useRef(false),
    seq = useRef(0);
  const expiry = useRef(0);
  function lockAdmin() {
    window.clearTimeout(expiry.current);
    expiry.current = 0;
    lockPanel();
    ++seq.current;
    setSession((s) =>
      s.admin ? { ...s, admin: false, products: s.products.filter((p) => p.active) } : s,
    );
  }
  function clearAccount() {
    lockAdmin();
    setFallback("");
    setCoupon(false);
    setSession((s) => ({
      ...start,
      products: s.products.filter((p) => p.active),
      payments: s.payments,
      demo: s.demo,
      panelMode: s.panelMode,
    }));
    go("home");
    notify("Signed out");
  }
  function signOut() {
    void run(async () => {
      await api({ action: "logout" });
      clearAccount();
      try {
        localStorage.setItem("swiftkart:logout", String(Date.now()));
      } catch {}
    });
  }
  async function unlock(token: string) {
    if (readRoute().page !== "admin") return;
    grantPanel(token);
    window.clearTimeout(expiry.current);
    expiry.current = window.setTimeout(lockAdmin, 15 * 60 * 1000);
    await refresh();
  }
  function notify(message: string) {
    window.clearTimeout(timer.current);
    setToast(message);
    timer.current = window.setTimeout(() => setToast(""), 3600);
  }
  async function refresh() {
    const request = ++seq.current;
    const data = await api<Session>();
    if (request === seq.current) {
      if (!data.signedIn) setCoupon(false);
      if (data.admin && readRoute().page !== "admin") return;
      setSession(data);
      setReady(true);
      setError(false);
    }
  }
  useEffect(() => {
    const next = () => {
      const route = readRoute();
      if (route.page !== "admin" && expiry.current) lockAdmin();
      setRoute(route);
      window.scrollTo(0, 0);
    };
    const load = () => refresh().catch(() => setError(true));
    const focus = () => {
      if (!lock.current) refresh().catch(() => {});
    };
    const logoutElsewhere = (event: StorageEvent) => {
      if (event.key === "swiftkart:logout") clearAccount();
    };
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    window.addEventListener("storage", logoutElsewhere);
    window.addEventListener("pageshow", restored);
    next();
    load();
    window.addEventListener("pagehide", lockAdmin);
    window.addEventListener("hashchange", next);
    window.addEventListener("focus", focus);
    return () => {
      window.removeEventListener("storage", logoutElsewhere);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("pagehide", lockAdmin);
      window.removeEventListener("hashchange", next);
      window.removeEventListener("focus", focus);
    };
  }, []);
  async function run(f: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await f();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not process your request.");
      await refresh().catch(() => {});
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const visible = session.products.filter((p) => p.active && (session.admin||!session.prefs.hidden.includes(p.category)));
  function save(p: Product) {
    
    const remove = session.saved.includes(p.id);
    run(async () => {
      await api({ action: "save", id: p.id, value: remove ? 0 : 1 });
      setSession((s) => ({
        ...s,
        saved: remove ? s.saved.filter((id) => id !== p.id) : [...s.saved, p.id],
      }));
      notify(remove ? "Removed from wishlist" : "Saved to wishlist");
    });
  }
  function change(p: Product, qty: number, open = false) {
    
    run(async () => {
      if (qty > 10 || qty > p.stock) return notify("Maximum available quantity reached");
      await api({ action: "cart", id: p.id, value: qty });
      setSession((s) => ({ ...s, cart: { ...s.cart, [p.id]: qty } }));
      if (open) go("cart");
      else if (!qty) notify("Removed from cart");
      else if (!session.cart[p.id]) notify("Added to cart");
    });
  }
  return (
    <context.Provider
      value={{
        ...session,
        visible,
        page,
        arg,
        busy,
        run,
        coupon,
        setCoupon,
        notify,
        refresh,
        unlock,
        lockAdmin,
        signOut,
        save,
        change,
      }}
    >
      <Header />
      {page === "home" && <CategoryStrip />}
      <main className={"wrap main " + (page === "home" ? "home" : "view-" + page)}>
        {error ? (
          <div className="panel empty">
            <CircleAlert />
            <h2>Store unavailable</h2>
            <button className="btn primary" onClick={() => location.reload()}>
              Try again
            </button>
          </div>
        ) : ready ? (
          <Content key={session.email} />
        ) : (
          <div className="loader" role="status">
            <div className="skeleton" aria-label="Loading Flipkart demo"/>
          </div>
        )}
      </main>
      <footer>
        <div className="wrap">
          <div>
            <strong>Flipkart · Unofficial demo</strong>
            <small>Independent college project · No affiliation with Flipkart</small>
          </div>
          <div>
            <a href="#help">Help & policies</a><a href="#all">Shop all</a>
            <a href="#orders">My orders</a>
            <a href="#categories">Categories</a>
          </div>
        </div>
      </footer>
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button aria-label="Dismiss" onClick={() => setToast("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </context.Provider>
  );
}
