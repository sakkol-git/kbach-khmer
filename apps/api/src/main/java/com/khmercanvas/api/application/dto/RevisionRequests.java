package com.khmercanvas.api.application.dto;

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
   * Designer: start the next revision by copying revision {@code from}, which must be the working
   * revision and either changes-requested or published.
   */
  public record StartRevision(Long expectedVersion, Integer from) {}

  /** Publisher: publish exactly the approved revision named in the URL. */
  public record Publish(Long expectedVersion) {}
}
