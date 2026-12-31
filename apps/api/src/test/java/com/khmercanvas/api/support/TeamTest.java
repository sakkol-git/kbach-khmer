package com.khmercanvas.api.support;

import org.junit.jupiter.api.BeforeEach;

import java.util.UUID;

/**
 * Base for tests of the workflow itself. {@code http} is a team of four people, signed in through
 * the stand-in for MEAKEA. Each request is sent by the person whose role it needs, and the public
 * catalog is read without signing in.
 */
public abstract class TeamTest extends IntegrationTest {

  protected static final String DESIGNER = UUID.randomUUID().toString();
  protected static final String REVIEWER = UUID.randomUUID().toString();
  protected static final String CULTURAL_REVIEWER = UUID.randomUUID().toString();
  protected static final String PUBLISHER = UUID.randomUUID().toString();

  @BeforeEach
  void signInTheTeam() {
    Http visitor = http;
    Http designer = member(DESIGNER, "DESIGNER");
    Http reviewer = member(REVIEWER, "REVIEWER");
    Http culturalReviewer = member(CULTURAL_REVIEWER, "CULTURAL_REVIEWER");
    Http publisher = member(PUBLISHER, "PUBLISHER");
    http = visitor.routed(path -> {
      if (path.startsWith("/api/public/")) return visitor;
      if (path.endsWith("/cultural-review")) return culturalReviewer;
      if (path.endsWith("/publish")) return publisher;
      if (path.endsWith("/approve") || path.endsWith("/request-changes") || path.endsWith("/queues/review")) {
        return reviewer;
      }
      return designer;
    });
  }

  private Http member(String id, String role) {
    addMember(id, role);
    return login(id);
  }
}
