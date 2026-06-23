"use server";

import { revalidatePath } from "next/cache";
import { hash } from "bcryptjs";
import { db } from "@/lib/db";
import { auth } from "@/server/auth";
import { requireRole } from "@/server/auth/guards";
import { Prisma, Role } from "@prisma/client";
import {
  staffCreateSchema,
  staffUpdateSchema,
  staffPasswordSchema,
  staffSearchSchema,
  type StaffRole,
} from "@/shared/schemas/user";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function isUniqueViolation(e: unknown): boolean {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
  );
}

function fieldErrorsFromZod(error: import("zod").ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/**
 * Public shape returned to the client — never includes passwordHash.
 */
export type StaffDTO = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean; // passwordHash !== null
  createdAt: string;
};

function toDTO(u: {
  id: string;
  name: string;
  email: string;
  role: Role;
  passwordHash: string | null;
  createdAt: Date;
}): StaffDTO {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role as StaffRole,
    active: u.passwordHash !== null,
    createdAt: u.createdAt.toISOString(),
  };
}

/**
 * Count active admins (those who can still log in). Used to prevent
 * deactivating / demoting the last remaining administrator.
 */
async function countActiveAdmins(): Promise<number> {
  return db.user.count({
    where: { role: "ADMIN", passwordHash: { not: null } },
  });
}

/**
 * List staff (all roles) with optional search. ADMIN-only.
 */
export async function listStaff(search?: string): Promise<ActionResult<StaffDTO[]>> {
  await requireRole("ADMIN");

  const { query } = staffSearchSchema.parse({ query: search });
  const where: Prisma.UserWhereInput = {};
  if (query) {
    where.OR = [
      { name: { contains: query, mode: "insensitive" } },
      { email: { contains: query, mode: "insensitive" } },
    ];
  }

  const users = await db.user.findMany({
    where,
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      passwordHash: true,
      createdAt: true,
    },
  });

  return { ok: true, data: users.map(toDTO) };
}

/**
 * Create a new staff member (ADMIN only). Password is hashed server-side.
 */
export async function createStaff(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  await requireRole("ADMIN");

  const parsed = staffCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Validation failed",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }
  const data = parsed.data;

  try {
    const user = await db.user.create({
      data: {
        name: data.name,
        email: data.email,
        role: data.role,
        passwordHash: await hash(data.password, 10),
      },
    });
    revalidatePath("/dashboard/staff");
    return { ok: true, data: { id: user.id } };
  } catch (e) {
    if (isUniqueViolation(e)) {
      return {
        ok: false,
        error: "A user with this email already exists",
        fieldErrors: { email: "This email is already registered" },
      };
    }
    console.error("createStaff error:", e);
    return { ok: false, error: "Failed to create staff member. Please try again." };
  }
}

/**
 * Update name / email / role (and optionally rotate password). ADMIN only.
 *
 * Safety guards:
 *  - Cannot change your own role (prevents self-lockout / self-promotion abuse).
 *  - Cannot demote the last active admin to a non-admin role.
 */
export async function updateStaff(
  id: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireRole("ADMIN");

  const parsed = staffUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Validation failed",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }
  const data = parsed.data;

  // Load the target to inspect current state.
  const existing = await db.user.findUnique({ where: { id } });
  if (!existing) {
    return { ok: false, error: "Staff member not found" };
  }

  // Self-role-change guard.
  if (
    id === session.user.id &&
    existing.role !== data.role
  ) {
    return {
      ok: false,
      error: "You cannot change your own role",
      fieldErrors: { role: "Ask another admin to change your role" },
    };
  }

  // Last-active-admin guard: demoting the final ADMIN off the ADMIN role.
  if (existing.role === "ADMIN" && data.role !== "ADMIN") {
    if ((await countActiveAdmins()) <= 1) {
      return {
        ok: false,
        error: "This is the last active admin — promote another user to admin first.",
        fieldErrors: { role: "At least one active admin must remain" },
      };
    }
  }

  try {
    const updateData: Prisma.UserUpdateInput = {
      name: data.name,
      email: data.email,
      role: data.role,
    };
    if (data.password && data.password.length > 0) {
      updateData.passwordHash = await hash(data.password, 10);
    }

    await db.user.update({ where: { id }, data: updateData });
    revalidatePath("/dashboard/staff");
    return { ok: true, data: { id } };
  } catch (e) {
    if (isUniqueViolation(e)) {
      return {
        ok: false,
        error: "A user with this email already exists",
        fieldErrors: { email: "This email is already registered" },
      };
    }
    console.error("updateStaff error:", e);
    return { ok: false, error: "Failed to update staff member" };
  }
}

/**
 * Set a new password (or set one to reactivate an inactive account). ADMIN only.
 */
export async function setStaffPassword(
  id: string,
  input: unknown
): Promise<ActionResult> {
  await requireRole("ADMIN");

  const parsed = staffPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Validation failed",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  const existing = await db.user.findUnique({ where: { id } });
  if (!existing) {
    return { ok: false, error: "Staff member not found" };
  }

  await db.user.update({
    where: { id },
    data: { passwordHash: await hash(parsed.data.password, 10) },
  });
  revalidatePath("/dashboard/staff");
  return { ok: true, data: undefined };
}

/**
 * Deactivate a staff member — revoke login without deleting the row, so
 * referential history (CheckInLog.repId, EventStaff, EventAttendance) stays
 * intact and the action is fully reversible. ADMIN only.
 *
 * Guards:
 *  - Cannot deactivate yourself.
 *  - Cannot deactivate the last active admin.
 */
export async function deactivateStaff(id: string): Promise<ActionResult> {
  const session = await requireRole("ADMIN");

  if (id === session.user.id) {
    return { ok: false, error: "You cannot deactivate your own account" };
  }

  const existing = await db.user.findUnique({ where: { id } });
  if (!existing) {
    return { ok: false, error: "Staff member not found" };
  }
  if (existing.passwordHash === null) {
    return { ok: false, error: "This account is already inactive" };
  }

  if (existing.role === "ADMIN" && (await countActiveAdmins()) <= 1) {
    return {
      ok: false,
      error: "This is the last active admin — promote another admin before deactivating.",
    };
  }

  await db.user.update({ where: { id }, data: { passwordHash: null } });
  revalidatePath("/dashboard/staff");
  return { ok: true, data: undefined };
}

/**
 * Convenience for the auth() consumer — the current session, used by client
 * components to know their own id (for the "you can't edit yourself" UX).
 */
export async function getCurrentStaffId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}
