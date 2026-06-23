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
import { createDoctor, updateDoctor } from "@/actions/doctor-actions";

/** Minimal doctor shape — safe to pass as serialised JSON from client fetch. */
export type DoctorData = {
  id: string;
  name: string;
  whatsappNumber: string;
  specialty: string | null;
  photoUrl: string | null;
  whatsappOptIn: boolean;
  createdAt: string;
};

interface DoctorFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doctor: DoctorData | null;
  onSuccess?: () => void;
}

interface FormState {
  name: string;
  whatsappNumber: string;
  specialty: string;
  photoUrl: string;
  whatsappOptIn: boolean;
}

const empty: FormState = {
  name: "",
  whatsappNumber: "",
  specialty: "",
  photoUrl: "",
  whatsappOptIn: false,
};

export function DoctorFormDialog({
  open,
  onOpenChange,
  doctor,
  onSuccess,
}: DoctorFormDialogProps) {
  const [form, setForm] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setForm(
        doctor
          ? {
              name: doctor.name,
              whatsappNumber: doctor.whatsappNumber,
              specialty: doctor.specialty || "",
              photoUrl: doctor.photoUrl || "",
              whatsappOptIn: doctor.whatsappOptIn,
            }
          : empty
      );
      setErrors({});
      setServerError("");
    }
  }, [open, doctor]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setServerError("");
    startTransition(async () => {
      const res = doctor
        ? await updateDoctor(doctor.id, form)
        : await createDoctor(form);
      if (res.ok) {
        onOpenChange(false);
        onSuccess?.();
      } else {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        setServerError(res.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{doctor ? "Edit Doctor" : "Add Doctor"}</DialogTitle>
          <DialogDescription>
            {doctor
              ? "Update the doctor's details."
              : "Register a new doctor. WhatsApp numbers must be valid international format."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {serverError && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="whatsappNumber">WhatsApp Number *</Label>
            <Input
              id="whatsappNumber"
              placeholder="+218912345678"
              value={form.whatsappNumber}
              onChange={(e) =>
                setForm({ ...form, whatsappNumber: e.target.value })
              }
              required
            />
            {errors.whatsappNumber ? (
              <p className="text-xs text-destructive">
                {errors.whatsappNumber}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Must include country code, e.g. +218 for Libya.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="specialty">Specialty</Label>
            <Input
              id="specialty"
              placeholder="Cardiology"
              value={form.specialty}
              onChange={(e) => setForm({ ...form, specialty: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="photoUrl">Photo URL</Label>
            <Input
              id="photoUrl"
              placeholder="https://..."
              value={form.photoUrl}
              onChange={(e) => setForm({ ...form, photoUrl: e.target.value })}
            />
            {errors.photoUrl && (
              <p className="text-xs text-destructive">{errors.photoUrl}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Used by reps to visually confirm identity at the door.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="whatsappOptIn"
              type="checkbox"
              checked={form.whatsappOptIn}
              onChange={(e) =>
                setForm({ ...form, whatsappOptIn: e.target.checked })
              }
              className="size-4 rounded border-input"
            />
            <Label htmlFor="whatsappOptIn" className="text-sm font-normal">
              Doctor has opted in to WhatsApp messages
            </Label>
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
              {pending ? "Saving..." : doctor ? "Save Changes" : "Add Doctor"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
