-- Stage 3: account binding/overrides, collection CAS and unchanged legacy APIs.
BEGIN;
SET LOCAL lock_timeout='10s';
LOCK TABLE btty_content_items,btty_publications IN ACCESS EXCLUSIVE MODE;
-- AlterTable
ALTER TABLE "btty_content_items" ADD COLUMN     "formatKey" TEXT;

-- AlterTable
ALTER TABLE "btty_publications" ADD COLUMN     "archived" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "contentOverrides" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "integrationId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Integration_organizationId_id_key" ON "Integration"("organizationId", "id");

-- AddForeignKey
ALTER TABLE "btty_publications" ADD CONSTRAINT "btty_publications_organizationId_integrationId_fkey" FOREIGN KEY ("organizationId", "integrationId") REFERENCES "Integration"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


UPDATE btty_content_items c SET "formatKey"=COALESCE((SELECT p."formatKey" FROM btty_publications p WHERE p."contentItemId"=c.id AND p.kind='STANDALONE' AND p."formatKey" IN ('post','story','short_video','video','carousel') ORDER BY p.id LIMIT 1),'post') WHERE c.type='SOCIAL';
ALTER TABLE btty_content_items ADD CONSTRAINT btty_content_format CHECK ((type='ARTICLE' AND "formatKey" IS NULL) OR (type='SOCIAL' AND "formatKey" IS NOT NULL AND "formatKey" IN ('post','story','short_video','video','carousel')));
ALTER TABLE btty_publications ADD CONSTRAINT btty_content_overrides_object CHECK (jsonb_typeof("contentOverrides")='object');
ALTER TABLE btty_publications ADD CONSTRAINT btty_common_without_binding CHECK (kind<>'COMMON' OR ("integrationId" IS NULL AND "contentOverrides"='{}'::jsonb AND NOT archived));
CREATE UNIQUE INDEX btty_destination_account_format ON btty_publications("organizationId","contentItemId","integrationId","formatKey") WHERE kind='STANDALONE' AND NOT archived AND "integrationId" IS NOT NULL;
CREATE FUNCTION btty_destination_account_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE provider text;
BEGIN
 IF NEW."integrationId" IS NOT NULL THEN
  SELECT "providerIdentifier" INTO provider FROM "Integration" WHERE id=NEW."integrationId" AND "organizationId"=NEW."organizationId" FOR SHARE;
  IF provider IS NULL OR provider IS DISTINCT FROM (CASE WHEN NEW.kind='MASTER' THEN 'wordpress' ELSE NEW."platformKey" END) THEN RAISE EXCEPTION 'BTTY_ACCOUNT_MISMATCH' USING ERRCODE='23514'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER btty_destination_account_guard BEFORE INSERT OR UPDATE ON btty_publications FOR EACH ROW EXECUTE FUNCTION btty_destination_account_guard();
CREATE FUNCTION btty_approval_account_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE account_id text;
BEGIN
 SELECT "integrationId" INTO account_id FROM btty_publications WHERE id=NEW."publicationId" AND "organizationId"=NEW."organizationId";
 IF account_id IS NOT NULL AND NOT (NEW.snapshot ? 'snapshotVersion') OR NEW.snapshot->'snapshotVersion'='2'::jsonb AND NEW.snapshot->>'integrationId' IS DISTINCT FROM account_id THEN
  RAISE EXCEPTION 'BTTY_APPROVAL_ACCOUNT_MISMATCH' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER btty_approval_account_guard BEFORE INSERT ON btty_approvals FOR EACH ROW EXECUTE FUNCTION btty_approval_account_guard();
CREATE FUNCTION btty_publication_content_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' OR NEW.version IS DISTINCT FROM OLD.version OR NEW."platformKey" IS DISTINCT FROM OLD."platformKey" OR NEW."formatKey" IS DISTINCT FROM OLD."formatKey" OR NEW."integrationId" IS DISTINCT FROM OLD."integrationId" OR NEW."contentOverrides" IS DISTINCT FROM OLD."contentOverrides" OR NEW.archived IS DISTINCT FROM OLD.archived THEN
  UPDATE btty_content_items SET version=version+1,"updatedAt"=now() WHERE id=NEW."contentItemId" AND "organizationId"=NEW."organizationId";
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER btty_publication_content_version AFTER INSERT OR UPDATE ON btty_publications FOR EACH ROW EXECUTE FUNCTION btty_publication_content_version();
CREATE FUNCTION btty_asset_content_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE btty_content_items SET version=version+1,"updatedAt"=now() WHERE id=NEW."contentItemId" AND "organizationId"=NEW."organizationId";
 RETURN NEW;
