import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function run(path, globals) {
  const js = ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    fileName: "test.ts",
  }).outputText;
  const ctx = { exports: {}, URL, Response, URLSearchParams, AbortSignal, ...globals };
  ctx.require = name => name.endsWith("report-pages") ? run("src/lib/report-pages.ts", {}) : name.endsWith("/shopping") ? run("src/lib/shopping.ts", {}) : globals.require(name);
  vm.runInNewContext(js, ctx);
  return ctx.exports;
}

test("new tab, navigation, 30-minute break and no referral identifiers", async () => {
  let now = 1800000000000;
  const calls = [];
  const h = run("src/lib/visits.ts", {
    Date: { now: () => now }, document: { referrer: "https://www.instagram.com/" },
    location: new URL("https://elliesbotanics.com/?fbclid=testcode"),
    fetch: async (url, options) => {
      calls.push([url, options]);
      return Response.json({ india: true });
    },
  });
  assert.equal(await h.visit(), true);
  now += 29 * 60000;
  await h.visit();
  assert.equal(calls.length, 1);
  now += 30 * 60000;
  await h.visit();
  assert.equal(calls.length, 2);
  assert.equal(calls[0][1].headers["X-Page"], "home");

  assert.equal(calls[0][1].headers["X-Visit"], "meta");
  assert.equal(calls[0][1].credentials, "omit");
  assert.equal(calls[0][1].referrerPolicy, "no-referrer");
  assert.doesNotMatch(JSON.stringify(calls), /testcode/);
});

function data() {
  const records = new Map();
  const getStore = () => ({
    get: async k => records.get(k),
    getWithMetadata: async k => records.has(k) ? { data: records.get(k), etag: "1" } : null,
    setJSON: async (k, v, opts) => {
      if (opts?.onlyIfNew && records.has(k)) return { modified: false };
      records.set(k, v);
      return { modified: true };
    },
    async *list({prefix}) {
      yield { blobs: [...records.keys()].filter(k => k.startsWith(prefix)).map(key => ({key})) };
    },
  });
  return { getStore, records };
}

test("India notice defaults, cross-site rejection, no customer data retained", async () => {
  const { getStore, records } = data();
  const at = Date.parse("2026-12-11T08:00:00Z");
  const f = run("netlify/functions/storefront.mts", {
    require: () => ({ getStore }), Date: class extends Date { static now() { return at; } },
  }).default;
  const request = new Request("https://elliesbotanics.com/.netlify/functions/storefront", {
    method: "POST", headers: { "Sec-Fetch-Site": "same-origin", "X-Visit": "meta" },
  });
  const india = { geo: { country: { code: "IN" } } };
  assert.equal((await (await f(request, india)).json()).india, true);
  assert.equal((await (await f(request, {})).json()).india, false);
  request.headers.set("Sec-Fetch-Site", "cross-site");
  assert.equal((await f(request, india)).status, 403);
  assert.equal(records.get("visits/2026-12-11/meta").count, 2);
  assert.equal(records.size, 2);
  request.headers.set("Sec-Fetch-Site", "same-origin");
  request.headers.set("X-Visit", "google");
  request.headers.set("X-Page", "products-arohini");
  await f(request, india);
  request.headers.delete("X-Visit");
  await f(request, india);
  assert.equal(records.get("views/2026-12-11/products-arohini").count, 2);
  assert.equal(records.get("google-entry/2026-12-11/products-arohini").count, 1);
  request.headers.set("X-Page", "private?secret");
  await f(request, india);
  assert.doesNotMatch([...records.keys()].join(), /secret/);
});

