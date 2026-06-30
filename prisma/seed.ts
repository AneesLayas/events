import { PrismaClient, Role } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // ── Admin user ────────────────────────────────────
  const adminPassword = await hash("admin123", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@eventorganizer.com" },
    update: {},
    create: {
      email: "admin@eventorganizer.com",
      name: "Admin User",
      role: Role.ADMIN,
      passwordHash: adminPassword,
    },
  });
  console.log(`✅ Admin user: ${admin.email}`);

  // ── Viewer user ──────────────────────────────────
  const viewerPassword = await hash("viewer123", 10);
  const viewer = await prisma.user.upsert({
    where: { email: "viewer@eventorganizer.com" },
    update: {},
    create: {
      email: "viewer@eventorganizer.com",
      name: "Viewer User",
      role: Role.VIEWER,
      passwordHash: viewerPassword,
    },
  });
  console.log(`✅ Viewer user: ${viewer.email}`);

  // ── Med Rep user ─────────────────────────────────
  const repPassword = await hash("rep123", 10);
  const rep = await prisma.user.upsert({
    where: { email: "rep@eventorganizer.com" },
    update: {},
    create: {
      email: "rep@eventorganizer.com",
      name: "Med Rep User",
      role: Role.MED_REP,
      passwordHash: repPassword,
    },
  });
  console.log(`✅ Med Rep user: ${rep.email}`);

  // ── Sample event ─────────────────────────────────
  const event = await prisma.event.upsert({
    where: { id: "sample-event-001" },
    update: {},
    create: {
      id: "sample-event-001",
      name: "Medical Conference 2026",
      startDate: new Date("2026-07-15"),
      endDate: new Date("2026-07-17"),
      location: "Tripoli Medical Center",
      description: "Annual medical conference for healthcare professionals.",
      timezone: "Africa/Tripoli",
      capacityPerDay: 100,
    },
  });
  console.log(`✅ Sample event: ${event.name}`);

  // ── Sample doctors (idempotent) ─────────────────
  const doctorData = [
    { name: "Dr. Ahmed Benali", whatsappNumber: "+218912345678", specialty: "Cardiology", optIn: true },
    { name: "Dr. Fatima Omar", whatsappNumber: "+218912345679", specialty: "Pediatrics", optIn: true },
    { name: "Dr. Khalil Mansour", whatsappNumber: "+218912345680", specialty: "Orthopedics", optIn: false },
  ];

  const doctors = [];
  for (const d of doctorData) {
    const doctor = await prisma.doctor.upsert({
      where: { whatsappNumber: d.whatsappNumber },
      update: {},
      create: {
        name: d.name,
        whatsappNumber: d.whatsappNumber,
        specialty: d.specialty,
        whatsappOptIn: d.optIn,
        optInRecordedAt: d.optIn ? new Date() : null,
      },
    });
    doctors.push(doctor);
  }
  console.log(`✅ ${doctors.length} sample doctors`);

  // ── Assign med rep to event (idempotent) ────────
  await prisma.eventStaff.upsert({
    where: { userId_eventId: { userId: rep.id, eventId: event.id } },
    update: {},
    create: { userId: rep.id, eventId: event.id },
  });
  console.log(`✅ Med Rep assigned to event`);

  // ── Sample registrations + scheduled days (idempotent) ──────────────
  const crypto = await import("crypto");
  for (const [i, doctor] of doctors.entries()) {
    const date = new Date("2026-07-15");
    date.setDate(date.getDate() + i);

    const registration = await prisma.eventRegistration.upsert({
      where: {
        doctorId_eventId: {
          doctorId: doctor.id,
          eventId: event.id,
        },
      },
      update: {},
      create: {
        doctorId: doctor.id,
        eventId: event.id,
        qrToken: crypto.randomBytes(32).toString("hex"),
        status: "PENDING",
      },
    });

    await prisma.scheduledDay.upsert({
      where: {
        registrationId_attendanceDate: {
          registrationId: registration.id,
          attendanceDate: date,
        },
      },
      update: {},
      create: {
        registrationId: registration.id,
        attendanceDate: date,
      },
    });
  }
  console.log(`✅ ${doctors.length} registration records`);

  console.log("🎉 Seed completed!");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
