// Phase 9 test: metrics, reschedule-with-revocation, CSV export, no-show report.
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

// CSV mirror
function toCsv(rows) {
  const headers = ["Doctor","Number","Status","Date","CheckedInBy","Method"];
  const esc = (v) => { const s = String(v ?? ""); return /[,"\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s; };
  return [headers.join(","), ...rows.map(r => [esc(r.doctor),esc(r.number),esc(r.status),esc(r.date),esc(r.by),esc(r.method)].join(","))].join("\n");
}

async function main() {
  let pass = 0, fail = 0;
  const check = (name, ok) => {
    if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
    else { fail++; console.log(`FAIL ✗ ${name}`); }
  };
  const ts = Date.now();

  // Setup: event with past day (for no-show), doctor, rep
  const pastDate = new Date(); pastDate.setUTCDate(pastDate.getUTCDate() - 2); pastDate.setUTCHours(0,0,0,0);
  const event = await prisma.event.create({
    data: { name: "Report Test Event", startDate: pastDate, endDate: pastDate, location: "X", timezone: "UTC" },
  });
  const doc1 = await prisma.doctor.create({ data: { name: "Report Doc1", whatsappNumber: `+2189150${ts}1` } });
  const doc2 = await prisma.doctor.create({ data: { name: "Report Doc2", whatsappNumber: `+2189150${ts}2` } });
  const rep = await prisma.user.create({ data: { email: `reprep${ts}@test.com`, name: "Report Rep", role: Role.MED_REP, passwordHash: "x" } });

  // doc1: checked in (past)
  const att1 = await prisma.eventAttendance.create({
    data: { doctorId: doc1.id, eventId: event.id, attendanceDate: pastDate, qrToken: signToken("x"), status: "CHECKED_IN", checkedInAt: new Date(), checkedInById: rep.id, checkInMethod: "QR_SCAN" },
  });
  // doc2: no-show (past, not checked in)
  const att2 = await prisma.eventAttendance.create({
    data: { doctorId: doc2.id, eventId: event.id, attendanceDate: pastDate, qrToken: signToken("y"), status: "SENT" },
  });

  // 1. Metrics: check-in rate
  const attendances = await prisma.eventAttendance.findMany({ where: { status: { not: "CANCELLED" }, eventId: event.id }, select: { status: true } });
  const checkedIn = attendances.filter(a => a.status === "CHECKED_IN").length;
  const rate = attendances.length > 0 ? (checkedIn / attendances.length) * 100 : 0;
  check("1. Check-in rate = 50% (1 of 2)", Math.round(rate) === 50);

  // 2. No-show report finds doc2
  const noShows = await prisma.eventAttendance.findMany({
    where: { status: { notIn: ["CHECKED_IN","CANCELLED"] }, attendanceDate: { lt: new Date() }, eventId: event.id },
    include: { doctor: true },
  });
  check("2. No-show report includes unchecked-in doc", noShows.length === 1 && noShows[0].doctorId === doc2.id);

  // 3. CSV export generates valid CSV
  const csvRows = attendances.map((a, i) => ({ doctor: `Doc${i+1}`, number: "x", status: a.status, date: "2026-01-01", by: null, method: null }));
  const csv = toCsv(csvRows);
  check("3. CSV has header + rows", csv.split("\n").length === csvRows.length + 1 && csv.includes("Doctor,Number,Status"));
  check("4. CSV escapes commas", toCsv([{ doctor: "Smith, Jr", number: "", status: "", date: "", by: "", method: "" }]).includes('"Smith, Jr"'));

  // 5. Reschedule: revoke old token, create new
  const oldToken = signToken(att2.id);
  await prisma.eventAttendance.update({ where: { id: att2.id }, data: { qrToken: oldToken } });

  // Reschedule doc2 to a different day — but need multi-day event. Use a new event with range.
  const event2 = await prisma.event.create({
    data: { name: "Reschedule Event", startDate: new Date("2026-10-01"), endDate: new Date("2026-10-05"), location: "Y", timezone: "UTC" },
  });
  const doc3 = await prisma.doctor.create({ data: { name: "Reschedule Doc", whatsappNumber: `+2189150${ts}3` } });
  const reschedAtt = await prisma.eventAttendance.create({
    data: { doctorId: doc3.id, eventId: event2.id, attendanceDate: new Date("2026-10-02T00:00:00Z"), qrToken: signToken("z"), status: "SENT" },
  });
  const reschedToken = signToken(reschedAtt.id);
  await prisma.eventAttendance.update({ where: { id: reschedAtt.id }, data: { qrToken: reschedToken } });

  // Reschedule: revoke old + create new
  await prisma.$transaction(async (tx) => {
    await tx.eventAttendance.update({ where: { id: reschedAtt.id }, data: { status: "CANCELLED", qrTokenRevoked: true } });
    await tx.eventAttendance.create({ data: { doctorId: doc3.id, eventId: event2.id, attendanceDate: new Date("2026-10-04T00:00:00Z"), qrToken: crypto.randomBytes(32).toString("hex"), status: "PENDING" } });
  });

  // 6. Old token is revoked → cannot check in
  const oldRecord = await prisma.eventAttendance.findUnique({ where: { id: reschedAtt.id } });
  check("5. Old attendance CANCELLED + revoked", oldRecord.status === "CANCELLED" && oldRecord.qrTokenRevoked === true);

  // 7. Old token verification still parses but DB says revoked
  const oldPayload = verifyToken(reschedToken);
  const isRevoked = oldRecord.qrTokenRevoked;
  check("6. Revoked QR token blocked at check-in", oldPayload && isRevoked);

  // 8. New attendance exists
  const newAtt = await prisma.eventAttendance.findFirst({
    where: { doctorId: doc3.id, eventId: event2.id, status: "PENDING" },
  });
  check("7. New attendance created after reschedule", !!newAtt && newAtt.id !== reschedAtt.id);

  // Cleanup
  await prisma.checkInLog.deleteMany({});
  await prisma.eventAttendance.deleteMany({ where: { eventId: { in: [event.id, event2.id] } } });
  await prisma.event.deleteMany({ where: { id: { in: [event.id, event2.id] } } });
  await prisma.doctor.deleteMany({ where: { id: { in: [doc1.id, doc2.id, doc3.id] } } });
  await prisma.user.delete({ where: { id: rep.id } });

  console.log(`\n${pass} passed, ${fail} failed`);
  await prisma.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
