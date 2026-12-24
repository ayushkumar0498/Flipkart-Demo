export const categories = [
  ["Mobiles", 13],
  ["Fashion", 17],
  ["Electronics", 7],
  ["Appliances", 18],
  ["Home", 9],
  ["Beauty", 19],
  ["Grocery", 24],
  ["Sports", 23],
  ["Toys & More", 21],
  ["Travel", 22],
] as const;
export type Product = {
  gallery?:string[]; id: number;
  name: string;
  category: string;
  description: string;
  image: string;
  price: number;
  mrp: number;
  stock: number;
  stars: number;
  votes: number;
  featured: number;
  active: number;
  revision: number;
};
export type Line = Pick<Product, "id" | "name" | "price" | "mrp" | "image"> & { variant?:string; qty: number };
export type Address = {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
};
export type Order = {
  id: string;
  created: number;
  items: Line[];
  address: Address;
  total: number;
  discount: number;
  status: string;
  signature?:string; method: "online";
  payment: string | null;
  gateway: string | null;
  fromCart: number;
};
export type Session = {
 sold:Record<number,number>;pairs:Record<number,Record<number,number>>;prefs:typeof defaults; people:any[]; reviews:any[]; addresses:Address[]; emailReady:boolean; testKey:string; platform:boolean;
  products: Product[];
  cart: Record<number, number>;
  saved: number[];
  admin: boolean;
  email: string;
  registered: boolean;
  panelMode: "none" | "setup" | "unlock" | "configure";
  name: string;
  payments: string;
  demo: boolean;
  signedIn: boolean;
};
export const currency = (n: number) => "₹" + n.toLocaleString("en-IN");
export const percent = (p: Pick<Product, "price" | "mrp">) =>
  Math.round(100 * (1 - p.price / p.mrp));
export const stages = ["Confirmed", "Packed", "Shipped", "Out for delivery", "Delivered"];
export function totals(lines: Line[], coupon: boolean) {
  const subtotal = lines.reduce((n, p) => n + p.price * p.qty, 0);
  const mrp = lines.reduce((n, p) => n + p.mrp * p.qty, 0);
  const discount = coupon ? Math.min(500, Math.floor(subtotal / 10)) : 0;
  return { mrp, subtotal, discount, total: subtotal - discount };
}
export const offers = [
  {
    title: "Big Tech Sale",
    tag: "LIMITED TIME OFFER",
    subtitle: "Up to 70% off on top gadgets",
    label: "Shop now",
    categories: ["Mobiles", "Electronics"],
  },
  {
    title: "Style Refresh",
    tag: "FASHION PICKS",
    subtitle: "Sneakers, layers and accessories",
    label: "Shop fashion",
    categories: ["Fashion"],
  },
  {
    title: "Home Upgrades",
    tag: "HOME & LIVING",
    subtitle: "Furniture and kitchen essentials",
    label: "Shop home",
    categories: ["Home", "Appliances"],
  },
];
export const defaults={code:"SWIFT10",headline:"Big Tech Sale",subtitle:"Up to 70% off on top gadgets",hidden:[] as string[]};
export const start: Session = { sold:{},pairs:{},prefs:defaults,people:[],reviews:[],addresses:[],emailReady:false,testKey:"",platform:false,
  products: [],
  cart: {},
  saved: [],
  admin: false,
  email: "",
  registered: false,
  panelMode: "none",
  name: "",
  payments: "",
  demo: false,
  signedIn: false,
};
export function options(p:Product){
 if(p.category==="Mobiles") return [p.description.split(" · ").filter(x=>/RAM|storage/i.test(x)).join(" / ")||"Standard","12 GB RAM / 512 GB storage"];
 if(p.category==="Fashion")return /tops|shoe|sneaker/i.test(p.name)?["UK 8","UK 9","UK 10"]: /shirt|hoodie|jacket|tee|dress/i.test(p.name)?["S","M","L","XL"]:["Standard"];
 return ["Standard"]
}
