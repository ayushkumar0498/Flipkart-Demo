// Guest UPI route tests on SQLite, no bank connection.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { rolldown } from "rolldown";

const database = new DatabaseSync(":memory:");
database.exec(readFileSync("drizzle/0000_store.sql", "utf8"));
database.exec(readFileSync("drizzle/0001_privacy.sql", "utf8"));
database.exec(readFileSync("drizzle/0002_gallery.sql","utf8"));
class Statement {
  constructor(query, values = []) {
    this.query = query;
    this.values = values;
  }
  bind(...values) {
    return new Statement(this.query, values);
  }
  first() {
    return database.prepare(this.query).get(...this.values) ?? null;
  }
  all() {
    return { results: database.prepare(this.query).all(...this.values) };
  }
  run() {
    return { meta: database.prepare(this.query).run(...this.values) };
  }
}
globalThis.testEnv = {
  ADMIN_EMAIL: "owner@example.test",
  DB: {
    prepare: (query) => new Statement(query),
    batch(commands) {
      database.exec("BEGIN");
      try {
        const results = commands.map((c) => c.run());
        database.exec("COMMIT");
        return results;
      } catch (e) {
        database.exec("ROLLBACK");
        throw e;
      }
    },
  },
};
async function buildRoute(development, input = "app/api/store/route.ts") {
  const bundle = await rolldown({
    input,
    platform: "node",
    transform: { define: { "import.meta.env.DEV": String(development) } },
    plugins: [
      {
        name: "test-bindings",
        resolveId: (id) => (id === "cloudflare:workers" ? "\0testEnv" : null),
        load: (id) => (id === "\0testEnv" ? "export const env=globalThis.testEnv" : null),
      },
    ],
  });
  const code = (await bundle.generate({ format: "esm" })).output[0].code;
  await bundle.close();
  return import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
}
const { GET, POST } = await buildRoute(false);
const adminPassword = randomUUID();
async function request(user, body = null, query = "", grant = user === "owner" ? ownerGrant : "") {
  if (
    body?.action === "signup" &&
    body.code === undefined &&
    body.email.includes("@") &&
    body.password.length >= 6
  ) {
    await request(null, { action: "sendCode", email: body.email, purpose: "signup" });
    body = { ...body, code: otp };
  }
  const headers = { "X-Guest-Id": (user==="buyer"?"a":"b").repeat(64), "X-SwiftKart": "shop", "Content-Type": "application/json" };
  if (grant) headers["X-Store-Access"] = grant;
  if (cookies.has(user)) headers.cookie = cookies.get(user);
  if (user === "owner" || user === "platform") {
    headers["oai-authenticated-user-email"] = user + "@example.test";
    headers["oai-authenticated-user-id"] = user;
  }
  const req = new Request("https://example.test/api/store" + query, {
    headers,
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  const res = await (body ? POST : GET)(req);
  const cookie = res.headers.get("Set-Cookie");
  if (user && cookie) cookies.set(user, cookie.split(";")[0]);
  return { status: res.status, data: await res.json(), cookie };
}
const shop = async (user = "buyer") => (await request(user)).data;
const create = (changes = {}) => ({
  action: "checkout",
  attempt: randomUUID(),
  fromCart: true,
  address: {
    name: "Test Student",
    line: "Demo Hall, Block 7",
    city: "Patna",
    state: "Bihar",
    phone: "9000000000",
    pin: "800001",
  },
  items: [{ id: 2, price: 1499, qty: 2 }],
  method: "online",receiver:"demo@bank",
  coupon: "SWIFT10",
  ...changes,
});
const cookies=new Map();let ownerGrant="";
const send=async(user,body,expected=200)=>{const r=await request(user,body);assert.equal(r.status,expected,JSON.stringify(r.data).slice(0,180));return r.data};
test("Owner protection and disabled checkout",async()=>{
 assert.equal((await shop()).products.length,32);
 await send("buyer",{action:"protect",password:adminPassword},403);
 await send("buyer",{action:"upi",value:"demo@bank"},403);
 await send("buyer",create(),400);
 ownerGrant=(await send("owner",{action:"protect",password:adminPassword})).token;
 await send("owner",{action:"upi",value:"demo@bank"});
 assert.equal((await shop()).payments,"demo@bank");
});
test("Guest baskets, wishlist, address book and order privacy",async()=>{
 await send("buyer",{action:"cart",id:2,value:2});
 assert.equal((await shop()).cart[2],2);
 assert.equal((await shop("second")).cart[2],undefined);
 await send("buyer",{action:"later",id:2});
 assert.deepEqual((await shop()).saved,[2]);
 await send("buyer",{action:"addresses",list:[create().address]});
 assert.equal((await shop()).addresses.length,1);
 assert.equal((await shop("second")).addresses.length,0);
 assert.equal((await request("buyer",null,"?orders=all")).status,403)
});
test("Server rejects COD, altered prices, duplicate lines, excess stock and changed payee",async()=>{
 for(const b of [{method:"cod"},{receiver:"other@bank"},{items:[...create().items,...create().items]},{items:[{id:2,qty:12,price:1499}]},{items:[{id:2,price:1,qty:1}]}])assert.ok((await request("buyer",create(b))).status>=400);
});
test("Order retries, payment reference, owner verification, delivery and return",async()=>{
 const b=create(),order=(await send("buyer",b)).order,id=order.id;
 assert.equal(order.total,2699);assert.equal(order.status,"Awaiting payment");
 assert.equal((await send("buyer",b)).order.id,id);
 assert.equal((await request("second",null,"?orders=mine")).data.length,0);
 const ref="123456789012";
 await send("second",{action:"reference",id,ref},404);
 await send("buyer",{action:"reference",id,ref});
 await send("buyer",{action:"paid",id,ref},403);
 assert.equal((await request("buyer",null,"?orders=mine")).data[0].status,"Awaiting payment");
 await send("owner",{action:"paid",id,ref});
 for(const status of ["Packed","Shipped","Out for delivery","Delivered"])await send("owner",{action:"status",id,status});
 await send("buyer",{action:"review",id:2,note:"Works",stars:4,image:""});
 assert.equal((await shop()).reviews.length,1);
 await send("buyer",{action:"status",id,status:"Return requested"});
 await send("owner",{action:"status",id,status:"Returned"});
});
test("Prevent repeat bank reference and restore stock after owner cancellation",async()=>{
 const before=(await shop()).products[1].stock;
 const id=(await send("buyer",create())).order.id;
 await send("owner",{action:"paid",id,ref:"123456789012"},400);
 await send("owner",{action:"status",status:"Cancelled",id});
 assert.equal((await shop()).products[1].stock,before);
});
test("Admin controls coupon, banner and departments",async()=>{
 const body={action:"marketing",headline:"Summer",subtitle:"Blue collection",code:"BLUE10",hidden:["Fashion"]};
 await send("buyer",body,403);await send("owner",body);assert.equal((await shop()).prefs.code,body.code);
 await send("buyer",create(),400);
 await send("buyer",create({coupon:"BLUE10"}));
 await send("owner",{action:"lock"});await send("owner",{action:"upi",value:""},403)
});
