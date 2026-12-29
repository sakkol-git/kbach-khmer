package com.khmercanvas.api.application.model;

import com.khmercanvas.api.application.enums.ClaimVerdict;
import com.khmercanvas.api.application.enums.CulturalDecision;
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
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.BatchSize;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * The cultural decision on one exact revision and its artwork. Written once and never changed: a
 * correction is a new revision, which needs a new decision.
 */
@Entity
@Table(name = "cultural_review")
@BatchSize(size = 100)
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class CulturalReview {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "application_id", nullable = false, updatable = false)
  private Application application;

  @Column(name = "revision_number", nullable = false, updatable = false)
  private int revisionNumber;

  /** The file the reviewed artwork was converted from. */
  @Column(name = "source_sha256", nullable = false, updatable = false, length = 64)
  private String sourceSha256;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, updatable = false, length = 20)
  private CulturalDecision decision;

  /** The person who made the judgement. Private: never in public responses. */
  @Column(name = "reviewer_name", nullable = false, updatable = false, length = 100)
  private String reviewerName;

  @Column(name = "reviewed_on", nullable = false, updatable = false)
  private LocalDate reviewedOn;

  /** Where the decision can be checked, e.g. meeting minutes or a message. Private. */
  @Column(nullable = false, updatable = false, length = 500)
  private String evidence;

  /** Required when changes are requested. Private. */
  @Column(updatable = false, length = 2000)
  private String note;

  /** One per claim for an approval; a change request may leave claims undecided. */
  @Builder.Default
  @ElementCollection
  @CollectionTable(
      name = "cultural_claim_decision",
      joinColumns = @JoinColumn(name = "cultural_review_id"))
  @OrderBy("number")
  @BatchSize(size = 100)
  private List<ClaimDecision> claims = new ArrayList<>();

  /** The audit identity of the member who recorded the decision. */
  @Column(name = "recorded_by", nullable = false, updatable = false, length = 100)
  private String recordedBy;

  @Column(name = "recorded_at", nullable = false, updatable = false)
  private Instant recordedAt;

  public List<ClaimDecision> getClaims() {
    return Collections.unmodifiableList(claims);
  }

  /** The claims visitors may see: accepted ones, in order. */
  public List<CulturalClaim> acceptedClaims(ApplicationRevision revision) {
    return claims.stream()
        .filter(claim -> claim.decision() == ClaimVerdict.ACCEPTED)
        .map(claim -> revision.getCulturalClaims().get(claim.number() - 1))
        .toList();
  }
}
