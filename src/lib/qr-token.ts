import crypto from "crypto";
import { env } from "@/env.mjs";

/**
 * QR token signing/verification.
 *
 * Two equivalent approaches supported per §5:
 *  1. Opaque random token (stored in qrToken, looked up at check-in)
 *  2. Signed JWT binding attendanceId (verified with QR_SIGNING_SECRET)
 *
 * We use the signed-token approach so check-in can verify integrity without a DB
 * lookup, while the opaque token in qrToken is also stored for revocation checks.
 */

const HEADER = { alg: "HS256", typ: "QR-JWT" };

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf.toString("base64url");
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, "base64url");
}

function sign(data: string): string {
  return crypto.createHmac("sha256", env.QR_SIGNING_SECRET).update(data).digest("base64url");
}

export interface QrTokenPayload {
  /** registrationId this token authorizes check-in for */
  rid: string;
  /** issued-at timestamp (ms) */
  iat: number;
}

/**
 * Sign a QR token binding the registrationId.
 */
export function signQrToken(registrationId: string): string {
  const payload: QrTokenPayload = {
    rid: registrationId,
    iat: Date.now(),
  };
  const encodedHeader = base64UrlEncode(JSON.stringify(HEADER));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = sign(signingInput);
  return `${signingInput}.${signature}`;
}

/**
 * Verify a QR token's signature. Returns the payload or null if invalid.
 * Does NOT check revocation — that's a DB concern at check-in time.
 */
export function verifyQrToken(token: string): QrTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, signature] = parts;
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const expectedSignature = sign(signingInput);

  // Timing-safe comparison
  const a = Buffer.from(signature);
  const b = Buffer.from(expectedSignature);
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload).toString()) as QrTokenPayload;
    if (typeof payload.rid !== "string" || typeof payload.iat !== "number") return null;
    return payload;
  } catch {
    return null;
  }
}
