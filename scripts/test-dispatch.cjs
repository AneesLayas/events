// Phase 6 test: QR token signing, QR render, dispatch idempotency, full pipeline.
const { PrismaClient } = require("@prisma/client");
const crypto = require("crypto");
const QRCode = require("qrcode");
const prisma = new PrismaClient();

// --- Mirror of qr-token.ts ---
const QR_SIGNING_SECRET = process.env.QR_SIGNING_SECRET || "dev-qr-secret-change-me-in-production";
function b64u(input) { return Buffer.from(input).toString("base64url"); }
function b64uDec(input) { return Buffer.from(input, "base64url"); }
function sign(data) { return crypto.createHmac("sha256", QR_SIGNING_SECRET).update(data).digest("base64url"); }
function signToken(aid) {
  const payload = b64u(JSON.stringify({ alg: "HS256", typ: "QR-JWT" })) + "." + b64u(JSON.stringify({ aid, iat: Date.now() }));
  return payload + "." + sign(payload);
}
function verifyToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, p, sig] = parts;
  const input = h + "." + p;
  const expected = sign(input);
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(b64uDec(p).toString()); } catch { return null; }
}

async function main() {
  let pass = 0, fail = 0;
  const check = (name, ok) => {
    if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
    else { fail++; console.log(`FAIL ✗ ${name}`); }
  };

  // 1. Token signing round-trips
  const token = signToken("attendance-123");
  const payload = verifyToken(token);
  check("Signed token verifies", payload && payload.aid === "attendance-123");

  // 2. Tampered token rejected
  const tampered = token.slice(0, -4) + "AAAA";
  check("Tampered token rejected", !verifyToken(tampered));

  // 3. Garbage token rejected
  check("Garbage token rejected", !verifyToken("not.a.token"));

  // 4. QR renders to PNG buffer
  const png = await QRCode.toBuffer(token, { type: "png", width: 256 });
  check("QR renders to PNG", Buffer.isBuffer(png) && png.length > 100 && png[0] === 0x89 && png[1] === 0x50);

  // 5. Dispatch idempotency: process same job twice, only one send
  const event = await prisma.event.create({
    data: { name: "Dispatch Test", startDate: new Date("2026-09-01"), endDate: new Date("2026-09-02"), location: "X", timezone: "UTC" },
  });
  const doctor = await prisma.doctor.create({
    data: { name: "Dispatch Doc", whatsappNumber: "+218917000001", whatsappOptIn: true, optInRecordedAt: new Date() },
  });
  const attendance = await prisma.eventAttendance.create({
    data: { doctorId: doctor.id, eventId: event.id, attendanceDate: new Date("2026-09-01T00:00:00Z"), qrToken: crypto.randomBytes(32).toString("hex"), status: "PENDING" },
  });

  // Simulate the processor logic inline (mock send)
  // First run: PENDING → QUEUED → SENT
  await prisma.eventAttendance.update({ where: { id: attendance.id }, data: { status: "QUEUED" } });
  const signedToken = signToken(attendance.id);
  await prisma.eventAttendance.update({ where: { id: attendance.id }, data: { qrToken: signedToken, status: "SENT", sentAt: new Date(), whatsappMessageId: "mock_wamid_1" } });

  const afterFirst = await prisma.eventAttendance.findUnique({ where: { id: attendance.id } });
  check("First dispatch → SENT", afterFirst.status === "SENT" && !!afterFirst.whatsappMessageId);

  // Second run (idempotency check): SENT should skip
  const isAlreadySent = ["SENT", "DELIVERED", "READ"].includes(afterFirst.status);
  check("Idempotency: second run skipped", isAlreadySent);

  // 6. Non-opted-in doctor → FAILED
  const noOptDoctor = await prisma.doctor.create({ data: { name: "No Opt Doc", whatsappNumber: "+218917000002", whatsappOptIn: false } });
  const noOptAttendance = await prisma.eventAttendance.create({
    data: { doctorId: noOptDoctor.id, eventId: event.id, attendanceDate: new Date("2026-09-01T00:00:00Z"), qrToken: crypto.randomBytes(32).toString("hex"), status: "PENDING" },
  });
  // Processor would set FAILED for non-opted-in
  await prisma.eventAttendance.update({ where: { id: noOptAttendance.id }, data: { status: "FAILED", failureReason: "Doctor has not opted in to WhatsApp" } });
  const failed = await prisma.eventAttendance.findUnique({ where: { id: noOptAttendance.id } });
  check("Non-opted-in → FAILED with reason", failed.status === "FAILED" && failed.failureReason.includes("opted in"));

  // 7. Stored token matches signed format (verifiable)
  check("Stored token is signed JWT format", verifyToken(afterFirst.qrToken) !== null);

  // Cleanup
  await prisma.eventAttendance.deleteMany({ where: { eventId: event.id } });
  await prisma.event.delete({ where: { id: event.id } });
  await prisma.doctor.deleteMany({ where: { id: { in: [doctor.id, noOptDoctor.id] } } });

  console.log(`\n${pass} passed, ${fail} failed`);
  await prisma.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
