"use client";

import { useState, useTransition } from "react";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { assignStaff, removeStaff } from "@/actions/scheduling-actions";

type StaffMember = {
  id: string;
  user: { id: string; name: string; email: string };
};

type MedRep = {
  id: string;
  name: string;
  email: string;
};

interface StaffPanelProps {
  eventId: string;
  isAdmin: boolean;
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function StaffPanel({ eventId, isAdmin }: StaffPanelProps) {
  const { data: rosterData, isLoading: rosterLoading, mutate: mutateRoster } = useSWR(
    `/api/events/${eventId}/roster`,
    fetcher
  );
  const { data: repsData, isLoading: repsLoading } = useSWR(`/api/med-reps`, fetcher);

  const staff: StaffMember[] = rosterData?.staff ?? [];
  const medReps: MedRep[] = repsData ?? [];

  const [selectedUser, setSelectedUser] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const assignedIds = new Set(staff.map((s) => s.user.id));
  const available = medReps.filter((m) => !assignedIds.has(m.id));

  function flash(type: "success" | "error", text: string) {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  }

  function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    setMessage(null);
    startTransition(async () => {
      const res = await assignStaff({ userId: selectedUser, eventId });
      if (res.ok) {
        setSelectedUser("");
        flash("success", "Med rep assigned successfully");
        mutateRoster();
      } else {
        flash("error", res.error);
      }
    });
  }

  function handleRemove(id: string) {
    if (!confirm("Remove this rep from the event?")) return;
    setMessage(null);
    startTransition(async () => {
      const res = await removeStaff(id);
      if (res.ok) {
        flash("success", "Med rep removed successfully");
        mutateRoster();
      } else {
        flash("error", res.error);
      }
    });
  }

  if (rosterLoading || repsLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500">
        Loading staff...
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

      {isAdmin && (
        <form onSubmit={handleAssign} className="flex items-end gap-2 rounded-md border border-slate-200 bg-white p-3 shadow-sm">
          <div className="space-y-1">
            <label className="text-xs text-slate-500 font-medium">Assign med rep</label>
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 min-w-[200px]"
              required
            >
              <option value="">Select med rep...</option>
              {available.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.email})
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={pending || !selectedUser || available.length === 0}
            className="inline-flex h-9 items-center justify-center rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-50"
          >
            {pending ? "Assigning..." : "Assign"}
          </button>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow className="hover:bg-transparent border-slate-200">
              <TableHead className="font-semibold text-slate-900">Name</TableHead>
              <TableHead className="font-semibold text-slate-900">Email</TableHead>
              {isAdmin && <TableHead className="text-right font-semibold text-slate-900">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 3 : 2} className="text-center text-slate-500 py-8">
                  No med reps assigned to this event yet.
                </TableCell>
              </TableRow>
            ) : (
              staff.map((s) => (
                <TableRow key={s.id} className="border-slate-100 hover:bg-slate-50/50">
                  <TableCell className="font-medium text-slate-900">{s.user.name}</TableCell>
                  <TableCell className="text-slate-600">{s.user.email}</TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      <button
                        onClick={() => handleRemove(s.id)}
                        disabled={pending}
                        className="text-sm font-medium text-red-600 hover:text-red-800 disabled:opacity-50 transition-colors"
                      >
                        Remove
                      </button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
