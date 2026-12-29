-- Separate cultural claims in place of one notes field, and private permission evidence.
-- Rules: document/06-asset-and-cultural-documentation-guide.md

-- One statement about naming, context, meaning or use, with its own source and scope. Part of the
-- revision's content, so it is fixed once the revision is submitted. Numbered from 1.
CREATE TABLE cultural_claim (
    revision_id bigint        NOT NULL REFERENCES application_revision (id),
    number      integer       NOT NULL,
    -- Null while the designer has not chosen one.
    kind        varchar(20),
    statement   varchar(2000) NOT NULL DEFAULT '',
    source      varchar(500)  NOT NULL DEFAULT '',
    scope       varchar(500)  NOT NULL DEFAULT '',
    PRIMARY KEY (revision_id, number),
    CONSTRAINT cultural_claim_number_positive CHECK (number >= 1),
    CONSTRAINT cultural_claim_kind_known CHECK (kind IN ('DOCUMENTED', 'ADVICE', 'PROJECT_CHOICE'))
);

-- Existing notes become one unfinished claim: without a source and a scope it cannot be accepted,
-- so text that was promised to stay private does.
INSERT INTO cultural_claim (revision_id, number, statement)
SELECT id, 1, cultural_notes FROM application_revision WHERE btrim(cultural_notes) <> '';

ALTER TABLE application_revision
    DROP COLUMN cultural_notes,
    -- Where the creator's permission can be checked. Never public.
    ADD COLUMN permission_evidence varchar(500) NOT NULL DEFAULT '';

-- The cultural reviewer's decision on one claim, recorded with the decision on the revision.
CREATE TABLE cultural_claim_decision (
    cultural_review_id bigint      NOT NULL REFERENCES cultural_review (id),
    revision_id        bigint      NOT NULL,
    number             integer     NOT NULL,
    decision           varchar(20) NOT NULL,
    note               varchar(2000),
    PRIMARY KEY (cultural_review_id, number),
    CONSTRAINT cultural_claim_decision_claim_exists
        FOREIGN KEY (revision_id, number) REFERENCES cultural_claim (revision_id, number),
    CONSTRAINT cultural_claim_decision_known CHECK (decision IN ('ACCEPTED', 'DISPUTED', 'REJECTED')),
    CONSTRAINT cultural_claim_decision_has_reason CHECK (decision = 'ACCEPTED' OR note IS NOT NULL)
);
