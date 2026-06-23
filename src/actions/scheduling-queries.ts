import { db } from "@/lib/db";
import { requireRole } from "@/server/auth/guards";

/**
 * Get list of available med reps (for staff assignment dropdown).
 */
export async function getMedReps() {
  await requireRole("ADMIN");
  return db.user.findMany({
    where: { role: "MED_REP" },
    orderBy: { name: "asc" },
  });
}

/**
 * Get all doctors for the schedule dropdown.
 */
export async function getDoctorsForScheduling() {
  await requireRole("ADMIN", "VIEWER", "MED_REP");
  return db.doctor.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" },
  });
}
