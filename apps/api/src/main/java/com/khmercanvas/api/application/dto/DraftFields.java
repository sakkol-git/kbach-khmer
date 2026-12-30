package com.khmercanvas.api.application.dto;

import java.util.List;

/**
 * The fields a designer edits, as the website's {@code AssetFields}. In requests every text field
 * may be missing or empty while the revision is a draft; {@code purpose} is "functional",
 * "decorative" or "" (not chosen, and always "" for every kind but icons). {@code artwork} is the object
 * returned by {@code POST /api/sources/{sha256}/conversions} (or null): the server checks it
 * against the stored file and keeps its own copy.
 */
public record DraftFields(
    String nameEn,
    String nameKm,
    String purpose,
    String summary,
    List<Claim> culturalClaims,
    String creator,
    String source,
    String reuseTerms,
    String permissionEvidence,
    String color,
    Object artwork) {

  /**
   * One cultural claim. {@code kind} is "documented", "advice", "project-choice" or "" (not
   * chosen). A claim without any text is dropped; submission requires every part of the others.
   */
  public record Claim(String kind, String statement, String source, String scope) {}
}
