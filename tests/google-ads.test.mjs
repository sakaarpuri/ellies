import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const js = ts.transpileModule(fs.readFileSync("src/lib/google-ads.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const site = "https://elliesbotanics.com";
function browser(cache = new Map()) {
  const scripts = [];
  const ctx = {
    URL, exports: {}, window: {}, location: {}, document: {
      referrer: "", createElement: () => ({}), head: { appendChild: s => scripts.push(s.src) },
    },
    sessionStorage: {
      getItem: k => cache.get(k), setItem: (k,v) => cache.set(k,v), removeItem: k => cache.delete(k),
    },
  };
  vm.runInNewContext(js, ctx);
  return {
    scripts,
    go(path, allow = true, referrer = "") {
      ctx.location.href = site + path;
      ctx.document.referrer = referrer;
      ctx.exports.updateGoogleAds(allow);
    },
    commands: () => Array.from(ctx.window.dataLayer || [], args => JSON.parse(JSON.stringify([...args]))),
  };
}
const checkout = "/checkout/arohini";
const event = ["event", "conversion", { send_to: "AW-18534973763/m9B2CL2auMsdEMOClYZF" }];

test("Google ad arrival and client-side checkout use one tag and one conversion", () => {
  const b = browser();
  b.go("/products/arohini?gclid=test123&gad_source=1&utm_medium=cpc");
  assert.deepEqual(b.scripts, ["https://www.googletagmanager.com/gtag/js?id=AW-18534973763"]);
  assert.deepEqual(b.commands().map(a => a[0]), ["consent","js","config"]);
  assert.equal(b.commands()[2][1], "AW-18534973763");
  b.go(checkout);
  b.go(checkout);
  b.go(checkout, false);
  b.go(checkout);
  assert.deepEqual(b.commands().filter(a => a[0] === "event"), [event]);
  assert.equal(b.scripts.length, 1);
});

test("direct checkout honours consent, reload and a fresh product journey", () => {
  const cache = new Map();
  const a = browser(cache);
  a.go(checkout, false);
  assert.equal(a.scripts.length, 0);
  a.go(checkout);
  assert.deepEqual(a.commands().at(-1), event);
  const b = browser(cache);
  b.go(checkout);
  assert.equal(b.commands().length, 3);
  b.go("/products/arohini");
  b.go(checkout);
  assert.deepEqual(b.commands().at(-1), event);
});

test("sensitive routes, query parameters and receipt referrers stay excluded", () => {
  const b = browser();
  for (const path of ["/payment/success?token=test", "/#joint-comfort-check-in", "/consultation",
    "/checkout/arohini?email=private", "/?gclid=test&token=private"]) b.go(path);
  b.go(checkout, true, site + "/payment/success?token=private");
  assert.deepEqual(b.scripts, []);
});
