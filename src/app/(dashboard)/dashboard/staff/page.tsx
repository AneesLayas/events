import { requireRole } from "@/server/auth/guards";
import { StaffClient } from "@/components/staff/staff-client";

export default async function StaffPage() {
  await requireRole("ADMIN");

  return (
    <div className="page space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Staff</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage admins, viewers, and medical reps who can sign in.
          </p>
        </div>
      </div>
      <StaffClient />
    </div>
  );
}
