"use client";
import { useState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Check,
  WalletCards,
  ShieldCheck,
  Banknote,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
} from "lucide-react";
import {Book,Invoice,Choices,variant} from "./plus";
import { currency, totals, stages, type Order, type Line, type Address } from "./shop";
import { api, go, useShop } from "./state";
import { Price, Empty } from "./storefront";
function useLines(buyNow = false) {
  const { visible, cart, arg } = useShop();
  return visible
    .map((p) => ({ ...p, qty: buyNow ? Number(p.id === Number(arg)) : cart[p.id] || 0 }))
    .filter((p) => p.qty > 0);
}
function Summary({ lines, children }: { lines: Line[]; children: ReactNode }) {
  const { coupon, setCoupon,prefs } = useShop();
  const { mrp, subtotal, total, discount } = totals(lines, coupon);
  const count = lines.reduce((s, i) => s + i.qty, 0);
  return (
    <aside className="panel summary">
      <h2>Price details</h2>
      <div>
        <span>
          Price ({count} item{count === 1 ? "" : "s"})
        </span>
        {currency(mrp)}
      </div>
      <div>
        <span>Discount</span>
        <span className="green">− {currency(mrp - subtotal)}</span>
      </div>
      {coupon && (
        <div>
          <span>Coupon</span>
          <span className="green">− {currency(discount)}</span>
        </div>
      )}
      <div>
        <span>Delivery</span>
        <span className="green">Free</span>
      </div>
      <div className="total">
        <strong>Total amount</strong>
        <strong>{currency(total)}</strong>
      </div>
      <div className="coupon">
        <Tag size={18} />
        <span>
          <b>{prefs.code}</b>
          <small>10% off up to ₹500</small>
        </span>
        <button type="button" className="link" onClick={() => setCoupon(!coupon)}>
          {coupon ? "Remove" : "Apply"}
        </button>
      </div>
      {children}
      <small className="savings">You save {currency(mrp - total)} on this order</small>
    </aside>
  );
}
export function Cart() {
  const { busy, change,run,refresh,notify } = useShop();
  const lines = useLines();
  if (!lines.length)
    return <Empty title="Your cart is empty" info="Add a product to start shopping." />;
  return (
    <>
      <div className="sectionHead">
        <h1>My cart</h1>
        <a href="#home" className="link">
          Continue shopping
        </a>
      </div>
      <div className="split">
        <div className="panel">
          {lines.map((p) => (
            <div className="cartItem" key={p.id}>
              <a href={"#product/" + p.id}>
                <img src={p.image} alt={p.name} />
              </a>
              <div>
                <a href={"#product/" + p.id}>
                  <h3>{p.name}</h3>
                </a>
                <Price p={p} /><Choices p={p}/><button className="link" disabled={busy} onClick={()=>run(async()=>{await api({action:"later",id:p.id});await refresh();notify("Moved to wishlist")})}>Save for later</button>
                {p.qty > p.stock && (
                  <small className="red">Only {p.stock} available. Update your cart.</small>
                )}
                <div className="qty">
                  <button
                    aria-label="Decrease quantity"
                    disabled={p.qty < 2 || busy}
                    onClick={() => change(p, Math.min(p.stock, p.qty - 1))}
                  >
                    <Minus />
                  </button>
                  {p.qty}
                  <button
                    aria-label="Increase quantity"
                    disabled={busy || p.qty >= Math.min(p.stock, 10)}
                    onClick={() => change(p, p.qty + 1)}
                  >
                    <Plus />
                  </button>
                  <button disabled={busy} onClick={() => change(p, 0)}>
                    <Trash2 /> Remove
                  </button>
                </div>
              </div>
              <strong>{currency(p.price * p.qty)}</strong>
            </div>
          ))}
        </div>
        <Summary lines={lines}>
          <button
            className="btn primary"
            disabled={busy || lines.some((p) => p.qty > p.stock)}
            onClick={() => go("checkout")}
          >
            Proceed to checkout
          </button>
        </Summary>
      </div>
    </>
  );
}
export function Checkout() {
  const { arg, coupon, setCoupon, run, notify, refresh, payments, busy, signedIn } = useShop();
  const [paying, setPaying] = useState(false);
  function changeStep(next: boolean) {
    setPaying(next);
    setMessage("");
    window.scrollTo(0, 0);
  }
  const method="online";
  const [address, setAddress] = useState<Partial<Address>>({});
  const [message, setMessage] = useState("");
  const attempt = useRef("");
  const lines = useLines(!!arg);
  useEffect(() => {
    if (!signedIn) return;
    api<Order[]>(undefined, "?orders=mine")
      .then((orders) => {
        if (orders[0]) setAddress((previous) => ({ ...orders[0].address, ...previous }));
      })
      .catch(() => {});
  }, [signedIn]);
  const { total } = totals(lines, coupon);
  if (!lines.length) return <Empty title="There are no items to check out" />;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!signedIn) return go("account");
    if (!paying) {
      if (
        (address.name?.trim().length || 0) < 2 ||
        (address.city?.trim().length || 0) < 2 ||
        (address.state?.trim().length || 0) < 2 ||
        (address.line?.trim().length || 0) < 5
      )
        return setMessage("Check your delivery details.");
      changeStep(true);
      return;
    }
    const data = address;
    setMessage("");
    run(async () => {
      try {
        attempt.current ||= crypto.randomUUID();
        const { order } = await api<{ order: Order }>({
          action: "checkout",
          address: data,
          items: lines.map(p=>({id:p.id,qty:p.qty,price:p.price,variant:variant(p)})),receiver:payments,
          method,
          attempt: attempt.current,
          coupon: coupon ? "SWIFT10" : "",
          fromCart: !arg,
        });
        const confirmed = order.status === "Confirmed";
        if (!confirmed) notify("Order saved. Complete UPI payment below.");
        setCoupon(false);
        go("orders/" + order.id);
        await refresh();
      } catch (e) {
        setMessage(
          e instanceof Error ? e.message : "Checkout failed. Check My orders before retrying.",
        );
        throw e;
      }
    });
  }
  function input(
    field: keyof Address,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) {
    return (
      <label className={field === "line" ? "span2" : "field-" + field}>
        {label}
        <input
          required
          name={field}
          value={address[field] || ""}
          onChange={(e) => setAddress({ ...address, [field]: e.target.value })}
          minLength={2}
          maxLength={60}
          {...props}
        />
      </label>
    );
  }
  const unavailable = lines.some((p) => p.stock < p.qty);
  const count = lines.reduce((sum, item) => sum + item.qty, 0);
  return (
    <div className="checkoutView">
      <a className="back" href={arg ? "#product/" + arg : "#cart"}>
        <ArrowLeft />
        Back to {arg ? "product" : "cart"}
      </a>
      <div className="checkoutHeading">
        <h1>Checkout</h1>
        <div className="steps" aria-label="Checkout steps">
          <button
            type="button"
            onClick={() => changeStep(false)}
            disabled={busy}
            aria-current={!paying ? "step" : undefined}
          >
            <span>{paying ? <Check size={16} /> : 1}</span>Delivery
          </button>
          <span className="stepConnector" />
          <div aria-current={paying ? "step" : undefined} className={paying ? "current" : ""}>
            <span>2</span>Payment
          </div>
        </div>
      </div>
      <form className="split" onSubmit={submit}>
        <div className="stack">
          {!paying ? (
            <section className="panel pad">
              <h2>
                <MapPin />
                Delivery address
              </h2>
              <p className="muted">Use sample details for this demo. No items will ship.</p>
              <Book choose={setAddress} current={address}/><div className="formGrid delivery">
                {input("name", "Full name", {
                  autoComplete: "name",
                  placeholder: "First and last name",
                })}
                {input("phone", "Mobile number", {
                  type: "tel",
                  inputMode: "numeric",
                  autoComplete: "tel-national",
                  pattern: "[6-9][0-9]{9}",
                  maxLength: 10,
                  title: "10 digits starting with 6, 7, 8 or 9",
                  placeholder: "10-digit number",
                })}
                {input("line", "Delivery address", {
                  autoComplete: "street-address",
                  minLength: 5,
                  maxLength: 200,
                  placeholder: "House number, street and area",
                })}
                {input("city", "City", {
                  autoComplete: "address-level2",
                  placeholder: "City or town",
                })}
                {input("state", "State", {
                  autoComplete: "address-level1",
                  placeholder: "State or territory",
                })}
                {input("pin", "PIN code", {
                  autoComplete: "postal-code",
                  inputMode: "numeric",
                  pattern: "[1-9][0-9]{5}",
                  maxLength: 6,
                  title: "Enter a six-digit PIN code",
                  placeholder: "6 digits",
                })}
              </div>
            </section>
          ) : (
            <>
              <section className="panel pad addressReview">
                <MapPin />
                <div>
                  <small>Deliver to</small>
                  <h3>{address.name}</h3>
                  <p>
                    {address.line}, {address.city}, {address.state} – {address.pin}
                  </p>
                  <small>{address.phone}</small>
                </div>
                <button
                  className="link"
                  type="button"
                  disabled={busy}
                  onClick={() => changeStep(false)}
                >
                  Edit
                </button>
              </section>
              <section className="panel pad paymentBox">
                <h2>
                  <CreditCard />
                  Payment method
                </h2>
                <div className="payChoice"><WalletCards/><span><b>Direct UPI</b><small>{payments||"Checkout paused. The owner needs to add a UPI ID."}</small></span></div>
                <p className="demoNote">This is a college demo. This independent store is unaffiliated with Flipkart. UPI transfers real money. Placing an order does not transfer funds. The owner checks the bank credit manually.</p>
              </section>
            </>
          )}
          <section className="panel pad reviewLines">
            <h2>
              <ShoppingCart />
              Order summary{" "}
              <small>
                ({count} {count === 1 ? "item" : "items"})
              </small>
            </h2>
            <Items items={lines.map(p=>({...p,name:p.name+(variant(p)==="Standard"?"":" · "+variant(p))}))} />
          </section>
        </div>
        <Summary lines={lines}>
          {message && (
            <p className="red" role="alert">
              {message}
            </p>
          )}
          <button className="btn primary" type="submit" disabled={busy || unavailable || (paying&&!payments)}>
            {busy
              ? "Processing…"
              : !paying
                ? "Continue to payment"
                 : "Continue to UPI · " + currency(total)}
          </button>
          {unavailable && <p className="red">Please check stock before ordering.</p>}
        </Summary>
      </form>
    </div>
  );
}
function Items({ items }: { items: Line[] }) {
  return (
    <>
      {items.map((i) => (
        <div className="line" key={i.id}>
          <img src={i.image} alt="" />
          <div>
            {i.name}
            <small>Qty {i.qty}</small>
          </div>
          <b>{currency(i.qty * i.price)}</b>
        </div>
      ))}
    </>
  );
}
export function useOrders(all: boolean) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = async () => {
    setFailed(false);
    try {
      setOrders(await api<Order[]>(undefined, all ? "?orders=all" : "?orders=mine"));
    } catch {
      setFailed(true);
    }
  };
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [all]);
  return { orders, load, failed };
}
export function Orders({
  manage = false,
  data,
}: {
  manage?: boolean;
  data?: ReturnType<typeof useOrders>;
}) {
  return data ? <OrderList manage={manage} data={data} /> : <MyOrders />;
}
function MyOrders() {
  return <OrderList manage={false} data={useOrders(false)} />;
}
function OrderList({ manage, data }: { manage: boolean; data: ReturnType<typeof useOrders> }) {
  const { run, notify, refresh, busy, arg } = useShop();
  const { orders, load, failed } = data;
  const [filter, setFilter] = useState("");
  if (failed)
    return (
      <button className="btn primary" onClick={load}>
        Retry loading orders
      </button>
    );
  if (!orders) return <div className="loader">Loading orders…</div>;
  async function update(o: Order, status: string) {
    if (
      status === "Cancelled" &&
      !window.confirm("Cancel this order and return the items to stock?")
    )
      return;
    run(async () => {
      if (status === "verify") {
        const ref = window.prompt(
          "Check your bank for " +
            currency(o.total) +
            " credited for " +
            o.id +
            ". Enter the 12-digit bank reference to confirm.",
        );
        if (!ref) return;
        if (!/^\d{12}$/.test(ref.trim())) throw Error("Enter a 12-digit bank reference.");
        await api({ action: "paid", ref, id: o.id });
      } else await api({ action: "status", status, id: o.id });
      await Promise.all([load(), refresh()]);
      notify(status === "verify" ? "Payment confirmed" : "Order updated");
    });
  }
  const success = orders.find((o) => o.id === arg && o.status === "Confirmed");
  return (
    <>
      {!manage && success && (
        <div className="panel success">
          <CheckCircle2 />
          <div>
            <h2>Order placed successfully</h2>
            <p>
              {success.id} · Payment confirmed
            </p>
          </div>
        </div>
      )}
      <div className="sectionHead">
        <h1>{manage ? "Manage orders" : "My orders"}</h1>
        <button className="link" onClick={load}>
          Refresh
        </button>
      </div>
      {!orders.length ? (
        <Empty
          title="No orders yet"
          info={manage ? "Placed orders will appear here." : "Your purchases will appear here."}
        />
      ) : (
        <>
          {manage && (
            <input
              className="control"
              placeholder="Search ID, customer or status"
              aria-label="Search orders"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          )}
          <div className="stack">
            {orders
              .filter((o) =>
                (o.id + " " + o.address.name + " " + o.status)
                  .toLowerCase()
                  .includes(filter.toLowerCase()),
              )
              .map((o) => {
                const i = stages.indexOf(o.status);
                const a = o.address;
                return (
                  <article className="panel pad order" key={o.id}>
                    <div className="orderHead">
                      <div>
                        <h3>{o.id}</h3>
                        <small>
                          {new Date(o.created).toLocaleString("en-IN", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </small>
                      </div>
                      <b className={i >= 0 ? "green" : "red"}>{o.status}</b>
                    </div>
                    <Items items={o.items} />
                    <div className="orderHead">
                      <span>
                        {o.status==="Cancelled"?"Cancelled":o.payment
                            ? "Payment confirmed"
                            : "UPI pending"}
                        {o.discount > 0 && " · Coupon −" + currency(o.discount)}
                      </span>
                      <strong>{currency(o.total)}</strong>
                    </div>
                    {i >= 0 && (
                      <div className="track">
                        {stages.map((s, j) => (
                          <div key={s} className={j <= i ? "done" : ""}>
                            <span />
                            {s}
                          </div>
                        ))}
                      </div>
                    )}
                    <details>
                      <summary>Delivery details</summary>
                      <p>
                        {a.name} · {a.phone}
                      </p>
                      <p>
                        {a.line}, {a.city}, {a.state} – {a.pin}
                      </p>
                      {o.payment && <small>Payment ID {o.payment}</small>}
                    </details>
                    {o.status === "Awaiting payment" && o.gateway?.startsWith("upi:") && (
                      <div className="upiPay">
                        <b>
                          {currency(o.total)} · {o.gateway.split(":")[1]}
                        </b>
                        <p>
                          {manage
                            ? "Verify the credit in your bank before confirming."
                            : "Include " +
                              o.id +
                              " as the payment note. Already paid? Wait for the store to confirm. Do not pay twice."}
                        </p>
                        {o.signature&&o.status==="Awaiting payment"&&<p>Submitted reference {o.signature} · Pending bank verification</p>}
                        {!manage&&<form className="tools plus" onSubmit={e=>{e.preventDefault();const ref=new FormData(e.currentTarget).get("ref");run(async()=>{await api({action:"reference",ref,id:o.id});await load();notify("Submitted for verification")})}}><input name="ref" required inputMode="numeric" pattern="[0-9]{12}" maxLength={12} placeholder="12-digit UPI reference"/><button className="link" disabled={busy}>Submit reference</button></form>}
                        {!manage && !o.signature && (
                          <>
                            <a
                              className="btn primary"
                              href={
                                "upi://pay?pa=" +
                                encodeURIComponent(o.gateway.split(":")[1]) +
                                "&pn=SwiftKart&tr=" +
                                o.id +
                                "&tn=" +
                                o.id +
                                "&am=" +
                                o.total.toFixed(2) +
                                "&cu=INR"
                              }
                            >
                              Open UPI app
                            </a>{" "}
                            <button
                              className="btn"
                              onClick={() =>
                                navigator.clipboard
                                  .writeText(o.gateway!.split(":")[1])
                                  .then(() => notify("UPI ID copied"))
                                  .catch(() => notify("Select and copy the UPI ID above"))
                              }
                            >
                              Copy UPI ID
                            </button>
                          </>
                        )}
                      </div>
                    )}
                    <div className="orderActions">
                      {o.payment&&<Invoice o={o}/>}
                      {!manage&&o.status==="Delivered"&&<button className="link" onClick={()=>update(o,"Return requested")}>Request return</button>}
                      {manage&&o.status==="Return requested"&&<button className="link" onClick={()=>update(o,"Returned")}>Mark returned</button>}
                      
                      {manage &&
                        o.gateway?.startsWith("upi:") &&
                        o.status === "Awaiting payment" && (
                          <button
                            disabled={busy}
                            className="link"
                            onClick={() => update(o, "verify")}
                          >
                            Confirm bank credit
                          </button>
                        )}
                      {manage && i >= 0 && stages[i + 1] && (
                        <button
                          disabled={busy}
                          className="btn primary"
                          onClick={() => update(o, stages[i + 1])}
                        >
                          Mark as {stages[i + 1].toLowerCase()}
                        </button>
                      )}
                      {(manage || !o.gateway) &&
                        !o.payment &&
                        ["Awaiting payment", "Confirmed", "Packed"].includes(o.status) && (
                          <button
                            className="red"
                            disabled={busy}
                            onClick={() => update(o, "Cancelled")}
                          >
                            Cancel order
                          </button>
                        )}
                    </div>
                  </article>
                );
              })}
          </div>
        </>
      )}
    </>
  );
}
