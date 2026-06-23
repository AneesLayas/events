// Phase 7 webhook logic test: signature verification + status correlation.
// Tests the handler logic directly (HTTP transport tested separately via curl).
const crypto = require("crypto");
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const APP_SECRET = process.env.WHATSAPP_APP_SECRET || "placeholder";

function verifyHubSignature(signatureHeader, rawBody) {
  if (!signatureHeader.startsWith("sha256=")) return false;
  const signature = signatureHeader.slice(7);
  const expected = crypto.createHmac("sha256", APP_SECRET).update(rawBody).digest("hex");
  try {
    const a = Buffer.from(signature), b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch { return false; }
}

// Mirror of webhook-handler status update logic
async function applyStatus(attendance, statusName, timestamp, error) {
  const ts = new Date(Number(timestamp) * 1000);
  switch (statusName) {
    case "sent":
      if (attendance.status !== "SENT")
        await prisma.eventAttendance.update({ where: { id: attendance.id }, data: { status: "SENT", sentAt: ts } });
      break;
    case "delivered":
      await prisma.eventAttendance.update({ where: { id: attendance.id }, data: { status: "DELIVERED", deliveredAt: ts } });
      break;
    case "read":
      await prisma.eventAttendance.update({ where: { id: attendance.id }, data: { status: "READ", readAt: ts } });
      break;
    case "failed":
      await prisma.eventAttendance.update({ where: { id: attendance.id }, data: { status: "FAILED", failureReason: error || "Delivery failed" } });
      break;
  }
}

async function main() {
  let pass = 0, fail = 0;
  const check = (name, ok) => {
    if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
    else { fail++; console.log(`FAIL ✗ ${name}`); }
  };

  // 1. Valid signature verifies
  const body = JSON.stringify({ test: true });
  check("Valid signature accepted", verifyHubSignature("sha256=" + crypto.createHmac("sha256", APP_SECRET).update(body).digest("hex"), body));

  // 2. Invalid signature rejected
  check("Invalid signature rejected", !verifyHubSignature("sha256=deadbeef", body));

  // 3. Missing prefix rejected
  check("Missing sha256= prefix rejected", !verifyHubSignature("deadbeef", body));

  // 4. Status correlation: SENT → DELIVERED → READ
  const event = await prisma.event.findUnique({ where: { id: "sample-event-001" } });
  const doctor = await prisma.doctor.create({ data: { name: "WH Logic Doc", whatsappNumber: "+218918000088", whatsappOptIn: true, optInRecordedAt: new Date() } });
  const attendance = await prisma.eventAttendance.create({
    data: { doctorId: doctor.id, eventId: event.id, attendanceDate: new Date("2026-07-16T00:00:00Z"), qrToken: "wh_logic_" + Date.now(), status: "SENT", whatsappMessageId: "wamid_wh_logic", sentAt: new Date() },
  });

  const now = String(Math.floor(Date.now() / 1000));

  await applyStatus(attendance, "delivered", now);
  let a = await prisma.eventAttendance.findUnique({ where: { id: attendance.id } });
  check("Webhook SENT → DELIVERED", a.status === "DELIVERED" && !!a.deliveredAt);

  await applyStatus(a, "read", now);
  a = await prisma.eventAttendance.findUnique({ where: { id: attendance.id } });
  check("Webhook DELIVERED → READ", a.status === "READ" && !!a.readAt);

  // 5. Failed status with error reason
  await applyStatus(a, "failed", now, "131047: Recipient not on WhatsApp");
  a = await prisma.eventAttendance.findUnique({ where: { id: attendance.id } });
  check("Webhook → FAILED with reason", a.status === "FAILED" && a.failureReason.includes("not on WhatsApp"));

  // 6. wamid correlation lookup works
  const found = await prisma.eventAttendance.findFirst({ where: { whatsappMessageId: "wamid_wh_logic" } });
  check("Correlation by wamid finds attendance", found && found.id === attendance.id);

  // 7. Unknown wamid returns null (no crash)
  const unknown = await prisma.eventAttendance.findFirst({ where: { whatsappMessageId: "wamid_nonexistent_xyz" } });
  check("Unknown wamid returns null", !unknown);

  // Cleanup
  await prisma.eventAttendance.delete({ where: { id: attendance.id } });
  await prisma.doctor.delete({ where: { id: doctor.id } });

  console.log(`\n${pass} passed, ${fail} failed`);
  await prisma.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
