// Phase 5 validation test: scheduling + unique constraint + capacity + staff.
const { PrismaClient, Role } = require("@prisma/client");
const crypto = require("crypto");
const prisma = new PrismaClient();

async function main() {
  let pass = 0, fail = 0;
  const check = (name, ok) => {
    if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
    else { fail++; console.log(`FAIL ✗ ${name}`); }
  };

  // Setup: a 3-day event (Jul 20-22), a doctor, capacity 2/day
  const event = await prisma.event.create({
    data: {
      name: "Sched Test Event",
      startDate: new Date("2026-07-20T00:00:00Z"),
      endDate: new Date("2026-07-22T00:00:00Z"),
      location: "Test",
      timezone: "UTC",
      capacityPerDay: 2,
    },
  });
  const doc1 = await prisma.doctor.create({ data: { name: "Sched Doc 1", whatsappNumber: "+218916000001" } });
  const doc2 = await prisma.doctor.create({ data: { name: "Sched Doc 2", whatsappNumber: "+218916000002" } });
  const doc3 = await prisma.doctor.create({ data: { name: "Sched Doc 3", whatsappNumber: "+218916000003" } });

  // 1. Schedule doctor on a valid day
  const a1 = await prisma.eventAttendance.create({
    data: { doctorId: doc1.id, eventId: event.id, attendanceDate: new Date("2026-07-20T00:00:00Z"), qrToken: crypto.randomBytes(32).toString("hex") },
  });
  check("Schedule doctor on valid day", !!a1);

  // 2. Unique constraint: same doctor + event + day → P2002
  let dupErr = false;
  try {
    await prisma.eventAttendance.create({
      data: { doctorId: doc1.id, eventId: event.id, attendanceDate: new Date("2026-07-20T00:00:00Z"), qrToken: crypto.randomBytes(32).toString("hex") },
    });
  } catch (e) { dupErr = e.code === "P2002"; }
  check("Duplicate schedule rejected (P2002)", dupErr);

  // 3. Same doctor on a DIFFERENT day is allowed (multi-day)
  const a2 = await prisma.eventAttendance.create({
    data: { doctorId: doc1.id, eventId: event.id, attendanceDate: new Date("2026-07-21T00:00:00Z"), qrToken: crypto.randomBytes(32).toString("hex") },
  });
  check("Same doctor on different day allowed", !!a2);

  // 4. Different doctor on same day allowed (up to capacity)
  const a3 = await prisma.eventAttendance.create({
    data: { doctorId: doc2.id, eventId: event.id, attendanceDate: new Date("2026-07-20T00:00:00Z"), qrToken: crypto.randomBytes(32).toString("hex") },
  });
  check("Different doctor on same day allowed", !!a3);

  // 5. Capacity check: day is now full (2/2), count reflects it
  const count = await prisma.eventAttendance.count({
    where: { eventId: event.id, attendanceDate: new Date("2026-07-20T00:00:00Z"), status: { not: "CANCELLED" } },
  });
  check("Capacity count = 2", count === 2);

  // 6. Cancellation revokes token + sets CANCELLED
  await prisma.eventAttendance.update({
    where: { id: a3.id },
    data: { status: "CANCELLED", qrTokenRevoked: true },
  });
  const cancelled = await prisma.eventAttendance.findUnique({ where: { id: a3.id } });
  check("Cancel sets status + revokes token", cancelled.status === "CANCELLED" && cancelled.qrTokenRevoked);

  // 7. QR token is opaque (64 hex chars = 32 bytes)
  check("QR token is 64-char hex", /^[0-9a-f]{64}$/.test(a1.qrToken));

  // 8. Staff assignment: create med rep, assign to event
  const rep = await prisma.user.create({ data: { email: "schedrep@test.com", name: "Sched Rep", role: Role.MED_REP, passwordHash: "x" } });
  const assignment = await prisma.eventStaff.create({ data: { userId: rep.id, eventId: event.id } });
  check("Assign med rep to event", !!assignment);

  // 9. Duplicate staff assignment → unique violation
  let staffDup = false;
  try {
    await prisma.eventStaff.create({ data: { userId: rep.id, eventId: event.id } });
  } catch (e) { staffDup = e.code === "P2002"; }
  check("Duplicate staff assignment rejected", staffDup);

  // Cleanup
  await prisma.checkInLog.deleteMany({});
  await prisma.eventAttendance.deleteMany({ where: { eventId: event.id } });
  await prisma.eventStaff.deleteMany({ where: { eventId: event.id } });
  await prisma.event.delete({ where: { id: event.id } });
  await prisma.doctor.deleteMany({ where: { id: { in: [doc1.id, doc2.id, doc3.id] } } });
  await prisma.user.delete({ where: { id: rep.id } });

  console.log(`\n${pass} passed, ${fail} failed`);
  await prisma.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
