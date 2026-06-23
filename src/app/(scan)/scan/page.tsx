import { auth } from "@/server/auth";
import { redirect } from "next/navigation";
import { ScannerApp } from "@/components/scanner/scanner-app";

export default async function ScanPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login?callbackUrl=/scan");
  }

  if (session.user.role !== "MED_REP" && session.user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return (
    <ScannerApp
      user={{
        id: session.user.id,
        name: session.user.name,
        role: session.user.role,
      }}
    />
  );
}
