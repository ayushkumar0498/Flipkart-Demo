"use client";
import {useState,useEffect} from "react";
import {api,useShop,go} from "./state";
import {currency,categories,options,type Product,type Address,type Order} from "./shop";
export function read(k:string,d:any=[]){try{return JSON.parse(localStorage.getItem("plus:"+k)||"null")??d}catch{return d}}
export function write(k:string,v:any){localStorage.setItem("plus:"+k,JSON.stringify(v))}
export function remember(k:string,x:any){write(k,[x,...read(k).filter((v:any)=>v!==x)].slice(0,8))}
export const variant=(p:Product)=>read("choice"+p.id,options(p)[0])
export function Choices({p}:{p:Product}){
 const [v,set]=useState(variant(p));
 return options(p).length>1?<label className="plus">Option <select value={v} onChange={e=>{write("choice"+p.id,e.target.value);set(e.target.value)}}>{options(p).map(x=><option key={x}>{x}</option>)}</select></label>:null
}
export function Gallery({p}:{p:Product}){
 const [zoom,z]=useState(0),[i,set]=useState(0)
 const photos=[p.image,...(p.gallery||[])];
 return <><button type="button" className="zoomBox" aria-label="Toggle zoom" onClick={()=>z(zoom?0:1)} onMouseMove={e=>{const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--origin',100*(e.clientX-r.left)/r.width+'% '+100*(e.clientY-r.top)/r.height+'%')}}><img src={photos[i]} alt={p.name} style={{transform:zoom?'scale(2.1)':'none'}} referrerPolicy="no-referrer"/></button><div className="thumbs">{photos.map((url,n)=><button key={n} onClick={()=>{z(0);set(n)}} aria-pressed={n===i}><img src={url} alt={'View '+(n+1)} referrerPolicy="no-referrer"/></button>)}<button className="link" onClick={()=>z(zoom?0:1)}>{zoom?'Reset zoom':'Zoom in'}</button></div></>
}
export function Info({p}:{p:Product}){
 const [pin,set]=useState(""),[date,show]=useState(""),[months,m]=useState(6);
 const {prefs,visible}=useShop()
 const [ids,update]=useState<number[]>(read('compare'));
 const other=visible.filter(x=>ids.includes(x.id))
 return <div className="plus"><Choices p={p}/>
 <div className="tools"><input aria-label="Delivery PIN code" placeholder="6-digit PIN code" inputMode="numeric" maxLength={6} value={pin} onChange={e=>{set(e.target.value);show("")}}/><button className="link" onClick={()=>show(/^[1-9]\d{5}$/.test(pin)?"Demo delivery by "+new Date(Date.now()+(pin.startsWith('8')?4:7)*86400000).toLocaleDateString("en-IN",{day:"numeric",month:"long"}):"Enter a valid six-digit PIN")}>Check delivery</button></div>{date&&<p role="status">{date}</p>}
 <p>Independent demo store · {["Electronics","Mobiles","Appliances"].includes(p.category)?"1-year demo warranty":"Returns after delivery"}</p>
 <details><summary>Offers & EMI</summary><p>Use {prefs.code} for 10% off up to ₹500. No bank offers currently available.</p><select aria-label="EMI duration" value={months} onChange={e=>m(+e.target.value)}>{[3,6,9,12].map(x=><option key={x} value={x}>{x} months</option>)}</select> {currency(Math.ceil(p.price/months))}/month at 0% (example)</details>
 <button className="link" onClick={()=>{const next=ids.includes(p.id)?ids.filter(x=>x!==p.id):[p.id,...ids].slice(0,3);write('compare',next);update(next)}}>{ids.includes(p.id)?"Remove from comparison":"+ Compare product"}</button>
 {other.length>0&&<div className="compare">{other.map(x=><a href={'#product/'+x.id} key={x.id}><b>{x.name}</b><br/>{currency(x.price)} · {x.stars} ★<br/>{x.description.split(" · ").slice(0,3).join(" · ")}</a>)}</div>}</div>
}
export function Reviews({p}:{p:Product}){
 const {reviews,run,refresh,notify,signedIn}=useShop()
 const list=reviews.filter(x=>x.id===p.id)
 return <section className="panel pad plus"><h2>Customer reviews</h2><p>{p.stars} ★ from {p.votes.toLocaleString("en-IN")} sample ratings · {list.length} verified reviews</p>
 {!!list.length&&[5,4,3,2,1].map(x=><div key={x}>{x} ★ <meter max={list.length} value={list.filter(r=>r.stars===x).length}/> {list.filter(r=>r.stars===x).length}</div>)}
 {list.map((x,i)=><p key={i}><b>{x.stars} ★ · Verified buyer</b> {x.note}{x.image&&<img width="100" src={x.image} referrerPolicy="no-referrer" alt="Customer photo"/>}</p>)}
 {signedIn?<details><summary>Write a review after delivery</summary><form className="tools" onSubmit={e=>{e.preventDefault();const f=e.currentTarget,d=new FormData(f);run(async()=>{await api({action:"review",id:p.id,note:d.get("note"),stars:Number(d.get("stars")),image:d.get("image")});await refresh();f.reset();notify("Review saved")})}}><select name="stars">{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} ★</option>)}</select><input required minLength={3} maxLength={500} name="note" placeholder="Your experience"/><input name="image" type="url" placeholder="Photo URL (optional)"/><button className="link">Save review</button></form></details>:<a href={'#login/product/'+p.id} className="link">Review a delivered item</a>}</section>
}
export function Book({choose,current}:{choose?:(a:Address)=>void,current?:Partial<Address>}){
 const {addresses,run,refresh,notify,signedIn}=useShop()
 const save=(list:any[])=>run(async()=>{await api({action:"addresses",list});await refresh();notify("Address book updated")})
 if(!signedIn)return null
 return <div className="plus"><b>Saved addresses</b>{addresses.map((x,i)=><div className="tools" key={i}><button type="button" onClick={()=>choose?.(x)} disabled={!choose}>{x.name} · {x.line}, {x.city} {x.pin}</button><button className="link" type="button" onClick={()=>save(addresses.filter((_,j)=>j!==i))}>Remove</button></div>)}{current?<button className="link" type="button" onClick={()=>save([current,...addresses.filter(x=>x.line!==current.line||x.pin!==current.pin)])}>Save current address</button>:<p>Add addresses at checkout.</p>}</div>
}
export function Marketing(){
 const {prefs,people,run,refresh,notify,testKey}=useShop()
 return <section className="panel pad plus"><h2>Promotions</h2><form className="plusForm" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);run(async()=>{await api({action:"marketing",...Object.fromEntries(d),hidden:d.getAll("hidden")});await refresh();notify("Store updated")})}}>
 <label>Coupon · 10% off up to ₹500<input required name="code" pattern="[A-Z0-9]{3,18}" defaultValue={prefs.code}/></label>
 <label>Tech banner<input required name="headline" maxLength={32} defaultValue={prefs.headline}/></label><label>Subtitle<input required name="subtitle" maxLength={65} defaultValue={prefs.subtitle}/></label>
 <b>Hide departments</b><div className="tools">{categories.map(([x])=><label key={x}><input type="checkbox" name="hidden" value={x} defaultChecked={prefs.hidden.includes(x)}/> {x}</label>)}</div><button className="btn primary">Save changes</button></form>
 <h2>Customers ({people.length})</h2>{people.map((x,i)=><p key={i}>{x.display_name} · {x.email} · {new Date(x.created).toLocaleDateString("en-IN")}</p>)}</section>
}
export function Invoice({o}:{o:Order}){
 return <button className="link" onClick={()=>{
 const w=window.open("","_blank");if(!w){alert("Allow pop-ups to print the invoice.");return}
 w.document.title="Flipkart demo "+o.id;
 const add=(tag:string,s:string)=>{const el=w.document.createElement(tag);el.textContent=s;w.document.body.appendChild(el)};
 w.document.body.style.cssText='font:16px/1.6 system-ui;margin:8%;color:#10264b';
 add("h1","Flipkart · Unofficial demo invoice");add("h3",o.id+" · "+new Date(o.created).toLocaleDateString("en-IN"));add("p",Object.values(o.address).join(", "));for(const x of o.items)add("p",x.name+" × "+x.qty+" — "+currency(x.qty*x.price));add("hr","");add("p","Discount −"+currency(o.discount)+" · Free delivery");add("h2","Total "+currency(o.total));add("p",o.status+" · "+("Direct UPI"));w.print()
 }}>Print / Save PDF</button>
}
