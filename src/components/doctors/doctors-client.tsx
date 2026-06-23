"use client";

import { useState, useEffect, useTransition, useCallback } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DoctorFormDialog, type DoctorData } from "./doctor-form-dialog";
import { deleteDoctor } from "@/actions/doctor-actions";

interface DoctorsClientProps {
  isAdmin: boolean;
}

export function DoctorsClient({ isAdmin }: DoctorsClientProps) {
  const [doctors, setDoctors] = useState<DoctorData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DoctorData | null>(null);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchDoctors = useCallback(async (query?: string) => {
    try {
      const params = query ? `?q=${encodeURIComponent(query)}` : "";
      const res = await fetch(`/api/doctors${params}`);
      if (!res.ok) return;
      const data = await res.json();
      setDoctors(data);
    } catch {
      // silently retry
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  function flash(type: "success" | "error", text: string) {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  }

  function mutate() {
    fetchDoctors(search);
  }

  function handleSearch(value: string) {
    setSearch(value);
    fetchDoctors(value);
  }

  function handleEdit(doctor: DoctorData) {
    setEditing(doctor);
    setDialogOpen(true);
  }

  function handleAdd() {
    setEditing(null);
    setDialogOpen(true);
  }

  function handleDialogSuccess() {
    setDialogOpen(false);
    setEditing(null);
    flash("success", editing ? "Doctor updated successfully" : "Doctor added successfully");
    mutate();
  }

  function handleDelete(id: string) {
    if (!confirm("Are you sure you want to delete this doctor? They can be re-added later.")) return;
    setMessage(null);
    startTransition(async () => {
      const res = await deleteDoctor(id);
      if (res.ok) {
        flash("success", "Doctor deleted successfully");
        mutate();
      } else {
        flash("error", res.error);
      }
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500">
        Loading doctors...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {message && (
        <div className={`rounded-md px-3 py-2 text-sm ${
          message.type === "success"
            ? "bg-green-50 text-green-700 border border-green-200"
            : "bg-red-50 text-red-700 border border-red-200"
        }`}>
          {message.text}
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder="Search by name, number, or specialty..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          className="h-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        {isAdmin && (
          <button
            onClick={handleAdd}
            className="ml-auto inline-flex h-10 items-center justify-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-brand-700"
          >
            Add Doctor
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow className="hover:bg-transparent border-slate-200">
              <TableHead className="font-semibold text-slate-900">Name</TableHead>
              <TableHead className="font-semibold text-slate-900">WhatsApp</TableHead>
              <TableHead className="font-semibold text-slate-900">Specialty</TableHead>
              <TableHead className="font-semibold text-slate-900">Opt-in</TableHead>
              {isAdmin && <TableHead className="text-right font-semibold text-slate-900">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {doctors.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={isAdmin ? 5 : 4}
                  className="text-center text-slate-500 py-8"
                >
                  No doctors found.
                </TableCell>
              </TableRow>
            ) : (
              doctors.map((doctor) => (
                <TableRow key={doctor.id} className="border-slate-100 hover:bg-slate-50/50">
                  <TableCell className="font-medium text-slate-900 flex items-center gap-3">
                    {doctor.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={doctor.photoUrl}
                        alt={doctor.name}
                        className="size-8 rounded-full object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div className="size-8 rounded-full bg-brand-50 flex items-center justify-center text-xs font-semibold text-brand-700 ring-1 ring-brand-600/20">
                        {doctor.name.charAt(0)}
                      </div>
                    )}
                    {doctor.name}
                  </TableCell>
                  <TableCell className="font-mono text-sm text-slate-600">
                    {doctor.whatsappNumber}
                  </TableCell>
                  <TableCell className="text-slate-600">{doctor.specialty || "—"}</TableCell>
                  <TableCell>
                    {doctor.whatsappOptIn ? (
                      <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">Opted in</span>
                    ) : (
                      <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10">Not opted in</span>
                    )}
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right space-x-2">
                      <button
                        onClick={() => handleEdit(doctor)}
                        disabled={pending}
                        className="text-sm font-medium text-brand-600 hover:text-brand-800 disabled:opacity-50 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(doctor.id)}
                        disabled={pending}
                        className="text-sm font-medium text-red-600 hover:text-red-800 disabled:opacity-50 transition-colors"
                      >
                        Delete
                      </button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <DoctorFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        doctor={editing}
        onSuccess={handleDialogSuccess}
      />
    </div>
  );
}
