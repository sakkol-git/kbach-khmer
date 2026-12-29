-- Simulator identifiers are scoped to the local database. Never promote pilot data to SIT.
CREATE TABLE studio_member (
    id uuid PRIMARY KEY,
    display_name varchar(100) NOT NULL CHECK (btrim(display_name) <> ''),
    active boolean NOT NULL,
    roles text[] NOT NULL CHECK (cardinality(roles) > 0 AND
        roles <@ ARRAY['DESIGNER','REVIEWER','PUBLISHER','ADMIN']::text[]),
    version bigint NOT NULL DEFAULT 0
);

-- Keep an immutable snapshot of each administrative decision, even after a member is disabled.
CREATE TABLE studio_member_change (
    member_id uuid NOT NULL REFERENCES studio_member(id),
    version bigint NOT NULL,
    changed_by uuid NOT NULL REFERENCES studio_member(id),
    changed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    display_name varchar(100) NOT NULL,
    active boolean NOT NULL,
    roles text[] NOT NULL,
    PRIMARY KEY (member_id, version)
);
