-- ============================================================================
-- Migration: 012_teacher_payouts.sql
-- Description: Teacher compensation (payouts) — the expense side of the
--              billing group. One row per teacher per pay period, with the
--              session count and per-session rate captured at generation
--              time so later rate changes never rewrite history.
-- ============================================================================

CREATE TABLE IF NOT EXISTS teacher_payouts (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    teacher_id       UUID NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    period_from      DATE NOT NULL,
    period_to        DATE NOT NULL,
    sessions_count   INTEGER NOT NULL DEFAULT 0 CHECK (sessions_count >= 0),
    rate_per_session NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (rate_per_session >= 0),
    amount           NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
    status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending', 'paid', 'voided')),
    paid_at          TIMESTAMPTZ,
    note             TEXT,
    recorded_by      UUID REFERENCES users (id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (period_to >= period_from),
    CONSTRAINT uq_teacher_payouts_period UNIQUE (teacher_id, period_from, period_to)
);

CREATE INDEX IF NOT EXISTS idx_teacher_payouts_teacher ON teacher_payouts (teacher_id);
CREATE INDEX IF NOT EXISTS idx_teacher_payouts_period ON teacher_payouts (period_from, period_to);
CREATE INDEX IF NOT EXISTS idx_teacher_payouts_status ON teacher_payouts (status);

CREATE TRIGGER trg_teacher_payouts_updated_at
    BEFORE UPDATE ON teacher_payouts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
