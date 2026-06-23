"use server";

import { auth } from "@/server/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";

/**
 * Require an authenticated session. Returns the session or redirects to login.
 */
export async function requireAuth() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  return session;
}

/**
 * Require a specific role. Returns the session or throws.
 */
export async function requireRole(
  ...roles: Array<"ADMIN" | "VIEWER" | "MED_REP">
) {
  const session = await requireAuth();
  if (!roles.includes(session.user.role)) {
    redirect("/dashboard");
  }
  return session;
}

/**
 * Check if a med rep is assigned to a specific event.
 * Returns true if the user is assigned, false otherwise.
 */
export async function isRepAssignedToEvent(
  userId: string,
  eventId: string
): Promise<boolean> {
  const assignment = await db.eventStaff.findUnique({
    where: { userId_eventId: { userId, eventId } },
  });
  return !!assignment;
}

/**
 * Require the current med rep to be assigned to the given event.
 * Throws if not a med rep, not assigned, or not authenticated.
 */
export async function requireRepForEvent(eventId: string) {
  const session = await requireAuth();

  if (session.user.role !== "MED_REP" && session.user.role !== "ADMIN") {
    throw new Error("Only MED_REP or ADMIN can access event operations");
  }

  // Admins bypass the assignment check
  if (session.user.role === "ADMIN") {
    return session;
  }

  const assigned = await isRepAssignedToEvent(session.user.id, eventId);
  if (!assigned) {
    throw new Error("You are not assigned to this event");
  }

  return session;
}
