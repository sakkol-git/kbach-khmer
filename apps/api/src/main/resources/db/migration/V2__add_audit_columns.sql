-- Audit columns for BaseAudit. Existing rows take the application's creator.

ALTER TABLE application ADD COLUMN updated_by varchar(100);
UPDATE application SET updated_by = created_by;
ALTER TABLE application ALTER COLUMN updated_by SET NOT NULL;

ALTER TABLE application_revision
    ADD COLUMN created_by varchar(100),
    ADD COLUMN updated_by varchar(100);
UPDATE application_revision r
    SET created_by = a.created_by, updated_by = a.created_by
    FROM application a
    WHERE a.id = r.application_id;
ALTER TABLE application_revision
    ALTER COLUMN created_by SET NOT NULL,
    ALTER COLUMN updated_by SET NOT NULL;
