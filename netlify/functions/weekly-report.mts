import type { Basket, Step } from "../../src/lib/shopping";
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

type Journey = Basket & { attempts: number; successes: number; failures: number };
type ReportPart = {html:string; text:string};
function unavailable(reason:string): ReportPart {
  return {html:heading("Arohini shopping journey")+small(reason), text:"Arohini shopping journey\n"+reason};
}

async function shoppingReport(start:number, end:number): Promise<ReportPart> {
  const traffic = getStore({name:"storefront-counts", consistency:"strong"});
  const commerce = getStore({name:"commerce-production", consistency:"strong"});
  const first = await traffic.get("first-shopping",{type:"json"});
  const live = process.env.PAYU_BASE_URL === "https://secure.payu.in/_payment";
  const journeys = new Map<string,Journey>();
  function merge(b:Basket) {
    const id = b.day + "/" + b.code;
    let j = journeys.get(id);
    if (!j) {
      j = {...b, attempts:0, successes:0, failures:0};
      journeys.set(id,j);
    } else j.flags = [...new Set([...j.flags,...b.flags])];
    return j;
  }
  const jobs: (() => Promise<void>)[] = [];
  // Read only this week's shopping buckets and the corresponding private links.
  // A verified order can be reconciled after the browser has closed.
  const days = Array.from({length: (end-start)/day}, (_,i) => date(start+i*day));
  await Promise.all(days.map(async d => {
    for await (const {blobs} of traffic.list({prefix:"shopping/"+d+"/", paginate:true})) {
      for (const {key} of blobs) jobs.push(async () => {
        const rows = await traffic.get(key,{type:"json"});
        if (!rows) throw new Error("Missing shopping data");
        for (const b of Object.values(rows) as Basket[]) merge(b);
      });
    }
    if (!live) return;
    const prefix = "shopping-links/"+d+"/";
    for await (const {blobs} of commerce.list({prefix,paginate:true})) {
      for (const {key} of blobs) jobs.push(async () => {
        const txn = key.slice(prefix.length);
        if (!/^EB[a-f0-9]{18}$/.test(txn)) return;
        const [b, paid, failed] = await Promise.all([key, "paid/"+txn, "failed/"+txn]
          .map(k => commerce.get(k,{type:"json"})));
        if (!b) throw new Error("Missing shopping link");
        const j = merge(b);
        j.attempts++;
        if (paid?.paidAt) j.successes++;
        else if (failed?.failedAt) j.failures++;
      });
    }
  }));
  for (let i=0; i<jobs.length; i+=12) await Promise.all(jobs.slice(i,i+12).map(run => run()));
  const all = [...journeys.values()];
  if (!all.length) return unavailable(first?.since < end ? "No tracked shopping visits this week." : "Shopping tracking was unavailable during this week.");
  const has = (flag:Step) => (j:Journey) => j.flags.includes(flag);
  const count = (list:Journey[], check:(j:Journey)=>boolean) => list.filter(check).length;
  const product = all.filter(has("product"));
  const checkouts = all.filter(has("checkout"));
  const attempts = checkouts.filter(j=>j.attempts>0);
  const paid = attempts.filter(j=>j.successes>0);
  const failed = attempts.filter(j=>!j.successes && j.failures === j.attempts);
  const pending = attempts.length - paid.length - failed.length;
  const pct = (n:number,total:number) => total ? (100*n/total).toFixed(1)+"%" : "—";
  let html = heading("Arohini shopping journey");
  const lines = ["Arohini shopping journey"];
  function note(s:string) { html += small(s); lines.push(s); }
  if (first?.since > start) note("Partial week. Tracking began "+new Date(first.since).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST.");
  note("Each shopping visit counts once per step. The last column shows how many did not reach the next step.");
  const losses:{from:string;to:string;lost:number;total:number}[] = [];
  function ladder(title:string, stages:[string,number][]) {
    lines.push("\n"+title);
    const body = stages.map(([label,n],i)=>{
      const next = stages[i+1];
      const lost = next ? n-next[1] : 0;
      const info = next && n ? fmt(lost)+" ("+pct(lost,n)+")" : "—";
      if (lost>0) losses.push({from:label,to:next[0],lost,total:n});
      lines.push(label+" · "+fmt(n)+(next ? " · Lost before next step "+info : ""));
      const width = stages[0][1] ? Math.round(100*n/stages[0][1]) : 0;
      const bar = '<div style="height:5px;background:#edf0ea;margin:6px 0 2px"><div style="height:5px;font-size:1px;background:#267363;width:'+width+'%">&nbsp;</div></div>';
      return row(label+bar,fmt(n),info);
    }).join("");
    html += heading(title)+table(row("Step","Visits","Lost before next")+body);
  }
  const saw = product.filter(has("visible"));
  const clicked = saw.filter(has("buy"));
  ladder("Product page",[
    ["Viewed Arohini",product.length], ["Buy button in view",saw.length],
    ["Tapped Buy now",clicked.length], ["Reached checkout after Buy",count(clicked,has("fromBuy"))],
  ]);
  note(fmt(count(clicked,has("sticky")))+" used the mobile Buy bar. "+fmt(count(checkouts,j=>!has("fromBuy")(j)))+" reached checkout without a recorded Buy click. "+fmt(count(checkouts,j=>j.landing==="checkout"))+" landed directly on checkout.");
  const started = checkouts.filter(has("started"));
  const contact = started.filter(has("contact"));
  const details = contact.filter(has("details"));
  const pressed = details.filter(has("pay"));
  const submitted = pressed.filter(has("submitted"));
  const stages:[string,number][] = [
    ["Opened checkout", checkouts.length], ["Started the form", started.length],
    ["Contact details valid", contact.length], ["Contact and address valid",details.length],
    ["Details valid and Pay tapped",pressed.length],
    ["Submitted valid form",submitted.length],
  ];
  if (live) stages.push(["PayU request prepared",attempts.length]);
  ladder("All checkouts",stages);
  if (losses.length) {
    const biggest = losses.sort((a,b)=>b.lost-a.lost)[0];
    const msg = "Largest drop before payment · "+fmt(biggest.lost)+" of "+fmt(biggest.total)+" visits ("+pct(biggest.lost,biggest.total)+") between “"+biggest.from+"” and “"+biggest.to+"”.";
    html += '<p style="background:#f8ede7;padding:14px;color:#692b36">'+msg+'</p>';
    lines.push(msg);
  }
  note(fmt(count(checkouts,has("pay")))+" tried to pay. "+fmt(count(checkouts,j=>has("pay")(j) && !has("submitted")(j)))+" never got past form validation. "+fmt(count(checkouts,has("redirect")))+" browsers reported sending the PayU form. This cannot confirm that PayU loaded or that a payment method was selected.");
  function summary(title:string, entries:[string,number][]) {
    lines.push("\n"+title,...entries.map(([label,n])=>label+" · "+fmt(n)));
    html += heading(title)+table(entries.map(([label,n])=>row(label,fmt(n))).join(""));
  }
  if (live) {
    summary("Payment results by shopping visit",[
      ["Verified paid",paid.length],["Only confirmed failures",failed.length],
      ["No final result yet",pending],
    ]);
    const total = (k:"attempts"|"successes"|"failures") => attempts.reduce((n,j)=>n+j[k],0);
    note("Verified paid share of checkout visits · "+pct(paid.length,checkouts.length)+". Across "+fmt(total("attempts"))+" payment requests including retries, "+fmt(total("successes"))+" were paid, "+fmt(total("failures"))+" failed and "+fmt(total("attempts")-total("successes")-total("failures"))+" remain unconfirmed. A later success takes priority.");
  } else note("Live PayU payment matching unavailable.");
  const types: [Step,string][] = [
    ["invalidName","Name"],["invalidPhone","Mobile number"],["invalidEmail","Email"],
    ["invalidPin","PIN code"],["invalidAddress","Delivery address"],["invalidConsent","Required agreement"],
    ["pinLookup","PIN lookup unavailable"],["rejected","Server rejected submission"],
    ["service","Checkout service error"],["network","Could not connect"],
  ];
  const issues = types.map(([flag,label]):[string,number]=>[label,count(checkouts,has(flag))]).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]);
  if (issues.length) {
    summary("Checkout problems",issues);
    const blocked = checkouts.filter(j=>types.slice(0,6).some(([flag])=>has(flag)(j)));
    note("First blocking field per submission. "+fmt(blocked.length)+" visits hit a field error. "+fmt(count(blocked,has("submitted")))+" went on to submit a valid form. A visit can have more than one issue.");
  } else note("No checkout errors recorded.");
  const groups: [string,Journey[]][] = [
    ["Google",all.filter(j=>j.channel==="google")],
    ["Facebook / Instagram",all.filter(j=>j.channel==="meta")],
    ["Other or direct",all.filter(j=>j.channel==="other")],
  ];
  function breakdown(title:string, groups:[string,Journey[]][]) {
    lines.push("\n"+title+" · Product / Checkout / Paid");
    const body = groups.map(([label,list])=>{
      const n = [fmt(count(list,has("product"))),fmt(count(list,has("checkout"))),live?fmt(count(list,j=>j.successes>0)):"—"];
      lines.push(label+" · "+n.join(" / "));
      return '<tr><td style="padding:8px 0">'+label+'</td>'+n.map(v=>'<td align="right">'+v+'</td>').join("")+'</tr>';
    }).join("");
    html+=heading(title)+table('<tr><th align="left">Source</th><th align="right">Product</th><th align="right">Checkout</th><th align="right">Paid</th></tr>'+body);
  }
  breakdown("Shopping visits by source", groups);
  const google = groups[0][1];
  if (google.length) breakdown("Google by first page",[
    ["Homepage",google.filter(j=>j.landing==="home")],
    ["Arohini",google.filter(j=>j.landing==="product")],
    ["Other pages",google.filter(j=>!["home","product"].includes(j.landing))],
  ]);
  note("Grouped by the week shopping began, with outcomes known when this email was prepared. These are tracked visits, not unique people. Privacy choices, missing signals, retries and late payments can make these totals differ from all paid orders above.");
  return {html,text:lines.join("\n")};
}

