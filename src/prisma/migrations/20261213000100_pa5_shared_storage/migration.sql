BEGIN;

-- Keep the PA4 key intact. Resolve any incompatible spelling before upgrading.
LOCK TABLE "PublishedGuide" IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM "PublishedGuide"
        WHERE "addressKey" <> trim(regexp_replace(lower("addressKey"), '[[:space:]]+', ' ', 'g'))
    ) THEN
        RAISE EXCEPTION 'Review PA4 guide address keys before upgrading';
    END IF;
END $$;

-- AlterTable
ALTER TABLE "Hub" ADD COLUMN     "serviceArea" TEXT;

-- AlterTable
ALTER TABLE "PublishedGuide" ADD COLUMN     "currentPublicationId" TEXT;

-- CreateTable
CREATE TABLE "LocationRawNote" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "addressKey" TEXT NOT NULL,
    "rawText" TEXT NOT NULL,
    "clientRequestId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LocationRawNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuideDraft" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'UNAPPROVED',
    "title" TEXT NOT NULL,
    "guidance" TEXT NOT NULL,
    "facts" JSONB NOT NULL,
    "uncertainty" TEXT[] NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuideDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuidePreparation" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "adapterName" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "draftId" TEXT,
    "manualFallback" BOOLEAN NOT NULL,
    "uncertainty" TEXT[] NOT NULL,
    "errorMessage" TEXT,
    "preparedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuidePreparation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuideReviewDecision" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "draftId" TEXT NOT NULL,
    "draftRevision" INTEGER NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "reason" TEXT,
    "decidedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuideReviewDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GuidePublication" (
    "id" TEXT NOT NULL,
    "hubId" TEXT NOT NULL,
    "addressKey" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "location" TEXT,
    "title" TEXT,
    "guidance" TEXT NOT NULL,
    "decisionId" TEXT,
    "publishedAt" TIMESTAMPTZ(3),
    "supersededAt" TIMESTAMPTZ(3),

    CONSTRAINT "GuidePublication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "hubId" TEXT,
    "action" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadata" JSONB,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LocationRawNote_hubId_createdAt_id_idx" ON "LocationRawNote"("hubId", "createdAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "LocationRawNote_id_hubId_key" ON "LocationRawNote"("id", "hubId");

-- CreateIndex
CREATE UNIQUE INDEX "LocationRawNote_hubId_authorId_clientRequestId_key" ON "LocationRawNote"("hubId", "authorId", "clientRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "GuideDraft_id_noteId_hubId_key" ON "GuideDraft"("id", "noteId", "hubId");

-- CreateIndex
CREATE UNIQUE INDEX "GuideDraft_id_hubId_revision_key" ON "GuideDraft"("id", "hubId", "revision");

-- CreateIndex
CREATE UNIQUE INDEX "GuidePreparation_hubId_noteId_requestId_key" ON "GuidePreparation"("hubId", "noteId", "requestId");

-- CreateIndex
CREATE UNIQUE INDEX "GuideReviewDecision_draftId_key" ON "GuideReviewDecision"("draftId");

-- CreateIndex
CREATE UNIQUE INDEX "GuidePublication_decisionId_key" ON "GuidePublication"("decisionId");

-- CreateIndex
CREATE UNIQUE INDEX "GuidePublication_id_hubId_addressKey_key" ON "GuidePublication"("id", "hubId", "addressKey");

-- CreateIndex
CREATE UNIQUE INDEX "GuidePublication_hubId_addressKey_version_key" ON "GuidePublication"("hubId", "addressKey", "version");

-- CreateIndex
CREATE INDEX "AuditEvent_hubId_occurredAt_id_idx" ON "AuditEvent"("hubId", "occurredAt", "id");

-- CreateIndex
CREATE INDEX "AuditEvent_actorId_occurredAt_idx" ON "AuditEvent"("actorId", "occurredAt");

-- AddForeignKey
ALTER TABLE "PublishedGuide" ADD CONSTRAINT "PublishedGuide_currentPublicationId_hubId_addressKey_fkey" FOREIGN KEY ("currentPublicationId", "hubId", "addressKey") REFERENCES "GuidePublication"("id", "hubId", "addressKey") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "LocationRawNote" ADD CONSTRAINT "LocationRawNote_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "LocationRawNote" ADD CONSTRAINT "LocationRawNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuideDraft" ADD CONSTRAINT "GuideDraft_noteId_hubId_fkey" FOREIGN KEY ("noteId", "hubId") REFERENCES "LocationRawNote"("id", "hubId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuideDraft" ADD CONSTRAINT "GuideDraft_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuideDraft" ADD CONSTRAINT "GuideDraft_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuidePreparation" ADD CONSTRAINT "GuidePreparation_noteId_hubId_fkey" FOREIGN KEY ("noteId", "hubId") REFERENCES "LocationRawNote"("id", "hubId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuidePreparation" ADD CONSTRAINT "GuidePreparation_draftId_noteId_hubId_fkey" FOREIGN KEY ("draftId", "noteId", "hubId") REFERENCES "GuideDraft"("id", "noteId", "hubId") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuideReviewDecision" ADD CONSTRAINT "GuideReviewDecision_draftId_hubId_draftRevision_fkey" FOREIGN KEY ("draftId", "hubId", "draftRevision") REFERENCES "GuideDraft"("id", "hubId", "revision") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuideReviewDecision" ADD CONSTRAINT "GuideReviewDecision_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuidePublication" ADD CONSTRAINT "GuidePublication_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "GuidePublication" ADD CONSTRAINT "GuidePublication_decisionId_fkey" FOREIGN KEY ("decisionId") REFERENCES "GuideReviewDecision"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_hubId_fkey" FOREIGN KEY ("hubId") REFERENCES "Hub"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Domain and provenance checks beyond Prisma's generated foreign keys.
ALTER TABLE "GuideDraft" ADD CONSTRAINT "GuideDraft_content_check" CHECK (
    "origin" IN ('AI', 'MANUAL') AND "status" IN ('UNAPPROVED', 'APPROVED', 'REJECTED')
    AND "revision" > 0 AND jsonb_typeof("facts") = 'array'
    AND NOT jsonb_path_exists("facts", '$[*] ? (@.type() != "object" || !exists(@.field) || @.field.type() != "string" || !exists(@.sourceExcerpt) || @.sourceExcerpt.type() != "string")')
);

ALTER TABLE "GuidePreparation" ADD CONSTRAINT "GuidePreparation_outcome_check" CHECK (
    "mode" IN ('fixture', 'live') AND "requestId" ~ '[^[:space:]]'
    AND (
        ("outcome" IN ('success', 'missing-fact') AND "draftId" IS NOT NULL AND NOT "manualFallback"
            AND "errorMessage" IS NULL)
        OR ("outcome" IN ('timeout', 'invalid-json', 'quota-exhausted', 'unavailable')
            AND "draftId" IS NULL AND "manualFallback"
            AND ("errorMessage" IS NULL OR "errorMessage" = "outcome"))
    )
);

ALTER TABLE "GuideReviewDecision" ADD CONSTRAINT "GuideReviewDecision_outcome_check" CHECK (
    ("outcome" = 'approved' AND "reason" IS NULL)
    OR ("outcome" = 'rejected' AND "reason" IS NOT NULL AND "reason" ~ '[^[:space:]]')
);

ALTER TABLE "GuidePublication" ADD CONSTRAINT "GuidePublication_source_check" CHECK (
    "version" > 0 AND (
        ("decisionId" IS NOT NULL AND "location" IS NOT NULL AND "title" IS NOT NULL AND "publishedAt" IS NOT NULL)
        OR ("decisionId" IS NULL AND "version" = 1 AND "publishedAt" IS NULL AND "supersededAt" IS NOT NULL)
    )
);

CREATE FUNCTION pa5_preserve_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = '23514';
END $$;

CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditEvent"
    FOR EACH STATEMENT EXECUTE FUNCTION pa5_preserve_history();
REVOKE UPDATE, DELETE, TRUNCATE ON "AuditEvent" FROM PUBLIC;
CREATE TRIGGER note_immutable BEFORE UPDATE OR DELETE ON "LocationRawNote"
    FOR EACH ROW EXECUTE FUNCTION pa5_preserve_history();
CREATE TRIGGER decision_immutable BEFORE UPDATE OR DELETE ON "GuideReviewDecision"
    FOR EACH ROW EXECUTE FUNCTION pa5_preserve_history();
CREATE TRIGGER reviewed_draft_immutable BEFORE UPDATE OR DELETE ON "GuideDraft"
    FOR EACH ROW WHEN (OLD."status" <> 'UNAPPROVED') EXECUTE FUNCTION pa5_preserve_history();

-- Draft provenance is fixed at creation, even while its content remains editable.
CREATE FUNCTION pa5_check_preparation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM "GuideDraft" WHERE id = NEW."draftId" AND origin = 'AI') THEN
        RAISE EXCEPTION 'Preparation requires an AI draft' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER preparation_source AFTER INSERT OR UPDATE OF "draftId" ON "GuidePreparation"
    FOR EACH ROW WHEN (NEW."draftId" IS NOT NULL) EXECUTE FUNCTION pa5_check_preparation();
CREATE FUNCTION pa5_keep_draft_origin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Draft origin is immutable' USING ERRCODE = '23514';
END $$;
CREATE TRIGGER draft_origin BEFORE UPDATE OF origin ON "GuideDraft"
    FOR EACH ROW WHEN (OLD.origin <> NEW.origin) EXECUTE FUNCTION pa5_keep_draft_origin();

CREATE FUNCTION pa5_check_decision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM "GuideDraft" d
        WHERE d.id = NEW."draftId" AND d."hubId" = NEW."hubId"
          AND d.revision = NEW."draftRevision" AND d.status = upper(NEW.outcome)
    ) THEN
        RAISE EXCEPTION 'Decision must match the final draft revision and status' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER decision_matches_draft BEFORE INSERT ON "GuideReviewDecision"
    FOR EACH ROW EXECUTE FUNCTION pa5_check_decision();

CREATE FUNCTION pa5_check_publication() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF OLD."supersededAt" IS NOT NULL OR NEW."supersededAt" IS NULL
           OR (to_jsonb(OLD) - 'supersededAt') <> (to_jsonb(NEW) - 'supersededAt') THEN
            RAISE EXCEPTION 'Only supersession of a current version is allowed' USING ERRCODE = '23514';
        END IF;
    ELSIF NEW."decisionId" IS NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM "PublishedGuide" p
            WHERE p."hubId" = NEW."hubId" AND p."addressKey" = NEW."addressKey"
              AND p.guidance = NEW.guidance AND p."currentPublicationId" IS NULL
        ) THEN
            RAISE EXCEPTION 'No matching legacy guide to preserve' USING ERRCODE = '23514';
        END IF;
    ELSIF NOT EXISTS (
        SELECT 1 FROM "GuideReviewDecision" r
        JOIN "GuideDraft" d ON d.id = r."draftId"
        JOIN "LocationRawNote" n ON n.id = d."noteId"
        WHERE r.id = NEW."decisionId" AND r.outcome = 'approved'
          AND r."hubId" = NEW."hubId" AND n."addressKey" = NEW."addressKey"
          AND d.title = NEW.title AND d.guidance = NEW.guidance AND n.location = NEW.location
    ) THEN
        RAISE EXCEPTION 'Publication requires the approved draft for this hub and address' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER publication_source BEFORE INSERT OR UPDATE ON "GuidePublication"
    FOR EACH ROW EXECUTE FUNCTION pa5_check_publication();
