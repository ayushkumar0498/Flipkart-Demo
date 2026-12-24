"use client";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Download, Pencil, Plus, X } from "lucide-react";
import { categories, currency, type Product } from "./shop";
import { api, useShop, downloadSource } from "./state";
import {Marketing} from "./plus";
import { Orders, useOrders } from "./purchase";

function Editor({ p, close }: { p?: Product; close: () => void }) {
  const { run, notify, refresh, busy } = useShop();
  const [image, setImage] = useState(p?.image || "/p/1.webp");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (+f.mrp < +f.price) return notify("MRP must be at least the selling price.");
    run(async () => {
      await api({
        ...f,
        action: "product",
        id: p?.id,
        revision: p?.revision,
        price: +f.price,
        mrp: +f.mrp,
        stock: +f.stock,
        featured: !!f.featured,gallery:String(f.gallery||"").split("\n").map(v=>v.trim()).filter(Boolean),
        image,
      });
      await refresh();
      close();
      notify(p ? "Product updated" : "New product added");
    });
  }
  return (
    <form className="panel pad editor" onSubmit={submit}>
      <div className="sectionHead">
        <h2>{p ? "Edit product" : "Add a product"}</h2>
        <button type="button" aria-label="Close editor" onClick={close}>
          <X />
        </button>
      </div>
      <div className="formGrid">
        <label>
          Product name
          <input required name="name" minLength={2} maxLength={85} defaultValue={p?.name} />
        </label>
        <label>
          Category
          <select name="category" defaultValue={p?.category}>
            {categories.map(([c]) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Price (₹)
          <input
            type="number"
            name="price"
            min={1}
            max={1000000}
            required
            defaultValue={p?.price}
          />
        </label>
        <label>
          MRP (₹)
          <input type="number" name="mrp" min={1} max={1000000} required defaultValue={p?.mrp} />
        </label>
        <label>
          Stock
          <input
            type="number"
            name="stock"
            min={0}
            max={99999}
            required
            defaultValue={p?.stock ?? 10}
          />
        </label>
        <label className="check">
          <input type="checkbox" name="featured" defaultChecked={!!p?.featured} />
          Show in daily deals
        </label>
        <label className="span2">
          Description
          <textarea
            name="description"
            rows={3}
            required
            minLength={5}
            maxLength={800}
            defaultValue={p?.description}
          />
        </label>
        <label className="span2">
          Product image
          <input
            required
            value={image}
            onChange={(e) => setImage(e.target.value)}
            placeholder="Paste an HTTPS image URL or select below"
          />
        </label>
      </div>
      <div className="uploadRow">
        <label className="span2">Additional photos · up to 5 HTTPS URLs, one per line<textarea name="gallery" defaultValue={p?.gallery?.join("\n")}/></label>
        <img src={image} alt="Product preview" width="84" height="84" />
        <label>
          Upload product photo
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              run(async () => {
                if (file.size > 10000000) throw Error("Choose a photo below 10 MB.");
                const bitmap = await createImageBitmap(file);
                const canvas = document.createElement("canvas");
                const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
                canvas.width = Math.round(bitmap.width * scale);
                canvas.height = Math.round(bitmap.height * scale);
                canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                bitmap.close();
                const data = canvas.toDataURL("image/webp", 0.8).split(",")[1];
                if (data.length > 680000) throw Error("Choose a smaller image.");
                setImage((await api({ action: "photo", data })).url);
              });
            }}
          />
        </label>
      </div>
      <div className="gallery">
        {Array.from({ length: 32 }, (_, i) => "/p/" + (i + 1) + ".webp").map((url, i) => (
          <button
            type="button"
            aria-label={"Choose image " + (i + 1)}
            key={url}
            aria-pressed={url === image}
            onClick={() => setImage(url)}
          >
            <img src={url} alt="" />
          </button>
        ))}
      </div>
      <div className="actions">
        <button className="btn primary" disabled={busy}>
          Save product
        </button>
        <button type="button" className="btn" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
function Inventory() {
  const { products, notify, refresh, busy, run } = useShop();
  const [edit, setEdit] = useState<Product | null | undefined>(undefined);
  const [q, query] = useState("");
  const rows = products.filter((p) =>
    (p.name + " " + p.category).toLowerCase().includes(q.toLowerCase()),
  );
  if (edit !== undefined) return <Editor p={edit || undefined} close={() => setEdit(undefined)} />;
  function visibility(p: Product) {
    if (p.active && !confirm("Hide " + p.name + " from the store? You can restore it here."))
      return;
    run(async () => {
      await api({ action: "visibility", id: p.id, active: p.active ? 0 : 1 });
      await refresh();
      notify(p.active ? "Product hidden" : "Product restored");
    });
  }
  return (
    <>
      <div className="tools">
        <input
          className="control"
          aria-label="Search inventory"
          placeholder="Search inventory"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <button className="btn primary" onClick={() => setEdit(null)}>
          <Plus />
          Add product
        </button>
      </div>
      <div className="panel inventory">
        {!rows.length && <p className="pad">No matching products.</p>}
        {rows.map((p) => (
          <div key={p.id} className="inventoryRow">
            <img src={p.image} alt="" referrerPolicy="no-referrer" />
            <div>
              <b>{p.name}</b>
              <small>
                {p.category}
                {p.featured ? " · Deal" : ""}
                {p.active ? "" : " · Hidden"}
              </small>
            </div>
            <strong>{currency(p.price)}</strong>
            <span className={p.stock < 5 ? "red" : ""}>{p.stock} in stock</span>
            <button
              className="link"
              onClick={() => {
                setEdit(p);
                window.scrollTo(0, 0);
              }}
            >
              <Pencil size={15} />
              Edit
            </button>
            <button disabled={busy} onClick={() => visibility(p)}>
              {p.active ? "Hide" : "Restore"}
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
function Payments() {
  const { payments, run, notify, refresh, busy } = useShop();
  return (
    <section className="panel pad guide">
      <h2>Direct UPI payments</h2>
      <p>
        {payments
          ? "Receiving payments at " + payments
          : "Checkout is paused. Save a receiving UPI ID to accept orders."}
      </p>
      <form
        className="formGrid"
        onSubmit={(e) => {
          e.preventDefault();
          const value = new FormData(e.currentTarget).get("upi");
          run(async () => {
            await api({ action: "upi", value });
            await refresh();
            notify("Payment settings saved");
          });
        }}
      >
        <label className="span2">
          Receiving UPI ID
          <input name="upi" defaultValue={payments} placeholder="store@bank" maxLength={100} />
        </label>
        <button disabled={busy} className="btn primary">
          Save settings
        </button>
      </form>
      <p>
        Save an empty ID to disable UPI. Changes apply to new orders. Confirm the full amount and
        order number in your bank app before recording the 12-digit UPI reference under Orders.
        Never rely on screenshots.
      </p>
      <p>
        This is a college demo. UPI transfers move real money. Leave the ID blank to pause checkout.
      </p>
    </section>
  );
}
function Project() {
  const { run, busy } = useShop();
  return (
    <div className="panel pad guide">
      <h2>Flipkart demo college project</h2>
      {!import.meta.env.DEV && (
        <>
          <p>
            Get the React and TypeScript source, database schema, product images, tests and setup
            guide. This copy starts with a fresh sample catalogue and no private orders or
            credentials.
          </p>
          <button disabled={busy} onClick={() => run(downloadSource)} className="btn primary">
            <Download />
            Download source code
          </button>
        </>
      )}
      <h3>Run on your Mac</h3>
      <p>
        Install Node.js 24. Unzip the project, open its folder in VS Code and run these commands in
        Terminal.
      </p>
      <pre>
        npm ci{"\n"}npm run setup{"\n"}npm run dev
      </pre>
      <p>
        Open <code>http://localhost:5173</code>. Set LOCAL_ADMIN_PASSWORD in .dev.vars to use Admin
        locally. Keep the development server on your computer.
      </p>
      <h3>Demo walkthrough</h3>
      <p>
        Find a product, add it to your cart and review direct UPI checkout with
        fictional details. Open Admin, update the order status and check My orders. Edit the product
        stock to see how the catalogue changes.
      </p>
    </div>
  );
}
export function Admin() {
  const { arg, visible, lockAdmin } = useShop();
  const data = useOrders(true);
  const tabs = ["Products", "Orders", "Payments", "Store", "Project"];
  const tab = tabs.find((t) => t.toLowerCase() === arg) || tabs[0];
  const orders = data.orders?.filter(
    (o) => o.status !== "Returned" && o.status !== "Cancelled" && o.status !== "Awaiting payment",
  );
  return (
    <>
      <a className="back" href="#home">
        <ArrowLeft />
        Storefront
      </a>
      <div className="sectionHead">
        <h1>Admin panel</h1>
        <button className="btn" onClick={lockAdmin}>
          Lock panel
        </button>
      </div>
      <div className="metrics">
        <div>
          <small>Visible products</small>
          <strong>{visible.length}</strong>
        </div>
        <div>
          <small>Low stock (&lt;5)</small>
          <strong>{visible.filter((p) => p.stock < 5).length}</strong>
        </div>
        <div>
          <small>Active & delivered</small>
          <strong>{orders?.length ?? "—"}</strong>
        </div>
        <div>
          <small>Order value</small>
          <strong>{orders ? currency(orders.reduce((s, o) => s + o.total, 0)) : "—"}</strong>
        </div>
      </div>
      <div className="tabs">
        {tabs.map((t) => (
          <a
            key={t}
            href={"#admin/" + t.toLowerCase()}
            aria-current={tab === t ? "page" : undefined}
          >
            {t}
          </a>
        ))}
      </div>
      {tab==="Store"?<Marketing/>:tab === "Products" ? (
        <Inventory />
      ) : tab === "Orders" ? (
        <Orders manage data={data} />
      ) : tab === "Payments" ? (
        <Payments />
      ) : (
        <Project />
      )}
    </>
  );
}
