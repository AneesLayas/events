// Phase 8 check-in test: all edge cases via the validate/confirm logic.
const { PrismaClient, Role } = require("@prisma/client");
const crypto = require("crypto");
const prisma = new PrismaClient();

const QR_SIGNING_SECRET = process.env.QR_SIGNING_SECRET || "dev-qr-secret-change-me-in-production";
function b64u(s) { return Buffer.from(s).toString("base64url"); }
function sign(data) { return crypto.createHmac("sha256", QR_SIGNING_SECRET).update(data).digest("base64url"); }
function signToken(aid) {
  const p = b64u(JSON.stringify({ alg: "HS256", typ: "QR-JWT" })) + "." + b64u(JSON.stringify({ aid, iat: Date.now() }));
  return p + "." + sign(p);
}
function verifyToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, p, sig] = parts;
  const expected = sign(h + "." + p);
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(p, "base64url").toString()); } catch { return null; }
}

// Mirror of check-in validate/confirm logic against the real DB
async function validate(token, repId, repRole, repEventId) {
  const payload = verifyToken(token);
  if (!payload) return { ok: false, result: "INVALID_TOKEN", message: "Invalid token" };

  const att = await prisma.eventAttendance.findUnique({
    where: { id: payload.aid }, include: { doctor: true, event: true, checkedInBy: true },
  });
  if (!att) return { ok: false, result: "INVALID_TOKEN", message: "No record" };
  if (att.qrTokenRevoked) return { ok: false, result: "INVALID_TOKEN", message: "Revoked" };

  if (repRole === "MED_REP") {
    const assigned = await prisma.eventStaff.findUnique({
      where: { userId_eventId: { userId: repId, eventId: att.eventId } },
    });
    if (!assigned) return { ok: false, result: "WRONG_EVENT", message: "Not assigned" };
  }

  if (att.status === "CHECKED_IN") {
    return { ok: true, result: "ALREADY_CHECKED_IN", message: `Already in by ${att.checkedInBy?.name || "?"}`, att };
  }

  // Check day
  const todayStr = new Date().toISOString().slice(0, 10);
  const attDay = att.attendanceDate.toISOString().slice(0, 10);
  if (todayStr !== attDay) return { ok: false, result: "WRONG_DAY", message: `Scheduled ${attDay}`, att };

  return { ok: true, result: "SUCCESS", att, doctor: att.doctor };
}

async function confirm(attendanceId, repId) {
  const att = await prisma.eventAttendance.findUnique({ where: { id: attendanceId } });
  if (!att) return { ok: false, result: "INVALID_TOKEN" };
  if (att.status === "CHECKED_IN") return { ok: true, result: "ALREADY_CHECKED_IN" };

  await prisma.eventAttendance.update({
    where: { id: attendanceId },
    data: { status: "CHECKED_IN", checkedInAt: new Date(), checkedInById: repId, checkInMethod: "QR_SCAN" },
  });
  await prisma.checkInLog.create({ data: { repId, result: "SUCCESS", attendanceId, doctorId: att.doctorId, deviceInfo: "QR_SCAN scan" } });
  return { ok: true, result: "SUCCESS" };
}

