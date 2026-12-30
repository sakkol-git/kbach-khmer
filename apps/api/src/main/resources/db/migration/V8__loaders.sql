-- Loading animations are a third type of artwork. How the parts move is in the artwork itself
-- (artwork -> 'movement'), read from the stored source file, so no other table changes.
-- Rules: document/19-loading-animations.md

ALTER TABLE application
    DROP CONSTRAINT application_asset_type_known,
    ADD CONSTRAINT application_asset_type_known
        CHECK (asset_type IN ('ICON', 'HORIZONTAL_BORDER', 'LOADER'));
