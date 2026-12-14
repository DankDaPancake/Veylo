BEGIN;

-- Validate existing rows without choosing a current version or changing stored text.
CREATE UNIQUE INDEX "GuidePublication_one_current_per_address"
    ON "GuidePublication" ("hubId", "addressKey") WHERE "supersededAt" IS NULL;

ALTER TABLE "LocationRawNote" ADD CONSTRAINT "LocationRawNote_text_check" CHECK (
    location ~ '[^[:space:]]' AND char_length(location) <= 200
    AND "addressKey" ~ '[^[:space:]]'
    AND "rawText" ~ '[^[:space:]]' AND char_length("rawText") <= 500
);

ALTER TABLE "GuideDraft" ADD CONSTRAINT "GuideDraft_text_check" CHECK (
    title ~ '[^[:space:]]' AND char_length(title) <= 120
    AND guidance ~ '[^[:space:]]' AND char_length(guidance) <= 1000
);

CREATE TRIGGER preparation_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON "GuidePreparation"
    FOR EACH STATEMENT EXECUTE FUNCTION pa5_preserve_history();
REVOKE UPDATE, DELETE, TRUNCATE ON "GuidePreparation" FROM PUBLIC;

CREATE FUNCTION pa5_protect_projection() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'TRUNCATE' THEN
        IF EXISTS (SELECT 1 FROM "PublishedGuide" WHERE "currentPublicationId" IS NOT NULL) THEN
            RAISE EXCEPTION 'Cannot truncate versioned Rider projections' USING ERRCODE = '23514';
        END IF;
    ELSE
        IF OLD."currentPublicationId" IS NOT NULL THEN
            RAISE EXCEPTION 'Cannot delete a versioned Rider projection' USING ERRCODE = '23514';
        END IF;
        RETURN OLD;
    END IF;
    RETURN NULL;
END $$;

CREATE TRIGGER projection_protect_delete BEFORE DELETE ON "PublishedGuide"
    FOR EACH ROW EXECUTE FUNCTION pa5_protect_projection();
CREATE TRIGGER projection_protect_truncate BEFORE TRUNCATE ON "PublishedGuide"
    FOR EACH STATEMENT EXECUTE FUNCTION pa5_protect_projection();

COMMIT;
