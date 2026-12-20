-- Serialize the operational rollback fence with in-flight domain writers.
-- An UPDATE of the singleton waits for their shared locks before returning.
-- New writes observe the committed epoch, or fail with serialization failure.
BEGIN;
CREATE FUNCTION btty_writer_epoch_lock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM id FROM btty_content_runtime WHERE id=1 FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'BTTY_WRITER_EPOCH_MISSING' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['btty_content_items','btty_cases','btty_publications','btty_revisions','btty_assets','btty_asset_versions','btty_revision_assets','btty_sync_jobs','btty_post_links','btty_approvals','btty_dispatch_commands','btty_dispatch_attempts','btty_action_events'] LOOP
  EXECUTE format('CREATE TRIGGER a0_btty_writer_epoch BEFORE INSERT OR UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION btty_writer_epoch_lock()',t);
 END LOOP;
END $$;
COMMIT;
