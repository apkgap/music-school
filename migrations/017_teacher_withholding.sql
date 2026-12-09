-- ============================================================================
-- Migration: 017_teacher_withholding.sql
-- Description: Withholding tax on teacher compensation (จ้างทำของ 40(2)):
--              a per-row tax rate (default 3%), the withheld amount and the
--              net actually paid, so ภ.ง.ด.3 filings reconcile to the slips.
-- ============================================================================

ALTER TABLE teacher_payouts
    ADD COLUMN IF NOT EXISTS tax_rate   NUMERIC(5, 2) NOT NULL DEFAULT 3 CHECK (tax_rate >= 0 AND tax_rate <= 30),
    ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    ADD COLUMN IF NOT EXISTS net_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (net_amount >= 0);

-- Backfill existing rows at the statutory 3% rate.
UPDATE teacher_payouts
SET tax_rate = 3,
    tax_amount = ROUND(amount * 0.03, 2),
    net_amount = amount - ROUND(amount * 0.03, 2)
WHERE tax_amount = 0 AND net_amount = 0 AND amount > 0;
