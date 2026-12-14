-- CreateEnum
CREATE TYPE "BttyDeliveryMode" AS ENUM ('FAKE', 'MANUAL');

-- CreateEnum
CREATE TYPE "BttyDeliveryState" AS ENUM ('READY', 'EXECUTING', 'SENT', 'FAILED_SAFE', 'UNKNOWN', 'BLOCKED', 'CANCELLED', 'MANUAL_RECORDED');

-- CreateEnum
CREATE TYPE "BttyAttemptState" AS ENUM ('STARTED', 'SENT', 'FAILED_SAFE', 'UNKNOWN', 'BLOCKED', 'MANUAL_RECORDED');

-- AlterTable
ALTER TABLE "btty_publications" ADD COLUMN     "activeApprovalId" TEXT,
ADD COLUMN     "deliveryConfig" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "deliveryVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reviewVersion" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "btty_approvals" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "snapshotHash" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "btty_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_dispatch_commands" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "approvalId" TEXT NOT NULL,
    "snapshotHash" TEXT NOT NULL,
    "dedupKey" TEXT NOT NULL,
    "mode" "BttyDeliveryMode" NOT NULL,
    "platformKey" TEXT NOT NULL,
    "recipientKey" TEXT NOT NULL,
    "status" "BttyDeliveryState" NOT NULL DEFAULT 'READY',
    "version" INTEGER NOT NULL DEFAULT 1,
    "scheduledAt" TIMESTAMPTZ(6) NOT NULL,
    "timeZone" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "claimToken" TEXT,
    "leaseUntil" TIMESTAMPTZ(6),
    "errorCode" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "btty_dispatch_commands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_dispatch_attempts" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "commandId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "claimToken" TEXT NOT NULL,
    "mode" "BttyDeliveryMode" NOT NULL,
    "platformKey" TEXT NOT NULL,
    "recipientKey" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "status" "BttyAttemptState" NOT NULL DEFAULT 'STARTED',
    "startedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(6),
    "externalId" TEXT,
    "remoteUrl" TEXT,
    "publishedAt" TIMESTAMPTZ(6),
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "retryStatus" TEXT NOT NULL DEFAULT 'NONE',
    "resultSource" TEXT NOT NULL,

    CONSTRAINT "btty_dispatch_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_action_events" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT,
    "publicationId" TEXT,
    "action" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "requestKey" TEXT,
    "requestHash" TEXT,
    "details" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "btty_action_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "btty_approvals_organizationId_publicationId_createdAt_idx" ON "btty_approvals"("organizationId", "publicationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "btty_approvals_organizationId_publicationId_id_key" ON "btty_approvals"("organizationId", "publicationId", "id");

