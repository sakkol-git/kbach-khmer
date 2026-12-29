package com.khmercanvas.api.publication.service;

import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationRevision;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Builds the library asset definition (packages/kbach-khmer, schema version 1) for a revision
 * being published: an {@code IconAsset} or a {@code HorizontalBorderAsset} whose provenance is a
 * {@code catalog-publication} and whose library review status is "not-reviewed".
 *
 * <p>The library reserves "approved" for assets in a package release, so a definition served by the
 * API stays "not-reviewed" even though publication requires a cultural approval. The catalog
 * sends that decision beside the definition. Nothing here names an npm release or
 * an import path: published assets are served by the API, not shipped in the package.
 */
final class AssetDefinitions {

  static final int SCHEMA_VERSION = 1;

  private AssetDefinitions() {}

  @SuppressWarnings("unchecked")
  static Map<String, Object> build(Application application, ApplicationRevision revision, Instant publishedAt) {
    Map<String, Object> drawing = (Map<String, Object>) revision.getArtwork().get("drawing");
    String reference = application.getId() + "/r" + revision.getNumber();

    Map<String, Object> asset = new LinkedHashMap<>();
    asset.put("schemaVersion", SCHEMA_VERSION);
    asset.put("kind", application.getAssetType().apiValue());
    asset.put("id", application.getId());
    asset.put("revision", "r" + revision.getNumber());
    asset.put("label", revision.getNameEn());
    if (application.getAssetType() == AssetType.ICON) {
      asset.put("grid", drawing.get("width"));
      asset.put("shapes", drawing.get("shapes"));
      asset.put("purpose", revision.getPurpose().apiValue());
      asset.put("color", Map.of("default", revision.getColor()));
      asset.put("size", range(24, 16, 256));
    } else {
      asset.put("repeatUnit", Map.of("width", drawing.get("width"), "height", drawing.get("height")));
      asset.put("shapes", drawing.get("shapes"));
      asset.put("color", Map.of("default", revision.getColor()));
      asset.put("motifSize", range(48, 16, 256));
    }

    Map<String, Object> provenance = new LinkedHashMap<>();
    provenance.put("kind", "catalog-publication");
    provenance.put("publication", reference);
    provenance.put("sourceSha256", revision.getSourceSha256());
    provenance.put("publishedAt", publishedAt.toString());
    provenance.put(
        "note",
        "Converted from the stored SVG source file by "
            + converter(revision)
            + " and published by the catalog API. The catalog records the cultural review"
            + " separately; reuse terms as stated by the submitter.");
    asset.put("provenance", provenance);
    asset.put("review", Map.of("status", "not-reviewed"));
    return asset;
  }

  /** The converter version recorded when this revision's artwork was saved. */
  static String converter(ApplicationRevision revision) {
    Map<?, ?> origin = (Map<?, ?>) revision.getArtwork().get("origin");
    return String.valueOf(((Map<?, ?>) origin.get("source")).get("converter"));
  }

  private static Map<String, Object> range(int def, int min, int max) {
    Map<String, Object> range = new LinkedHashMap<>();
    range.put("default", def);
    range.put("min", min);
    range.put("max", max);
    return range;
  }
}
