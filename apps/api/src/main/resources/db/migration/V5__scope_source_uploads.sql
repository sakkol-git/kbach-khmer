-- Keep content deduplicated while isolating each uploader's filename and timestamp.
-- Like application.created_by, uploaded_by is a stable audit ID or the historical local-dev ID.
CREATE TABLE source_upload (
    sha256      varchar(64)  NOT NULL REFERENCES source_file (sha256),
    uploaded_by varchar(100) NOT NULL,
    file_name   varchar(200) NOT NULL,
    uploaded_at timestamptz  NOT NULL,
    PRIMARY KEY (sha256, uploaded_by)
);

INSERT INTO source_upload (sha256, uploaded_by, file_name, uploaded_at)
SELECT sha256, created_by, file_name, created_at FROM source_file;

CREATE INDEX application_owner_updated_idx ON application (created_by, updated_at DESC);
CREATE INDEX application_revision_source_idx ON application_revision (source_sha256)
    WHERE source_sha256 IS NOT NULL;
