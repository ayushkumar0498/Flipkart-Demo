import {env} from "cloudflare:workers";
import {z} from "zod";
import {ShopError} from "./payments";
import {defaults,categories,type Order} from "../../shop";
const query=(q:string,...v:any[])=>env.DB.prepare(q).bind(...v);
export async function config(){
 const r=await query("SELECT value FROM settings WHERE name='marketing'").first<{value:string}>();
 return r?JSON.parse(r.value):defaults
}
export async function extras(uid:string,admin:boolean){
 const prefs=await config();
 const reviews=await query("SELECT value FROM settings WHERE name LIKE 'review:%' ORDER BY rowid DESC LIMIT 500").all<{value:string}>();
 const saved=uid?await query("SELECT value FROM settings WHERE name=?","addresses:"+uid).first<{value:string}>():null;
 const people=admin?await query("SELECT json_extract(address,'$.name') display_name,json_extract(address,'$.phone') email,max(created) created FROM orders GROUP BY uid ORDER BY created DESC LIMIT 200").all():null;
 const purchases=await query("SELECT items FROM orders WHERE payment IS NOT NULL AND status IN ('Confirmed','Packed','Shipped','Out for delivery','Delivered') ORDER BY created DESC LIMIT 300").all<{items:string}>();
 const sold:Record<number,number>={},pairs:Record<number,Record<number,number>>={};
 for(const row of purchases.results){const lines=JSON.parse(row.items);for(const a of lines){sold[a.id]=(sold[a.id]||0)+a.qty;const together=pairs[a.id]||={};for(const b of lines)if(a.id!==b.id)together[b.id]=(together[b.id]||0)+1}}
 return {sold,pairs,prefs,people:people?.results||[],reviews:reviews.results.map(x=>JSON.parse(x.value)),addresses:saved?JSON.parse(saved.value):[],emailReady:!!(env.RESEND_API_KEY&&env.EMAIL_FROM),testKey:""}
}
export async function manage(b:any,admin:boolean,uid:string){
 if(b.action==="marketing"){
 if(!admin)throw new ShopError("Owner only",403);
 const prefs=z.object({code:z.string().regex(/^[A-Z0-9]{3,18}$/),headline:z.string().trim().min(2).max(32),subtitle:z.string().trim().min(2).max(65),hidden:z.array(z.string().refine(v=>categories.some(c=>c[0]===v))).max(9)}).parse(b);
 await query("INSERT OR REPLACE INTO settings VALUES('marketing',?)",JSON.stringify(prefs)).run();return true
 }
 if(!uid)return false;
 if(b.action==="later"){
 const id=z.number().int().positive().parse(b.id);
 await query("UPDATE baskets SET saved=1,qty=0 WHERE uid=? AND product=?",uid,id).run();return true
 }
 if(b.action==="review"){
 const data=z.object({id:z.number().int().positive(),stars:z.number().int().min(1).max(5),note:z.string().trim().min(3).max(500),image:z.string().regex(/^https:\/\/[^\s]+$/).max(500).or(z.literal(""))}).parse(b);
 const delivered=await query("SELECT 1 FROM orders,json_each(orders.items) j WHERE uid=? AND status='Delivered' AND json_extract(j.value,'$.id')=? LIMIT 1",uid,data.id).first();
 if(!delivered)throw new ShopError("Reviews open after delivery.");
 await query("INSERT OR REPLACE INTO settings VALUES(?,?)","review:"+uid+":"+data.id,JSON.stringify(data)).run();return true
 }
 return false
}
