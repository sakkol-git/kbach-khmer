package com.khmercanvas.api.publication.service;

import static com.khmercanvas.api.support.Workflow.fields;
import static com.khmercanvas.api.support.Workflow.path;
import static com.khmercanvas.api.support.Workflow.version;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doCallRealMethod;
import static org.mockito.Mockito.doReturn;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import tools.jackson.databind.JsonNode;

import java.util.Map;

/**
 * A publication that fails part-way changes nothing: the previous publication stays public, the
 * new revision stays approved, and no history entry or record is left behind.
 */
class PublicationRollbackIntegrationTests extends IntegrationTest {

  @MockitoSpyBean PublicationService publications;

  private Workflow flow;
  private String id;
  private JsonNode app;

  /** r1 published, r2 approved and waiting. */
  @BeforeEach
  void publishedWithApprovedReplacement() {
    flow = new Workflow(http);
    id = uniqueId("rollback");
    app = flow.published(id, "icon", flow.artwork(Workflow.icon(uniqueId("rb1"), 5), "icon"));
    app = flow.startRevision(id, 1, version(app));
    app = flow.submit(id, 2, version(app), fields("icon", flow.artwork(Workflow.icon(uniqueId("rb2"), 3), "icon")));
    app = flow.approve(id, 2, version(app));
    app = flow.approveCulturally(id, 2, version(app));
  }

  @Test
  void aDatabaseFailureInsideTheTransactionRollsEverythingBack() {
    // A conflicting record makes the insert fail after r1 was already marked superseded and
    // flushed within the same transaction.
    Long approval =
        jdbc.queryForObject(
            "select id from application_event where application_id = ? and revision_number = 2 and event_type = 'APPROVED'",
            Long.class,
            id);
    jdbc.update(
        "insert into catalog_publication (application_id, revision_number, published_at, published_by, source_sha256,"
            + " converter, approval_event_id, approved_at, review_scope, asset_definition, cultural_review_id)"
            + " select application_id, 2, now(), 'test', source_sha256, 'test', ?, now(), 'test', '{}'::jsonb,"
            + " (select id from cultural_review c where c.application_id = r.application_id and c.revision_number = 2)"
            + " from application_revision r where application_id = ? and number = 2",
        approval,
        id);

    Http.Response failed = http.post(path(id, 2) + "/publish", Map.of("expectedVersion", version(app)));
    assertThat(failed.status()).isEqualTo(409);
    assertThat(failed.code()).isEqualTo("INVALID_STATE");
    assertUnchanged();

    jdbc.update("delete from catalog_publication where application_id = ? and published_by = 'test'", id);
    JsonNode published = flow.publish(id, 2, version(app));
    assertThat(published.get("publishedRevision").asInt()).isEqualTo(2);
  }

  @Test
  void aLibraryRejectionChangesNothing() {
    doReturn("asset.shapes[0]: forced failure").when(publications).checkAsset(any());
    try {
      Http.Response failed = http.post(path(id, 2) + "/publish", Map.of("expectedVersion", version(app)));
      assertThat(failed.status()).isEqualTo(422);
      assertThat(failed.body().get("message").asString()).contains("forced failure");
      assertUnchanged();
    } finally {
      doCallRealMethod().when(publications).checkAsset(any());
    }
  }

  private void assertUnchanged() {
    JsonNode now = flow.ok(http.get("/api/applications/" + id));
    assertThat(version(now)).isEqualTo(version(app));
    assertThat(now.get("publishedRevision").asInt()).isEqualTo(1);
    assertThat(now.at("/revisions/0/status").asString()).isEqualTo("published");
    assertThat(now.at("/revisions/1/status").asString()).isEqualTo("approved");
    assertThat(jdbc.queryForObject(
            "select count(*) from application_event where application_id = ? and event_type = 'PUBLISHED'", Long.class, id))
        .isEqualTo(1);
    assertThat(flow.ok(http.get("/api/public/assets/" + id)).get("revision").asString()).isEqualTo("r1");
  }
}
