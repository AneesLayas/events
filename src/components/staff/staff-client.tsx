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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  StaffFormDialog,
  type StaffData,
} from "./staff-form-dialog";
import {
  deactivateStaff,
  setStaffPassword,
  getCurrentStaffId,
} from "@/actions/staff-actions";
import type { StaffRole } from "@/shared/schemas/user";

const roleBadge: Record<StaffRole, string> = {
  ADMIN: "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-600/20",
  VIEWER: "bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-500/10",
  MED_REP: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20",
};

export function StaffClient() {
  const [staff, setStaff] = useState<StaffData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<StaffData | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // password reset dialog state
  const [pwOpen, setPwOpen] = useState(false);
  const [pwTarget, setPwTarget] = useState<StaffData | null>(null);
  const [pwValue, setPwValue] = useState("");
  const [pwError, setPwError] = useState("");

  const fetchStaff = useCallback(async (query?: string) => {
    try {
      const params = query ? `?q=${encodeURIComponent(query)}` : "";
      const res = await fetch(`/api/staff${params}`);
      if (!res.ok) return;
      const data = await res.json();
      setStaff(data);
    } catch {
      // silently ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStaff();
    getCurrentStaffId().then(setCurrentUserId);
  }, [fetchStaff]);

  function flash(type: "success" | "error", text: string) {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  }

  function mutate() {
    fetchStaff(search);
  }

  function handleSearch(value: string) {
    setSearch(value);
    fetchStaff(value);
  }

  function handleEdit(s: StaffData) {
    setEditing(s);
    setDialogOpen(true);
  }

  function handleAdd() {
    setEditing(null);
    setDialogOpen(true);
  }

  function handleDialogSuccess() {
    setDialogOpen(false);
    setEditing(null);
    flash("success", editing ? "Staff member updated" : "Staff member added");
    mutate();
  }

  function handleDeactivate(s: StaffData) {
    if (!confirm(
      `Deactivate ${s.name}? They will no longer be able to sign in. ` +
      `Their history is preserved and the account can be reactivated later.`
    )) {
      return;
    }
    setMessage(null);
    startTransition(async () => {
      const res = await deactivateStaff(s.id);
      if (res.ok) {
        flash("success", `${s.name} deactivated`);
        mutate();
      } else {
        flash("error", res.error);
      }
    });
  }

  function openPasswordDialog(s: StaffData) {
    setPwTarget(s);
    setPwValue("");
    setPwError("");
    setPwOpen(true);
  }

  function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pwTarget) return;
    setPwError("");
    startTransition(async () => {
      const res = await setStaffPassword(pwTarget.id, { password: pwValue });
      if (res.ok) {
        setPwOpen(false);
        setPwTarget(null);
        flash(
          "success",
          "Password updated — the account is active and can sign in."
        );
        mutate();
      } else {
        if (res.fieldErrors?.password) setPwError(res.fieldErrors.password);
        else setPwError(res.error);
      }
    });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-500">
        Loading staff...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {message && (
        <div
          className={`rounded-md px-3 py-2 text-sm ${
            message.type === "success"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          className="h-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        <button
          onClick={handleAdd}
          className="ml-auto inline-flex h-10 items-center justify-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-brand-700"
        >
          Add Staff
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50">
            <TableRow className="hover:bg-transparent border-slate-200">
              <TableHead className="font-semibold text-slate-900">Name</TableHead>
              <TableHead className="font-semibold text-slate-900">Email</TableHead>
              <TableHead className="font-semibold text-slate-900">Role</TableHead>
              <TableHead className="font-semibold text-slate-900">Status</TableHead>
              <TableHead className="text-right font-semibold text-slate-900">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-slate-500 py-8">
                  No staff found.
                </TableCell>
              </TableRow>
            ) : (
              staff.map((s) => {
                const isSelf = s.id === currentUserId;
                return (
                  <TableRow key={s.id} className="border-slate-100 hover:bg-slate-50/50">
                    <TableCell className="font-medium text-slate-900 flex items-center gap-3">
                      <div className="size-8 rounded-full bg-brand-50 flex items-center justify-center text-xs font-semibold text-brand-700 ring-1 ring-brand-600/20">
                        {s.name.charAt(0)}
                      </div>
                      {s.name}
                      {isSelf && (
                        <span className="text-xs text-slate-400">(you)</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-sm text-slate-600">
                      {s.email}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ${roleBadge[s.role]}`}
                      >
                        {s.role.replace("_", " ")}
                      </span>
                    </TableCell>
                    <TableCell>
                      {s.active ? (
                        <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-500 ring-1 ring-inset ring-slate-400/30">
                          Inactive
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => handleEdit(s)}
                        disabled={pending}
                        className="text-sm font-medium text-brand-600 hover:text-brand-800 disabled:opacity-50 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => openPasswordDialog(s)}
                        disabled={pending}
                        className="text-sm font-medium text-slate-600 hover:text-slate-800 disabled:opacity-50 transition-colors"
                      >
                        Password
                      </button>
                      {s.active ? (
                        <button
                          onClick={() => handleDeactivate(s)}
                          disabled={pending || isSelf}
                          title={isSelf ? "You cannot deactivate yourself" : undefined}
                          className="text-sm font-medium text-red-600 hover:text-red-800 disabled:opacity-50 transition-colors"
                        >
                          Deactivate
                        </button>
                      ) : (
                        <button
                          onClick={() => openPasswordDialog(s)}
                          disabled={pending}
                          className="text-sm font-medium text-emerald-600 hover:text-emerald-800 disabled:opacity-50 transition-colors"
                        >
                          Reactivate
                        </button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <StaffFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        staff={editing}
        onSuccess={handleDialogSuccess}
      />

      {/* Password (re)set dialog */}
      <Dialog open={pwOpen} onOpenChange={setPwOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pwTarget?.active ? "Set Password" : "Reactivate Account"}
            </DialogTitle>
            <DialogDescription>
              {pwTarget
                ? `Set a new password for ${pwTarget.name}. They will use it to sign in.`
                : null}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {pwError && (
              <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {pwError}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="staff-new-password">New Password</Label>
              <Input
                id="staff-new-password"
                type="password"
                autoComplete="new-password"
                value={pwValue}
                onChange={(e) => setPwValue(e.target.value)}
                required
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                At least 8 characters.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPwOpen(false)}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : "Save Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
