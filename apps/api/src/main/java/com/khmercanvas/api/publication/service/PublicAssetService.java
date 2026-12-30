package com.khmercanvas.api.publication.service;

import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationRevision;
import com.khmercanvas.api.application.model.CulturalReview;
import com.khmercanvas.api.application.repository.ApplicationRevisionRepository;
import com.khmercanvas.api.application.repository.RevisionSpecifications;
import com.khmercanvas.api.base.config.ApiProperties;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.web.PageQuery;
import com.khmercanvas.api.base.web.PageResponse;
import com.khmercanvas.api.publication.dto.PublicAssetPage;
import com.khmercanvas.api.publication.dto.PublicAssetResponse;
import com.khmercanvas.api.publication.model.CatalogPublication;
import com.khmercanvas.api.publication.repository.CatalogPublicationRepository;
import com.khmercanvas.api.studio.StudioSettings;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * The public catalog. Every read goes through the application's {@code publishedRevision}, so a
 * draft, a submitted, approved or changes-requested revision, or a newer revision in progress is
 * never visible; an unknown and an unpublished ID give the same 404.
 */
@Service
@RequiredArgsConstructor
public class PublicAssetService {

  private static final String APPROVED = "approved";
  private static final String TEST_REVIEW = "test-review";
  private static final String NOT_REVIEWED = "not-reviewed";

  private final ApplicationRevisionRepository revisions;
  private final CatalogPublicationRepository publications;
  private final ApiProperties properties;
  private final StudioSettings studio;

  @Transactional(readOnly = true)
  public PublicAssetPage list(
      @Nullable String q, @Nullable AssetType kind, @Nullable String culturalReview, int page, int size) {
    String search = PageQuery.search(q);
    Specification<ApplicationRevision> published = published(kind, search, culturalReview);
    Page<ApplicationRevision> found =
        revisions.findAll(
            published,
            PageQuery.of(page, size, properties.limits().maxPageSize(), Sort.by("application.id")));
    Map<String, CatalogPublication> records =
        publications
            .findByApplicationIdIn(found.map(r -> r.getApplication().getId()).toList())
            .stream()
            .collect(Collectors.toMap(CatalogPublication::reference, Function.identity()));
    return PublicAssetPage.of(
        PageResponse.of(found, revision -> toResponse(revision, records.get(reference(revision)))),
        search != null && found.getTotalElements() == 0 ? closestSearch(search, kind, culturalReview) : null);
  }

  /** What a search that found nothing most likely meant, if that finds something, or null. */
  private @Nullable String closestSearch(
      String search, @Nullable AssetType kind, @Nullable String culturalReview) {
    List<String> names =
        revisions.findPublishedNames().stream()
            .filter(name -> kind == null || name.getAssetType() == kind)
            .flatMap(name -> Stream.of(name.getNameEn(), name.getNameKm()))
            .toList();
    return ClosestWords.of(search, names)
        .filter(closest -> revisions.count(published(kind, closest, culturalReview)) > 0)
        .orElse(null);
  }

  @Transactional(readOnly = true)
  public PublicAssetResponse get(String id) {
    return revisions
        .findOne(RevisionSpecifications.published(null, null).and(byApplication(id)))
        .map(revision -> toResponse(revision, publications
            .findByApplicationIdAndRevisionNumber(id, revision.getNumber())
            .orElseThrow()))
        .orElseThrow(() -> ApiException.notFound("No published asset has the ID " + id + "."));
  }

  private Specification<ApplicationRevision> published(
      @Nullable AssetType kind, @Nullable String search, @Nullable String culturalReview) {
    Specification<ApplicationRevision> published = RevisionSpecifications.published(kind, search);
    if (culturalReview != null) {
      if (!List.of(APPROVED, TEST_REVIEW, NOT_REVIEWED).contains(culturalReview)) {
        throw ApiException.field(
            "culturalReview", FieldErrorCode.INVALID_FORMAT, "Choose approved, test-review or not-reviewed.");
      }
      if (culturalReview.equals(NOT_REVIEWED)) {
        published = published.and(RevisionSpecifications.culturallyApproved(false));
      } else if (culturalReview.equals(recordedReview())) {
        published = published.and(RevisionSpecifications.culturallyApproved(true));
      } else {
        // A demo has no real approvals, and any other server has no test reviews.
        published = published.and((root, query, cb) -> cb.disjunction());
      }
    }
    return published;
  }

  private static Specification<ApplicationRevision> byApplication(String id) {
    return (root, query, cb) -> cb.equal(root.get("application").get("id"), id);
  }

  private static String reference(ApplicationRevision revision) {
    return revision.getApplication().getId() + "/r" + revision.getNumber();
  }

  /** What a recorded cultural approval is called. Anyone with the code can record one on a demo. */
  private String recordedReview() {
    return studio.demo() ? TEST_REVIEW : APPROVED;
  }

  private PublicAssetResponse toResponse(ApplicationRevision revision, CatalogPublication record) {
    Application application = revision.getApplication();
    if (revision.getStatus() != ApplicationStatus.PUBLISHED || record == null) {
      throw new IllegalStateException("Published revision without a publication record: " + reference(revision));
    }
    CulturalReview cultural = record.getCulturalReview();
    return new PublicAssetResponse(
        application.getId(),
        application.getAssetType(),
        "r" + revision.getNumber(),
        revision.getNameEn(),
        revision.getNameKm().isEmpty() ? null : revision.getNameKm(),
        revision.getSummary(),
        revision.getPurpose() == null ? null : revision.getPurpose().apiValue(),
        revision.getCreator(),
        revision.getSource(),
        revision.getReuseTerms(),
        revision.getColor(),
        cultural == null
            ? List.of()
            : cultural.acceptedClaims(revision).stream()
                .map(c -> new PublicAssetResponse.Claim(c.kind(), c.statement(), c.source(), c.scope()))
                .toList(),
        record.getPublishedAt(),
        null,
        record.getAssetDefinition(),
        new PublicAssetResponse.Publication(
            record.reference(),
            record.getSourceSha256(),
            record.getConverter(),
            new PublicAssetResponse.WorkflowReview(record.getApprovedAt(), record.getReviewScope()),
            cultural == null ? NOT_REVIEWED : recordedReview(),
            cultural == null ? null : cultural.getReviewedOn()));
  }
}
