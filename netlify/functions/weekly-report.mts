import { pages } from "../../src/lib/report-pages";
import { getStore } from "@netlify/blobs";
import nodemailer from "nodemailer";

const day = 86400000;
const ist = 330 * 60000;
const date = (ms: number) => new Date(ms + ist).toISOString().slice(0, 10);
const sender = "support@elliesbotanics.com";
const sources = ["meta", "google", "other"];

function week(now: number) {
  const today = Math.floor((now + ist) / day) * day - ist;
  const monday = today - ((new Date(today + ist).getUTCDay() + 6) % 7) * day;
  return { start: monday - 7 * day, end: monday };
}

async function totals(start: number, end: number) {
  const traffic = getStore({ name: "storefront-counts", consistency: "strong" });
  const commerce = getStore({ name: "commerce-production", consistency: "strong" });
  const counts = [0, 0, 0];
  const first = await traffic.get("first", { type: "json" });
  const coverage = first?.since as number | undefined;
  for (let d = start; d < end; d += day) {
    await Promise.all(sources.map(async (source, i) => {
      const record = await traffic.get("visits/" + date(d) + "/" + source, { type: "json" });
      counts[i] += record?.count || 0;
    }));
  }
  const visits = counts.reduce((a, b) => a + b, 0);
  let orders = 0, matched = 0;
  const live = /^https:\/\/secure\.payu\.in(\/|$)/.test(process.env.PAYU_BASE_URL || "");
  if (live) {
    for await (const { blobs } of commerce.list({ prefix: "paid/", paginate: true })) {
      for (let i = 0; i < blobs.length; i += 12) {
        await Promise.all(blobs.slice(i, i + 12).map(async ({ key }) => {
          const marker = await commerce.get(key, { type: "json" });
          const at = Date.parse(marker?.paidAt);
          if (!Number.isFinite(at)) throw new Error("Invalid verification time");
          if (at < start || at >= end) return;
          const order = await commerce.get("orders/" + key.slice(5), { type: "json" });
          if (!order) throw new Error("Missing verified order");
          if (order.type !== "product") return;
          orders++;
          if (coverage && at >= coverage) matched++;
        }));
      }
    }
  }
  const available = coverage && coverage < end;
  const partial = available && coverage > start;
  const conversion = available && live && visits ? (100 * matched / visits).toFixed(2) + "%" : "—";
  const note = partial ? "Partial traffic coverage from " + new Date(coverage).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST. " + (matched ? matched + " paid orders fell within the tracking period." : "No paid orders fell within the tracking period.") : "";
  const range = [start, end - 1].map(ms => new Date(ms).toLocaleDateString("en-GB", {day:"numeric", month:"short", timeZone:"Asia/Kolkata"})).join(" – ") + " " + date(end - 1).slice(0,4);
  const text = [
    range + " (India time)",
    "Visits: " + (available ? visits : "unavailable"),
    "Verified paid orders: " + (live ? orders : "unavailable — check PayU environment"),
    "Order conversion: " + conversion,
    ...(available ? ["Facebook / Instagram " + counts[0] + " · Google " + counts[1] + " · Other or direct " + counts[2]] : []),
    note,
  ].join("\n");
  return { range, counts, visits, available, orders: live ? orders : null, conversion, note, text };
}

async function rankings(start: number, end: number) {
  const store = getStore({ name: "storefront-counts", consistency: "strong" });
  const first = await store.get("first-views", { type: "json" });
  const note = first?.since > start && first.since < end ?
    "Page counts start on " + new Date(first.since).toLocaleString("en-IN", {timeZone:"Asia/Kolkata"}) + " IST." : "";
  const groups = await Promise.all(["views", "google-entry"].map(async group => {
    const rows = pages.map(p => ({ ...p, count: 0 }));
    for (let d = start; d < end; d += day) {
      const prefix = group + "/" + date(d) + "/";
      for await (const { blobs } of store.list({ prefix, paginate: true })) {
        await Promise.all(blobs.map(async ({key}) => {
          const row = rows.find(p => prefix + p.id === key);
          if (row) row.count += (await store.get(key, {type:"json"}))?.count || 0;
        }));
      }
    }
    return rows.filter(r => r.count).sort((a,b) => b.count - a.count).slice(0,5);
  }));
  return { groups, note };
}

type Week = Awaited<ReturnType<typeof totals>>;
const fmt = (n: number | null) => n === null ? "—" : n.toLocaleString("en-US");
const table = (body: string) => '<table width="100%" cellpadding="0" cellspacing="0" style="font:14px/1.5 Arial,sans-serif;color:#203e36">' + body + '</table>';
const heading = (title: string) => `<h2 style="font:normal 23px Georgia,serif;margin:24px 0 10px;color:#164a3e">${title}</h2>`;
const small = (value: string) => value ? `<p style="font:13px/1.55 Arial;color:#52635c;margin:10px 0">${value}</p>` : "";
function row(label: string, value: string, extra = "") {
  return `<tr><td style="border-bottom:1px solid #e3e7df;padding:9px 0">${label}</td><td align="right" style="border-bottom:1px solid #e3e7df;padding:9px 0"><b>${value}</b></td>${extra ? '<td align="right" style="padding-left:12px;border-bottom:1px solid #e3e7df">'+extra+'</td>' : ""}</tr>`;
}

