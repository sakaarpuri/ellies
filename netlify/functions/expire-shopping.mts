import { getStore } from "@netlify/blobs";
import { indiaDay } from "../../src/lib/shopping";

// Delete only the transient shopping snapshots and links. Never touch orders,
// aggregate counters, payment evidence or sent reports. Catch up after a missed run.
export default async function expireShopping() {
  const cutoff = indiaDay(Date.now() - 14 * 86400000);
  for (const [name, prefix] of [["storefront-counts","shopping/"],["commerce-production","shopping-links/"]]) {
    const store = getStore({name, consistency:"strong"});
    for await (const {blobs} of store.list({prefix, paginate:true})) {
      const keys = blobs.map(b => b.key).filter(k => {
        const suffix = k.slice(prefix.length);
        return k.startsWith(prefix) && /^\d{4}-\d{2}-\d{2}\/(?:[a-f0-9]|EB[a-f0-9]{18})$/.test(suffix)
          && suffix.slice(0,10) <= cutoff;
      });
      for (let i = 0; i < keys.length; i += 12) {
        await Promise.all(keys.slice(i,i+12).map(k => store.delete(k)));
      }
    }
  }
}
export const config = {schedule:"30 5 * * *"};
