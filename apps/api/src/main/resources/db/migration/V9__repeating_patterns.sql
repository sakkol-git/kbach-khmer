-- Repeating patterns are a fourth type of artwork. A pattern is stored like a border, as one repeat
-- unit read from the stored source file, so no other table changes.

ALTER TABLE application
    DROP CONSTRAINT application_asset_type_known,
    ADD CONSTRAINT application_asset_type_known
        CHECK (asset_type IN ('ICON', 'HORIZONTAL_BORDER', 'REPEATING_PATTERN', 'LOADER'));
