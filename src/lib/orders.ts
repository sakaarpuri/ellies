import "server-only";
import crypto from "node:crypto";
import {
  deleteRecord,
  nextBatch,
  readRecord,
  writeRecord,
} from "@/lib/commerce-store";
import { recordLeadEvent } from "@/lib/leads";
import { arohini } from "@/lib/products";
import { createPayuTxnId, getPayuConfig, verifyPayuResponse } from "@/lib/payu";

export type Order = {
  txnid: string;
  type: "product" | "consultation";
  amount: string;
  productinfo: string;
  name: string;
  email: string;
  phone: string;
  consent: boolean;
  newsletterOptIn?: boolean;
  metaPurchaseOptIn?: boolean;
  productId?: string;
  concernArea: string;
  concern: string;
  age?: string;
  gender?: string;
  quantity: number;
  shippingAddress: string;
  createdAt: string;
};

// A reference is issued before checkout so the same event ID can be used
// throughout the visit. It grants no receipt access and cannot mark an order paid.
function signReference(txnid: string, expires: number, salt: string) {
  return crypto.createHmac("sha256", salt).update(`arohini-draft:${txnid}:${expires}`).digest("hex");
}

export function issueOrderReference() {
  const { salt } = getPayuConfig();
  if (!salt) return null;
  const txnid = createPayuTxnId();
  const expires = Date.now() + 30 * 60_000;
  return { txnid, expires, proof: signReference(txnid, expires, salt) };
}

export function verifiedReference(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const { txnid, expires, proof } = input as Record<string, unknown>;
  const { salt } = getPayuConfig();
  if (!salt || typeof txnid !== "string" || !/^EB[a-f0-9]{18}$/.test(txnid) ||
      typeof expires !== "number" || !Number.isSafeInteger(expires) || expires <= Date.now() ||
      typeof proof !== "string" || !/^[a-f0-9]{64}$/.test(proof)) return null;
  return crypto.timingSafeEqual(Buffer.from(proof), Buffer.from(signReference(txnid, expires, salt)))
    ? txnid : null;
}

export async function saveOrder(order: Order) {
  if (!await writeRecord(`orders/${order.txnid}`, order, true)) return false;
  await writeRecord(
    `pending/${order.txnid}`,
    { createdAt: order.createdAt },
    true,
  );
  return true;
}

export function receiptToken(txnid: string) {
  const salt = getPayuConfig().salt;
  if (!salt) throw new Error("Payment configuration unavailable");
  return crypto
    .createHmac("sha256", salt)
    .update(`receipt:${txnid}`)
    .digest("hex");
}

export async function getReceipt(txnid: string, token: string) {
  if (!/^EB[a-f0-9]{18}$/.test(txnid) || !/^[a-f0-9]{64}$/.test(token))
    return null;
  if (
    !crypto.timingSafeEqual(
      Buffer.from(token),
      Buffer.from(receiptToken(txnid)),
    )
  )
    return null;
  const order = await readRecord<Order>(`orders/${txnid}`);
  if (!order) return null;
  const paid = Boolean(await readRecord(`paid/${txnid}`));
  const delivery = await readRecord<{ customerConfirmationStatus?: string }>(
    `delivery/${txnid}-payment_success`,
  );
  return {
    txnid,
    type: order.type,
    productId: order.productId,
    amount: order.amount,
    productinfo: order.productinfo,
    quantity: order.quantity,
    paid,
    metaPurchaseOptIn: order.metaPurchaseOptIn === true,
    emailSent: delivery?.customerConfirmationStatus === "sent",
  };
}

