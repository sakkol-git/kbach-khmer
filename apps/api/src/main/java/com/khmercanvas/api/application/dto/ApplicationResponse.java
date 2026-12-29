package com.khmercanvas.api.application.dto;

import com.khmercanvas.api.application.enums.ActorRole;
import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.enums.ClaimVerdict;
import com.khmercanvas.api.application.enums.CulturalDecision;
import com.khmercanvas.api.application.enums.EventType;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * An application with every revision and its history, for the administrative screens. Shaped like
 * the website's {@code WorkflowAsset}. Audit identities are member IDs or the historical
 * local development identity.
 */
public record ApplicationResponse(
    String id,
    AssetType kind,
    long version,
    Integer publishedRevision,
    int currentRevision,
    ApplicationStatus currentStatus,
    Instant createdAt,
    String createdBy,
    Instant updatedAt,
    String updatedBy,
    List<Revision> revisions,
    List<Event> history) {

  /**
   * One revision. {@code fields.purpose} is "" when unset; {@code culturalReview} is null until a
   * decision is recorded.
   */
  public record Revision(
      int number,
      ApplicationStatus status,
      DraftFields fields,
      Instant createdAt,
      Instant updatedAt,
      Instant submittedAt,
      Instant decidedAt,
      Instant culturallyApprovedAt,
      Instant publishedAt,
      CulturalReview culturalReview) {}

  /** The recorded cultural decision on a revision. {@code recordedBy} is an audit ID. */
  public record CulturalReview(
      CulturalDecision decision,
      String reviewerName,
      LocalDate reviewedOn,
      String evidence,
      String note,
      List<ClaimDecision> claims,
      String recordedBy,
      Instant recordedAt) {}

  /** The decision on claim number {@code claim}, counted from 1 in {@code fields.culturalClaims}. */
  public record ClaimDecision(int claim, ClaimVerdict decision, String note) {}

  /**
   * One history entry. {@code by.role} records the action's role and {@code by.name} the audit ID.
   */
  public record Event(
      long id,
      EventType kind,
      int revision,
      Instant at,
      Actor by,
      String comment,
      String artworkKey) {}

  public record Actor(ActorRole role, String name) {}
}
