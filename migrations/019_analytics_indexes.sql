-- ============================================================================
-- Migration: 019_analytics_indexes.sql
-- Description: Supporting indexes for the analytics dashboard queries
--              (calendar heatmaps scan a year of payments/attendance, the
--              schedule matrix groups by weekday+hour).
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_attendance_checked_in
    ON attendance_logs (checked_in_at);

CREATE INDEX IF NOT EXISTS idx_schedules_date_time
    ON schedules (scheduled_date, start_time);

CREATE INDEX IF NOT EXISTS idx_student_packages_purchased
    ON student_packages (purchased_at);

CREATE INDEX IF NOT EXISTS idx_student_packages_student
    ON student_packages (student_id, purchased_at);