function render(w: Week, prev: Week, rank: Awaited<ReturnType<typeof rankings>>, funnel:ReportPart) {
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
  const text = ["Ellie’s Botanics · Weekly website report", w.text, funnel.text, ...rank.groups.map((rows,i) => rows.length ? titles[i]+"\n"+rows.map(r=>r.label+" · "+fmt(r.count)).join("\n") : i ? "" : missing), rank.note, "Previous week", prev.text, "Sources include paid and organic visits.", method].join("\n\n");
  const html = `<div style="max-width:600px;margin:auto;background:#fff;color:#203e36;font:15px/1.5 Arial,sans-serif">
    <div style="padding:22px;background:#16483d;color:white">
    <div style="font-size:12px;letter-spacing:2px;color:#f2dfb7">ELLIE’S BOTANICS</div>
    <h1 style="font:normal 28px Georgia,serif;margin:9px 0">Weekly website report</h1>${w.range} · India time</div>
    <div style="background:#f6f3e9;padding:18px 6px">${table('<tr>'+[["Visits",fmt(w.available ? w.visits : null)],["Paid orders",fmt(w.orders)],["Conversion",w.conversion]].map(([label,value])=>`<td width="33%" align="center"><b style="font-size:23px">${value}</b><br>${label}</td>`).join("")+'</tr>')}</div>
    <div style="padding:0 18px 12px">${small(w.note)}${heading("Where visits came from")}${sourcesHtml}
    ${funnel.html}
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
  const [current, previousWeek, rank, funnel] = await Promise.all([
    totals(start, end), totals(start - 7 * day, start),
    rankings(start, end).catch(() => {
      console.error("Page totals unavailable");
      return { groups: [[], []], note: "" };
    }),
    shoppingReport(start,end).catch(()=>{
      console.error("Shopping report unavailable");
      return unavailable("Shopping data could not be loaded. Other totals are unaffected.");
    }),
  ]);
  const { text, html } = render(current, previousWeek, rank, funnel);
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
