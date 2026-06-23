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
import { createEvent, updateEvent } from "@/actions/event-actions";
import { COMMON_TIMEZONES } from "@/shared/schemas/event";

interface EventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: {
    id: string;
    name: string;
    location: string;
    timezone: string;
    capacityPerDay: number | null;
    startLabel: string;
    endLabel: string;
  } | null;
}

interface FormState {
  name: string;
  startDate: string;
  endDate: string;
  location: string;
  locationUrl: string;
  description: string;
  timezone: string;
  capacityPerDay: string;
}

const empty: FormState = {
  name: "",
  startDate: "",
  endDate: "",
  location: "",
  locationUrl: "",
  description: "",
  timezone: "Africa/Tripoli",
  capacityPerDay: "",
};

export function EventFormDialog({ open, onOpenChange, event }: EventFormDialogProps) {
  const [form, setForm] = useState<FormState>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (open) {
      setErrors({});
      setServerError("");
      if (event) {
        // Editing: parse labels back to date inputs
        const startDate = parseLabel(event.startLabel);
        const endDate = parseLabel(event.endLabel);
        setForm({
          name: event.name,
          startDate,
          endDate,
          location: event.location,
          locationUrl: (event as any).locationUrl || "",
          description: "",
          timezone: event.timezone,
          capacityPerDay: event.capacityPerDay?.toString() || "",
        });
      } else {
        setForm(empty);
      }
    }
  }, [open, event]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setServerError("");
    startTransition(async () => {
      const res = event
        ? await updateEvent(event.id, form)
        : await createEvent(form);
      if (res.ok) {
        onOpenChange(false);
      } else {
        if (res.fieldErrors) setErrors(res.fieldErrors);
        setServerError(res.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{event ? "Edit Event" : "Add Event"}</DialogTitle>
          <DialogDescription>
            {event ? "Update event details." : "Create a new event."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {serverError && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {serverError}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="name">Event Name *</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date *</Label>
              <Input
                id="startDate"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                required
              />
              {errors.startDate && <p className="text-xs text-destructive">{errors.startDate}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="endDate">End Date *</Label>
              <Input
                id="endDate"
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                required
              />
              {errors.endDate && <p className="text-xs text-destructive">{errors.endDate}</p>}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="location">Location *</Label>
            <Input
              id="location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              required
            />
            {errors.location && <p className="text-xs text-destructive">{errors.location}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="locationUrl">Google Maps URL (Optional)</Label>
            <Input
              id="locationUrl"
              type="url"
              placeholder="https://maps.google.com/..."
              value={form.locationUrl}
              onChange={(e) => setForm({ ...form, locationUrl: e.target.value })}
            />
            {errors.locationUrl && <p className="text-xs text-destructive">{errors.locationUrl}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="timezone">Timezone *</Label>
            <select
              id="timezone"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              className="flex h-8 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
            {errors.timezone && <p className="text-xs text-destructive">{errors.timezone}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="capacityPerDay">Capacity per day</Label>
            <Input
              id="capacityPerDay"
              type="number"
              min="1"
              placeholder="No limit"
              value={form.capacityPerDay}
              onChange={(e) => setForm({ ...form, capacityPerDay: e.target.value })}
            />
            {errors.capacityPerDay && (
              <p className="text-xs text-destructive">{errors.capacityPerDay}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description}</p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : event ? "Save Changes" : "Add Event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Parse a label like "Jul 15, 2026" back to "2026-07-15"
function parseLabel(label: string): string {
  const d = new Date(label);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
