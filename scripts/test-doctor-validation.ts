// Phase 3 validation test: Zod schema + E.164 normalization + unique constraint.
// Runs against the actual DB to verify the full create flow.
import { PrismaClient } from "@prisma/client";
import { doctorSchema } from "../src/shared/schemas/doctor";

const prisma = new PrismaClient();

async function main() {
  let pass = 0;
  let fail = 0;
  const check = (name: string, ok: boolean) => {
    if (ok) { pass++; console.log(`✓ ${name}`); }
    else { fail++; console.log(`✗ FAIL: ${name}`); }
  };

  // 1. Valid E.164 normalization (national digits without +)
  const valid = doctorSchema.safeParse({
    name: "Dr. Test Valid",
    whatsappNumber: "218915551234",
    specialty: "Neurology",
    whatsappOptIn: true,
  });
  check("Valid number normalized to E.164", valid.success && valid.data.whatsappNumber === "+218915551234");

  // 2. Already-E.164 passes through
  const e164 = doctorSchema.safeParse({
    name: "Dr. Test E164",
    whatsappNumber: "+218915551235",
    whatsappOptIn: false,
  });
  check("E.164 input accepted", e164.success && e164.data.whatsappNumber === "+218915551235");

  // 3. Invalid number rejected
  const invalid = doctorSchema.safeParse({
    name: "Dr. Test Invalid",
    whatsappNumber: "123",
    whatsappOptIn: false,
  });
  check("Invalid number rejected", !invalid.success);

  // 4. Empty name rejected
  const noName = doctorSchema.safeParse({
    name: "",
    whatsappNumber: "+218915551236",
    whatsappOptIn: false,
  });
  check("Empty name rejected", !noName.success);

  // 5. Duplicate number → unique constraint at DB level
  if (valid.success) {
    // First create succeeds
    const created = await prisma.doctor.create({
      data: {
        name: valid.data.name,
        whatsappNumber: valid.data.whatsappNumber,
        specialty: valid.data.specialty || null,
        whatsappOptIn: valid.data.whatsappOptIn,
        optInRecordedAt: valid.data.whatsappOptIn ? new Date() : null,
      },
    });
    check("Create doctor succeeds", !!created);

    // Second create with same number fails (P2002)
    let dupError = false;
    try {
      await prisma.doctor.create({
        data: {
          name: "Duplicate",
          whatsappNumber: valid.data.whatsappNumber,
        },
      });
    } catch (e: any) {
      dupError = e.code === "P2002";
    }
    check("Duplicate number rejected (P2002)", dupError);

    // Cleanup
    await prisma.doctor.delete({ where: { id: created.id } });
  }

  // 6. Soft delete works (deletedAt set, excluded from queries)
  const forDelete = await prisma.doctor.create({
    data: { name: "To Delete", whatsappNumber: "+218915551299" },
  });
  await prisma.doctor.update({ where: { id: forDelete.id }, data: { deletedAt: new Date() } });
  const stillThere = await prisma.doctor.findFirst({
    where: { id: forDelete.id, deletedAt: null },
  });
  check("Soft-deleted doctor excluded from queries", !stillThere);
  await prisma.doctor.delete({ where: { id: forDelete.id } });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