-- CreateIndex
CREATE INDEX "btty_dispatch_commands_status_scheduledAt_idx" ON "btty_dispatch_commands"("status", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "btty_dispatch_commands_organizationId_caseId_id_key" ON "btty_dispatch_commands"("organizationId", "caseId", "id");

-- CreateIndex
CREATE INDEX "btty_dispatch_attempts_organizationId_publicationId_started_idx" ON "btty_dispatch_attempts"("organizationId", "publicationId", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "btty_dispatch_attempts_commandId_number_key" ON "btty_dispatch_attempts"("commandId", "number");

-- CreateIndex
CREATE INDEX "btty_action_events_organizationId_publicationId_createdAt_idx" ON "btty_action_events"("organizationId", "publicationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "btty_action_events_organizationId_requestKey_key" ON "btty_action_events"("organizationId", "requestKey");

-- AddForeignKey
ALTER TABLE "btty_publications" ADD CONSTRAINT "btty_publications_organizationId_id_activeApprovalId_fkey" FOREIGN KEY ("organizationId", "id", "activeApprovalId") REFERENCES "btty_approvals"("organizationId", "publicationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_approvals" ADD CONSTRAINT "btty_approvals_organizationId_caseId_publicationId_fkey" FOREIGN KEY ("organizationId", "caseId", "publicationId") REFERENCES "btty_publications"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_approvals" ADD CONSTRAINT "btty_approvals_organizationId_publicationId_revisionId_fkey" FOREIGN KEY ("organizationId", "publicationId", "revisionId") REFERENCES "btty_revisions"("organizationId", "publicationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_dispatch_commands" ADD CONSTRAINT "btty_dispatch_commands_organizationId_caseId_publicationId_fkey" FOREIGN KEY ("organizationId", "caseId", "publicationId") REFERENCES "btty_publications"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_dispatch_commands" ADD CONSTRAINT "btty_dispatch_commands_organizationId_publicationId_revisi_fkey" FOREIGN KEY ("organizationId", "publicationId", "revisionId") REFERENCES "btty_revisions"("organizationId", "publicationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_dispatch_commands" ADD CONSTRAINT "btty_dispatch_commands_organizationId_publicationId_approv_fkey" FOREIGN KEY ("organizationId", "publicationId", "approvalId") REFERENCES "btty_approvals"("organizationId", "publicationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_dispatch_attempts" ADD CONSTRAINT "btty_dispatch_attempts_organizationId_caseId_commandId_fkey" FOREIGN KEY ("organizationId", "caseId", "commandId") REFERENCES "btty_dispatch_commands"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_action_events" ADD CONSTRAINT "btty_action_events_organizationId_caseId_publicationId_fkey" FOREIGN KEY ("organizationId", "caseId", "publicationId") REFERENCES "btty_publications"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- D extends the editorial domain only. Native Postiz/provider deny-all is unchanged.
ALTER TABLE btty_publications ADD CONSTRAINT btty_review_versions CHECK ("deliveryVersion">=0 AND "reviewVersion">=0);
ALTER TABLE btty_publications ADD CONSTRAINT btty_delivery_target CHECK ("deliveryConfig"='{}'::jsonb OR COALESCE(("deliveryConfig"->>'mode' IN ('FAKE','MANUAL') AND length("deliveryConfig"->>'recipientKey')>0),false));
ALTER TABLE btty_approvals ADD CONSTRAINT btty_approval_hash CHECK ("snapshotHash" ~ '^[a-f0-9]{64}$');
ALTER TABLE btty_dispatch_commands ADD CONSTRAINT btty_command_mode CHECK ((mode='MANUAL' AND status='MANUAL_RECORDED') OR mode='FAKE');
ALTER TABLE btty_dispatch_commands ADD CONSTRAINT btty_command_version CHECK (version>0);
ALTER TABLE btty_dispatch_commands ADD CONSTRAINT btty_command_lease CHECK ((status='EXECUTING' AND "claimToken" IS NOT NULL AND "leaseUntil" IS NOT NULL) OR (status<>'EXECUTING' AND "leaseUntil" IS NULL));
ALTER TABLE btty_dispatch_attempts ADD CONSTRAINT btty_attempt_completion CHECK ((status='STARTED' AND "completedAt" IS NULL) OR (status<>'STARTED' AND "completedAt" IS NOT NULL));
ALTER TABLE btty_dispatch_attempts ADD CONSTRAINT btty_attempt_retry CHECK ((status='UNKNOWN' AND "retryStatus"='RECONCILE_REQUIRED') OR (status='FAILED_SAFE' AND "retryStatus"='SAFE_TO_RETRY') OR (status NOT IN ('UNKNOWN','FAILED_SAFE') AND "retryStatus"='NONE'));
ALTER TABLE btty_dispatch_attempts ADD CONSTRAINT btty_attempt_origin CHECK ((mode='FAKE' AND "resultSource"='FAKE_API' AND status<>'MANUAL_RECORDED') OR (mode='MANUAL' AND "resultSource"='USER_CONFIRMATION' AND status='MANUAL_RECORDED' AND "remoteUrl" IS NOT NULL AND "publishedAt" IS NOT NULL));
ALTER TABLE btty_dispatch_attempts ADD CONSTRAINT btty_attempt_sent CHECK (status<>'SENT' OR ("externalId" IS NOT NULL AND "publishedAt" IS NOT NULL));
CREATE UNIQUE INDEX btty_delivery_no_duplicate ON btty_dispatch_commands ("organizationId","dedupKey") WHERE status IN ('READY','EXECUTING','SENT','UNKNOWN','MANUAL_RECORDED');
CREATE UNIQUE INDEX btty_unique_recorded_url ON btty_dispatch_attempts ("organizationId","remoteUrl") WHERE "remoteUrl" IS NOT NULL AND status IN ('SENT','MANUAL_RECORDED');
CREATE TRIGGER btty_approval_immutable BEFORE UPDATE OR DELETE ON btty_approvals FOR EACH ROW EXECUTE FUNCTION btty_revision_immutable();
CREATE TRIGGER btty_action_event_immutable BEFORE UPDATE OR DELETE ON btty_action_events FOR EACH ROW EXECUTE FUNCTION btty_revision_immutable();

CREATE FUNCTION btty_publication_review_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE material boolean; review_changed boolean;
BEGIN
 IF NEW.id<>OLD.id OR NEW."organizationId"<>OLD."organizationId" OR NEW."caseId"<>OLD."caseId" OR NEW.kind<>OLD.kind THEN
   RAISE EXCEPTION 'BTTY_IDENTITY_IMMUTABLE' USING ERRCODE='23514';
 END IF;
 PERFORM id FROM btty_cases WHERE id=OLD."caseId" AND "organizationId"=OLD."organizationId" FOR UPDATE;
 material := NEW.version<>OLD.version OR NEW."deliveryConfig" IS DISTINCT FROM OLD."deliveryConfig" OR NEW."platformKey" IS DISTINCT FROM OLD."platformKey" OR NEW."formatKey" IS DISTINCT FROM OLD."formatKey" OR NEW."variantKey"<>OLD."variantKey" OR NEW."plannedAt" IS DISTINCT FROM OLD."plannedAt";
 review_changed := NEW."activeApprovalId" IS DISTINCT FROM OLD."activeApprovalId" OR NEW."editorialStatus"<>OLD."editorialStatus";
 IF (material OR review_changed OR NEW."syncStatus"<>OLD."syncStatus" OR NEW."lastCheckedMasterRevisionId" IS DISTINCT FROM OLD."lastCheckedMasterRevisionId" OR NEW."syncGeneration"<>OLD."syncGeneration") AND EXISTS(SELECT 1 FROM btty_dispatch_commands WHERE "organizationId"=OLD."organizationId" AND "caseId"=OLD."caseId" AND status='EXECUTING') THEN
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
CREATE TRIGGER btty_publication_review_guard BEFORE UPDATE ON btty_publications FOR EACH ROW EXECUTE FUNCTION btty_publication_review_guard();
CREATE FUNCTION btty_master_freshness() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.kind='MASTER' AND NEW.version<>OLD.version THEN
   UPDATE btty_publications SET "syncStatus"='NEEDS_SYNC',"syncGeneration"="syncGeneration"+1,"updatedAt"=now()
    WHERE "organizationId"=NEW."organizationId" AND "caseId"=NEW."caseId" AND kind='DERIVED';
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER btty_master_freshness AFTER UPDATE ON btty_publications FOR EACH ROW EXECUTE FUNCTION btty_master_freshness();
CREATE FUNCTION btty_case_dispatch_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM btty_dispatch_commands WHERE "organizationId"=OLD."organizationId" AND "caseId"=OLD.id AND status='EXECUTING') THEN
   RAISE EXCEPTION 'BTTY_EXTERNAL_MAY_HAVE_STARTED' USING ERRCODE='23514';
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER btty_case_dispatch_guard BEFORE UPDATE ON btty_cases FOR EACH ROW EXECUTE FUNCTION btty_case_dispatch_guard();

CREATE FUNCTION btty_command_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a btty_approvals;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'BTTY delivery audit is immutable' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
   SELECT * INTO a FROM btty_approvals WHERE id=NEW."approvalId" AND "organizationId"=NEW."organizationId" AND "publicationId"=NEW."publicationId";
   IF a.id IS NULL OR a."revisionId"<>NEW."revisionId" OR a."snapshotHash"<>NEW."snapshotHash" OR a.snapshot->>'platform'<>NEW."platformKey" OR a.snapshot->'target'->>'recipientKey'<>NEW."recipientKey" OR a.snapshot->'target'->>'mode'<>NEW.mode::text THEN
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
CREATE TRIGGER btty_command_guard BEFORE INSERT OR UPDATE OR DELETE ON btty_dispatch_commands FOR EACH ROW EXECUTE FUNCTION btty_command_guard();
CREATE FUNCTION btty_attempt_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c btty_dispatch_commands;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'BTTY attempt audit is immutable' USING ERRCODE='23514'; END IF;
 IF TG_OP='INSERT' THEN
   SELECT * INTO c FROM btty_dispatch_commands WHERE id=NEW."commandId" AND "organizationId"=NEW."organizationId" AND "caseId"=NEW."caseId";
   IF c.id IS NULL OR c."publicationId"<>NEW."publicationId" OR c."revisionId"<>NEW."revisionId" OR c.mode<>NEW.mode OR c."platformKey"<>NEW."platformKey" OR c."recipientKey"<>NEW."recipientKey" THEN
     RAISE EXCEPTION 'BTTY_ATTEMPT_SNAPSHOT_MISMATCH' USING ERRCODE='23514';
   END IF; RETURN NEW;
 END IF;
 IF OLD.status<>'STARTED' OR NEW.status='STARTED' OR (to_jsonb(OLD)-'status'-'completedAt'-'externalId'-'remoteUrl'-'publishedAt'-'errorCode'-'errorMessage'-'retryStatus') IS DISTINCT FROM (to_jsonb(NEW)-'status'-'completedAt'-'externalId'-'remoteUrl'-'publishedAt'-'errorCode'-'errorMessage'-'retryStatus') THEN
   RAISE EXCEPTION 'BTTY attempt audit is immutable' USING ERRCODE='23514';
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER btty_attempt_guard BEFORE INSERT OR UPDATE OR DELETE ON btty_dispatch_attempts FOR EACH ROW EXECUTE FUNCTION btty_attempt_guard();
