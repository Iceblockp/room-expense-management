-- Backfill for the per-expense participant feature.
--
-- Expenses created before expense_participants existed were split equally
-- across every member of their room. This inserts those implied rows so the
-- new per-expense math reproduces the old totals exactly.
--
-- Safe to re-run: ON CONFLICT DO NOTHING against the (expenseId, userId) unique.

INSERT INTO expense_participants (id, "expenseId", "userId")
SELECT
  'bf_' || e.id || '_' || m."userId",
  e.id,
  m."userId"
FROM expenses e
JOIN memberships m ON m."roomId" = e."roomId"
ON CONFLICT ("expenseId", "userId") DO NOTHING;
