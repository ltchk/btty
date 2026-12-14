-- AlterTable
ALTER TABLE "btty_publications" ADD COLUMN     "creationHash" TEXT,
ADD COLUMN     "formatKey" TEXT,
ADD COLUMN     "plannedAt" TIMESTAMPTZ(6),
ADD COLUMN     "platformKey" TEXT;

-- AlterTable
ALTER TABLE "btty_revisions" ADD COLUMN     "content" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "btty_assets" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "sourceSystem" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "btty_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_asset_versions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "mediaId" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "mime" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "sourceVersion" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "btty_asset_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_revision_assets" (
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "assetVersionId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "cover" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "btty_revision_assets_pkey" PRIMARY KEY ("revisionId","position")
);

-- CreateTable
CREATE TABLE "btty_sync_jobs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "context" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "resultHash" TEXT,
    "result" JSONB,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(6),

    CONSTRAINT "btty_sync_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_import_receipts" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "sourceSystem" TEXT NOT NULL,
    "externalCaseId" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "payloadHash" TEXT NOT NULL,
    "result" JSONB NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "btty_import_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_post_links" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "snapshotHash" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT NOT NULL,

    CONSTRAINT "btty_post_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "btty_assets_organizationId_caseId_id_key" ON "btty_assets"("organizationId", "caseId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_assets_organizationId_caseId_sourceSystem_externalId_key" ON "btty_assets"("organizationId", "caseId", "sourceSystem", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "btty_asset_versions_organizationId_caseId_id_key" ON "btty_asset_versions"("organizationId", "caseId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_asset_versions_organizationId_assetId_number_key" ON "btty_asset_versions"("organizationId", "assetId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "btty_revision_assets_revisionId_assetVersionId_key" ON "btty_revision_assets"("revisionId", "assetVersionId");

