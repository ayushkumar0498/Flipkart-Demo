"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Heart,
  PackageOpen,
  ShoppingCart,
  Star,
  Truck,
  Zap,
  ShieldCheck,
  SearchX,
} from "lucide-react";
import { categories, offers, currency, percent, type Product } from "./shop";
import {Info,Gallery,Reviews,read,remember} from "./plus";
import { useShop, go } from "./state";
export function matches(p: Product, q: string) {
  const terms = (p.name + " " + p.category + " " + p.description).toLowerCase();
  return q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every(word=>terms.includes(word)||word.length>=4&&terms.split(/\s+/).some(t=>{
 let prev=Array.from({length:word.length+1},(_,i)=>i);
 for(const c of t){const row=[prev[0]+1];for(let j=1;j<=word.length;j++)row.push(Math.min(row[j-1]+1,prev[j]+1,prev[j-1]+Number(c!==word[j-1])));prev=row}return prev[word.length]<=1
 }));
}
export function CategoryStrip() {const {prefs}=useShop();
  return (
    <div className="catWrap">
      <div className="categories wrap">
        {categories.filter(([x])=>!prefs.hidden.includes(x)).map(([label, img]) => (
          <a key={label} href={"#category/" + encodeURIComponent(label)}>
            <img src={"/p/" + img + ".webp"} alt="" />
            {label}
          </a>
        ))}
      </div>
    </div>
  );
}
export function CategoryDirectory() {const {prefs}=useShop();
  const { visible } = useShop();
  return (
    <>
      <a className="back" href="#home">
        <ArrowLeft />
        Home
      </a>
      <div className="directoryHeading">
        <h1>Shop by category</h1>
        <a className="link" href="#all">
          All products
        </a>
      </div>
      <div className="directory">
        {categories.filter(([x])=>!prefs.hidden.includes(x)).map(([label, image]) => {
          const items = visible.filter((p) => p.category === label);
          return (
            <a key={label} href={"#category/" + encodeURIComponent(label)}>
              <div className="dirImage">
                <img src={"/p/" + image + ".webp"} alt="" />
              </div>
              <div className="dirName">
                <div>
                  <h3>{label}</h3>
                  <small>
                    {items.length} {items.length === 1 ? "product" : "products"}
                  </small>
                </div>
                <ChevronRight />
              </div>
            </a>
          );
        })}
      </div>
    </>
  );
}

