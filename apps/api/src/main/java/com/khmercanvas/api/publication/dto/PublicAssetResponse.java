package com.khmercanvas.api.publication.dto;

import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.enums.ClaimKind;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * A published asset as visitors see it: only the revision the catalog points at.
 *
 * <p>{@code asset} is the library asset definition validated at publication; pass it to
 * {@code renderIcon}, {@code renderBorder}, {@code renderPattern} or {@code renderLoader} from
 * kbach-khmer. {@code importPath} is always null:
 * published assets are served by the API, not exported from the npm package.
 *
 * <p>{@code culturalClaims} holds only the claims the cultural reviewer accepted. Deliberately
 * absent: disputed, rejected and undecided claims, permission evidence, reviewer comments, history,
 * other revisions and any link to the source file.
 */
public record PublicAssetResponse(
    String id,
    AssetType kind,
    String revision,
    String nameEn,
    String nameKm,
    String summary,
    @Schema(nullable = true) String purpose,
    String creator,
    String source,
    String reuseTerms,
    String color,
    List<Claim> culturalClaims,
    Instant publishedAt,
    @Schema(nullable = true) String importPath,
    @Schema(ref = "#/components/schemas/AssetDefinition") Map<String, Object> asset,
    Publication publication) {

  /** {@code kind} is "documented", "advice" or "project-choice"; {@code scope} says where it holds. */
  public record Claim(ClaimKind kind, String statement, String source, String scope) {}

  /**
   * Evidence for the publication. {@code workflowReview} is the submission workflow's visual and
   * technical review. {@code culturalReview} is "approved", with the date the reviewer decided,
   * or "not-reviewed" for a publication older than that requirement. The reviewer's name,
   * evidence and note are never public.
   */
  public record Publication(
      String record,
      String sourceSha256,
      String converter,
      WorkflowReview workflowReview,
      String culturalReview,
      @Schema(nullable = true) LocalDate culturallyReviewedOn) {}

  public record WorkflowReview(Instant approvedAt, String scope) {}
}
