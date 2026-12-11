import { claimMetaPurchase } from "@/lib/orders";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== "https://elliesbotanics.com" && origin !== "https://www.elliesbotanics.com")
    return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (typeof body?.txnid !== "string" || typeof body?.token !== "string")
    return new Response(null, { status: 400 });
  const event = await claimMetaPurchase(body.txnid, body.token);
  const headers = { "Cache-Control": "private, no-store" };
  return event ? Response.json(event, { headers }) : new Response(null, { status: 204, headers });
}
