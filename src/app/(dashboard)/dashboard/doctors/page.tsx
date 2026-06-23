import { requireRole } from "@/server/auth/guards";
import { DoctorsClient } from "@/components/doctors/doctors-client";

export default async function DoctorsPage() {
  const session = await requireRole("ADMIN", "VIEWER");

  return (
    <div className="page space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Doctors</h1>
        </div>
      </div>
      <DoctorsClient isAdmin={session.user.role === "ADMIN"} />
    </div>
  );
}
