import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const js = ts.transpileModule(fs.readFileSync("src/lib/meta-pixel.ts", "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;
const domain = "https://elliesbotanics.com";
const products = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync("src/lib/products.ts", "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText, { exports: products });
const eventId = "EB0123456789abcdef01";
function harness(storage = new Map()) {
  const scripts = [], calls = [];
  const ctx = {
    URL, exports: {}, window: {}, location: new URL(domain + "/"),
    require: name => { assert.equal(name, "@/lib/products"); return products; },
    AbortSignal, navigator: {}, images: [], requests: [],
    Image: class { set src(url) { assert.equal(this.referrerPolicy, "no-referrer"); ctx.images.push(new URL(url)); } },
    fetch: async (url, init) => {
      assert.equal(init.referrerPolicy, "no-referrer");
      ctx.requests.push(url);
      return { ok: true, json: async () => ({ txnid: eventId, expires: Date.now() + 100000, proof: "1".repeat(64) }) };
    },
    sessionStorage: { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) },
    localStorage: { getItem: () => "allow" },
    document: { cookie: "", referrer: "", createElement: () => ({}),
      head: { appendChild: (s) => scripts.push(s) } },
  };
  vm.runInNewContext(js, ctx);
  function load() {
    ctx.window.fbq.callMethod = (...args) => calls.push(args);
    scripts[0].onload();
  }
  return { ...ctx, ...ctx.exports, scripts, calls, load };
}

test("Pixel excludes private routes, health anchors, unknown queries and referrers", () => {
  const { canMeasure } = harness();
  for (const path of ["/", "/about", "/products/arohini?fbclid=Abc-123_"]) {
    assert.ok(canMeasure(new URL(domain + path), "https://www.instagram.com/"));
  }
  for (const path of ["/consultation", "/#joint-comfort-check-in", "/?email=test",
    "/payment/success?token=secret", "/checkout/arohini", "/education", "/contact",
    "/products/arohini?fbclid=abc&token=secret", "/education/health-topic"]) {
    assert.equal(canMeasure(new URL(domain + path), ""), false);
  }
  assert.equal(canMeasure(new URL(domain), domain + "/payment/success?token=secret"), false);
  assert.equal(canMeasure(new URL("https://staging.example/"), ""), false);
});

test("Pixel waits for consent, sends one bare PageView per eligible navigation and stops on withdrawal", () => {
  const h = harness();
  h.updatePixel(false);
  assert.equal(h.scripts.length, 0);
  h.updatePixel(true);
  assert.equal(h.scripts.length, 1);
  assert.equal(h.window.fbq.disablePushState, true);
  assert.equal(h.window.fbq.queue[0][1], "autoConfig");
  assert.equal(h.window.fbq.queue[0][2], false);
  h.load();
  h.updatePixel(true);
  h.location.href = domain + "/products/arohini";
  h.updatePixel(true);
  h.location.href = domain + "/checkout/arohini";
  h.updatePixel(true);
  assert.deepEqual(h.calls.at(-1), ["consent", "revoke"]);
  h.location.href = domain + "/";
  h.updatePixel(false);
  const event = ["trackSingle", "1115870508169248", "PageView"];
  assert.deepEqual(h.calls.filter(([name]) => name !== "consent"), [event, event]);
  assert.equal(h.scripts.length, 1);
});

test("No event if checkout opens or consent changes before the SDK loads", () => {
  for (const revoke of [true, false]) {
    const h = harness();
    h.updatePixel(true);
    if (revoke) h.updatePixel(false);
    else h.location.href = domain + "/payment/success?token=test";
    h.load();
    assert.deepEqual(h.calls, [["consent", "revoke"]]);
  }
});

test("India default expires at midnight IST, honours decline, unknown location needs consent", () => {
  const { allowAdvertising } = harness();
  const start = Date.parse("2027-05-12T18:30:00Z");
  assert.equal(allowAdvertising(null, true, start - 1), true);
  assert.equal(allowAdvertising(null, true, start), false);
  assert.equal(allowAdvertising(null, false, start - 1), false);
  assert.equal(allowAdvertising("decline", true, start - 1), false);
  assert.equal(allowAdvertising("allow", false, start), true);
});

test("one product view and one checkout per reference, even on reload or a quantity change", async () => {
  const storage = new Map();
  const h = harness(storage);
  h.location.href = domain + "/products/arohini?utm_source=instagram&fbclid=abc";
  await Promise.all([h.measureShopping(true, 1), h.measureShopping(true, 1)]);
  await h.measureShopping(true, 3);
  assert.deepEqual(h.requests, ["/api/measurement/reference"]);
  h.location.href = domain + "/checkout/arohini";
  await h.measureShopping(true, 3);
  await h.measureShopping(true, 4);
  const fresh = harness(storage);
  fresh.location.href = h.location.href;
  await fresh.measureShopping(true, 1);
  assert.equal(fresh.images.length, 0);
  assert.equal(fresh.checkoutReference().txnid, eventId);
  assert.equal(h.images.length, 2);
  for (const [i, ev, value, quantity] of [[0,"ViewContent","270.00",1], [1,"InitiateCheckout","729.00",3]]) {
    const params = h.images[i].searchParams;
    assert.equal(params.get("id"), "1115870508169248");
    assert.equal(params.get("ev"), ev);
    assert.equal(params.get("eid"), eventId);
    assert.equal(params.get("cd[value]"), value);
    assert.equal(params.get("cd[currency]"), "INR");
    assert.equal(params.get("cd[num_items]"), String(quantity));
    assert.deepEqual(JSON.parse(params.get("cd[contents]")), [{ id: "arohini", quantity }]);
    assert.doesNotMatch(h.images[i].href, /utm_source|proof|11111111111111111/);
  }
  fresh.clearOrderReference();
  assert.equal(fresh.checkoutReference(), undefined);
});

test("no shopping signal on private routes, opt-out or withdrawal during reference issuance", async () => {
  const h = harness();
  for (const path of ["/consultation", "/payment/success?token=secret", "/education", "/products/arohini#private"]) {
    h.location.href = domain + path;
    await h.measureShopping(true, 1);
  }
  h.location.href = domain + "/checkout/arohini";
  await h.measureShopping(false, 1);
  h.navigator.globalPrivacyControl = true;
  await h.measureShopping(true, 1);
  assert.equal(h.requests.length, 0);
  h.navigator.globalPrivacyControl = false;
  const request = h.measureShopping(true, 1);
  await h.measureShopping(false, 1);
  await request;
  assert.equal(h.images.length, 0);
  assert.equal(h.checkoutReference(), undefined);
});

test("purchase image sends verified commerce data without receipt or contact details", () => {
  const h = harness();
  h.location.href = domain + "/payment/success?token=secret&txnid=" + eventId;
  const data = { value: 729, quantity: 3, productId: "arohini", eventId, email: "private@example.com" };
  h.document.cookie = "_fbp=fb.1.123.456; private=secret; _fbc=fb.1.123.ab-c";
  assert.ok(h.sendCommerceEvent("Purchase", data));
  assert.equal(h.images[0].origin, "https://www.facebook.com");
  assert.deepEqual(Object.fromEntries(h.images[0].searchParams), {
    id: "1115870508169248", ev: "Purchase", eid: eventId, dl: domain + "/payment/success",
    "cd[value]": "729.00", "cd[currency]": "INR", noscript: "1",
    "cd[content_type]": "product", "cd[content_ids]": '["arohini"]',
    "cd[contents]": '[{"id":"arohini","quantity":3}]', "cd[num_items]": "3",
    fbp: "fb.1.123.456", fbc: "fb.1.123.ab-c",
  });
  assert.equal(h.commercePixelUrl("https://preview.example", "Purchase", data, ""), null);
  for (const patch of [{ value: NaN }, { quantity: 0 }, { productId: "other" }, { eventId: "private" }])
    assert.equal(h.commercePixelUrl(domain, "Purchase", { ...data, ...patch }, ""), null);
  h.localStorage.getItem = () => "decline";
  assert.equal(h.sendCommerceEvent("Purchase", data), false);
});

test("a ready storefront Pixel uses trackSingle without a second image or a second init", async () => {
  const h = harness();
  h.location.href = domain + "/products/arohini";
  h.updatePixel(true);
  h.load();
  await h.measureShopping(true, 3);
  await h.measureShopping(true, 3);
  assert.equal(h.images.length, 0);
  assert.equal(h.scripts.length, 1);
  const calls = h.calls.filter(c => c[2] === "ViewContent");
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(0,3), ["trackSingle", "1115870508169248", "ViewContent"]);
  assert.equal(calls[0][3].value, 729);
  assert.equal(calls[0][3].contents[0].quantity, 3);
  assert.equal(calls[0][4].eventID, eventId);
});

