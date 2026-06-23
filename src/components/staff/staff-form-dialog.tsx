"use client";

import { useState, useEffect, useTransition } from "react";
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
import { createStaff, updateStaff } from "@/actions/staff-actions";
import type { StaffRole } from "@/shared/schemas/user";

/** Staff row shape passed from the client table. */
export type StaffData = {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  createdAt: string;
};

interface StaffFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: StaffData | null;
  onSuccess?: () => void;
}

interface FormState {
  name: string;
  email: string;
  role: StaffRole;
  password: string;
}

const empty: FormState = {
  name: "",
  email: "",
  role: "MED_REP",
  password: "",
};

const roleOptions: { value: StaffRole; label: string; hint: string }[] = [
  { value: "MED_REP", label: "Med Rep", hint: "Can scan check-ins for assigned events" },
  { value: "VIEWER", label: "Viewer", hint: "Read-only access to the dashboard" },
  { value: "ADMIN", label: "Admin", hint: "Full access, can manage staff" },
];

export function StaffFormDialog({
  open,
  onOpenChange,
  staff,
  onSuccess,
}: StaffFormDialogProps) {
  const [form, setForm] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setForm(
        staff
          ? {
              name: staff.name,
              email: staff.email,
              role: staff.role,
              password: "", // blank = keep existing
            }
          : empty
      );
      setErrors({});
      setServerError("");
    }
  }, [open, staff]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setServerError("");
    startTransition(async () => {
      const res = staff
        ? await updateStaff(staff.id, form)
        : await createStaff(form);
      if (res.ok) {
        onOpenChange(false);
        onSuccess?.();
      } else {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        setServerError(res.error);
      }
    });
  }

  const isEdit = !!staff;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Staff Member" : "Add Staff Member"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the staff member's details. Leave password blank to keep the current one."
              : "Create a new user who can sign in. The password will be hashed automatically."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {serverError && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="staff-name">Name *</Label>
            <Input
              id="staff-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-email">Email *</Label>
            <Input
              id="staff-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email}</p>
            ) : (
              <p className="text-xs text-muted-foreground">Used to sign in.</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-role">Role *</Label>
            <select
              id="staff-role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as StaffRole })}
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
            >
              {roleOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              {roleOptions.find((o) => o.value === form.role)?.hint}
            </p>
            {errors.role && <p className="text-xs text-destructive">{errors.role}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="staff-password">
              {isEdit ? "New Password (optional)" : "Password *"}
            </Label>
            <Input
              id="staff-password"
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              {...(isEdit ? {} : { required: true })}
            />
            {errors.password ? (
              <p className="text-xs text-destructive">{errors.password}</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {isEdit
                  ? "Leave blank to keep the current password."
                  : "At least 8 characters."}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : isEdit ? "Save Changes" : "Add Staff"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
