import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/server/auth";
import { validateCheckIn } from "@/server/checkin";
import { logger } from "@/lib/logger";
import { checkInLimiter, getClientIp } from "@/lib/rate-limit";

const validateSchema = z.object({
  token: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await checkInLimiter.check(30, getClientIp(request));
  } catch {
    return NextResponse.json({ error: "Too Many Requests" }, { status: 429 });
  }

  // Only MED_REP and ADMIN can validate
  if (session.user.role !== "MED_REP" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = validateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Token required" }, { status: 400 });
  }

  const result = await validateCheckIn(parsed.data.token, session.user.id, session.user.role);
  logger.info({ repId: session.user.id, result: result.result }, "[api/checkin/validate]");

  // 200 with result body (edge cases are not HTTP errors — they're check-in states)
  return NextResponse.json(result);
}