-- CreateIndex
CREATE INDEX "btty_sync_jobs_organizationId_publicationId_createdAt_idx" ON "btty_sync_jobs"("organizationId", "publicationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "btty_sync_jobs_organizationId_publicationId_inputHash_key" ON "btty_sync_jobs"("organizationId", "publicationId", "inputHash");

-- CreateIndex
CREATE UNIQUE INDEX "btty_import_receipts_organizationId_sourceSystem_externalCa_key" ON "btty_import_receipts"("organizationId", "sourceSystem", "externalCaseId", "sourceVersion");

-- CreateIndex
CREATE UNIQUE INDEX "btty_post_links_postId_key" ON "btty_post_links"("postId");

-- CreateIndex
CREATE UNIQUE INDEX "btty_post_links_organizationId_publicationId_key" ON "btty_post_links"("organizationId", "publicationId");

-- CreateIndex
CREATE UNIQUE INDEX "Media_organizationId_id_key" ON "Media"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Post_organizationId_id_key" ON "Post"("organizationId", "id");

-- AddForeignKey
ALTER TABLE "btty_assets" ADD CONSTRAINT "btty_assets_organizationId_caseId_fkey" FOREIGN KEY ("organizationId", "caseId") REFERENCES "btty_cases"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_asset_versions" ADD CONSTRAINT "btty_asset_versions_organizationId_caseId_assetId_fkey" FOREIGN KEY ("organizationId", "caseId", "assetId") REFERENCES "btty_assets"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_asset_versions" ADD CONSTRAINT "btty_asset_versions_organizationId_mediaId_fkey" FOREIGN KEY ("organizationId", "mediaId") REFERENCES "Media"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_revision_assets" ADD CONSTRAINT "btty_revision_assets_organizationId_caseId_revisionId_fkey" FOREIGN KEY ("organizationId", "caseId", "revisionId") REFERENCES "btty_revisions"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_revision_assets" ADD CONSTRAINT "btty_revision_assets_organizationId_caseId_assetVersionId_fkey" FOREIGN KEY ("organizationId", "caseId", "assetVersionId") REFERENCES "btty_asset_versions"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_sync_jobs" ADD CONSTRAINT "btty_sync_jobs_organizationId_caseId_publicationId_fkey" FOREIGN KEY ("organizationId", "caseId", "publicationId") REFERENCES "btty_publications"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_post_links" ADD CONSTRAINT "btty_post_links_organizationId_caseId_publicationId_fkey" FOREIGN KEY ("organizationId", "caseId", "publicationId") REFERENCES "btty_publications"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_post_links" ADD CONSTRAINT "btty_post_links_organizationId_publicationId_revisionId_fkey" FOREIGN KEY ("organizationId", "publicationId", "revisionId") REFERENCES "btty_revisions"("organizationId", "publicationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_post_links" ADD CONSTRAINT "btty_post_links_organizationId_postId_fkey" FOREIGN KEY ("organizationId", "postId") REFERENCES "Post"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Additional append-only and media safety constraints. No existing row is changed.
ALTER TABLE btty_assets ADD CONSTRAINT btty_asset_number CHECK (version > 0);
ALTER TABLE btty_asset_versions ADD CONSTRAINT btty_asset_integrity CHECK (number > 0 AND "byteSize" > 0 AND sha256 ~ '^[a-f0-9]{64}$');
ALTER TABLE btty_revision_assets ADD CONSTRAINT btty_asset_position CHECK (position >= 0);
CREATE UNIQUE INDEX btty_one_cover_per_revision ON btty_revision_assets ("revisionId") WHERE cover;
CREATE TRIGGER btty_asset_version_immutable BEFORE UPDATE OR DELETE ON btty_asset_versions FOR EACH ROW EXECUTE FUNCTION btty_revision_immutable();
CREATE TRIGGER btty_revision_asset_immutable BEFORE UPDATE OR DELETE ON btty_revision_assets FOR EACH ROW EXECUTE FUNCTION btty_revision_immutable();
CREATE TRIGGER btty_import_receipt_immutable BEFORE UPDATE OR DELETE ON btty_import_receipts FOR EACH ROW EXECUTE FUNCTION btty_revision_immutable();
CREATE TRIGGER btty_post_link_immutable BEFORE UPDATE OR DELETE ON btty_post_links FOR EACH ROW EXECUTE FUNCTION btty_revision_immutable();
CREATE FUNCTION btty_media_used() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM btty_asset_versions WHERE "mediaId"=OLD.id) AND
   (TG_OP='DELETE' OR NEW."deletedAt" IS NOT NULL OR NEW."organizationId"<>OLD."organizationId" OR NEW.path<>OLD.path) THEN
   RAISE EXCEPTION 'BTTY_MEDIA_IN_USE' USING ERRCODE='23514';
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER btty_media_used BEFORE UPDATE OR DELETE ON "Media" FOR EACH ROW EXECUTE FUNCTION btty_media_used();
ALTER TABLE btty_sync_jobs ADD CONSTRAINT btty_sync_job_status CHECK (status IN ('PENDING','CHANGED','NO_CHANGE','CONFLICT','ERROR','STALE'));
CREATE FUNCTION btty_sync_job_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' OR OLD.status<>'PENDING' THEN RAISE EXCEPTION 'BTTY sync audit is immutable' USING ERRCODE='23514'; END IF;
 IF (to_jsonb(OLD)-'status'-'resultHash'-'result'-'completedAt') IS DISTINCT FROM
    (to_jsonb(NEW)-'status'-'resultHash'-'result'-'completedAt') OR NEW.status='PENDING' OR NEW."resultHash" IS NULL OR NEW."completedAt" IS NULL THEN
   RAISE EXCEPTION 'BTTY invalid sync completion' USING ERRCODE='23514';
 END IF; RETURN NEW;
END $$;
CREATE TRIGGER btty_sync_job_audit BEFORE UPDATE OR DELETE ON btty_sync_jobs FOR EACH ROW EXECUTE FUNCTION btty_sync_job_audit();