function Banner() {
  const [slide, setSlide] = useState(0);
  const touch = useRef(0);
  const {prefs}=useShop();
 useEffect(()=>{if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;const t=setInterval(()=>setSlide(i=>(i+1)%offers.length),7500);return()=>clearInterval(t)},[]);
 const offer = slide?offers[slide]:{...offers[0],title:prefs.headline,subtitle:prefs.subtitle};
  const advance = (n: number) => setSlide((slide + n + offers.length) % offers.length);
  return (
    <section
      className={"banner slide" + slide}
      aria-label="Featured offers"
      aria-roledescription="carousel"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const diff = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(diff) > 55) advance(diff < 0 ? 1 : -1);
      }}
    >
      <a key={slide} href={"#sale/" + slide} className="bannerLink">
        {slide === 0 ? (
          <img
            className="heroPic"
            src="/sale.webp"
            alt="Blue headphones, a phone and an orange smartwatch"
          />
        ) : (
          <div className="collage">
            {(slide === 1 ? [17, 3, 8] : [9, 10, 25]).map((n) => (
              <img key={n} src={"/p/" + n + ".webp"} alt="" />
            ))}
          </div>
        )}
        <div className="copy">
          <div className="kicker">
            <Zap size={17} fill="currentColor" />
            {offer.tag}
          </div>
          <h1>{offer.title}</h1>
          <p>{offer.subtitle}</p>
          <span className="btn primary">{offer.label}</span>
        </div>
      </a>
      <button aria-label="Previous offer" className="prev" onClick={() => advance(-1)}>
        <ChevronLeft />
      </button>
      <button aria-label="Next offer" className="next" onClick={() => advance(1)}>
        <ChevronRight />
      </button>
      <div className="dots">
        {offers.map((o, i) => (
          <button
            key={i}
            aria-label={o.title}
            aria-pressed={slide === i}
            onClick={() => setSlide(i)}
          />
        ))}
      </div>
    </section>
  );
}
function Countdown() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => {
      const t = 86399 - ((Math.floor(Date.now() / 1000) + 19800) % 86400);
      setTime(
        [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60]
          .map((v) => String(v).padStart(2, "0"))
          .join(" : "),
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="timer" title="Daily deals refresh at midnight IST">
      <Clock3 size={17} />
      {time}
    </span>
  );
}
function Wish({ product: p }: { product: Product }) {
  const { saved, save, busy } = useShop(),
    active = saved.includes(p.id);
  return (
    <button
      disabled={busy}
      className={"wish" + (active ? " selected" : "")}
      aria-label={(active ? "Remove from wishlist: " : "Save to wishlist: ") + p.name}
      aria-pressed={active}
      onClick={() => save(p)}
    >
      <Heart fill={active ? "currentColor" : "none"} />
    </button>
  );
}
function Stars({ product: p }: { product: Product }) {
  return p.votes ? (
    <div className="rating">
      <span>
        {p.stars.toFixed(1)} <Star size={12} fill="currentColor" />
      </span>{" "}
      ({p.votes.toLocaleString("en-IN")})
    </div>
  ) : (
    <div className="rating">New arrival</div>
  );
}
export function Price({ p }: { p: Pick<Product, "price" | "mrp"> }) {
  return (
    <div className="price">
      <strong>{currency(p.price)}</strong>
      {p.mrp > p.price && <del>{currency(p.mrp)}</del>}
    </div>
  );
}
function Card({ p }: { p: Product }) {
  const { change, cart, busy } = useShop();
  return (
    <article className="card">
      <a href={"#product/" + p.id}>
        <div className="pic">
          <img
            src={p.image}
            alt={p.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(e) => (e.currentTarget.src = "/favicon.svg")}
          />
        </div>
        <h3>{p.name}</h3>
        <Stars product={p} />
        <Price p={p} />
      </a>
      {!p.stock ? (
        <span className="discount sold">Sold out</span>
      ) : (
        percent(p) > 0 && <span className="discount">{percent(p)}% off</span>
      )}
      <Wish product={p} />
      {!!p.stock && (
        <button
          className="quick"
          aria-label={cart[p.id] ? "View cart" : "Add to cart: " + p.name}
          title={cart[p.id] ? "View cart" : "Add to cart"}
          disabled={busy}
          onClick={() => (cart[p.id] ? go("cart") : change(p, 1))}
        >
          {cart[p.id] ? <Check /> : <ShoppingCart />}
        </button>
      )}
    </article>
  );
}
export function Grid({ list, row = false }: { list: Product[]; row?: boolean }) {
  return (
    <div className={row ? "products row" : "products"}>
      {list.map((p) => (
        <Card p={p} key={p.id} />
      ))}
    </div>
  );
}
function Shelf({
  list,
  title,
  to,
  deal = false,
}: {
  list: Product[];
  title: string;
  to: string;
  deal?: boolean;
}) {
  if (!list.length) return null;
  return (
    <section className="shelf">
      <div className="sectionHead">
        <h2>
          {deal && <Zap className="flash" fill="currentColor" />}
          {title}
        </h2>
        {deal && <Countdown />}
        <a href={"#" + to} className="link">
          View all
        </a>
      </div>
      <Grid list={list.slice(0, 6)} row />
    </section>
  );
}
export function Home() {
  const { visible } = useShop();
  const {sold}=useShop();const recent=read("recent").map((id:number)=>visible.find(x=>x.id===id)).filter(Boolean) as Product[];
 const featured = visible.filter((p) => p.featured && p.stock);
  return (
    <>
      <Banner />
      <Shelf list={featured} title="Deals of the Day" to="deals" deal />
      <Shelf
        list={visible.filter(p=>p.stock&&!recent.includes(p)).sort((a,b)=>Number(b.category===recent[0]?.category)-Number(a.category===recent[0]?.category)||b.stars-a.stars)}
        title="Top picks for you"
        to="all"
      />
      <Shelf list={visible.filter(p=>sold[p.id]).sort((a,b)=>sold[b.id]-sold[a.id])} title="Best sellers" to="all"/>
      <Shelf list={recent} title="Recently viewed" to="all"/>
      <div className="promos">
        {offers.slice(1).map((o, i) => (
          <a className={"slide" + (i + 1)} key={o.title} href={"#sale/" + (i + 1)}>
            <div>
              <small>{o.tag}</small>
              <h2>{o.title}</h2>
              <span className="link">{o.label}</span>
            </div>
            <img src={"/p/" + (i === 0 ? 8 : 9) + ".webp"} alt="" />
          </a>
        ))}
      </div>
      <Shelf
        list={visible
          .filter((p) => p.category === "Electronics")
          .slice()
          .reverse()}
        title="Best of electronics"
        to="category/Electronics"
      />
    </>
  );
}
export function Empty({ title, info = "" }: { title: string; info?: string }) {
  return (
    <div className="panel empty">
      <PackageOpen size={54} />
      <h2>{title}</h2>
      {info && <p>{info}</p>}
      <a className="btn primary" href="#all">
        Explore products
      </a>
    </div>
  );
}
export function Browse() {
  const { page, arg, visible, saved } = useShop();
  const [rating,rate]=useState(0),[discount,off]=useState(0),[brand,brandSet]=useState(""),[color,col]=useState(""),[minimum,min]=useState(0),[maximum,max]=useState(0);
 const reset=()=>{rate(0);off(0);brandSet("");col("");min(0);max(0);setCat("");setBudget("");setStock(false)};
 const [sort, setSort] = useState("Featured"),
    [category, setCat] = useState(""),
    [budget, setBudget] = useState(""),
    [stock, setStock] = useState(false);
  const offer = offers[+arg];
  const title =
    page === "wishlist"
      ? "My wishlist"
      : page === "category"
        ? arg
        : page === "deals"
          ? "Deals of the Day"
          : page === "sale"
            ? offer?.title
            : page === "search"
              ? "Results for “" + arg + "”"
              : "All products";
  const pool = visible.filter((p) =>
    page === "wishlist"
      ? saved.includes(p.id)
      : page === "category"
        ? p.category === arg
        : page === "search"
          ? matches(p, arg)
          : page === "deals"
            ? p.featured && p.stock
            : page === "sale"
              ? offer?.categories.includes(p.category)
              : true,
  );
  const list = pool.filter(
    (p) =>
      (!category || p.category === category) &&
      p.stars>=rating&&percent(p)>=discount&&(!brand||p.name.split(" ")[0]===brand)&&(!color||p.description.toLowerCase().includes(color))&&p.price>=minimum&&(!maximum||p.price<=maximum)&&(!budget || p.price <= +budget) &&
      (!stock || p.stock > 0),
  );
  if (sort !== "Featured")
    list.sort((a, b) =>
      sort === "low"
        ? a.price - b.price
        : sort === "high"
          ? b.price - a.price
          : sort === "discount"
            ? percent(b) - percent(a)
            : b.stars - a.stars,
    );
  const choices = [...new Set(pool.map((p) => p.category))];
  if (page === "wishlist" && !pool.length)
    return (
      <Empty title="Your wishlist is empty" info="Tap the heart on a product to save it here." />
    );
  return (
    <>
      <a className="back" href={page === "category" ? "#categories" : "#home"}>
        <ArrowLeft /> {page === "category" ? "All categories" : "Home"}
      </a>
      <div className="sectionHead">
        <h1>{title}</h1>
        <small>
          {list.length} item{list.length !== 1 ? "s" : ""}
        </small>
      </div>
      <details className="panel pad plus refine"><summary>More filters · Brand, colour, price, rating & discount</summary><div className="tools">
 <select aria-label="Brand" value={brand} onChange={e=>brandSet(e.target.value)}><option value="">All brands</option>{Array.from(new Set(pool.map(p=>p.name.split(" ")[0]))).sort().map(x=><option key={x}>{x}</option>)}</select>
 <select aria-label="Colour" value={color} onChange={e=>col(e.target.value)}><option value="">All colours</option>{["black","white","blue","red","green","brown","silver","lavender","teal","pink","ivory"].filter(c=>pool.some(p=>p.description.toLowerCase().includes(c))).map(x=><option key={x}>{x}</option>)}</select>
 <select aria-label="Rating" value={rating} onChange={e=>rate(+e.target.value)}><option value="0">Any rating</option>{[4,4.5,4.7].map(x=><option value={x} key={x}>{x} ★ & above</option>)}</select>
 <select aria-label="Discount" value={discount} onChange={e=>off(+e.target.value)}><option value="0">All discounts</option>{[10,25,50,60].map(x=><option value={x} key={x}>{x}% or more</option>)}</select>
 <label>Min {currency(minimum)}<input type="range" min="0" max="100000" step="100" value={minimum} onChange={e=>min(+e.target.value)}/></label>
 <label>Max {maximum?currency(maximum):"Any"}<input type="range" min="100" max="100000" step="100" value={maximum||100000} onChange={e=>max(+e.target.value)}/></label><button className="link" onClick={reset}>Reset</button></div></details>
 <div className="filters">
        {choices.length > 1 && (
          <select aria-label="Category" value={category} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
        <select aria-label="Price limit" value={budget} onChange={(e) => setBudget(e.target.value)}>
          <option value="">Any price</option>
          {[500, 1000, 2000, 5000, 15000, 30000].map((n) => (
            <option key={n} value={n}>
              Up to {currency(n)}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={stock} onChange={(e) => setStock(e.target.checked)} />
          In stock
        </label>
        <select aria-label="Sort products" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option>Featured</option>
          <option value="low">Price low to high</option>
          <option value="high">Price high to low</option>
          <option value="discount">Biggest discount</option>
          <option value="rating">Top rated</option>
        </select>
      </div>
      {list.length ? (
        <Grid list={list} />
      ) : (
        <div className="empty panel">
          <SearchX size={45} />
          <h2>No matching products</h2>
          <p>Try a different search or a higher price limit.</p>
          {pool.length ? (
            <button
              className="btn primary"
              onClick={() => {
                reset();
                setCat("");
                setBudget("");
              }}
            >
              Clear filters
            </button>
          ) : (
            <a className="btn primary" href="#all">
              Shop all
            </a>
          )}
        </div>
      )}
    </>
  );
}
export function Details() {
  const { pairs,visible, arg, cart, change, busy } = useShop();
  const p = visible.find((x) => x.id === +arg);
  useEffect(()=>{if(p)remember("recent",p.id)},[p?.id]);if (!p) return <Empty title="This product is unavailable" />;
  return (
    <>
      <a className="back" href={"#category/" + encodeURIComponent(p.category)}>
        <ArrowLeft />
        {p.category}
      </a>
      <div className="panel details">
        <div className="detailPic">
          <Gallery p={p}/>
          <Wish product={p} />
        </div>
        <div>
          <small>{p.category}</small>
          <h1>{p.name}</h1>
          <Stars product={p} />
          <div className="priceLine">
            <Price p={p} />
            {percent(p) > 0 && <strong className="green">{percent(p)}% off</strong>}
          </div>
          <p className={p.stock ? "green" : "red"}>
            {p.stock ? p.stock + " in stock" : "Out of stock"}
          </p>
          <ul>
            {p.description.split(" · ").map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
          <Info p={p}/><div className="perks">
            <span>
              <Truck />
              Free delivery
            </span>
            <span>
              <ShieldCheck />
              Direct UPI
            </span>
          </div>
          <div className="actions">
            <button
              className="btn yellow"
              disabled={busy || !p.stock}
              onClick={() => (cart[p.id] ? go("cart") : change(p, 1, true))}
            >
              <ShoppingCart />
              {cart[p.id] ? "Go to cart" : "Add to cart"}
            </button>
            <button
              className="btn primary"
              disabled={busy || !p.stock}
              onClick={() => go("checkout/" + p.id)}
            >
              <Zap fill="currentColor" />
              Buy now
            </button>
          </div>
        </div>
      </div>
      <Reviews p={p}/>
      <Shelf list={visible.filter(x=>pairs[p.id]?.[x.id]).sort((a,b)=>pairs[p.id][b.id]-pairs[p.id][a.id])} title="Frequently bought together" to="all"/>
      <Shelf
        list={visible.filter((v) => v.category === p.category && v.id !== p.id)}
        title="More like this"
        to={"category/" + encodeURIComponent(p.category)}
      />
    </>
  );
}
