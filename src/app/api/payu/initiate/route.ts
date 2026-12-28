import { after, NextResponse } from "next/server";
import {
  createPayuTxnId,
  generatePaymentHash,
  getMissingPayuConfig,
  getPayuConfig,
  sanitizePayuField,
  type PayuPaymentFields,
} from "@/lib/payu";
import { cleanBasket } from "@/lib/shopping";
import { writeRecord } from "@/lib/commerce-store";
import { saveOrder, verifiedReference } from "@/lib/orders";
import { arohini, getArohiniPrice } from "@/lib/products";

export const runtime = "nodejs";

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Please complete the form before payment." },
      { status: 400 },
    );
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return NextResponse.json(
      { error: "Please complete the form before payment." },
      { status: 400 },
    );

  const config = getPayuConfig();
  const product = body.productId === arohini.id;
  if (body.productId && !product)
    return NextResponse.json(
      { error: "This product is not available." },
      { status: 400 },
    );
  // Keep old payment callbacks intact, but never create a new paid consultation.
  if (!product)
    return NextResponse.json(
      { error: "Consultations are free. Please submit the consultation form; no payment is required." },
      { status: 409 },
    );
  const quantity = Number(body.quantity ?? 1);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 6)
    return NextResponse.json(
      { error: "Choose between 1 and 6 bottles." },
      { status: 400 },
    );
  const missing = getMissingPayuConfig(config);

  if (missing.length > 0) {
    return NextResponse.json(
      {
        error:
          "Online payment is temporarily unavailable. Please send your request by WhatsApp or email.",
      },
      { status: 503 },
    );
  }

  const amount = getArohiniPrice(quantity).total.toFixed(2);

  const firstname = sanitizePayuField(body.name, 60);
  const email = sanitizePayuField(body.email, 100).toLowerCase();
  const phone = sanitizePayuField(body.phone, 20);
  const consent = body.consent === true;
  const address = sanitizePayuField(body.address, 250).replace(/^,+\s*|\s*,+$/g, "");
  const addressLine2 = sanitizePayuField(body.addressLine2, 120).replace(/^,+\s*|\s*,+$/g, "");
  const landmark = sanitizePayuField(body.landmark, 100).replace(/^,+\s*|\s*,+$/g, "");
  const city = sanitizePayuField(body.city, 80);
  const state = sanitizePayuField(body.state, 80);
  const pincode = sanitizePayuField(body.pincode, 6);
  if (
    (address.length < 3 ||
      city.length < 2 ||
      state.length < 2 ||
      !/^[1-9][0-9]{5}$/.test(pincode))
  ) {
    return NextResponse.json(
      {
        error:
          "Please enter a complete Indian delivery address and six-digit PIN code.",
      },
      { status: 400 },
    );
  }

  if (
    firstname.length < 2 ||
    !isEmail(email) ||
    !/^\+?[0-9 ()-]{10,20}$/.test(phone) ||
    phone.replace(/\D/g, "").length < 10 ||
    phone.replace(/\D/g, "").length > 15 ||
    !consent
  ) {
    return NextResponse.json(
      {
        error:
          "Please add your name, email, phone number, and consent before payment.",
      },
      { status: 400 },
    );
  }

  const fieldsWithoutHash = {
    key: config.key as string,
    txnid: verifiedReference(body.reference) ?? createPayuTxnId(),
    amount,
    productinfo: "Arohini 200 ml",
    firstname,
    email,
    phone,
    surl: `${config.siteUrl}/api/payu/success`,
    furl: `${config.siteUrl}/api/payu/failure`,
    udf1: arohini.id,
    udf2: "product",
    udf3: "",
    udf4: "",
    udf5: "",
  };

  const fields: PayuPaymentFields = {
    ...fieldsWithoutHash,
    hash: generatePaymentHash({
      ...fieldsWithoutHash,
      salt: config.salt as string,
    }),
  };

  try {
    const saved = await saveOrder({
      productId: arohini.id,
      type: "product",
      name: firstname,
      phone,
      email,
      concernArea: "",
      concern: "",
      consent,
      metaPurchaseOptIn: body.metaPurchaseOptIn === true && body.metaConsentVersion === 2 && config.baseUrl === "https://secure.payu.in/_payment",
      newsletterOptIn: body.newsletterOptIn === true,
      txnid: fields.txnid,
      amount,
      productinfo: fields.productinfo,
      quantity,
      shippingAddress: [address, addressLine2, landmark ? `Near ${landmark}` : "", city, `${state} ${pincode}`, "India"]
        .filter(Boolean)
        .join(", "),
      createdAt: new Date().toISOString(),
    });
    if (!saved) return NextResponse.json(
      { error: "This checkout has already been submitted. Check your payment status before trying again." },
      { status: 409 },
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "We could not save your request right now. Please contact Ellie’s Botanics by WhatsApp or email.",
      },
      { status: 502 },
    );
  }

  // No shopping code goes to PayU, emails, Sheets, or the permanent order.
  // The private link expires with the checkout analytics. Only a server-created
  // transaction can appear in this index.
  const basket = cleanBasket(body.shopping, Date.now());
  if (basket?.flags.includes("submitted") && basket.flags.includes("checkout") && config.baseUrl === "https://secure.payu.in/_payment" &&
      ["https://elliesbotanics.com", "https://www.elliesbotanics.com"].includes(request.headers.get("origin") || "")) {
    try {
      after(async () => {
        try { await writeRecord("shopping-links/" + basket.day + "/" + fields.txnid, basket, true); }
        catch { console.error("Shopping report link unavailable"); }
      });
    } catch { console.error("Shopping reporting unavailable"); }
  }

  return NextResponse.json({
    action: config.baseUrl,
    fields,
  });
}
