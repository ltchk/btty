-- Isolated rehearsal only in stage 2. Deployment later requires a writer freeze.
-- Enum values were committed in the preceding migration.
BEGIN;
SET LOCAL lock_timeout='10s';

LOCK TABLE btty_cases, btty_publications, btty_revisions, btty_assets, btty_asset_versions, btty_revision_assets, btty_sync_jobs, btty_post_links, btty_approvals, btty_dispatch_commands, btty_dispatch_attempts, btty_action_events IN ACCESS EXCLUSIVE MODE;

-- A named NULL sentinel keeps old generated clients' optional insert fields
-- compatible and remains visible to Prisma's drift check (DEFAULT NULL does not).
CREATE FUNCTION btty_default_content_owner() RETURNS text LANGUAGE sql IMMUTABLE AS 'SELECT NULL::text';
-- AlterTable
ALTER TABLE "btty_cases" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner();

-- AlterTable
ALTER TABLE "btty_publications" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_revisions" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_assets" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_asset_versions" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_revision_assets" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_sync_jobs" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_post_links" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_approvals" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_dispatch_commands" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_dispatch_attempts" ADD COLUMN     "contentItemId" TEXT DEFAULT btty_default_content_owner(),
ALTER COLUMN "caseId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "btty_action_events" ADD COLUMN     "contentItemId" TEXT;

-- CreateTable
CREATE TABLE "btty_content_runtime" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "writerVersion" INTEGER NOT NULL DEFAULT 2,

    CONSTRAINT "btty_content_runtime_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_content_items" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "type" "BttyContentType" NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "btty_content_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "btty_content_items_organizationId_updatedAt_id_idx" ON "btty_content_items"("organizationId", "updatedAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_content_items_organizationId_id_key" ON "btty_content_items"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_cases_contentItemId_key" ON "btty_cases"("contentItemId");

-- CreateIndex
CREATE UNIQUE INDEX "btty_cases_organizationId_id_contentItemId_key" ON "btty_cases"("organizationId", "id", "contentItemId");

-- CreateIndex
CREATE UNIQUE INDEX "btty_cases_organizationId_contentItemId_key" ON "btty_cases"("organizationId", "contentItemId");

