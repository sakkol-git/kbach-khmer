package com.khmercanvas.api.publication.service;

import static com.khmercanvas.api.application.enums.ApplicationStatus.APPROVED;
import static com.khmercanvas.api.studio.StudioRole.PUBLISHER;

import com.khmercanvas.api.application.dto.ApplicationResponse;
import com.khmercanvas.api.application.dto.RevisionRequests;
import com.khmercanvas.api.application.enums.ActorRole;
import com.khmercanvas.api.application.enums.CulturalDecision;
import com.khmercanvas.api.application.enums.EventType;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationEvent;
import com.khmercanvas.api.application.model.ApplicationRevision;
import com.khmercanvas.api.application.model.CulturalReview;
import com.khmercanvas.api.application.repository.ApplicationRepository;
import com.khmercanvas.api.application.service.ApplicationChanges;
import com.khmercanvas.api.application.service.ApplicationPermissions;
import com.khmercanvas.api.application.service.LifecycleRules;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.error.FieldErrors;
import com.khmercanvas.api.base.support.TimeSource;
import com.khmercanvas.api.publication.model.CatalogPublication;
import com.khmercanvas.api.publication.repository.CatalogPublicationRepository;
import com.khmercanvas.api.source.converter.SvgConverter;
import com.khmercanvas.api.studio.StudioAccess;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Publishes exactly one approved revision.
 *
 * <ol>
 *   <li>Read the application and check the client's version, the revision, its status and that its
 *       technical and cultural approvals cover exactly its artwork. Build the library asset definition.
 *   <li>Validate and render that definition with the library itself (Node.js, outside any
 *       transaction).
 *   <li>In one transaction, with the application row locked: check everything again, mark the
 *       previously published revision superseded, publish this one, point the public catalog at
 *       it, write the publication record and the history entry.
 * </ol>
 *
 * Until step 3 commits, visitors keep seeing the previous publication. Repeating the request
 * fails with STALE (the version moved on) or, with a fresh version, INVALID_STATE (the revision is
 * no longer approved); unique constraints on the publication record and the "published" history
 * entry make a duplicate impossible even if those checks were bypassed.
 */
@Service
@RequiredArgsConstructor
public class PublicationService {

  static final String REVIEW_SCOPE =
      "Visual and technical review of the submission. The cultural review is recorded separately.";

  private final ApplicationRepository applications;
  private final CatalogPublicationRepository publications;
  private final ApplicationChanges changes;
  private final SvgConverter converter;
  private final TransactionTemplate tx;
  private final TimeSource time;
  private final StudioAccess access;
  private final ApplicationPermissions permissions;

  /** Prepared outside the locking transaction. */
  private record Prepared(Map<String, Object> asset, String sourceSha256, Instant publishedAt) {}

  public ApplicationResponse publish(String id, int number, RevisionRequests.Publish request) {
    access.require(PUBLISHER);
    long expected = LifecycleRules.requireExpectedVersion(request.expectedVersion());
    Instant publishedAt = time.now();
    TransactionTemplate readOnly = new TransactionTemplate(Objects.requireNonNull(tx.getTransactionManager()));
    readOnly.setReadOnly(true);
    Prepared prepared =
        readOnly.execute(
            status -> {
              Application application =
                  applications.findById(id).orElseThrow(() -> ApplicationChanges.notFound(id));
              permissions.requireChange(PUBLISHER, application, number);
              ApplicationRevision revision = LifecycleRules.requireCurrent(application, expected, number);
              requirePublishable(application, revision);
              return new Prepared(
                  AssetDefinitions.build(application, revision, publishedAt),
                  revision.getSourceSha256(),
                  publishedAt);
            });

    String problem = checkAsset(prepared.asset());
    if (problem != null) {
      throw new ApiException(
          ErrorCode.VALIDATION,
          "The library rejects this revision as an asset: " + problem,
          FieldErrors.of(
              "artwork",
              FieldErrorCode.ARTWORK_INVALID,
              "The library rejects this revision as an asset: " + problem),
          List.of());
    }

    return changes.apply(
        PUBLISHER,
        id,
        expected,
        number,
        (application, revision) -> {
          Approvals approvals = requirePublishable(application, revision);
          ApplicationEvent approval = approvals.technical();
          // Approved revisions cannot change, but compare anyway: what was validated is what is stored.
          if (!Objects.equals(revision.getSourceSha256(), prepared.sourceSha256())) {
            throw new ApiException(ErrorCode.STALE, "The revision changed while it was being published. Try again.");
          }

          Integer previous = application.getPublishedRevision();
          if (previous != null) {
            application.revision(previous).orElseThrow().supersede();
            // The one-published-revision index is checked row by row: write the superseded row
            // before the newly published one.
            applications.flush();
          }
          revision.publish(prepared.publishedAt());
          application.pointPublicCatalogAt(revision);
          publications.save(
              CatalogPublication.builder()
                  .applicationId(application.getId())
                  .revisionNumber(revision.getNumber())
                  .publishedAt(prepared.publishedAt())
                  .publishedBy(access.actor())
                  .sourceSha256(revision.getSourceSha256())
                  .converter(AssetDefinitions.converter(revision))
                  .approvalEventId(approval.getId())
                  .approvedAt(approval.getOccurredAt())
                  .reviewScope(REVIEW_SCOPE)
                  .reviewNote(approval.getComment())
                  .culturalReview(approvals.cultural())
                  .assetDefinition(prepared.asset())
                  .build());
          application.addEvent(
              revision.getNumber(),
              EventType.PUBLISHED,
              ActorRole.PUBLISHER,
              access.actor(),
              prepared.publishedAt(),
              null,
              revision.artworkKey());
        });
  }

  /** Overridable in tests to simulate a library failure. */
  String checkAsset(Map<String, Object> asset) {
    return converter.checkAsset(asset);
  }

  private record Approvals(ApplicationEvent technical, CulturalReview cultural) {}

  /** The revision has a technical and a cultural approval of exactly its artwork; returns both. */
  private static Approvals requirePublishable(Application application, ApplicationRevision revision) {
    LifecycleRules.requireStatus(revision, "publish", APPROVED);
    ApplicationEvent approval =
        application.getEvents().stream()
            .filter(e -> e.getEventType() == EventType.APPROVED && e.getRevisionNumber() == revision.getNumber())
            .reduce((first, second) -> second)
            .orElseThrow(
                () ->
                    new ApiException(
                        ErrorCode.INVALID_STATE,
                        "Revision " + revision.getNumber() + " has no approval on record."));
    if (!revision.artworkKey().equals(approval.getArtworkKey())) {
      throw new ApiException(
          ErrorCode.INVALID_STATE,
          "Revision " + revision.getNumber() + "'s artwork differs from what was approved. It needs a new review.");
    }
    if (revision.getSourceSha256() == null || revision.getArtwork() == null) {
      throw new ApiException(ErrorCode.INVALID_STATE, "Revision " + revision.getNumber() + " has no artwork.");
    }
    CulturalReview cultural =
        application
            .culturalReview(revision.getNumber())
            .filter(review -> review.getDecision() == CulturalDecision.APPROVED)
            .orElseThrow(
                () ->
                    new ApiException(
                        ErrorCode.INVALID_STATE,
                        "Revision " + revision.getNumber() + " has no recorded cultural approval, so it cannot be published."));
    if (!revision.getSourceSha256().equals(cultural.getSourceSha256())) {
      throw new ApiException(
          ErrorCode.INVALID_STATE,
          "Revision " + revision.getNumber() + "'s artwork differs from what was culturally approved. It needs a new review.");
    }
    return new Approvals(approval, cultural);
  }
}
