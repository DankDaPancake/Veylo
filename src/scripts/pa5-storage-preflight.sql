-- Read-only checks to run before deploying the storage integrity migration.
-- Empty result sets are required; have the owner review any reported IDs.
SELECT "hubId", "addressKey", array_agg(id ORDER BY id) AS publication_ids
FROM "GuidePublication"
WHERE "supersededAt" IS NULL
GROUP BY "hubId", "addressKey"
HAVING count(*) > 1;

SELECT v.id AS current_publication_without_projection
FROM "GuidePublication" v
WHERE v."supersededAt" IS NULL AND NOT EXISTS (
    SELECT 1 FROM "PublishedGuide" p
    WHERE p."hubId" = v."hubId" AND p."addressKey" = v."addressKey" AND p."currentPublicationId" = v.id
)
ORDER BY v.id;

SELECT id AS invalid_note_id FROM "LocationRawNote"
WHERE location !~ '[^[:space:]]' OR char_length(location) > 200
   OR "addressKey" !~ '[^[:space:]]'
   OR "rawText" !~ '[^[:space:]]' OR char_length("rawText") > 500
ORDER BY id;

SELECT id AS invalid_draft_id FROM "GuideDraft"
WHERE title !~ '[^[:space:]]' OR char_length(title) > 120
   OR guidance !~ '[^[:space:]]' OR char_length(guidance) > 1000
ORDER BY id;
