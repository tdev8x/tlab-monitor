-- Run once with psql inside tlab-db. A pre-existing role requires manual review.
\set ON_ERROR_STOP on
\set app_password `cat /run/secrets/db_app`
BEGIN;
CREATE ROLE tlab_controller LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'app_password';
GRANT USAGE ON SCHEMA public TO tlab_controller;
GRANT SELECT, INSERT ON tlab_audit, tlab_memory TO tlab_controller;
GRANT UPDATE (decision, result, decided_at) ON tlab_audit TO tlab_controller;
GRANT INSERT ON tlab_events TO tlab_controller;
GRANT USAGE ON SEQUENCE tlab_audit_id_seq, tlab_memory_id_seq, tlab_events_id_seq TO tlab_controller;
COMMIT;
\unset app_password
