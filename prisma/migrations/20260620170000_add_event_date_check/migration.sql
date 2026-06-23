-- Check constraint: endDate must be on or after startDate
ALTER TABLE "events" ADD CONSTRAINT "events_end_date_after_start_check"
  CHECK ("endDate" >= "startDate");
