import { NextResponse } from "next/server";
import { env } from "@/env.mjs";
import { verifyHubSignature } from "@/lib/webhook";
import { handleWebhookPayload } from "@/server/dispatch/webhook-handler";
import { logger } from "@/lib/logger";

/**
 * GET: Webhook verification. Meta calls this with hub.mode=subscribe,
 * hub.verify_token, and hub.challenge. We echo the challenge if the token matches.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    logger.info("[webhook] verification successful");
    // Return challenge as plain text
    return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }

  logger.warn({ mode, hasToken: !!token }, "[webhook] verification failed");
  return new NextResponse("Forbidden", { status: 403 });
}

/**
 * POST: Status callbacks. Validates X-Hub-Signature-256 HMAC before processing.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256") || "";

  if (!verifyHubSignature(signature, rawBody)) {
    logger.warn("[webhook] invalid signature — rejecting");
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const result = await handleWebhookPayload(rawBody);

  if (!result.ok) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  // Meta expects a 200 OK promptly
  return NextResponse.json({ status: "received" }, { status: 200 });
}
