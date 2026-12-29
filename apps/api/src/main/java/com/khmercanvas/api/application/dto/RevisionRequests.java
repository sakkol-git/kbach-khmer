package com.khmercanvas.api.application.dto;

import java.util.List;

/**
 * Bodies of the revision actions. Every action names the application {@code version} the client
 * last loaded as {@code expectedVersion}, and the URL names the revision it acted on; if either is
 * out of date the action fails with STALE and changes nothing.
 */
public final class RevisionRequests {

  private RevisionRequests() {}

  /** Save (PUT) or submit (POST .../submit) the working draft. */
  public record Save(Long expectedVersion, DraftFields fields) {}

  /** Reviewer: send back. {@code reason} is required, 10 to 2000 characters after trimming. */
  public record RequestChanges(Long expectedVersion, String reason) {}

  /** Reviewer: approve. {@code note} is optional, at most 2000 characters. */
  public record Approve(Long expectedVersion, String note) {}

  /**
   * Cultural reviewer: record the decision on an approved revision. {@code decision} is "approved"
   * or "changes-requested". {@code reviewerName} is the person who made the judgement, who can
   * differ from the member recording it. {@code reviewedOn} is an ISO date. {@code evidence} says
   * where the decision can be checked and is required to approve; {@code note} is required to
   * request changes. {@code claims} decides on the revision's cultural claims: every one of them to
   * approve, any of them to request changes.
   */
  public record CulturalReview(
      Long expectedVersion,
      String decision,
      String reviewerName,
      String reviewedOn,
      String evidence,
      String note,
      List<ClaimDecision> claims) {}

  /**
   * {@code claim} counts from 1. {@code decision} is "accepted", "disputed" or "rejected";
   * {@code note} is required unless the claim is accepted.
   */
  public record ClaimDecision(Integer claim, String decision, String note) {}

  /**
   * Designer: start the next revision by copying revision {@code from}, which must be the working
   * revision and either changes-requested or published.
   */
  public record StartRevision(Long expectedVersion, Integer from) {}

  /** Publisher: publish exactly the approved revision named in the URL. */
  public record Publish(Long expectedVersion) {}
}
