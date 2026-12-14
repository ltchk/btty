-- CreateEnum
CREATE TYPE "BttyPublicationKind" AS ENUM ('MASTER', 'DERIVED');

-- CreateEnum
CREATE TYPE "BttyEditorialStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED');

-- CreateEnum
CREATE TYPE "BttySyncStatus" AS ENUM ('CURRENT', 'NEEDS_SYNC', 'SYNCING', 'SYNCED', 'NEEDS_REVIEW', 'CONFLICT', 'ERROR');

-- CreateEnum
CREATE TYPE "BttyRevisionOrigin" AS ENUM ('MANUAL', 'IMPORT', 'SYNC', 'RESTORE');

-- CreateEnum
CREATE TYPE "BttyRevisionDisposition" AS ENUM ('WORKING', 'INCOMING');

-- CreateTable
CREATE TABLE "btty_cases" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "workDate" DATE,
    "address" TEXT,
    "sourceDescription" TEXT,
    "sourceMaterials" JSONB NOT NULL DEFAULT '[]',
    "sourceSystem" TEXT NOT NULL DEFAULT 'manual',
    "externalCaseId" TEXT NOT NULL,
    "creationHash" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "btty_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_case_revisions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "contentHash" TEXT NOT NULL,
    "origin" "BttyRevisionOrigin" NOT NULL DEFAULT 'MANUAL',
    "restoredFromNumber" INTEGER,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "btty_case_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_publications" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "kind" "BttyPublicationKind" NOT NULL,
    "variantKey" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "editorialStatus" "BttyEditorialStatus" NOT NULL DEFAULT 'DRAFT',
    "syncStatus" "BttySyncStatus" NOT NULL DEFAULT 'CURRENT',
    "syncGeneration" INTEGER NOT NULL DEFAULT 0,
    "lastCheckedMasterRevisionId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "btty_publications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "btty_revisions" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "origin" "BttyRevisionOrigin" NOT NULL DEFAULT 'MANUAL',
    "disposition" "BttyRevisionDisposition" NOT NULL DEFAULT 'WORKING',
    "sourceMasterRevisionId" TEXT,
    "restoredFromRevisionId" TEXT,
    "provenance" JSONB NOT NULL DEFAULT '{}',
    "manualChanges" JSONB NOT NULL DEFAULT '{}',
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "btty_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "btty_cases_organizationId_updatedAt_id_idx" ON "btty_cases"("organizationId", "updatedAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_cases_organizationId_id_key" ON "btty_cases"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_cases_organizationId_sourceSystem_externalCaseId_key" ON "btty_cases"("organizationId", "sourceSystem", "externalCaseId");

-- CreateIndex
CREATE UNIQUE INDEX "btty_case_revisions_organizationId_caseId_number_key" ON "btty_case_revisions"("organizationId", "caseId", "number");

-- CreateIndex
CREATE INDEX "btty_publications_organizationId_caseId_kind_idx" ON "btty_publications"("organizationId", "caseId", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "btty_publications_organizationId_caseId_variantKey_key" ON "btty_publications"("organizationId", "caseId", "variantKey");

-- CreateIndex
CREATE UNIQUE INDEX "btty_publications_organizationId_id_key" ON "btty_publications"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_publications_organizationId_caseId_id_key" ON "btty_publications"("organizationId", "caseId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_revisions_organizationId_publicationId_number_key" ON "btty_revisions"("organizationId", "publicationId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "btty_revisions_organizationId_publicationId_id_key" ON "btty_revisions"("organizationId", "publicationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "btty_revisions_organizationId_caseId_id_key" ON "btty_revisions"("organizationId", "caseId", "id");

-- AddForeignKey
ALTER TABLE "btty_cases" ADD CONSTRAINT "btty_cases_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_case_revisions" ADD CONSTRAINT "btty_case_revisions_organizationId_caseId_fkey" FOREIGN KEY ("organizationId", "caseId") REFERENCES "btty_cases"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_publications" ADD CONSTRAINT "btty_publications_organizationId_caseId_fkey" FOREIGN KEY ("organizationId", "caseId") REFERENCES "btty_cases"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_publications" ADD CONSTRAINT "btty_publications_organizationId_caseId_lastCheckedMasterR_fkey" FOREIGN KEY ("organizationId", "caseId", "lastCheckedMasterRevisionId") REFERENCES "btty_revisions"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_revisions" ADD CONSTRAINT "btty_revisions_organizationId_caseId_publicationId_fkey" FOREIGN KEY ("organizationId", "caseId", "publicationId") REFERENCES "btty_publications"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_revisions" ADD CONSTRAINT "btty_revisions_organizationId_caseId_sourceMasterRevisionI_fkey" FOREIGN KEY ("organizationId", "caseId", "sourceMasterRevisionId") REFERENCES "btty_revisions"("organizationId", "caseId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "btty_revisions" ADD CONSTRAINT "btty_revisions_organizationId_publicationId_restoredFromRe_fkey" FOREIGN KEY ("organizationId", "publicationId", "restoredFromRevisionId") REFERENCES "btty_revisions"("organizationId", "publicationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- BTTY invariants not expressible in Prisma v6's schema language.
ALTER TABLE btty_publications ADD CONSTRAINT btty_master_identity CHECK (
  (kind = 'MASTER' AND "variantKey" = 'master') OR
  (kind = 'DERIVED' AND "variantKey" <> 'master')
);
ALTER TABLE btty_publications ADD CONSTRAINT btty_publication_version CHECK (version > 0 AND "syncGeneration" >= 0);
ALTER TABLE btty_cases ADD CONSTRAINT btty_case_version CHECK (version > 0);
ALTER TABLE btty_revisions ADD CONSTRAINT btty_revision_content CHECK (number > 0 AND format IN ('text','markdown','html'));
CREATE FUNCTION btty_revision_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'BTTY revisions are append-only' USING ERRCODE = '23514';
END $$;
CREATE TRIGGER btty_case_revision_immutable BEFORE UPDATE OR DELETE ON btty_case_revisions
  FOR EACH ROW EXECUTE FUNCTION btty_revision_immutable();
CREATE TRIGGER btty_revision_immutable BEFORE UPDATE OR DELETE ON btty_revisions
  FOR EACH ROW EXECUTE FUNCTION btty_revision_immutable();
CREATE FUNCTION btty_master_reference() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target text;
BEGIN
  target := CASE WHEN TG_TABLE_NAME = 'btty_revisions' THEN to_jsonb(NEW)->>'sourceMasterRevisionId' ELSE to_jsonb(NEW)->>'lastCheckedMasterRevisionId' END;
  IF target IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM btty_revisions r JOIN btty_publications p ON p.id = r."publicationId"
    WHERE r.id = target AND r."organizationId" = NEW."organizationId"
      AND r."caseId" = NEW."caseId" AND p.kind = 'MASTER'
  ) THEN
    RAISE EXCEPTION 'BTTY source must be a master revision of this case/workspace' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER btty_source_master BEFORE INSERT ON btty_revisions
  FOR EACH ROW EXECUTE FUNCTION btty_master_reference();
CREATE TRIGGER btty_checked_master BEFORE INSERT OR UPDATE ON btty_publications
  FOR EACH ROW EXECUTE FUNCTION btty_master_reference();
