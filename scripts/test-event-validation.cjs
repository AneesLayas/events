// Phase 4 validation test: event schema + date-range constraint + DB check.
const { PrismaClient } = require("@prisma/client");
const { z } = require("zod");

const prisma = new PrismaClient();

// Mirror of src/shared/schemas/event.ts
const COMMON_TIMEZONES_OK = (tz) => {
  try { Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
};
const eventSchema = z
  .object({
    name: z.string().min(2).max(200),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    location: z.string().min(1).max(200),
    description: z.string().max(2000).optional().or(z.literal("")),
    timezone: z.string().min(1).refine(COMMON_TIMEZONES_OK),
    capacityPerDay: z.number().int().positive().optional(),
  })
  .refine((d) => d.endDate >= d.startDate, { message: "end before start", path: ["endDate"] });

async function main() {
  let pass = 0, fail = 0;
  const check = (name, ok) => {
    if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
    else { fail++; console.log(`FAIL ✗ ${name}`); }
  };

  // 1. Valid event
  const valid = eventSchema.safeParse({
    name: "Test Conf",
    startDate: "2026-08-01",
    endDate: "2026-08-03",
    location: "Tripoli",
    timezone: "Africa/Tripoli",
    capacityPerDay: 50,
  });
  check("Valid event accepted", valid.success);

  // 2. Invalid range (end before start) rejected
  const badRange = eventSchema.safeParse({
    name: "Bad Range",
    startDate: "2026-08-05",
    endDate: "2026-08-01",
    location: "Tripoli",
    timezone: "Africa/Tripoli",
  });
  check("End before start rejected", !badRange.success);

  // 3. Same-day event allowed (end >= start)
  const sameDay = eventSchema.safeParse({
    name: "Same Day",
    startDate: "2026-08-01",
    endDate: "2026-08-01",
    location: "Tripoli",
    timezone: "Africa/Tripoli",
  });
  check("Same-day event allowed", sameDay.success);

  // 4. Invalid timezone rejected
  const badTz = eventSchema.safeParse({
    name: "Bad TZ",
    startDate: "2026-08-01",
    endDate: "2026-08-02",
    location: "X",
    timezone: "Not/A_Real_Tz",
  });
  check("Invalid timezone rejected", !badTz.success);

  // 5. Empty location rejected
  const noLoc = eventSchema.safeParse({
    name: "No Loc",
    startDate: "2026-08-01",
    endDate: "2026-08-02",
    location: "",
    timezone: "UTC",
  });
  check("Empty location rejected", !noLoc.success);

  // 6. Negative capacity rejected
  const negCap = eventSchema.safeParse({
    name: "Neg Cap",
    startDate: "2026-08-01",
    endDate: "2026-08-02",
    location: "X",
    timezone: "UTC",
    capacityPerDay: -5,
  });
  check("Negative capacity rejected", !negCap.success);

  // 7. DB-level check constraint rejects end < start
  let dbCheckEnforced = false;
  try {
    await prisma.event.create({
      data: {
        name: "DB Constraint Test",
        startDate: new Date("2026-08-10"),
        endDate: new Date("2026-08-05"),
        location: "X",
        timezone: "UTC",
      },
    });
  } catch (e) {
    // Postgres check constraint violation
    dbCheckEnforced = e.code === "P2002" || (e.message && e.message.includes("events_end_date_after_start_check"));
  }
  check("DB check constraint rejects end < start", dbCheckEnforced);

  // 8. Valid event creates + soft deletes
  if (valid.success) {
    const created = await prisma.event.create({
      data: {
        name: valid.data.name,
        startDate: valid.data.startDate,
        endDate: valid.data.endDate,
        location: valid.data.location,
        timezone: valid.data.timezone,
        capacityPerDay: valid.data.capacityPerDay ?? null,
      },
    });
    check("Valid event creates in DB", !!created);
    await prisma.event.update({ where: { id: created.id }, data: { deletedAt: new Date() } });
    const stillListed = await prisma.event.findFirst({ where: { id: created.id, deletedAt: null } });
    check("Soft-deleted event excluded", !stillListed);
    await prisma.event.delete({ where: { id: created.id } });
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  await prisma.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
