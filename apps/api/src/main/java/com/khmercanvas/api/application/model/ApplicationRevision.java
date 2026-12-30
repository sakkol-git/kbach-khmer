package com.khmercanvas.api.application.model;

import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.IconPurpose;
import com.khmercanvas.api.base.model.BaseAudit;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.ListIndexBase;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/**
 * One version of an application's content. Text fields may be empty while the revision is a
 * draft; required fields are checked on submission.
 */
@Entity
@Table(name = "application_revision")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class ApplicationRevision extends BaseAudit {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "application_id", nullable = false, updatable = false)
  private Application application;

  @Column(nullable = false, updatable = false)
  private int number;

  @Builder.Default
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private ApplicationStatus status = ApplicationStatus.DRAFT;

  @Builder.Default
  @Column(name = "name_en", nullable = false, length = 500)
  private String nameEn = "";

  /** Entered by a person, never generated. Normalize to NFC before storing. */
  @Builder.Default
  @Column(name = "name_km", nullable = false, length = 500)
  private String nameKm = "";

  /** Icons only; null for other artwork and while not yet chosen. */
  @Enumerated(EnumType.STRING)
  @Column(length = 20)
  private IconPurpose purpose;

  @Builder.Default
  @Column(nullable = false, length = 500)
  private String summary = "";

  /** In the designer's order; numbered from 1 in the API and the database. */
  @Builder.Default
  @ElementCollection
  @CollectionTable(name = "cultural_claim", joinColumns = @JoinColumn(name = "revision_id"))
  @OrderColumn(name = "number")
  @ListIndexBase(1)
  @BatchSize(size = 100)
  private List<CulturalClaim> culturalClaims = new ArrayList<>();

  @Builder.Default
  @Column(nullable = false, length = 500)
  private String creator = "";

  @Builder.Default
  @Column(nullable = false, length = 500)
  private String source = "";

  @Builder.Default
  @Column(name = "reuse_terms", nullable = false, length = 500)
  private String reuseTerms = "";

  /** Where the creator's permission can be checked. Private: never in public responses. */
  @Builder.Default
  @Column(name = "permission_evidence", nullable = false, length = 500)
  private String permissionEvidence = "";

  /** Lowercase #rrggbb. */
  @Builder.Default
  @Column(nullable = false, length = 7)
  private String color = "#8b5e34";

  /** The web client's Artwork object: kind, drawing and origin. Null until a file is imported. */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private Map<String, Object> artwork;

  @Column(name = "submitted_at")
  private Instant submittedAt;

  /** When a reviewer approved the revision or requested changes. */
  @Column(name = "decided_at")
  private Instant decidedAt;

  /** When the cultural approval was recorded; null while the revision has none. */
  @Column(name = "culturally_approved_at")
  private Instant culturallyApprovedAt;

  @Column(name = "published_at")
  private Instant publishedAt;

  /** SHA-256 of the stored original file the artwork was converted from; null without artwork. */
  @Column(name = "source_sha256", length = 64)
  private String sourceSha256;

  /** Replaces the editable content. Only a draft can change. */
  public void replaceContent(RevisionContent content) {
    requireStatus(ApplicationStatus.DRAFT);
    this.nameEn = content.nameEn();
    this.nameKm = content.nameKm();
    this.purpose = content.purpose();
    this.summary = content.summary();
    this.culturalClaims.clear();
    this.culturalClaims.addAll(content.culturalClaims());
    this.creator = content.creator();
    this.source = content.source();
    this.reuseTerms = content.reuseTerms();
    this.permissionEvidence = content.permissionEvidence();
    this.color = content.color();
    this.artwork = content.artwork();
    this.sourceSha256 = content.sourceSha256();
  }

  /** The editable content, for copying into the next revision. */
  public RevisionContent content() {
    return new RevisionContent(
        nameEn, nameKm, purpose, summary, List.copyOf(culturalClaims), creator, source, reuseTerms,
        permissionEvidence, color, artwork, sourceSha256);
  }

  public List<CulturalClaim> getCulturalClaims() {
    return Collections.unmodifiableList(culturalClaims);
  }

  /** Identifies the exact artwork: {@code sha256:<hex>} of its source file, or "none". */
  public String artworkKey() {
    return RevisionContent.artworkKey(sourceSha256);
  }

  public void submit(Instant at) {
    requireStatus(ApplicationStatus.DRAFT);
    if (artwork == null || sourceSha256 == null) {
      throw new IllegalStateException("A revision needs verified artwork to be submitted");
    }
    this.status = ApplicationStatus.SUBMITTED;
    this.submittedAt = at;
  }

  public void requestChanges(Instant at) {
    requireStatus(ApplicationStatus.SUBMITTED);
    this.status = ApplicationStatus.CHANGES_REQUESTED;
    this.decidedAt = at;
  }

  public void approve(Instant at) {
    requireStatus(ApplicationStatus.SUBMITTED);
    this.status = ApplicationStatus.APPROVED;
    this.decidedAt = at;
  }

  public void approveCulturally(Instant at) {
    requireAwaitingCulturalReview();
    this.culturallyApprovedAt = at;
  }

  public void requestCulturalChanges(Instant at) {
    requireAwaitingCulturalReview();
    this.status = ApplicationStatus.CHANGES_REQUESTED;
    this.decidedAt = at;
  }

  public boolean awaitsCulturalReview() {
    return status == ApplicationStatus.APPROVED && culturallyApprovedAt == null;
  }

  private void requireAwaitingCulturalReview() {
    if (!awaitsCulturalReview()) {
      throw new IllegalStateException("Revision " + number + " is not waiting for cultural review");
    }
  }

  public void publish(Instant at) {
    requireStatus(ApplicationStatus.APPROVED);
    if (culturallyApprovedAt == null) {
      throw new IllegalStateException("Revision " + number + " has no cultural approval");
    }
    this.status = ApplicationStatus.PUBLISHED;
    this.publishedAt = at;
  }

  /** A later revision replaced this one in the public catalog. */
  public void supersede() {
    requireStatus(ApplicationStatus.PUBLISHED);
    this.status = ApplicationStatus.SUPERSEDED;
  }

  /** Guards the entity itself; the service reports the same rule to clients first. */
  private void requireStatus(ApplicationStatus expected) {
    if (status != expected) {
      throw new IllegalStateException(
          "Revision " + number + " is " + status + ", expected " + expected);
    }
  }
}
