-- Apply once to existing installations before enabling the new workflows.
BEGIN;
ALTER TABLE tlab_audit ADD COLUMN IF NOT EXISTS approved_plan jsonb;
ALTER TABLE tlab_memory ADD COLUMN IF NOT EXISTS verified_plan jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS tlab_decision_id ON tlab_audit (execution_id)
  WHERE approved_plan IS NOT NULL;
COMMIT;