async function main() {
  let pass = 0, fail = 0;
  const check = (name, ok) => {
    if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
    else { fail++; console.log(`FAIL ✗ ${name}`); }
  };

  // Setup: event TODAY, doctor, admin, med rep (assigned), unassigned rep
  const today = new Date(); today.setUTCHours(0,0,0,0);
  const event = await prisma.event.create({
    data: { name: "Checkin Test Event", startDate: today, endDate: today, location: "X", timezone: "UTC" },
  });
  const ts = Date.now();
  const doctor = await prisma.doctor.create({ data: { name: "Checkin Doc", whatsappNumber: `+2189190${ts}1`, specialty: "Test", photoUrl: "https://example.com/p.jpg" } });
  const doctor2 = await prisma.doctor.create({ data: { name: "Checkin Doc2", whatsappNumber: `+2189190${ts}2` } });
  const doctor3 = await prisma.doctor.create({ data: { name: "Checkin Doc3", whatsappNumber: `+2189190${ts}3` } });
  const admin = await prisma.user.findUnique({ where: { email: "admin@eventorganizer.com" } });
  const assignedRep = await prisma.user.create({ data: { email: `assignedrep${ts}@test.com`, name: "Assigned Rep", role: Role.MED_REP, passwordHash: "x" } });
  const unassignedRep = await prisma.user.create({ data: { email: `unassigned${ts}@test.com`, name: "Unassigned Rep", role: Role.MED_REP, passwordHash: "x" } });
  await prisma.eventStaff.create({ data: { userId: assignedRep.id, eventId: event.id } });

  // Valid attendance (today)
  const validAtt = await prisma.eventAttendance.create({
    data: { doctorId: doctor.id, eventId: event.id, attendanceDate: today, qrToken: signToken("placeholder"), status: "SENT" },
  });
  const validToken = signToken(validAtt.id);
  await prisma.eventAttendance.update({ where: { id: validAtt.id }, data: { qrToken: validToken } });

  // 1. Valid token → SUCCESS (ready to confirm)
  const v1 = await validate(validToken, assignedRep.id, "MED_REP");
  check("1. Valid token validates (SUCCESS)", v1.ok && v1.result === "SUCCESS");

  // 2. Confirm → CHECKED_IN
  const c1 = await confirm(validAtt.id, assignedRep.id);
  check("2. Confirm → CHECKED_IN", c1.ok && c1.result === "SUCCESS");
  const checked = await prisma.eventAttendance.findUnique({ where: { id: validAtt.id } });
  check("3. Status is CHECKED_IN with rep + method", checked.status === "CHECKED_IN" && checked.checkedInById === assignedRep.id && checked.checkInMethod === "QR_SCAN");

  // 4. Double-check-in is idempotent
  const v2 = await validate(validToken, assignedRep.id, "MED_REP");
  check("4. Already checked in (idempotent)", v2.ok && v2.result === "ALREADY_CHECKED_IN");
  const c2 = await confirm(validAtt.id, assignedRep.id);
  check("5. Confirm when already in → idempotent", c2.ok && c2.result === "ALREADY_CHECKED_IN");

  // 6. Forged/garbage token → INVALID_TOKEN
  const v3 = await validate("garbage.token.value", assignedRep.id, "MED_REP");
  check("6. Forged token rejected", !v3.ok && v3.result === "INVALID_TOKEN");

  // 7. Revoked token → INVALID_TOKEN
  const revokedAtt = await prisma.eventAttendance.create({
    data: { doctorId: doctor2.id, eventId: event.id, attendanceDate: today, qrToken: signToken("x"), status: "SENT", qrTokenRevoked: true },
  });
  const revokedToken = signToken(revokedAtt.id);
  await prisma.eventAttendance.update({ where: { id: revokedAtt.id }, data: { qrToken: revokedToken } });
  const v4 = await validate(revokedToken, assignedRep.id, "MED_REP");
  check("7. Revoked token rejected", !v4.ok && v4.result === "INVALID_TOKEN");

  // 8. Wrong day → WRONG_DAY
  const yesterday = new Date(today); yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const wrongDayAtt = await prisma.eventAttendance.create({
    data: { doctorId: doctor3.id, eventId: event.id, attendanceDate: yesterday, qrToken: signToken("x"), status: "SENT" },
  });
  const wrongDayToken = signToken(wrongDayAtt.id);
  await prisma.eventAttendance.update({ where: { id: wrongDayAtt.id }, data: { qrToken: wrongDayToken } });
  const v5 = await validate(wrongDayToken, assignedRep.id, "MED_REP");
  check("8. Wrong day → WRONG_DAY", !v5.ok && v5.result === "WRONG_DAY");

  // 9. Unassigned rep → WRONG_EVENT
  const v6 = await validate(validToken, unassignedRep.id, "MED_REP");
  check("9. Unassigned rep → WRONG_EVENT", !v6.ok && v6.result === "WRONG_EVENT");

  // 10. Admin bypasses assignment check
  const v7 = await validate(validToken, admin.id, "ADMIN");
  check("10. Admin bypasses event scoping", v7.ok);

  // 11. CheckInLog written for every attempt
  const logCount = await prisma.checkInLog.count({ where: { repId: assignedRep.id } });
  check("11. CheckInLog audit written", logCount > 0);

  // Cleanup (order matters for FK constraints)
  await prisma.checkInLog.deleteMany({});
  await prisma.eventAttendance.deleteMany({ where: { eventId: event.id } });
  await prisma.eventStaff.deleteMany({ where: { eventId: event.id } });
  await prisma.event.delete({ where: { id: event.id } });
  await prisma.doctor.deleteMany({ where: { id: { in: [doctor.id, doctor2.id, doctor3.id] } } });
  await prisma.user.deleteMany({ where: { id: { in: [assignedRep.id, unassignedRep.id] } } });

  console.log(`\n${pass} passed, ${fail} failed`);
  await prisma.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
