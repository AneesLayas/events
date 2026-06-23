"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { EventFormDialog } from "./event-form-dialog";
import { deleteEvent } from "@/actions/event-actions";

export interface EventListItem {
  id: string;
  name: string;
  location: string;
  locationUrl: string | null;
  timezone: string;
  capacityPerDay: number | null;
  startLabel: string;
  endLabel: string;
  doctorCount: number;
  staffCount: number;
}

export function EventsClient({
  events,
  isAdmin,
}: {
  events: EventListItem[];
  isAdmin: boolean;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EventListItem | null>(null);
  const [pending, startTransition] = useTransition();

  function handleAdd() {
    setEditing(null);
    setDialogOpen(true);
  }

  function handleEdit(e: EventListItem) {
    setEditing(e);
    setDialogOpen(true);
  }

  function handleDelete(id: string) {
    if (!confirm("Delete this event? This is a soft delete.")) return;
    startTransition(async () => {
      const res = await deleteEvent(id);
      if (!res.ok) alert(res.error);
    });
  }

  return (
    <div className="space-y-4">
      {isAdmin && (
        <div className="flex justify-end">
          <button
            onClick={handleAdd}
            className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-brand-700"
          >
            Add Event
          </button>
        </div>
      )}

      {events.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-sm">
          No events yet. {isAdmin && "Click \"Add Event\" to create one."}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <div key={e.id} className="card overflow-hidden">
              <div className="border-b border-slate-100 bg-slate-50/50 p-4">
                <div className="flex items-start justify-between">
                  <Link href={`/dashboard/events/${e.id}`}>
                    <h3 className="text-lg font-semibold text-slate-900 hover:text-brand-600 hover:underline">{e.name}</h3>
                  </Link>
                  {isAdmin && (
                    <div className="flex gap-1">
                      <button onClick={() => handleEdit(e)} disabled={pending} className="text-xs font-medium text-brand-600 hover:text-brand-800 disabled:opacity-50">
                        Edit
                      </button>
                      <button onClick={() => handleDelete(e.id)} disabled={pending} className="text-xs font-medium text-red-600 hover:text-red-800 disabled:opacity-50 ml-2">
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div>
                  <p className="text-sm font-medium text-slate-700">
                    {e.startLabel} — {e.endLabel}
                  </p>
                  {e.locationUrl ? (
                    <a href={e.locationUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-600 hover:underline inline-flex items-center gap-1">
                      {e.location}
                      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                    </a>
                  ) : (
                    <p className="text-sm text-slate-500">{e.location}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">{e.timezone}</span>
                  {e.capacityPerDay && (
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">Cap: {e.capacityPerDay}/day</span>
                  )}
                  <span className="inline-flex items-center rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-600/20">{e.doctorCount} scheduled</span>
                  <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">{e.staffCount} staff</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <EventFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        event={editing}
      />
    </div>
  );
}
