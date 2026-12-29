package com.khmercanvas.api.application.model;

import com.khmercanvas.api.application.enums.IconPurpose;

import java.util.List;
import java.util.Map;

/**
 * The editable content of a revision, already normalized and checked. {@code artwork} is the
 * server-built artwork object (see ArtworkVerifier) and {@code sourceSha256} its source file.
 */
public record RevisionContent(
    String nameEn,
    String nameKm,
    IconPurpose purpose,
    String summary,
    List<CulturalClaim> culturalClaims,
    String creator,
    String source,
    String reuseTerms,
    String permissionEvidence,
    String color,
    Map<String, Object> artwork,
    String sourceSha256) {

  public String artworkKey() {
    return artworkKey(sourceSha256);
  }

  static String artworkKey(String sourceSha256) {
    return sourceSha256 == null ? "none" : "sha256:" + sourceSha256;
  }
}