test("weekly report uses IST, payment verification and a single send across retries", async () => {
  const { getStore, records } = data();
  const emails = [];
  const mock = { createTransport: () => ({
    sendMail: async msg => { emails.push(msg); return { accepted: msg.envelope.to }; },
    close() {},
  }) };
  const f = run("netlify/functions/weekly-report.mts", {
    require: name => name === "nodemailer" ? mock : { getStore },
    process: { env: { WEEKLY_REPORT_TO: "owner@example.org", WEEKLY_REPORT_CC: "copy@example.org", SMTP_PASSWORD: "mock", PAYU_BASE_URL: "https://secure.payu.in/_payment" } },
    Date: class extends Date { static now() { return Date.parse("2026-12-14T06:00:00Z"); } },
  }).default;
  records.set("first", { since: Date.parse("2026-12-11T08:00:00Z") });
  records.set("visits/2026-12-11/meta", { count: 20 });
  records.set("visits/2026-12-12/other", { count: 30 });
  for (const [id, type, paidAt] of [
    ["a","product","2026-12-13T18:29:59Z"], ["b","consultation","2026-12-12T10:00:00Z"],
    ["c","product","2026-12-13T18:30:00Z"], ["d","product","2026-12-09T11:10:10Z"]
  ]) {
    records.set("paid/" + id, { paidAt });
    records.set("orders/" + id, { type, name: "private customer" });
  }
  records.set("orders/unpaid", { type: "product" });
  records.set("views/2026-12-12/home", { count: 12 });
  records.set("views/2026-12-12/products-arohini", { count: 33 });
  records.set("google-entry/2026-12-12/home", { count: 3 });
  await f(); await f();
  assert.match(emails[0].html, /Most visited pages.*Arohini product.*33.*Home.*12.*Google landing pages.*Home/s);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].to, "owner@example.org");
  assert.equal(emails[0].cc, "copy@example.org");
  assert.deepEqual([...emails[0].envelope.to], ["owner@example.org", "copy@example.org"]);
  const { text, subject } = emails[0];
  assert.match(subject, /2026-12-07 to 2026-12-13/);
  assert.match(text, /Visits: 50\nVerified paid orders: 2\nOrder conversion: 2.00%/);
  assert.match(text, /Partial traffic/);
  assert.doesNotMatch(text, /private customer/);
});

test("weekly CC retries only the recipient that the mail server did not accept", async () => {
  const { getStore } = data();
  const attempts = [];
  const mock = { createTransport: () => ({
    sendMail: async msg => {
      attempts.push([...msg.envelope.to]);
      return { accepted: [msg.envelope.to[0]] };
    },
    close() {},
  }) };
  const report = run("netlify/functions/weekly-report.mts", {
    require: name => name === "nodemailer" ? mock : { getStore },
    process: { env: { WEEKLY_REPORT_TO: "owner@example.org", WEEKLY_REPORT_CC: "copy@example.org", SMTP_PASSWORD: "mock" } },
  }).default;
  await assert.rejects(report(), /incomplete/);
  await report();
  await report();
  assert.deepEqual(attempts, [["owner@example.org", "copy@example.org"], ["copy@example.org"]]);
});

test("shopping snapshots merge across reloads, exclude arbitrary data and reject payment flags", async () => {
  const { getStore, records } = data();
  const at = Date.parse("2026-12-13T10:00:00Z");
  const handler = run("netlify/functions/storefront.mts", {
    require: () => ({ getStore }), Date: class extends Date { static now() { return at; } },
  }).default;
  const code = "b".repeat(32);
  const visit = {code, channel:"google", landing:"home", day:"2026-12-13", email:"private@example.com"};
  const post = (flags, site="same-origin") => handler(new Request("https://elliesbotanics.com/.netlify/functions/storefront", {
    method:"POST", headers:{"Sec-Fetch-Site":site, "X-Shopping":JSON.stringify({...visit,flags})},
  }),{});
  assert.equal((await post(["product","buy","checkout"])).status,204);
  await post(["product","visible"]); await post(["product"]);
  assert.equal((await post(["product","paid"])).status,400);
  assert.equal((await post(["product"],"cross-site")).status,403);
  const rows = records.get("shopping/2026-12-13/b");
  assert.equal(Object.keys(rows).length,1);
  assert.deepEqual([...rows[code].flags].sort(),["buy","checkout","product","visible"]);
  assert.doesNotMatch(JSON.stringify(rows),/private|paid|email/);
});

