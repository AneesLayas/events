import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/server/auth";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Only ACTIVE reps (those who can still log in) are assignable to events,
  // so exclude deactivated accounts (passwordHash = null).
  const medReps = await db.user.findMany({
    where: { role: "MED_REP", passwordHash: { not: null } },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });

  return NextResponse.json(medReps);
}
