package com.khmercanvas.api.application.dto;

/**
 * The fields a designer edits, as the website's {@code AssetFields}. In requests every text field
 * may be missing or empty while the revision is a draft; {@code purpose} is "functional",
 * "decorative" or "" (not chosen, and always "" for borders). {@code artwork} is the object
 * returned by {@code POST /api/sources/{sha256}/conversions} (or null): the server checks it
 * against the stored file and keeps its own copy.
 */
public record DraftFields(
    String nameEn,
    String nameKm,
    String purpose,
    String summary,
    String culturalNotes,
    String creator,
    String source,
    String reuseTerms,
    String color,
    Object artwork) {}
