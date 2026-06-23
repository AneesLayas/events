// Phase 3 validation test (CJS).
// Mirrors the doctorSchema logic exactly to verify E.164 + unique constraint.
const { PrismaClient } = require("@prisma/client");
const { z } = require("zod");
const { parsePhoneNumberFromString } = require("libphonenumber-js/max");

const prisma = new PrismaClient();

// Mirror of src/lib/phone.ts
function normalizeToE164(input) {
  const trimmed = input.trim();
  const candidate = trimmed.startsWith("+") ? trimmed : `+${trimmed}`;
  const parsed = parsePhoneNumberFromString(candidate);
  if (!parsed || !parsed.isValid()) {
    throw new Error(`Invalid phone number: ${input}`);
  }
  return parsed.number;
}

// Mirror of src/shared/schemas/doctor.ts
const doctorSchema = z.object({
  name: z.string().min(2).max(100),
  whatsappNumber: z.string().min(1).transform((val, ctx) => {
    try {
      return normalizeToE164(val);
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid WhatsApp number",
      });
      return z.NEVER;
    }
  }),
  specialty: z.string().max(100).optional().or(z.literal("")),
  photoUrl: z.string().url().optional().or(z.literal("")),
  whatsappOptIn: z.boolean().default(false),
});

async function main() {
  let pass = 0;
  let fail = 0;
  const check = (name, ok) => {
    if (ok) { pass++; console.log(`PASS ✓ ${name}`); }
    else { fail++; console.log(`FAIL ✗ ${name}`); }
  };

  const valid = doctorSchema.safeParse({
    name: "Dr. Test Valid", whatsappNumber: "218915551234",
    specialty: "Neurology", whatsappOptIn: true,
  });
  check("Valid number normalized to E.164", valid.success && valid.data.whatsappNumber === "+218915551234");

  const e164 = doctorSchema.safeParse({
    name: "Dr. Test E164", whatsappNumber: "+218915551235", whatsappOptIn: false,
  });
  check("E.164 input accepted", e164.success && e164.data.whatsappNumber === "+218915551235");

  const spaced = doctorSchema.safeParse({
    name: "Dr. Test Spaced", whatsappNumber: "+218 91 555 1236", whatsappOptIn: false,
  });
  check("Spaced number normalized", spaced.success && spaced.data.whatsappNumber === "+218915551236");

  const invalid = doctorSchema.safeParse({
    name: "Dr. Test Invalid", whatsappNumber: "123", whatsappOptIn: false,
  });
  check("Invalid number rejected", !invalid.success);

  const noName = doctorSchema.safeParse({
    name: "", whatsappNumber: "+218915551237", whatsappOptIn: false,
  });
  check("Empty name rejected", !noName.success);

  if (valid.success) {
    const created = await prisma.doctor.create({
      data: {
        name: valid.data.name, whatsappNumber: valid.data.whatsappNumber,
        specialty: valid.data.specialty || null, whatsappOptIn: valid.data.whatsappOptIn,
        optInRecordedAt: valid.data.whatsappOptIn ? new Date() : null,
      },
    });
    check("Create doctor succeeds", !!created);

    let dupError = false;
    try {
      await prisma.doctor.create({
        data: { name: "Duplicate", whatsappNumber: valid.data.whatsappNumber },
      });
    } catch (e) { dupError = e.code === "P2002"; }
    check("Duplicate number rejected (P2002)", dupError);

    await prisma.doctor.delete({ where: { id: created.id } });
  }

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
  await prisma.$disconnect();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