function render(w: Week, prev: Week, rank: Awaited<ReturnType<typeof rankings>>) {
  const names = ["Facebook / Instagram", "Google", "Other or direct"];
  const colors = ["#b87748", "#267363", "#829589"];
  const order = [0,1,2].sort((a,b) => w.counts[b]-w.counts[a]);
  const sourcesHtml = w.available && w.visits ? order.map(i => {
    const share = (100*w.counts[i]/w.visits).toFixed(1);
    return table(row(names[i],fmt(w.counts[i]),share+"%")) +
      `<div style="background:#edf0ea;height:7px"><div style="width:${share}%;background:${colors[i]};height:7px;font-size:1px">&nbsp;</div></div>`;
  }).join("") + small("Google and social traffic can include both ads and unpaid visits.") : small(w.available ? "No visits recorded." : "Traffic unavailable.");
  const titles = ["Most visited pages", "Google landing pages"];
  const missing = "Page counts were unavailable for this period.";
  const lists = rank.groups.map((rows,i) => rows.length ? heading(titles[i]) +
    table(row("Page", i ? "Google visits" : "Views") + rows.map(r => row(r.label,fmt(r.count))).join("")) +
    small(i ? "The first page opened on a visit from Google." : "One visit can include several page views.") : i ? "" : heading(titles[i])+small(missing)).join("");
  const method = "A new tab or 30 minutes of inactivity starts a new estimated visit. Conversion is verified paid product orders divided by visits during tracking. Failed payments, consultations and Instagram profile visits are excluded.";
  const text = ["Ellie’s Botanics · Weekly website report", w.text, ...rank.groups.map((rows,i) => rows.length ? titles[i]+"\n"+rows.map(r=>r.label+" · "+fmt(r.count)).join("\n") : i ? "" : missing), rank.note, "Previous week", prev.text, "Sources include paid and organic visits.", method].join("\n\n");
  const html = `<div style="max-width:600px;margin:auto;background:#fff;color:#203e36;font:15px/1.5 Arial,sans-serif">
    <div style="padding:22px;background:#16483d;color:white">
    <div style="font-size:12px;letter-spacing:2px;color:#f2dfb7">ELLIE’S BOTANICS</div>
    <h1 style="font:normal 28px Georgia,serif;margin:9px 0">Weekly website report</h1>${w.range} · India time</div>
    <div style="background:#f6f3e9;padding:18px 6px">${table('<tr>'+[["Visits",fmt(w.available ? w.visits : null)],["Paid orders",fmt(w.orders)],["Conversion",w.conversion]].map(([label,value])=>`<td width="33%" align="center"><b style="font-size:23px">${value}</b><br>${label}</td>`).join("")+'</tr>')}</div>
    <div style="padding:0 18px 12px">${small(w.note)}${heading("Where visits came from")}${sourcesHtml}
    ${lists}${small(rank.note)}
    ${heading("Previous week")}${prev.range}
    ${small(prev.note ? "Traffic covers only part of this week, so the visit totals aren’t directly comparable. " + prev.note : "")}
    ${table(row("Visits",fmt(prev.available ? prev.visits : null))+row("Paid orders",fmt(prev.orders))+row("Conversion",prev.conversion))}
    ${small(prev.available ? order.map(i=>names[i]+" "+fmt(prev.counts[i])).join(" · ") : "")}
    ${small(method)}</div></div>`;
  return { text, html };
}

export default async function report() {
  const recipient = process.env.WEEKLY_REPORT_TO || "";
  const copy = process.env.WEEKLY_REPORT_CC?.trim();
  const cc = copy && copy.toLowerCase() !== recipient.toLowerCase() ? copy : undefined;
  const pass = process.env.SMTP_PASSWORD;
  const address = /^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/;
  if (!pass || !address.test(recipient) || (cc && !address.test(cc)))
    throw new Error("Weekly delivery configuration unavailable");
  const { start, end } = week(Date.now());
  const store = getStore({ name: "storefront-counts", consistency: "strong" });
  const key = "reports/" + date(start);
  const previous = await store.getWithMetadata(key, { type: "json" });
  if (previous?.data.sent || previous?.data.until > Date.now()) return;
  // An SMTP provider may accept just one recipient. Retry only the missing address.
  const delivered = new Set<string>(previous?.data.delivered ?? []);
  const pending = (cc ? [recipient, cc] : [recipient]).filter(a => !delivered.has(a.toLowerCase()));
  const claim = await store.setJSON(key, { delivered: [...delivered], until: Date.now() + 300000 },
    previous ? { onlyIfMatch: previous.etag } : { onlyIfNew: true });
  if (!claim.modified) return;
  const [current, previousWeek, rank] = await Promise.all([
    totals(start, end), totals(start - 7 * day, start),
    rankings(start, end).catch(() => {
      console.error("Page totals unavailable");
      return { groups: [[], []], note: "" };
    }),
  ]);
  const { text, html } = render(current, previousWeek, rank);
  const mail = nodemailer.createTransport({
    host: "smtpout.secureserver.net", port: 465, secure: true,
    auth: { user: sender, pass }, connectionTimeout: 6000, greetingTimeout: 6000,
    socketTimeout: 10000, disableFileAccess: true, disableUrlAccess: true,
  });
  try {
    const result = await mail.sendMail({
      from: { name: "Ellie’s Botanics", address: sender }, to: recipient, cc,
      envelope: { from: sender, to: pending },
      subject: "Ellies Botanics weekly website report | " + date(start) + " to " + date(end - 1),
      messageId: "<weekly-" + date(start) + "@elliesbotanics.com>", text, html,
    });
    for (const accepted of result.accepted) delivered.add(String(accepted).toLowerCase());
    if (!pending.every(a => delivered.has(a.toLowerCase()))) {
      await store.setJSON(key, { delivered: [...delivered], until: 0 });
      throw new Error("Weekly report delivery incomplete");
    }
    await store.setJSON(key, { sent: true, sentAt: new Date().toISOString(), text });
    console.log("Weekly report accepted for " + date(start));
  } finally { mail.close(); }
}

// One delivery each Monday. The later runs retry only if delivery failed.
export const config = { schedule: "0 6,7,8 * * 1" };
