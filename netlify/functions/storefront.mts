import { getStore } from "@netlify/blobs";

type Context = { geo?: { country?: { code?: string } } };
const cutoff = Date.parse("2027-05-13T00:00:00+05:30");
const sources = new Set(["meta", "google", "other"]);

// Count only coarse totals, never URLs, ad identifiers or visitor records.
async function count(source: string, now: number) {
  const store = getStore({ name: "storefront-counts", consistency: "strong" });
  const day = new Date(now + 330 * 60000).toISOString().slice(0, 10);
  const key = "visits/" + day + "/" + source;
  for (let attempt = 0; attempt < 6; attempt++) {
    const last = await store.getWithMetadata(key, { type: "json" });
    const value = { count: (last?.data.count ?? 0) + 1, since: last?.data.since ?? now };
    const result = await store.setJSON(key, value,
      last ? { onlyIfMatch: last.etag } : { onlyIfNew: true });
    if (result.modified) {
      if (!last) await store.setJSON("first", { since: now }, { onlyIfNew: true });
      return;
    }
  }
  throw new Error("Visit counter busy");
}

export default async function storefront(req: Request, ctx: Context) {
  if (req.method !== "POST" || req.headers.get("sec-fetch-site") !== "same-origin" ||
      !["elliesbotanics.com", "www.elliesbotanics.com"].includes(new URL(req.url).hostname))
    return new Response(null, { status: 403 });
  const now = Date.now();
  const source = req.headers.get("x-visit") || "";
  const india = ctx.geo?.country?.code === "IN" && now < cutoff;
  if (sources.has(source) && !/bot|spider|crawler|preview|headless/i.test(req.headers.get("user-agent") || "")) {
    try { await count(source, now); }
    catch { console.error("Visit counter unavailable"); }
  }
  return Response.json({ india }, { headers: { "Cache-Control": "private, no-store" } });
}
