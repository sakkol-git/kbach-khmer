package com.khmercanvas.api.publication.dto;

import com.khmercanvas.api.application.enums.AssetType;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;

/**
 * A published asset as visitors see it: only the revision the catalog points at.
 *
 * <p>{@code asset} is the library asset definition validated at publication; pass it to
 * {@code renderIcon} or {@code renderBorder} from kbach-khmer. {@code importPath} is always null:
 * published assets are served by the API, not exported from the npm package.
 *
 * <p>Deliberately absent: cultural notes, reviewer comments, history, other revisions and any
 * link to the source file.
 */
public record PublicAssetResponse(
    String id,
    AssetType kind,
    String revision,
    String nameEn,
    String nameKm,
    String summary,
    String purpose,
    String creator,
    String source,
    String reuseTerms,
    String color,
    Instant publishedAt,
    String importPath,
    Map<String, Object> asset,
    Publication publication) {

  /**
   * Evidence for the publication. {@code workflowReview} is the submission workflow's visual and
   * technical review. {@code culturalReview} is "approved", with the date the reviewer decided,
   * or "not-reviewed" for a publication older than that requirement. The reviewer's name, evidence
   * and note are never public.
   */
  public record Publication(
      String record,
      String sourceSha256,
      String converter,
      WorkflowReview workflowReview,
      String culturalReview,
      LocalDate culturallyReviewedOn) {}

  public record WorkflowReview(Instant approvedAt, String scope) {}
}
