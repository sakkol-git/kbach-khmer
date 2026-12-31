package com.khmercanvas.api.application.service;

import static com.khmercanvas.api.application.enums.ActorRole.CULTURAL_REVIEWER;
import static com.khmercanvas.api.application.enums.ActorRole.DESIGNER;
import static com.khmercanvas.api.application.enums.ActorRole.REVIEWER;
import static com.khmercanvas.api.application.enums.ApplicationStatus.APPROVED;
import static com.khmercanvas.api.application.enums.ApplicationStatus.CHANGES_REQUESTED;
import static com.khmercanvas.api.application.enums.ApplicationStatus.DRAFT;
import static com.khmercanvas.api.application.enums.ApplicationStatus.PUBLISHED;
import static com.khmercanvas.api.application.enums.ApplicationStatus.SUBMITTED;

import com.khmercanvas.api.application.ApplicationMapper;
import com.khmercanvas.api.application.dto.ApplicationDraftRequest;
import com.khmercanvas.api.application.dto.ApplicationResponse;
import com.khmercanvas.api.application.dto.ApplicationSummary;
import com.khmercanvas.api.application.dto.DraftFields;
import com.khmercanvas.api.application.dto.RevisionRequests;
import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.enums.ClaimVerdict;
import com.khmercanvas.api.application.enums.CulturalDecision;
import com.khmercanvas.api.application.enums.EventType;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationRevision;
import com.khmercanvas.api.application.model.ClaimDecision;
import com.khmercanvas.api.application.model.CulturalClaim;
import com.khmercanvas.api.application.model.CulturalReview;
import com.khmercanvas.api.application.model.RevisionContent;
import com.khmercanvas.api.application.repository.ApplicationEventRepository;
import com.khmercanvas.api.application.repository.ApplicationRepository;
import com.khmercanvas.api.application.repository.ApplicationRevisionRepository;
import com.khmercanvas.api.application.repository.RevisionSpecifications;
import com.khmercanvas.api.base.config.ApiProperties;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.error.FieldErrors;
import com.khmercanvas.api.base.support.TimeSource;
import com.khmercanvas.api.base.web.PageQuery;
import com.khmercanvas.api.base.web.PageResponse;
import com.khmercanvas.api.source.service.ArtworkVerifier;
import com.khmercanvas.api.studio.StudioAccess;
import com.khmercanvas.api.studio.StudioRole;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ApplicationServiceImpl implements ApplicationService {

  private static final Pattern ID = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");
  private static final int MAX_ID_LENGTH = 128;

  /**
   * IDs starting with this prefix belong to the library's test shapes, which are never artwork.
   * The release command refuses them too, so a published asset must not have one.
   */
  static final String RESERVED_ID_PREFIX = "dev-";
  /** Long before the project: an earlier decision date has a mistyped year, such as 0202. */
  private static final LocalDate EARLIEST_REVIEW = LocalDate.of(2000, 1, 1);

  private static final DraftFields EMPTY_FIELDS =
      new DraftFields(
          "", "", "", "", List.of(), "", "", "", "", DraftFieldsValidator.DEFAULT_COLOR, null);

  private final ApplicationRepository applications;
  private final ApplicationRevisionRepository revisions;
  private final ApplicationEventRepository events;
  private final ApplicationMapper mapper;
  private final DraftFieldsValidator validator;
  private final ApplicationChanges changes;
  private final TransactionTemplate tx;
  private final TimeSource time;
  private final ApiProperties properties;
  private final StudioAccess access;
  private final ApplicationPermissions permissions;

  // ---------------------------------------------------------------------------
  // Reads. Keep visibility checks, revisions and events in one snapshot so a concurrent
  // transition cannot load details from a new draft after authorizing an older revision.

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public ApplicationResponse get(String id) {
    return mapper.toResponse(find(id));
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public ApplicationResponse.Revision getRevision(String id, int number) {
    return find(id)
        .revision(number)
        .map(mapper::toRevision)
        .orElseThrow(() -> ApiException.notFound("Application " + id + " has no revision " + number + "."));
  }

  @Override
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<ApplicationResponse.Event> events(String id) {
    find(id);
    return events.findByApplicationIdOrderByIdAsc(id).stream().map(mapper::toEvent).toList();
  }

  @Override
  @Transactional(readOnly = true)
  public PageResponse<ApplicationSummary> list(
      @Nullable String q, @Nullable AssetType kind, @Nullable ApplicationStatus status, int page, int size) {
    Sort sort = Sort.by(Sort.Order.desc("application.updatedAt"), Sort.Order.asc("application.id"));
    return PageResponse.of(
        revisions.findAll(
            RevisionSpecifications.current(kind, status, PageQuery.search(q))
                .and(permissions.scope(StudioRole.DESIGNER)),
            PageQuery.of(page, size, properties.limits().maxPageSize(), sort)),
        mapper::toSummary);
  }

  @Override
  @Transactional(readOnly = true)
  public PageResponse<ApplicationSummary> reviewQueue(@Nullable AssetType kind, int page, int size) {
    return queue(
        StudioRole.REVIEWER, RevisionSpecifications.current(kind, SUBMITTED, null), "submittedAt", page, size);
  }

  @Override
  @Transactional(readOnly = true)
  public PageResponse<ApplicationSummary> culturalQueue(@Nullable AssetType kind, int page, int size) {
    return queue(StudioRole.CULTURAL_REVIEWER, approved(kind, false), "decidedAt", page, size);
  }

  @Override
  @Transactional(readOnly = true)
  public PageResponse<ApplicationSummary> publishQueue(@Nullable AssetType kind, int page, int size) {
    return queue(StudioRole.PUBLISHER, approved(kind, true), "culturallyApprovedAt", page, size);
  }

  private static Specification<ApplicationRevision> approved(AssetType kind, boolean culturally) {
    return RevisionSpecifications.current(kind, APPROVED, null)
        .and(RevisionSpecifications.culturallyApproved(culturally));
  }

  private PageResponse<ApplicationSummary> queue(
      StudioRole role, Specification<ApplicationRevision> waiting, String since, int page, int size) {
    Sort sort = Sort.by(Sort.Order.asc(since), Sort.Order.asc("application.id"));
    return PageResponse.of(
        revisions.findAll(
            waiting.and(permissions.scope(role)),
            PageQuery.of(page, size, properties.limits().maxPageSize(), sort)),
        mapper::toSummary);
  }

  // ---------------------------------------------------------------------------
  // Designer

  @Override
  public ApplicationResponse create(ApplicationDraftRequest request) {
    access.require(StudioRole.DESIGNER);
    if (request == null) throw ApiException.field("id", FieldErrorCode.REQUIRED, "Send the ID and asset type.");
    FieldErrors errors = new FieldErrors();
    String id = request.id() == null ? "" : request.id().strip();
    if (!ID.matcher(id).matches() || id.length() > MAX_ID_LENGTH) {
      errors.put(
          "id",
          FieldErrorCode.INVALID_FORMAT,
          "Use lowercase letters, digits and single hyphens, at most " + MAX_ID_LENGTH + " characters.");
    } else if (id.startsWith(RESERVED_ID_PREFIX)) {
      errors.put(
          "id",
          FieldErrorCode.RESERVED,
          "IDs starting with \"" + RESERVED_ID_PREFIX + "\" are reserved for test shapes. Choose another.");
    }
    AssetType kind = null;
    try {
      kind = request.kind() == null ? null : AssetType.fromApiValue(request.kind());
    } catch (IllegalArgumentException ignored) {
      // reported below
    }
    if (kind == null) {
      errors.put(
          "kind",
          FieldErrorCode.INVALID_FORMAT,
          "Choose icon, horizontal-border, repeating-pattern or loader.");
    }
    if (!errors.isEmpty()) throw ApiException.validation("Check the ID and asset type.", errors);

    RevisionContent content =
        validator.prepare(kind, request.fields() == null ? EMPTY_FIELDS : request.fields(), false);
    if (applications.existsById(id)) throw taken();

    AssetType assetType = kind;
    return tx.execute(
        status -> {
          Instant now = time.now();
          Application application = Application.builder().id(id).assetType(assetType).build();
          application.addRevision().replaceContent(content);
          application.addEvent(1, EventType.CREATED, DESIGNER, access.actor(), now, null, null);
          // A concurrent create with the same ID fails here on the primary key, translated to the
          // same VALIDATION error by GlobalExceptionHandler.
          applications.saveAndFlush(application);
          return mapper.toResponse(application);
        });
  }

  @Override
  public ApplicationResponse save(String id, int number, RevisionRequests.Save request) {
    access.require(StudioRole.DESIGNER);
    long expected = LifecycleRules.requireExpectedVersion(request.expectedVersion());
    // Read before the lock: if the artwork changes in between, so does the version, and this is STALE.
    RevisionContent content = validator.prepareSave(kindOf(id), request.fields(), storedArtwork(id, number));
    return changes.apply(
        StudioRole.DESIGNER,
        id,
        expected,
        number,
        (application, revision) -> {
          LifecycleRules.requireStatus(revision, "save", DRAFT);
          Instant now = time.now();
          recordReplacement(application, revision, content, now);
          revision.replaceContent(content);
          application.addEvent(number, EventType.SAVED, DESIGNER, access.actor(), now, null, null);
        });
  }

  @Override
  public ApplicationResponse submit(String id, int number, RevisionRequests.Save request) {
    access.require(StudioRole.DESIGNER);
    long expected = LifecycleRules.requireExpectedVersion(request.expectedVersion());
    // Checked in full, artwork included, even if the same fields were saved before.
    RevisionContent content = validator.prepare(kindOf(id), request.fields(), true);
    return changes.apply(
        StudioRole.DESIGNER,
        id,
        expected,
        number,
        (application, revision) -> {
          LifecycleRules.requireStatus(revision, "submit", DRAFT);
          Instant now = time.now();
          recordReplacement(application, revision, content, now);
          revision.replaceContent(content);
          revision.submit(now);
          application.addEvent(
              number, EventType.SUBMITTED, DESIGNER, access.actor(), now, null, revision.artworkKey());
        });
  }

  @Override
  public ApplicationResponse startRevision(String id, RevisionRequests.StartRevision request) {
    access.require(StudioRole.DESIGNER);
    long expected = LifecycleRules.requireExpectedVersion(request.expectedVersion());
    if (request.from() == null) {
      throw ApiException.field("from", FieldErrorCode.REQUIRED, "Send the number of the revision to copy as from.");
    }
    return changes.apply(
        StudioRole.DESIGNER,
        id,
        expected,
        request.from(),
        (application, revision) -> {
          LifecycleRules.requireStatus(revision, "start a new revision", CHANGES_REQUESTED, PUBLISHED);
          ApplicationRevision next = application.addRevision();
          next.replaceContent(revision.content());
          application.addEvent(
              next.getNumber(), EventType.REVISION_STARTED, DESIGNER, access.actor(), time.now(), null, null);
        });
  }

  // ---------------------------------------------------------------------------
  // Reviewer

  @Override
  public ApplicationResponse requestChanges(String id, int number, RevisionRequests.RequestChanges request) {
    access.require(StudioRole.REVIEWER);
    long expected = LifecycleRules.requireExpectedVersion(request.expectedVersion());
    String reason =
        DraftFieldsValidator.comment(
            request.reason(),
            "reason",
            10,
            DraftFieldsValidator.MAX_NOTES,
            "Write at least 10 characters so the designer knows what to correct.");
    return changes.apply(
        StudioRole.REVIEWER,
        id,
        expected,
        number,
        (application, revision) -> {
          LifecycleRules.requireStatus(revision, "request changes", SUBMITTED);
          Instant now = time.now();
          revision.requestChanges(now);
          application.addEvent(
              number, EventType.CHANGES_REQUESTED, REVIEWER, access.actor(), now, reason, revision.artworkKey());
        });
  }

  @Override
  public ApplicationResponse approve(String id, int number, RevisionRequests.Approve request) {
    access.require(StudioRole.REVIEWER);
    long expected = LifecycleRules.requireExpectedVersion(request.expectedVersion());
    String note = DraftFieldsValidator.comment(request.note(), "note", 0, DraftFieldsValidator.MAX_NOTES, "");
    return changes.apply(
        StudioRole.REVIEWER,
        id,
        expected,
        number,
        (application, revision) -> {
          LifecycleRules.requireStatus(revision, "approve", SUBMITTED);
          Instant now = time.now();
          revision.approve(now);
          // The approval covers exactly this artwork; publication checks the key again.
          application.addEvent(
              number,
              EventType.APPROVED,
              REVIEWER,
              access.actor(),
              now,
              note.isEmpty() ? null : note,
              revision.artworkKey());
        });
  }

  // ---------------------------------------------------------------------------
  // Cultural reviewer

  @Override
  public ApplicationResponse reviewCulturally(
      String id, int number, RevisionRequests.CulturalReview request) {
    access.require(StudioRole.CULTURAL_REVIEWER);
    long expected = LifecycleRules.requireExpectedVersion(request.expectedVersion());
    Decision input = decision(request);
    boolean approved = input.decision() == CulturalDecision.APPROVED;
    return changes.apply(
        StudioRole.CULTURAL_REVIEWER,
        id,
        expected,
        number,
        (application, revision) -> {
          LifecycleRules.requireStatus(revision, "record a cultural review", APPROVED);
          if (!revision.awaitsCulturalReview()) {
            throw new ApiException(
                ErrorCode.INVALID_STATE, "Revision " + number + " already has a cultural decision.");
          }
          List<ClaimDecision> claims = claimDecisions(request.claims(), revision, approved);
          Instant now = time.now();
          if (approved) revision.approveCulturally(now);
          else revision.requestCulturalChanges(now);
          application.addCulturalReview(
              CulturalReview.builder()
                  .application(application)
                  .revisionNumber(number)
                  .sourceSha256(revision.getSourceSha256())
                  .decision(input.decision())
                  .reviewerName(input.reviewerName())
                  .reviewedOn(input.reviewedOn())
                  .evidence(input.evidence())
                  .note(input.note())
                  .claims(claims)
                  .recordedBy(access.actor())
                  .recordedAt(now)
                  .build());
          application.addEvent(
              number,
              approved ? EventType.CULTURALLY_APPROVED : EventType.CHANGES_REQUESTED,
              CULTURAL_REVIEWER,
              access.actor(),
              now,
              input.note(),
              revision.artworkKey());
        });
  }

  /** A complete, checked cultural decision; {@code note} is null when empty. */
  private record Decision(
      CulturalDecision decision, String reviewerName, LocalDate reviewedOn, String evidence, String note) {}

  private Decision decision(RevisionRequests.CulturalReview request) {
    FieldErrors errors = new FieldErrors();
    CulturalDecision decision = null;
    try {
      decision = request.decision() == null ? null : CulturalDecision.fromApiValue(request.decision());
    } catch (IllegalArgumentException ignored) {
      // reported below
    }
    if (decision == null) errors.put("decision", FieldErrorCode.INVALID_FORMAT, "Choose approved or changes-requested.");

    String reviewer = DraftFieldsValidator.text(request.reviewerName(), "reviewerName", 100, errors);
    if (reviewer.isEmpty()) {
      errors.put(
          "reviewerName",
          FieldErrorCode.REQUIRED,
          "Enter the name of the person who made the decision.");
    }

    LocalDate reviewedOn = null;
    try {
      if (request.reviewedOn() != null) reviewedOn = LocalDate.parse(request.reviewedOn());
    } catch (DateTimeParseException ignored) {
      // reported below
    }
    // "Today" in the time zone furthest ahead, so a reviewer's own current date is always accepted.
    LocalDate latest = LocalDate.ofInstant(time.now(), ZoneOffset.ofHours(14));
    if (reviewedOn == null) {
      errors.put(
          "reviewedOn",
          request.reviewedOn() == null || request.reviewedOn().isBlank()
              ? FieldErrorCode.REQUIRED
              : FieldErrorCode.INVALID_FORMAT,
          "Enter the date of the decision.");
    } else if (reviewedOn.isAfter(latest)) {
      errors.put(
          "reviewedOn", FieldErrorCode.INVALID_FORMAT, "The date cannot be in the future.");
    } else if (reviewedOn.isBefore(EARLIEST_REVIEW)) {
      errors.put("reviewedOn", FieldErrorCode.INVALID_FORMAT, "Check the year of the decision.");
    }

    String evidence = DraftFieldsValidator.text(request.evidence(), "evidence", 500, errors);
    if (evidence.isEmpty() && decision == CulturalDecision.APPROVED) {
      errors.put(
          "evidence",
          FieldErrorCode.REQUIRED,
          "Say where this decision can be checked, such as meeting notes.");
    }
    String note = DraftFieldsValidator.text(request.note(), "note", DraftFieldsValidator.MAX_NOTES, errors);
    if (decision == CulturalDecision.CHANGES_REQUESTED && note.codePointCount(0, note.length()) < 10) {
      errors.put(
          "note",
          FieldErrorCode.TOO_SHORT,
          "Write at least 10 characters so the designer knows what to correct.");
    }
    if (!errors.isEmpty()) throw ApiException.validation("Check the cultural review.", errors);
    return new Decision(decision, reviewer, reviewedOn, evidence, note.isEmpty() ? null : note);
  }

  /**
   * The decisions on the revision's claims, in claim order. Errors are keyed
   * {@code claims.<number>.<part>}. An approval must decide every claim, and only a claim with a
   * type, source and scope can be accepted.
   */
  private static List<ClaimDecision> claimDecisions(
      @Nullable List<RevisionRequests.ClaimDecision> sent, ApplicationRevision revision, boolean approved) {
    List<CulturalClaim> claims = revision.getCulturalClaims();
    FieldErrors errors = new FieldErrors();
    Map<Integer, ClaimDecision> decided = new TreeMap<>();
    for (RevisionRequests.ClaimDecision input : sent == null ? List.<RevisionRequests.ClaimDecision>of() : sent) {
      Integer number = input == null ? null : input.claim();
      if (number == null || number < 1 || number > claims.size() || decided.containsKey(number)) {
        errors.put(
            "claims",
            FieldErrorCode.INVALID_FORMAT,
            "Send at most one decision for each claim of this revision.");
        continue;
      }
      String key = "claims." + number + ".";
      ClaimVerdict verdict = null;
      try {
        verdict = input.decision() == null ? null : ClaimVerdict.fromApiValue(input.decision());
      } catch (IllegalArgumentException ignored) {
        // reported below
      }
      String note = DraftFieldsValidator.text(input.note(), key + "note", DraftFieldsValidator.MAX_NOTES, errors);
      if (verdict == null) {
        errors.put(
            key + "decision", FieldErrorCode.INVALID_FORMAT, "Choose accepted, disputed or rejected.");
      } else if (verdict == ClaimVerdict.ACCEPTED) {
        if (!claims.get(number - 1).isComplete()) {
          errors.put(
              key + "decision",
              FieldErrorCode.INVALID_FORMAT,
              "This claim has no type, source or scope, so it cannot be accepted.");
        }
      } else if (note.codePointCount(0, note.length()) < 10) {
        errors.put(
            key + "note",
            FieldErrorCode.TOO_SHORT,
            "Write why in at least 10 characters, and name any source that differs.");
      }
      decided.put(number, new ClaimDecision(revision.getId(), number, verdict, note.isEmpty() ? null : note));
    }
    if (approved) {
      for (int number = 1; number <= claims.size(); number++) {
        if (!decided.containsKey(number)) {
          errors.put(
              "claims." + number + ".decision",
              FieldErrorCode.REQUIRED,
              "Decide on this claim before approving.");
        }
      }
    }
    if (!errors.isEmpty()) throw ApiException.validation("Check the decisions on the cultural claims.", errors);
    return List.copyOf(decided.values());
  }

  // ---------------------------------------------------------------------------

  private Application find(String id) {
    return applications.findById(id)
        .filter(permissions::canRead)
        .orElseThrow(() -> ApplicationChanges.notFound(id));
  }

  /** The asset type, read before the converter runs; it never changes. */
  private AssetType kindOf(String id) {
    Application application = applications.findById(id).orElseThrow(() -> ApplicationChanges.notFound(id));
    permissions.requireChange(StudioRole.DESIGNER, application);
    return application.getAssetType();
  }

  private ArtworkVerifier.Verified storedArtwork(String id, int number) {
    return revisions
        .findByApplicationIdAndNumber(id, number)
        .filter(revision -> revision.getArtwork() != null)
        .map(revision -> new ArtworkVerifier.Verified(revision.getArtwork(), revision.getSourceSha256()))
        .orElse(null);
  }

  /** Adds "artwork-replaced" when a draft's existing artwork changes to a different file. */
  private void recordReplacement(
      Application application, ApplicationRevision revision, RevisionContent next, Instant now) {
    if (revision.getArtwork() == null || revision.artworkKey().equals(next.artworkKey())) return;
    application.addEvent(
        revision.getNumber(),
        EventType.ARTWORK_REPLACED,
        DESIGNER,
        access.actor(),
        now,
        "Replaced " + describe(revision.getArtwork()) + " with " + describe(next.artwork()) + ".",
        next.artworkKey());
  }

  @SuppressWarnings("unchecked")
  private static String describe(Map<String, Object> artwork) {
    if (artwork == null) return "no artwork";
    Map<String, Object> origin = (Map<String, Object>) artwork.get("origin");
    Map<String, Object> source = origin == null ? null : (Map<String, Object>) origin.get("source");
    if (source == null) return "artwork";
    String sha = String.valueOf(source.get("sha256"));
    return source.get("fileName") + " (SHA-256 " + sha.substring(0, Math.min(12, sha.length())) + "…)";
  }

  private static ApiException taken() {
    return ApiException.validation(
        "That asset ID is taken.",
        FieldErrors.of("id", FieldErrorCode.TAKEN, "This ID is already used. Choose another."));
  }
}
