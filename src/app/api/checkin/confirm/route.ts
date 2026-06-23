import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/server/auth";
import { confirmCheckIn } from "@/server/checkin";
import { logger } from "@/lib/logger";
import { checkInLimiter, getClientIp } from "@/lib/rate-limit";

const confirmSchema = z.object({
  attendanceId: z.string().min(1),
  method: z.enum(["QR_SCAN", "MANUAL"]).default("QR_SCAN"),
  token: z.string().optional(),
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

  if (session.user.role !== "MED_REP" && session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "attendanceId required" }, { status: 400 });
  }

  const result = await confirmCheckIn(
    parsed.data.attendanceId,
    session.user.id,
    session.user.role,
    parsed.data.method,
    parsed.data.token
  );
  logger.info({ repId: session.user.id, result: result.result, attendanceId: parsed.data.attendanceId }, "[api/checkin/confirm]");

  return NextResponse.json(result);
}
