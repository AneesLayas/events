import Link from "next/link";
import { Calendar } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-slate-50 px-4">
      <main className="w-full max-w-md text-center">
        {/* Brand header */}
        <div className="mb-8">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/25">
            <Calendar className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Event Organizer
          </h1>
          <p className="mt-3 text-base text-slate-500">
            Doctor event scheduling, QR code dispatch, and WhatsApp notifications
            — all in one secure platform.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          <Link
            href="/login"
            className="flex w-full items-center justify-center rounded-lg bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-md transition-colors hover:bg-brand-700"
          >
            Sign In to Dashboard
          </Link>
          <Link
            href="/scan"
            className="flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            Med Rep Scanner
          </Link>
        </div>
      </main>
    </div>
  );
}