test("weekly shopping report separates direct visits, retries, failures and unknown outcomes", async () => {
  const { getStore, records } = data();
  const emails = [];
  const mock = {createTransport:()=>({sendMail:async msg=>{ emails.push(msg); return {accepted:msg.envelope.to}; },close(){}})};
  const f = run("netlify/functions/weekly-report.mts", {
    require: name => name==="nodemailer"?mock:{getStore},
    process:{env:{WEEKLY_REPORT_TO:"owner@example.org", SMTP_PASSWORD:"mock",PAYU_BASE_URL:"https://secure.payu.in/_payment"}},
    Date:class extends Date { static now(){return Date.parse("2026-12-14T06:00:00Z");} },
  }).default;
  const day = "2026-12-13";
  records.set("first-shopping",{since:Date.parse("2026-12-12T10:15:00Z")});
  const b = (c,flags)=>({code:c.repeat(32),channel:"google",landing:"home",day,flags});
  const product = ["product","visible"];
  const toCart = [...product,"buy","fromBuy","checkout"];
  const submit = ["started","contact","address","details","pay","submitted","redirect"];
  const one = b("1",[...toCart,...submit,"invalidEmail","sticky"]);
  const two = b("2",["checkout",...submit]);
  const three = b("3",[...toCart,...submit]);
  const rows = [one,two,three,b("4",product),b("5",[...toCart,"started","invalidPhone"])];
  records.set("shopping/"+day+"/1",Object.fromEntries(rows.map(r=>[r.code,r])));
  function attempt(i,visit,result) {
    const txn = "EB"+i.repeat(18);
    records.set("shopping-links/"+day+"/"+txn,visit);
    if (result==="paid") {
      records.set("paid/"+txn,{paidAt:day+"T09:00:00Z"});
      records.set("orders/"+txn,{type:"product",name:"private shopper"});
    }
    if (result==="failed") records.set("failed/"+txn,{failedAt:day+"T09:00:00Z"});
  }
  attempt("1",one,"failed"); attempt("2",one,"paid"); attempt("3",two,"failed"); attempt("4",three,"pending");
  await f(); await f();
  assert.equal(emails.length,1);
  const {text,html}=emails[0];
  assert.match(text,/Viewed Arohini · 4 · Lost before next step 0/);
  assert.match(text,/Opened checkout · 4 · Lost before next step 0/);
  assert.match(text,/Contact details valid · 3/);
  assert.match(text,/1 reached checkout without a recorded Buy click/);
  assert.match(text,/Verified paid · 1\nOnly confirmed failures · 1\nNo final result yet · 1/);
  assert.match(text,/Google · 4 \/ 4 \/ 1/);
  assert.match(text,/Mobile number · 1/);
  assert.match(html,/Arohini shopping journey.*Partial week.*Google by first page/s);
  assert.doesNotMatch(text+html,/private shopper|111111111111|EB2222/);
});

test("temporary analytics expire without removing paid markers or aggregate reports", async () => {
  const {getStore,records} = data();
  const expire = run("netlify/functions/expire-shopping.mts", {
    require:()=>({getStore:()=>({...getStore(),delete:async k=>records.delete(k)})}),
    Date:class extends Date {static now(){return Date.parse("2026-12-28T10:00:00Z");}},
  }).default;
  const keep = ["paid/EB"+"a".repeat(18),"reports/2026-12-07","shopping/2026-12-27/1","views/2026-12-01/home"];
  for (const key of [...keep,"shopping/2026-12-14/b","shopping-links/2026-12-13/EB"+"a".repeat(18)]) records.set(key,{});
  await expire();
  assert.deepEqual([...records.keys()],keep);
});

test("shopping visit flags survive navigation and reload, expire, and respect privacy signals", async () => {
  const map = new Map(), sent = [];
  let now=Date.parse("2026-12-14T10:00:00Z"), id=0;
  const location = new URL("https://elliesbotanics.com/?gclid=privateCode");
  const env = {location, document:{referrer:""}, navigator:{}, crypto:{randomUUID:()=>String(++id).repeat(32)},
    Date:class extends Date {static now(){return now;}},
    sessionStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},
    fetch:async (_,opts)=>{if(opts.headers["X-Shopping"]) sent.push(opts.headers["X-Shopping"]);return Response.json({india:true});}};
  const visits = run("src/lib/visits.ts",env);
  await visits.visit();
  location.href="https://elliesbotanics.com/products/arohini";
  const browser=()=>run("src/lib/shop-browser.ts",{...env,require:name=>name.endsWith("visits")?visits:{localStorageChoice:()=>null}});
  const api=browser();
  api.track("visible"); api.track("visible"); api.track("buy");
  location.href="https://elliesbotanics.com/checkout/arohini";
  const checkout=browser();
  const data=checkout.track();
  assert.equal(data.landing,"home");
  assert.equal(data.channel,"google");
  assert.ok(data.flags.includes("fromBuy"));
  assert.equal(sent.length,3);
  assert.doesNotMatch(sent.join(),/privateCode|gclid/);
  location.href="https://elliesbotanics.com/payment/success?token=privateReceipt";
  const returned=browser();
  assert.equal(returned.track(),undefined);
  location.href="https://elliesbotanics.com/checkout/arohini";
  assert.equal(returned.track("pay").code,data.code);
  assert.doesNotMatch(sent.join(),/privateReceipt/);
  assert.doesNotMatch(fs.readFileSync("src/components/MetaConsent.tsx","utf8"),/payment\/success.*resetBasket/);
  now+=1800001;
  assert.notEqual(checkout.track().code,data.code);
  env.navigator.globalPrivacyControl=true;
  assert.equal(checkout.track(),undefined);
  assert.equal(map.has("ellies.shop.v1"),false);
});
