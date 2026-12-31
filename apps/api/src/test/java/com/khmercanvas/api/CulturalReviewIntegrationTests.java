package com.khmercanvas.api;

import static com.khmercanvas.api.support.Workflow.culturalDecision;
import static com.khmercanvas.api.support.Workflow.fields;
import static com.khmercanvas.api.support.Workflow.path;
import static com.khmercanvas.api.support.Workflow.version;
import static com.khmercanvas.api.support.Workflow.with;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.TeamTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.util.Map;

/** Nothing is published without a recorded cultural approval of exactly that revision and artwork. */
class CulturalReviewIntegrationTests extends TeamTest {

  private static final String CULTURAL_QUEUE = "/api/applications/queues/cultural-review?size=100";
  private static final String PUBLISH_QUEUE = "/api/applications/queues/publish?size=100";

  private Workflow flow;
  private String id;
  private JsonNode app;

  /** Revision 1 has its technical approval and waits for the cultural one. */
  @BeforeEach
  void technicallyApproved() {
    flow = new Workflow(http);
    id = uniqueId("culture");
    app = flow.create(id, "icon");
    app = flow.submit(id, 1, version(app), fields("icon", flow.artwork(Workflow.icon(id, 5), "icon")));
    app = flow.approve(id, 1, version(app));
  }

  @Test
  void publishingNeedsARecordedCulturalApproval() {
    assertThat(queue(CULTURAL_QUEUE)).contains(id);
    assertThat(queue(PUBLISH_QUEUE)).doesNotContain(id);
    assertRefused(1, "no recorded cultural approval");
    assertThat(http.get("/api/public/assets/" + id).status()).isEqualTo(404);

    app = flow.approveCulturally(id, 1, version(app));
    assertThat(app.get("currentStatus").asString()).isEqualTo("approved");
    JsonNode review = app.at("/revisions/0/culturalReview");
    assertThat(review.get("decision").asString()).isEqualTo("approved");
    assertThat(review.get("reviewerName").asString()).isEqualTo("Test cultural reviewer");
    assertThat(review.get("reviewedOn").asString()).isEqualTo("2026-12-01");
    assertThat(review.get("recordedBy").asString()).isEqualTo(CULTURAL_REVIEWER);
    JsonNode event = app.at("/history").get(app.get("history").size() - 1);
    assertThat(event.get("kind").asString()).isEqualTo("culturally-approved");
    assertThat(event.at("/by/role").asString()).isEqualTo("cultural-reviewer");
    assertThat(queue(CULTURAL_QUEUE)).doesNotContain(id);
    assertThat(queue(PUBLISH_QUEUE)).contains(id);

    flow.publish(id, 1, version(app));
    JsonNode entry = flow.ok(http.get("/api/public/assets/" + id));
    assertThat(entry.at("/publication/culturalReview").asString()).isEqualTo("approved");
    assertThat(entry.at("/publication/culturallyReviewedOn").asString()).isEqualTo("2026-12-01");
    // The library reserves "approved" for package releases.
    assertThat(entry.at("/asset/review/status").asString()).isEqualTo("not-reviewed");
    assertThat(entry.toString())
        .doesNotContain("Test cultural reviewer", "Private meeting notes", "Private cultural note");
    assertThat(queue("/api/public/assets?size=100&culturalReview=approved&q=" + id)).contains(id);
    assertThat(queue("/api/public/assets?size=100&culturalReview=not-reviewed&q=" + id)).doesNotContain(id);
    assertThat(http.get("/api/public/assets?culturalReview=maybe").status()).isEqualTo(422);
  }

  @Test
  void aChangeRequestBlocksPublicationAndACorrectionNeedsBothReviewsAgain() {
    app = decide(1, with(with(culturalDecision(version(app)), "decision", "changes-requested"),
        "note", "The petals should follow the reference."));
    assertThat(app.get("currentStatus").asString()).isEqualTo("changes-requested");
    assertThat(queue(CULTURAL_QUEUE)).doesNotContain(id);
    // It is no longer in the publisher's queue, so it is not theirs to act on.
    assertThat(http.post(path(id, 1) + "/publish", Map.of("expectedVersion", version(app))).status()).isEqualTo(403);

    // The same artwork again: neither earlier decision carries over to the new revision.
    app = flow.startRevision(id, 1, version(app));
    assertThat(app.at("/revisions/1/culturalReview").isNull()).isTrue();
    app = flow.submit(id, 2, version(app), fields("icon", app.at("/revisions/0/fields")));
    app = flow.approve(id, 2, version(app));
    assertRefused(2, "no recorded cultural approval");
    app = flow.approveCulturally(id, 2, version(app));
    assertThat(flow.publish(id, 2, version(app)).get("publishedRevision").asInt()).isEqualTo(2);
  }