CREATE TRIGGER publication_history BEFORE DELETE ON "GuidePublication"
    FOR EACH ROW EXECUTE FUNCTION pa5_preserve_history();

-- PA4 readers use guidance directly. Never let it diverge from a versioned guide.
CREATE FUNCTION pa5_check_projection() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW."currentPublicationId" IS NULL THEN
        IF TG_OP = 'UPDATE' AND OLD."currentPublicationId" IS NOT NULL THEN
            RAISE EXCEPTION 'Cannot detach the current publication' USING ERRCODE = '23514';
        END IF;
    ELSIF NOT EXISTS (
        SELECT 1 FROM "GuidePublication" v
        WHERE v.id = NEW."currentPublicationId" AND v.guidance = NEW.guidance
          AND v."decisionId" IS NOT NULL AND v."supersededAt" IS NULL
        FOR SHARE
    ) THEN
        RAISE EXCEPTION 'Guidance must match the current publication' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER projection_source AFTER INSERT OR UPDATE ON "PublishedGuide"
    FOR EACH ROW EXECUTE FUNCTION pa5_check_projection();

-- A publisher may supersede the old version before moving the pointer in the same transaction.
CREATE FUNCTION pa5_check_supersession() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM "PublishedGuide" WHERE "currentPublicationId" = OLD.id
               AND "hubId" = OLD."hubId" AND "addressKey" = OLD."addressKey") THEN
        RAISE EXCEPTION 'Replace the current publication before committing supersession' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER publication_replaced AFTER UPDATE ON "GuidePublication"
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION pa5_check_supersession();

COMMIT;