-- CreateIndex
CREATE UNIQUE INDEX "btty_publications_organizationId_contentItemId_id_key" ON "btty_publications"("organizationId", "contentItemId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_publications_organizationId_contentItemId_variantKey_key" ON "btty_publications"("organizationId", "contentItemId", "variantKey");

-- CreateIndex
CREATE UNIQUE INDEX "btty_revisions_organizationId_contentItemId_id_key" ON "btty_revisions"("organizationId", "contentItemId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_assets_organizationId_contentItemId_id_key" ON "btty_assets"("organizationId", "contentItemId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_assets_organizationId_contentItemId_sourceSystem_exter_key" ON "btty_assets"("organizationId", "contentItemId", "sourceSystem", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "btty_asset_versions_organizationId_contentItemId_id_key" ON "btty_asset_versions"("organizationId", "contentItemId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_dispatch_commands_organizationId_contentItemId_id_key" ON "btty_dispatch_commands"("organizationId", "contentItemId", "id");

-- AddForeignKey
ALTER TABLE "btty_content_items" ADD CONSTRAINT "btty_content_items_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_cases" ADD CONSTRAINT "btty_cases_organizationId_contentItemId_fkey" FOREIGN KEY ("organizationId", "contentItemId") REFERENCES "btty_content_items"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_publications" ADD CONSTRAINT "btty_publications_organizationId_contentItemId_fkey" FOREIGN KEY ("organizationId", "contentItemId") REFERENCES "btty_content_items"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_revisions" ADD CONSTRAINT "btty_revisions_organizationId_contentItemId_publicationId_fkey" FOREIGN KEY ("organizationId", "contentItemId", "publicationId") REFERENCES "btty_publications"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_assets" ADD CONSTRAINT "btty_assets_organizationId_contentItemId_fkey" FOREIGN KEY ("organizationId", "contentItemId") REFERENCES "btty_content_items"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_asset_versions" ADD CONSTRAINT "btty_asset_versions_organizationId_contentItemId_assetId_fkey" FOREIGN KEY ("organizationId", "contentItemId", "assetId") REFERENCES "btty_assets"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_revision_assets" ADD CONSTRAINT "btty_revision_assets_organizationId_contentItemId_revision_fkey" FOREIGN KEY ("organizationId", "contentItemId", "revisionId") REFERENCES "btty_revisions"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_revision_assets" ADD CONSTRAINT "btty_revision_assets_organizationId_contentItemId_assetVer_fkey" FOREIGN KEY ("organizationId", "contentItemId", "assetVersionId") REFERENCES "btty_asset_versions"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_sync_jobs" ADD CONSTRAINT "btty_sync_jobs_organizationId_contentItemId_publicationId_fkey" FOREIGN KEY ("organizationId", "contentItemId", "publicationId") REFERENCES "btty_publications"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_post_links" ADD CONSTRAINT "btty_post_links_organizationId_contentItemId_publicationId_fkey" FOREIGN KEY ("organizationId", "contentItemId", "publicationId") REFERENCES "btty_publications"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_approvals" ADD CONSTRAINT "btty_approvals_organizationId_contentItemId_publicationId_fkey" FOREIGN KEY ("organizationId", "contentItemId", "publicationId") REFERENCES "btty_publications"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_dispatch_commands" ADD CONSTRAINT "btty_dispatch_commands_organizationId_contentItemId_public_fkey" FOREIGN KEY ("organizationId", "contentItemId", "publicationId") REFERENCES "btty_publications"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_dispatch_attempts" ADD CONSTRAINT "btty_dispatch_attempts_organizationId_contentItemId_comman_fkey" FOREIGN KEY ("organizationId", "contentItemId", "commandId") REFERENCES "btty_dispatch_commands"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_action_events" ADD CONSTRAINT "btty_action_events_organizationId_contentItemId_publicatio_fkey" FOREIGN KEY ("organizationId", "contentItemId", "publicationId") REFERENCES "btty_publications"("organizationId", "contentItemId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_action_events" ADD CONSTRAINT "btty_action_events_organizationId_contentItemId_fkey" FOREIGN KEY ("organizationId", "contentItemId") REFERENCES "btty_content_items"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


INSERT INTO btty_content_runtime(id,"writerVersion") VALUES(1,2);
ALTER TABLE btty_content_runtime ADD CONSTRAINT btty_content_runtime_version CHECK (id=1 AND "writerVersion" IN (1,2));
ALTER TABLE btty_content_items ADD CONSTRAINT btty_content_version CHECK (version>0);

INSERT INTO btty_content_items(id,"organizationId",type,title,version,"createdById","createdAt","updatedAt")
SELECT id,"organizationId",'ARTICLE',title,version,"createdById","createdAt","updatedAt" FROM btty_cases;

ALTER TABLE btty_cases DISABLE TRIGGER USER;

UPDATE btty_cases SET "contentItemId"=id;

ALTER TABLE btty_cases ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_cases ENABLE TRIGGER USER;

ALTER TABLE btty_publications DISABLE TRIGGER USER;

UPDATE btty_publications SET "contentItemId"="caseId";

ALTER TABLE btty_publications ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_publications ENABLE TRIGGER USER;

ALTER TABLE btty_revisions DISABLE TRIGGER USER;

UPDATE btty_revisions SET "contentItemId"="caseId";

ALTER TABLE btty_revisions ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_revisions ENABLE TRIGGER USER;

ALTER TABLE btty_assets DISABLE TRIGGER USER;

UPDATE btty_assets SET "contentItemId"="caseId";

ALTER TABLE btty_assets ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_assets ENABLE TRIGGER USER;

ALTER TABLE btty_asset_versions DISABLE TRIGGER USER;

UPDATE btty_asset_versions SET "contentItemId"="caseId";

ALTER TABLE btty_asset_versions ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_asset_versions ENABLE TRIGGER USER;

ALTER TABLE btty_revision_assets DISABLE TRIGGER USER;

UPDATE btty_revision_assets SET "contentItemId"="caseId";

ALTER TABLE btty_revision_assets ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_revision_assets ENABLE TRIGGER USER;

ALTER TABLE btty_sync_jobs DISABLE TRIGGER USER;

UPDATE btty_sync_jobs SET "contentItemId"="caseId";

ALTER TABLE btty_sync_jobs ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_sync_jobs ENABLE TRIGGER USER;

ALTER TABLE btty_post_links DISABLE TRIGGER USER;

UPDATE btty_post_links SET "contentItemId"="caseId";

ALTER TABLE btty_post_links ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_post_links ENABLE TRIGGER USER;

ALTER TABLE btty_approvals DISABLE TRIGGER USER;

UPDATE btty_approvals SET "contentItemId"="caseId";

ALTER TABLE btty_approvals ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_approvals ENABLE TRIGGER USER;

ALTER TABLE btty_dispatch_commands DISABLE TRIGGER USER;

UPDATE btty_dispatch_commands SET "contentItemId"="caseId";

ALTER TABLE btty_dispatch_commands ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_dispatch_commands ENABLE TRIGGER USER;

ALTER TABLE btty_dispatch_attempts DISABLE TRIGGER USER;

UPDATE btty_dispatch_attempts SET "contentItemId"="caseId";

ALTER TABLE btty_dispatch_attempts ALTER COLUMN "contentItemId" SET NOT NULL;

ALTER TABLE btty_dispatch_attempts ENABLE TRIGGER USER;

ALTER TABLE btty_action_events DISABLE TRIGGER USER;

UPDATE btty_action_events SET "contentItemId"="caseId";

ALTER TABLE btty_action_events ENABLE TRIGGER USER;

ALTER TABLE btty_publications DROP CONSTRAINT btty_master_identity;
ALTER TABLE btty_publications ADD CONSTRAINT btty_master_identity CHECK (
 (kind='MASTER' AND "variantKey"='master') OR (kind='DERIVED' AND "variantKey"<>'master') OR
 (kind='COMMON' AND "variantKey"='common') OR (kind='STANDALONE' AND "variantKey" NOT IN ('master','common')));
CREATE UNIQUE INDEX btty_one_common ON btty_publications("organizationId","contentItemId") WHERE kind='COMMON';

-- Domain ownership cannot be moved, even within an organization.
CREATE FUNCTION btty_content_item_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'BTTY_CONTENT_DELETE_FORBIDDEN' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW."organizationId" IS DISTINCT FROM OLD."organizationId" OR NEW.type IS DISTINCT FROM OLD.type OR NEW.version < OLD.version) THEN
  RAISE EXCEPTION 'BTTY_CONTENT_IDENTITY_IMMUTABLE' USING ERRCODE='23514';
 END IF;
 IF NEW.type='SOCIAL' AND (SELECT "writerVersion" FROM btty_content_runtime WHERE id=1) IS DISTINCT FROM 2 THEN
  RAISE EXCEPTION 'BTTY_SOCIAL_WRITES_PAUSED' USING ERRCODE='23514';
 END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.title IS DISTINCT FROM OLD.title AND NEW.version<>OLD.version+1 THEN RAISE EXCEPTION 'BTTY_CONTENT_VERSION_CONFLICT' USING ERRCODE='23514'; END IF;
  IF EXISTS(SELECT 1 FROM btty_dispatch_commands WHERE "organizationId"=OLD."organizationId" AND "contentItemId"=OLD.id AND status='EXECUTING') THEN
   RAISE EXCEPTION 'BTTY_EXTERNAL_MAY_HAVE_STARTED' USING ERRCODE='23514';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER btty_content_item_guard BEFORE INSERT OR UPDATE OR DELETE ON btty_content_items FOR EACH ROW EXECUTE FUNCTION btty_content_item_guard();

-- Legacy ARTICLE callers omit contentItemId. The trigger fills only ownership,
-- not any fictitious case/MASTER for SOCIAL. New writers supply a real owner.
CREATE FUNCTION btty_content_owner() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE owner_id text; owner_case text; owner_type "BttyContentType"; parent_table text; parent_id text; j jsonb:=to_jsonb(NEW); p_kind text;
BEGIN
 IF TG_OP='UPDATE' AND (NEW."organizationId" IS DISTINCT FROM OLD."organizationId" OR NEW."contentItemId" IS DISTINCT FROM OLD."contentItemId" OR (j->>'caseId') IS DISTINCT FROM (to_jsonb(OLD)->>'caseId')) THEN
  RAISE EXCEPTION 'BTTY_CONTENT_IDENTITY_IMMUTABLE' USING ERRCODE='23514';
 END IF;
 IF TG_TABLE_NAME='btty_cases' THEN
  IF TG_OP='INSERT' AND NEW."contentItemId" IS NULL THEN
   NEW."contentItemId":=NEW.id;
   INSERT INTO btty_content_items(id,"organizationId",type,title,version,"createdById","createdAt","updatedAt")
    VALUES(NEW.id,NEW."organizationId",'ARTICLE',NEW.title,NEW.version,NEW."createdById",NEW."createdAt",NEW."updatedAt");
  END IF;
  owner_id:=NEW."contentItemId";
 ELSIF TG_TABLE_NAME IN ('btty_publications','btty_assets') THEN
  IF (j->>'caseId') IS NOT NULL THEN
   SELECT "contentItemId",id INTO owner_id,owner_case FROM btty_cases WHERE id=(j->>'caseId') AND "organizationId"=NEW."organizationId";
   IF owner_id IS NULL THEN RAISE EXCEPTION 'BTTY_CONTENT_OWNER_MISSING' USING ERRCODE='23503'; END IF;
  ELSE owner_id:=NEW."contentItemId"; END IF;
 ELSIF TG_TABLE_NAME='btty_action_events' AND (j->>'publicationId') IS NULL THEN
  IF (j->>'caseId') IS NOT NULL THEN
   SELECT "contentItemId",id INTO owner_id,owner_case FROM btty_cases WHERE id=(j->>'caseId') AND "organizationId"=NEW."organizationId";
   IF owner_id IS NULL THEN RAISE EXCEPTION 'BTTY_CONTENT_OWNER_MISSING' USING ERRCODE='23503'; END IF;
  ELSE owner_id:=NEW."contentItemId"; END IF;
  IF owner_id IS NULL THEN RETURN NEW; END IF; -- organization-level batch receipt
 ELSE
  parent_table:=CASE TG_TABLE_NAME WHEN 'btty_asset_versions' THEN 'btty_assets' WHEN 'btty_revision_assets' THEN 'btty_revisions' WHEN 'btty_dispatch_attempts' THEN 'btty_dispatch_commands' ELSE 'btty_publications' END;
  parent_id:=CASE TG_TABLE_NAME WHEN 'btty_asset_versions' THEN j->>'assetId' WHEN 'btty_revision_assets' THEN j->>'revisionId' WHEN 'btty_dispatch_attempts' THEN j->>'commandId' ELSE j->>'publicationId' END;
  EXECUTE format('SELECT "contentItemId","caseId" FROM %I WHERE id=$1 AND "organizationId"=$2',parent_table) INTO owner_id,owner_case USING parent_id,NEW."organizationId";
  IF owner_id IS NULL OR (j->>'caseId') IS DISTINCT FROM owner_case THEN RAISE EXCEPTION 'BTTY_CONTENT_OWNER_MISMATCH' USING ERRCODE='23514'; END IF;
 END IF;
 IF NEW."contentItemId" IS NOT NULL AND NEW."contentItemId" IS DISTINCT FROM owner_id THEN RAISE EXCEPTION 'BTTY_CONTENT_OWNER_MISMATCH' USING ERRCODE='23514'; END IF;
 NEW."contentItemId":=owner_id;
 SELECT type INTO owner_type FROM btty_content_items WHERE id=owner_id AND "organizationId"=NEW."organizationId" FOR UPDATE;
 IF owner_type IS NULL THEN RAISE EXCEPTION 'BTTY_CONTENT_OWNER_MISSING' USING ERRCODE='23503'; END IF;
 IF owner_type='SOCIAL' AND (SELECT "writerVersion" FROM btty_content_runtime WHERE id=1) IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'BTTY_SOCIAL_WRITES_PAUSED' USING ERRCODE='23514'; END IF;
 IF TG_TABLE_NAME='btty_cases' AND owner_type<>'ARTICLE' OR TG_TABLE_NAME<>'btty_cases' AND (owner_type='SOCIAL' AND (j->>'caseId') IS NOT NULL OR owner_type='ARTICLE' AND (j->>'caseId') IS NULL) THEN
  RAISE EXCEPTION 'BTTY_CONTENT_CASE_MISMATCH' USING ERRCODE='23514';
 END IF;
 IF TG_TABLE_NAME='btty_publications' THEN
  IF owner_type='ARTICLE' AND NEW.kind NOT IN ('MASTER','DERIVED') OR owner_type='SOCIAL' AND (NEW.kind NOT IN ('COMMON','STANDALONE') OR NEW."lastCheckedMasterRevisionId" IS NOT NULL OR NEW."syncStatus"<>'CURRENT' OR NEW."syncGeneration"<>0) THEN
   RAISE EXCEPTION 'BTTY_CONTENT_KIND_MISMATCH' USING ERRCODE='23514';
  END IF;
  IF NEW.kind='COMMON' AND (NEW."platformKey" IS NOT NULL OR NEW."formatKey" IS NOT NULL OR NEW."deliveryConfig"<>'{}'::jsonb OR NEW."activeApprovalId" IS NOT NULL OR NEW."editorialStatus"<>'DRAFT') THEN
   RAISE EXCEPTION 'BTTY_COMMON_NOT_DELIVERABLE' USING ERRCODE='23514';
  END IF;
 ELSIF TG_TABLE_NAME='btty_revisions' THEN
  SELECT kind INTO p_kind FROM btty_publications WHERE id=(j->>'publicationId') AND "organizationId"=NEW."organizationId";
  IF p_kind IN ('COMMON','STANDALONE') AND NEW."sourceMasterRevisionId" IS NOT NULL THEN RAISE EXCEPTION 'BTTY_SOCIAL_HAS_NO_MASTER' USING ERRCODE='23514'; END IF;
 ELSIF TG_TABLE_NAME='btty_sync_jobs' AND owner_type<>'ARTICLE' THEN
  RAISE EXCEPTION 'BTTY_SOCIAL_HAS_NO_MASTER' USING ERRCODE='23514';
 END IF;
 IF TG_TABLE_NAME IN ('btty_cases','btty_assets','btty_asset_versions','btty_revisions','btty_revision_assets','btty_sync_jobs','btty_approvals') AND EXISTS(SELECT 1 FROM btty_dispatch_commands WHERE "organizationId"=NEW."organizationId" AND "contentItemId"=owner_id AND status='EXECUTING') THEN
  RAISE EXCEPTION 'BTTY_EXTERNAL_MAY_HAVE_STARTED' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;

CREATE FUNCTION btty_case_content_title() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW IS DISTINCT FROM OLD THEN
  UPDATE btty_content_items SET title=NEW.title,version=version+1,"updatedAt"=now() WHERE id=NEW."contentItemId" AND "organizationId"=NEW."organizationId";
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER btty_case_content_title AFTER UPDATE ON btty_cases FOR EACH ROW EXECUTE FUNCTION btty_case_content_title();

CREATE FUNCTION btty_approval_owner_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE kind text; item_type text;
BEGIN
 SELECT p.kind,c.type INTO kind,item_type FROM btty_publications p JOIN btty_content_items c ON c.id=p."contentItemId" AND c."organizationId"=p."organizationId" WHERE p.id=NEW."publicationId" AND p."organizationId"=NEW."organizationId";
 IF kind='COMMON' THEN RAISE EXCEPTION 'BTTY_COMMON_NOT_DELIVERABLE' USING ERRCODE='23514'; END IF;
 IF NEW.snapshot->>'organizationId' IS DISTINCT FROM NEW."organizationId" OR NEW.snapshot->>'publicationId' IS DISTINCT FROM NEW."publicationId" OR NEW.snapshot->>'revisionId' IS DISTINCT FROM NEW."revisionId" THEN
  RAISE EXCEPTION 'BTTY_APPROVAL_SNAPSHOT_MISMATCH' USING ERRCODE='23514';
 END IF;
 IF NOT (NEW.snapshot ? 'snapshotVersion') THEN
  IF item_type<>'ARTICLE' OR NEW."caseId" IS NULL OR NEW.snapshot->>'caseId' IS DISTINCT FROM NEW."caseId" THEN RAISE EXCEPTION 'BTTY_SNAPSHOT_VERSION_MISMATCH' USING ERRCODE='23514'; END IF;
 ELSIF NEW.snapshot->'snapshotVersion'='2'::jsonb THEN
  IF NEW.snapshot->>'contentItemId' IS DISTINCT FROM NEW."contentItemId" OR NEW.snapshot->>'contentItemType' IS DISTINCT FROM item_type OR NEW.snapshot->>'caseId' IS DISTINCT FROM NEW."caseId" THEN RAISE EXCEPTION 'BTTY_SNAPSHOT_OWNER_MISMATCH' USING ERRCODE='23514'; END IF;
 ELSE RAISE EXCEPTION 'BTTY_SNAPSHOT_VERSION_UNSUPPORTED' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER btty_approval_owner_snapshot BEFORE INSERT ON btty_approvals FOR EACH ROW EXECUTE FUNCTION btty_approval_owner_snapshot();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_cases FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_publications FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_revisions FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_assets FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_asset_versions FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_revision_assets FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_sync_jobs FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_post_links FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_approvals FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_dispatch_commands FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_dispatch_attempts FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE TRIGGER aa_btty_content_owner BEFORE INSERT OR UPDATE ON btty_action_events FOR EACH ROW EXECUTE FUNCTION btty_content_owner();

CREATE OR REPLACE FUNCTION btty_publication_review_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE material boolean; review_changed boolean;
BEGIN
 IF NEW.id<>OLD.id OR NEW."organizationId"<>OLD."organizationId" OR NEW."caseId" IS DISTINCT FROM OLD."caseId" OR NEW."contentItemId" IS DISTINCT FROM OLD."contentItemId" OR NEW.kind<>OLD.kind THEN
   RAISE EXCEPTION 'BTTY_IDENTITY_IMMUTABLE' USING ERRCODE='23514';
 END IF;
 PERFORM id FROM btty_content_items WHERE id=OLD."contentItemId" AND "organizationId"=OLD."organizationId" FOR UPDATE;
 material := NEW.version<>OLD.version OR NEW."deliveryConfig" IS DISTINCT FROM OLD."deliveryConfig" OR NEW."platformKey" IS DISTINCT FROM OLD."platformKey" OR NEW."formatKey" IS DISTINCT FROM OLD."formatKey" OR NEW."variantKey"<>OLD."variantKey" OR NEW."plannedAt" IS DISTINCT FROM OLD."plannedAt";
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

CREATE OR REPLACE FUNCTION btty_case_dispatch_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM id FROM btty_content_items WHERE id=OLD."contentItemId" AND "organizationId"=OLD."organizationId" FOR UPDATE;
 IF EXISTS(SELECT 1 FROM btty_dispatch_commands WHERE "organizationId"=OLD."organizationId" AND "contentItemId"=OLD."contentItemId" AND status='EXECUTING') THEN
   RAISE EXCEPTION 'BTTY_EXTERNAL_MAY_HAVE_STARTED' USING ERRCODE='23514';
 END IF; RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION btty_attempt_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c btty_dispatch_commands;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'BTTY attempt audit is immutable' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
   SELECT * INTO c FROM btty_dispatch_commands WHERE id=NEW."commandId" AND "organizationId"=NEW."organizationId" AND "contentItemId"=NEW."contentItemId";
   IF c.id IS NULL OR c."publicationId"<>NEW."publicationId" OR c."revisionId"<>NEW."revisionId" OR c.mode<>NEW.mode OR c."platformKey"<>NEW."platformKey" OR c."recipientKey"<>NEW."recipientKey" THEN
     RAISE EXCEPTION 'BTTY_ATTEMPT_SNAPSHOT_MISMATCH' USING ERRCODE='23514';
   END IF; RETURN NEW;
 END IF;
 IF OLD.status<>'STARTED' OR NEW.status='STARTED' OR (to_jsonb(OLD)-'status'-'completedAt'-'externalId'-'remoteUrl'-'publishedAt'-'errorCode'-'errorMessage'-'retryStatus') IS DISTINCT FROM (to_jsonb(NEW)-'status'-'completedAt'-'externalId'-'remoteUrl'-'publishedAt'-'errorCode'-'errorMessage'-'retryStatus') THEN
   RAISE EXCEPTION 'BTTY attempt audit is immutable' USING ERRCODE='23514';
 END IF; RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION btty_command_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a btty_approvals;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'BTTY delivery audit is immutable' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
   SELECT * INTO a FROM btty_approvals WHERE id=NEW."approvalId" AND "organizationId"=NEW."organizationId" AND "publicationId"=NEW."publicationId";
   IF a.id IS NULL OR a."contentItemId" IS DISTINCT FROM NEW."contentItemId" OR a."revisionId"<>NEW."revisionId" OR a."snapshotHash"<>NEW."snapshotHash" OR a.snapshot->>'platform'<>NEW."platformKey" OR a.snapshot->'target'->>'recipientKey'<>NEW."recipientKey" OR a.snapshot->'target'->>'mode'<>NEW.mode::text THEN
     RAISE EXCEPTION 'BTTY_APPROVAL_SNAPSHOT_MISMATCH' USING ERRCODE='23514';
   END IF; RETURN NEW;
 END IF;
 IF (to_jsonb(OLD)-'status'-'version'-'scheduledAt'-'timeZone'-'claimToken'-'leaseUntil'-'errorCode'-'updatedAt') IS DISTINCT FROM (to_jsonb(NEW)-'status'-'version'-'scheduledAt'-'timeZone'-'claimToken'-'leaseUntil'-'errorCode'-'updatedAt') OR NEW.version<>OLD.version+1 THEN
   RAISE EXCEPTION 'BTTY_COMMAND_IDENTITY_IMMUTABLE' USING ERRCODE='23514';
 END IF;
 IF NOT ((OLD.status='READY' AND NEW.status IN ('READY','EXECUTING','BLOCKED','CANCELLED')) OR
 (OLD.status='EXECUTING' AND NEW.status IN ('SENT','FAILED_SAFE','UNKNOWN','BLOCKED')) OR
 (OLD.status='FAILED_SAFE' AND NEW.status IN ('READY','CANCELLED')) OR
 (OLD.status='BLOCKED' AND NEW.status='CANCELLED') OR (OLD.status='CANCELLED' AND NEW.status='CANCELLED')) THEN
   RAISE EXCEPTION 'BTTY_COMMAND_STATE_CONFLICT' USING ERRCODE='23514';
 END IF; RETURN NEW;
END $$;

COMMIT;