  @Test
  void anApprovalOfDifferentArtworkDoesNotCount() {
    app = flow.approveCulturally(id, 1, version(app));
    String other = flow.artwork(Workflow.icon(uniqueId("other"), 3), "icon")
        .at("/artwork/origin/source/sha256").asString();
    jdbc.update("update cultural_review set source_sha256 = ? where application_id = ?", other, id);
    assertRefused(1, "differs from what was culturally approved");
  }

  @Test
  void theDatabaseItselfRefusesAPublicationWithoutAMatchingReview() {
    String insert =
        "insert into catalog_publication (application_id, revision_number, published_at, published_by, source_sha256,"
            + " converter, approval_event_id, approved_at, review_scope, asset_definition, cultural_review_id)"
            + " select r.application_id, 1, now(), 'test', r.source_sha256, 'test', e.id, now(), 'test', '{}'::jsonb, "
            + "%s from application_revision r join application_event e"
            + " on e.application_id = r.application_id and e.event_type = 'APPROVED' where r.application_id = ?";
    assertThatThrownBy(() -> jdbc.update(insert.formatted("null"), id))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("catalog_publication_has_cultural_review");

    String reviewed = uniqueId("culture-other");
    flow.published(reviewed, "icon", flow.artwork(Workflow.icon(reviewed, 5), "icon"));
    Long foreign =
        jdbc.queryForObject("select id from cultural_review where application_id = ?", Long.class, reviewed);
    assertThatThrownBy(() -> jdbc.update(insert.formatted(foreign), id))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("catalog_publication_cultural_review_matches");
  }

  @Test
  void incompleteDecisionsAreRefusedWithAMessagePerField() {
    Http.Response empty = http.post(path(id, 1) + "/cultural-review", Map.of("expectedVersion", version(app)));
    assertThat(empty.status()).isEqualTo(422);
    assertThat(empty.body().get("fieldErrors").propertyNames())
        .containsExactlyInAnyOrder("decision", "reviewerName", "reviewedOn");
    assertThat(empty.body().at("/fieldErrorCodes/reviewerName").asString()).isEqualTo("REQUIRED");

    Map<String, Object> complete = culturalDecision(version(app));
    assertField(with(complete, "evidence", "  "), "evidence");
    assertField(with(complete, "reviewerName", " "), "reviewerName");
    assertField(with(complete, "reviewedOn", "yesterday"), "reviewedOn");
    assertField(with(complete, "reviewedOn", LocalDate.now().plusDays(3).toString()), "reviewedOn");
    // A year typed wrong would stay in the record, and on the public page, for good.
    assertField(with(complete, "reviewedOn", "0202-12-28"), "reviewedOn");
    assertField(with(complete, "reviewedOn", "-999999999-01-01"), "reviewedOn");
    assertField(with(with(complete, "decision", "changes-requested"), "note", "fix it"), "note");
    assertThat(version(flow.ok(http.get("/api/applications/" + id)))).isEqualTo(version(app));
  }

  @Test
  void aDecisionIsRecordedOnceAndOnlyAfterTheTechnicalApproval() {
    long before = version(app);
    app = flow.approveCulturally(id, 1, before);
    assertThat(http.post(path(id, 1) + "/cultural-review", culturalDecision(before)).code()).isEqualTo("STALE");
    // Already decided, so it is no longer this reviewer's to act on.
    assertThat(http.post(path(id, 1) + "/cultural-review", culturalDecision(version(app))).status())
        .isIn(403, 409);
    assertThat(jdbc.queryForObject("select count(*) from cultural_review where application_id = ?", Long.class, id))
        .isEqualTo(1);

    String early = uniqueId("culture-early");
    JsonNode draft = flow.create(early, "icon");
    draft = flow.submit(early, 1, version(draft), fields("icon", flow.artwork(Workflow.icon(early, 5), "icon")));
    assertThat(http.post(path(early, 1) + "/cultural-review", culturalDecision(version(draft))).status())
        .isEqualTo(403);
  }

  private JsonNode decide(int n, Map<String, Object> body) {
    return flow.ok(http.post(path(id, n) + "/cultural-review", body));
  }

  private void assertField(Map<String, Object> body, String field) {
    Http.Response refused = http.post(path(id, 1) + "/cultural-review", body);
    assertThat(refused.status()).as(field).isEqualTo(422);
    assertThat(refused.body().get("fieldErrors").propertyNames()).containsExactly(field);
  }

  private void assertRefused(int n, String reason) {
    Http.Response refused = http.post(path(id, n) + "/publish", Map.of("expectedVersion", version(app)));
    assertThat(refused.status()).isEqualTo(409);
    assertThat(refused.code()).isEqualTo("INVALID_STATE");
    assertThat(refused.body().get("message").asString()).contains(reason);
    assertThat(jdbc.queryForObject(
            "select count(*) from catalog_publication where application_id = ?", Long.class, id))
        .isZero();
  }

  private String queue(String path) {
    return flow.ok(http.get(path)).get("items").toString();
  }
}
