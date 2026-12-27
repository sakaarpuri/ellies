import { issueOrderReference } from "@/lib/orders";

// A short-lived reference only. No order, payment or customer record is created.
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== "https://elliesbotanics.com" && origin !== "https://www.elliesbotanics.com")
    return new Response(null, { status: 403 });
  const reference = issueOrderReference();
  return Response.json(reference, { headers: { "Cache-Control": "private, no-store" } });
}
