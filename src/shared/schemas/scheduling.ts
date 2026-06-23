import { z } from "zod";

/**
 * Schema for scheduling a doctor onto an event day.
 * attendanceDate is validated to be within the event range in the action layer.
 */
export const scheduleSchema = z.object({
  doctorId: z.string().min(1, "Doctor is required"),
  eventId: z.string().min(1, "Event is required"),
  attendanceDate: z.string().min(1, "Date is required"), // yyyy-mm-dd
});

export type ScheduleInput = z.infer<typeof scheduleSchema>;

/**
 * Schema for assigning a med rep (staff) to an event.
 */
export const staffAssignmentSchema = z.object({
  userId: z.string().min(1, "User is required"),
  eventId: z.string().min(1, "Event is required"),
});

export type StaffAssignmentInput = z.infer<typeof staffAssignmentSchema>;