END $$;
CREATE TRIGGER btty_asset_content_version AFTER INSERT OR UPDATE ON btty_assets FOR EACH ROW EXECUTE FUNCTION btty_asset_content_version();
CREATE TRIGGER btty_asset_version_content_version AFTER INSERT ON btty_asset_versions FOR EACH ROW EXECUTE FUNCTION btty_asset_content_version();
CREATE OR REPLACE FUNCTION btty_publication_review_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE material boolean; review_changed boolean;
BEGIN
 IF NEW.id<>OLD.id OR NEW."organizationId"<>OLD."organizationId" OR NEW."caseId" IS DISTINCT FROM OLD."caseId" OR NEW."contentItemId" IS DISTINCT FROM OLD."contentItemId" OR NEW.kind<>OLD.kind THEN
   RAISE EXCEPTION 'BTTY_IDENTITY_IMMUTABLE' USING ERRCODE='23514';
 END IF;
 PERFORM id FROM btty_content_items WHERE id=OLD."contentItemId" AND "organizationId"=OLD."organizationId" FOR UPDATE;
 material := NEW."integrationId" IS DISTINCT FROM OLD."integrationId" OR NEW."contentOverrides" IS DISTINCT FROM OLD."contentOverrides" OR NEW.archived IS DISTINCT FROM OLD.archived OR NEW.version<>OLD.version OR NEW."deliveryConfig" IS DISTINCT FROM OLD."deliveryConfig" OR NEW."platformKey" IS DISTINCT FROM OLD."platformKey" OR NEW."formatKey" IS DISTINCT FROM OLD."formatKey" OR NEW."variantKey"<>OLD."variantKey" OR NEW."plannedAt" IS DISTINCT FROM OLD."plannedAt";
 review_changed := NEW."activeApprovalId" IS DISTINCT FROM OLD."activeApprovalId" OR NEW."editorialStatus"<>OLD."editorialStatus";
 IF (material OR review_changed OR NEW."syncStatus"<>OLD."syncStatus" OR NEW."lastCheckedMasterRevisionId" IS DISTINCT FROM OLD."lastCheckedMasterRevisionId" OR NEW."syncGeneration"<>OLD."syncGeneration") AND EXISTS(SELECT 1 FROM btty_dispatch_commands WHERE "organizationId"=OLD."organizationId" AND "contentItemId"=OLD."contentItemId" AND status='EXECUTING') THEN
   RAISE EXCEPTION 'BTTY_EXTERNAL_MAY_HAVE_STARTED' USING ERRCODE='23514';
 END IF;
 IF material THEN NEW."activeApprovalId":=NULL; NEW."editorialStatus":='DRAFT'; END IF;
 IF material OR review_changed THEN NEW."reviewVersion":=OLD."reviewVersion"+1; END IF;
 IF NEW."deliveryConfig" IS DISTINCT FROM OLD."deliveryConfig" AND NEW."deliveryVersion"<>OLD."deliveryVersion"+1 THEN
   RAISE EXCEPTION 'BTTY_TARGET_VERSION_CONFLICT' USING ERRCODE='23514';
 END IF;
 IF material OR (OLD."activeApprovalId" IS NOT NULL AND NEW."activeApprovalId" IS DISTINCT FROM OLD."activeApprovalId") THEN
   UPDATE btty_dispatch_commands SET status='BLOCKED',"errorCode"='APPROVAL_INVALIDATED',version=version+1,"updatedAt"=now()
     WHERE "organizationId"=OLD."organizationId" AND "publicationId"=OLD.id AND status='READY';
   IF OLD."activeApprovalId" IS NOT NULL OR OLD."editorialStatus"<>'DRAFT' THEN
     INSERT INTO btty_action_events(id,"organizationId","caseId","publicationId",action,"actorId",details)
       VALUES(gen_random_uuid()::text,OLD."organizationId",OLD."caseId",OLD.id,'APPROVAL_INVALIDATED','system:database',jsonb_build_object('previousApprovalId',OLD."activeApprovalId",'previousRevisionNumber',OLD.version,'revisionNumber',NEW.version,'materialChange',material));
   END IF;
 END IF;
 RETURN NEW;
END $$;
COMMIT;
