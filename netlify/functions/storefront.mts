import { cleanBasket, type Basket } from "../../src/lib/shopping";
import { pages } from "../../src/lib/report-pages";
import { getStore } from "@netlify/blobs";

type Context = { geo?: { country?: { code?: string } } };
const cutoff = Date.parse("2027-05-13T00:00:00+05:30");
const sources = new Set(["meta", "google", "other"]);

// Count only coarse totals, never URLs, ad identifiers or visitor records.
async function count(group: string, id: string, now: number) {
  const store = getStore({ name: "storefront-counts", consistency: "strong" });
  const day = new Date(now + 330 * 60000).toISOString().slice(0, 10);
  const key = group + "/" + day + "/" + id;
  for (let attempt = 0; attempt < 6; attempt++) {
    const last = await store.getWithMetadata(key, { type: "json" });
    const value = { count: (last?.data.count ?? 0) + 1, since: last?.data.since ?? now };
    const result = await store.setJSON(key, value,
      last ? { onlyIfMatch: last.etag } : { onlyIfNew: true });
    if (result.modified) {
      if (!last) await store.setJSON(group === "visits" ? "first" : "first-" + group, { since: now }, { onlyIfNew: true });
      return;
    }
  }
  throw new Error("Visit counter busy");
}

// Keep short-lived checkout flags separate from aggregate traffic and orders.
// A conditional union prevents duplicates on reload and out-of-order delivery.
async function shopping(raw: string, now: number) {
  if (raw.length > 640) return false;
  const b = cleanBasket(JSON.parse(raw), now);
  if (!b) return false;
  const store = getStore({name: "storefront-counts", consistency: "strong"});
  const key = "shopping/" + b.day + "/" + b.code[0];
  for (let n = 0; n < 6; n++) {
    const prior = await store.getWithMetadata(key, {type:"json"});
    const rows: Record<string, Basket> = prior?.data ?? {};
    const prev = rows[b.code];
    if (prev && b.flags.every(f => prev.flags.includes(f))) return true;
    rows[b.code] = prev ? {...prev, flags:[...new Set([...prev.flags, ...b.flags])]} : b;
    const result = await store.setJSON(key, rows, prior ? {onlyIfMatch:prior.etag} : {onlyIfNew:true});
    if (result.modified) {
      if (!prior) await store.setJSON("first-shopping", {since:now}, {onlyIfNew:true});
      return true;
    }
  }
  return false;
}

export default async function storefront(req: Request, ctx: Context) {
  if (req.method !== "POST" || req.headers.get("sec-fetch-site") !== "same-origin" ||
      !["elliesbotanics.com", "www.elliesbotanics.com"].includes(new URL(req.url).hostname))
    return new Response(null, { status: 403 });
  const now = Date.now();
  const source = req.headers.get("x-visit") || "";
  const india = ctx.geo?.country?.code === "IN" && now < cutoff;
  if (!/bot|spider|crawler|preview|headless/i.test(req.headers.get("user-agent") || "")) {
    const snapshot = req.headers.get("x-shopping");
    if (snapshot) {
      try { return new Response(null, {status: await shopping(snapshot, now) ? 204 : 400}); }
      catch { return new Response(null, {status: 503}); }
    }
    const page = req.headers.get("x-page");
    const tasks = [];
    if (sources.has(source)) tasks.push(count("visits", source, now));
    if (page && pages.some(p => p.id === page)) {
      tasks.push(count("views", page, now));
      if (source === "google") tasks.push(count("google-entry", page, now));
    }
    try { await Promise.all(tasks); }
    catch { console.error("Visit counter unavailable"); }
  }
  return Response.json({ india }, { headers: { "Cache-Control": "private, no-store" } });
}
