import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const js = ts.transpileModule(fs.readFileSync("src/lib/meta-pixel.ts", "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;
const domain = "https://elliesbotanics.com";
function harness() {
  const scripts = [], calls = [];
  const ctx = {
    URL, exports: {}, window: {}, location: { href: domain + "/" },
    localStorage: { getItem: () => "allow" },
    document: { referrer: "", createElement: () => ({}),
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

test("purchase image sends INR total and only supported Meta identifiers", () => {
  const { purchasePixelUrl } = harness();
  const url = new URL(purchasePixelUrl(domain, 729, "_fbp=fb.1.123.456; private=secret; _fbc=fb.1.123.ab-c"));
  assert.equal(url.origin, "https://www.facebook.com");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    id: "1115870508169248", ev: "Purchase", dl: domain + "/payment/success",
    "cd[value]": "729.00", "cd[currency]": "INR", noscript: "1",
    fbp: "fb.1.123.456", fbc: "fb.1.123.ab-c",
  });
  assert.doesNotMatch(purchasePixelUrl(domain, 270, "_fbp=private; _fbc=private"), /private/);
  assert.equal(purchasePixelUrl("https://preview.example", 729, ""), null);
  assert.equal(purchasePixelUrl(domain, NaN, ""), null);
});