// A refresh, a second tab or reopening the receipt must not count another sale.
export async function claimMetaPurchase(txnid: string, token: string) {
  const receipt = await getReceipt(txnid, token);
  if (!receipt?.paid || receipt.type !== "product" || !receipt.metaPurchaseOptIn) return null;
  const value = Number(receipt.amount);
  if (!Number.isFinite(value) || value <= 0 || receipt.productId !== arohini.id ||
      !Number.isInteger(receipt.quantity) || receipt.quantity < 1 || receipt.quantity > 6) return null;
  const claimed = await writeRecord(`meta-purchases/${txnid}`, { claimedAt: new Date().toISOString() }, true);
  return claimed ? { value, quantity: receipt.quantity, productId: receipt.productId, eventId: txnid } : null;
}

async function settle(order: Order, status: string) {
  if (status !== "success") {
    // A missing callback or a pending status is not evidence of a decline.
    if (order.type === "product" && status === "failure") {
      try {
        await writeRecord("failed/" + order.txnid, { failedAt: new Date().toISOString() }, true);
      } catch { console.error("Could not record failed payment status"); }
    }
    return false;
  }
  // Immutable paid markers prevent failed/duplicate callbacks from downgrading payment.
  await writeRecord(
    `paid/${order.txnid}`,
    { paidAt: new Date().toISOString() },
    true,
  );
  const result = await recordLeadEvent({
    ...order,
    eventType: "payment_success",
    paymentStatus: "success",
    verified: true,
    orderType: order.type,
    quantity: String(order.quantity),
    newsletterOptInAt:
      order.type === "product" && order.newsletterOptIn === true ? order.createdAt : undefined,
    source: "verified payment",
  });
  if (!result.ok) throw new Error("Payment notification could not be queued");
  await deleteRecord(`pending/${order.txnid}`);
  return true;
}

export async function processPayment(params: Record<string, string>) {
  const config = getPayuConfig();
  if (
    !config.salt ||
    params.key !== config.key ||
    !verifyPayuResponse(params, config.salt)
  )
    throw new Error("Invalid payment signature");
  if (!/^EB[a-f0-9]{18}$/.test(params.txnid || ""))
    throw new Error("Invalid transaction");
  const order = await readRecord<Order>(`orders/${params.txnid}`);
  if (
    !order ||
    !Number.isFinite(Number(params.amount)) ||
    Number(params.amount) !== Number(order.amount) ||
    params.productinfo !== order.productinfo ||
    params.email?.toLowerCase() !== order.email
  )
    throw new Error("Payment does not match order");
  const paid = await settle(order, params.status);
  return { txnid: order.txnid, paid, token: receiptToken(order.txnid) };
}

export async function reconcilePayments() {
  const config = getPayuConfig();
  if (!config.key || !config.salt) return 0;
  const merchantKey = config.key;
  let checked = 0;
  const keys = await nextBatch("pending/");
  await Promise.all(
    keys.map(async (key) => {
      const txnid = key.slice("pending/".length);
      const order = await readRecord<Order>(`orders/${txnid}`);
      if (!order) return;
      const age = Date.now() - new Date(order.createdAt).getTime();
      if (age < 5 * 60_000) return;
      if (age > 7 * 86400_000) {
        await deleteRecord(key);
        return;
      }
      const command = "verify_payment";
      const hash = crypto
        .createHash("sha512")
        .update(`${config.key}|${command}|${txnid}|${config.salt}`)
        .digest("hex");
      const endpoint = config.baseUrl.includes("test.payu.in")
        ? "https://test.payu.in/merchant/postservice?form=2"
        : "https://info.payu.in/merchant/postservice.php?form=2";
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          body: new URLSearchParams({
            key: merchantKey,
            command,
            var1: txnid,
            hash,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) return;
        const body = await response.json();
        const payment = body.transaction_details?.[txnid];
        if (
          (payment?.status === "success" || payment?.status === "failure") &&
          Number(payment.amt) === Number(order.amount) &&
          payment.productinfo === order.productinfo
        )
          await settle(order, payment.status);
        checked++;
      } catch {
        console.error("Payment reconciliation will retry", { txnid });
      }
    }),
  );
  return checked;
}
