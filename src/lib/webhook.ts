import crypto from "crypto";
import { env } from "@/env.mjs";

/**
 * Verify the X-Hub-Signature-256 header from Meta webhooks.
 * Meta signs the raw request body with HMAC-SHA256 using WHATSAPP_APP_SECRET.
 */
export function verifyHubSignature(signatureHeader: string, rawBody: string): boolean {
  // Signature format: "sha256=<hex>"
  if (!signatureHeader.startsWith("sha256=")) return false;
  const signature = signatureHeader.slice(7);

  const expected = crypto
    .createHmac("sha256", env.WHATSAPP_APP_SECRET)
    .update(rawBody)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expected)
    );
  } catch {
    return false;
  }
}
