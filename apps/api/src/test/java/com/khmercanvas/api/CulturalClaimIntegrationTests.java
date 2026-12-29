package com.khmercanvas.api;

import static com.khmercanvas.api.support.Workflow.claim;
import static com.khmercanvas.api.support.Workflow.culturalDecision;
import static com.khmercanvas.api.support.Workflow.fields;
import static com.khmercanvas.api.support.Workflow.path;
import static com.khmercanvas.api.support.Workflow.verdict;
import static com.khmercanvas.api.support.Workflow.version;
import static com.khmercanvas.api.support.Workflow.with;
import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.util.Collections;
import java.util.List;
import java.util.Map;

/** Cultural claims: written by the designer, decided one by one, and public only when accepted. */
class CulturalClaimIntegrationTests extends IntegrationTest {

  private Workflow flow;
  private String id;
  private JsonNode app;
  private Map<String, Object> fields;

  @BeforeEach
  void draft() {
    flow = new Workflow(http);
    id = uniqueId("claims");
    app = flow.create(id, "icon");
    fields = fields("icon", flow.artwork(Workflow.icon(id, 5), "icon"));
  }

  @Test
  void aDraftKeepsUnfinishedClaimsButSubmissionNeedsEveryPart() {
    List<Map<String, Object>> claims =
        List.of(
            Map.of("kind", "", "statement", "  Cafe\u0301  "),
            Map.of("kind", "advice", "statement", " ", "source", "", "scope", ""),
            claim("Second."));
    Map<String, Object> body = Map.of("expectedVersion", version(app), "fields", with(fields, "culturalClaims", claims));
    app = flow.ok(http.put(path(id, 1), body));
    JsonNode saved = app.at("/revisions/0/fields/culturalClaims");
    // The claim without any text is dropped, and text is trimmed and normalized.
    assertThat(saved.size()).isEqualTo(2);
    assertThat(saved.at("/0/kind").asString()).isEmpty();
    assertThat(saved.at("/0/statement").asString()).isEqualTo("Caf\u00e9");
    assertThat(saved.at("/1/kind").asString()).isEqualTo("documented");

    assertFields(submit(claims), "culturalClaims.1.kind", "culturalClaims.1.source", "culturalClaims.1.scope");
    assertFields(submit(List.of(with(claim("x"), "kind", "rumour"))), "culturalClaims.1.kind");
    assertFields(submit(List.of(claim("x".repeat(2001)))), "culturalClaims.1.statement");
    assertFields(submit(Collections.nCopies(21, claim("x"))), "culturalClaims");

    // Reordering and removing claims in a draft replaces the stored list.
    app = flow.submit(id, 1, version(app), with(fields, "culturalClaims", List.of(claim("Second."), claim("First."))));
    assertThat(statements(app.at("/revisions/0/fields/culturalClaims"))).containsExactly("Second.", "First.");
  }

  @Test
  void visitorsSeeOnlyAcceptedClaims() {
    ready(claim("Accepted statement."), claim("Disputed statement."), claim("Rejected statement."));
    app =
        decide(
            "approved",
            verdict(3, "rejected", "The source does not say this."),
            verdict(1, "accepted", "Private remark."),
            verdict(2, "disputed", "Another source names it differently."));
    JsonNode decisions = app.at("/revisions/0/culturalReview/claims");
    assertThat(decisions.at("/0/claim").asInt()).isEqualTo(1);
    assertThat(decisions.at("/1/decision").asString()).isEqualTo("disputed");
    assertThat(decisions.at("/2/note").asString()).isEqualTo("The source does not say this.");

    flow.publish(id, 1, version(app));
    JsonNode entry = flow.ok(http.get("/api/public/assets/" + id));
    assertThat(statements(entry.get("culturalClaims"))).containsExactly("Accepted statement.");
    assertThat(entry.at("/culturalClaims/0/kind").asString()).isEqualTo("documented");
    assertThat(entry.at("/culturalClaims/0/source").asString()).isEqualTo("Synthetic source, p. 1");
    assertThat(entry.at("/culturalClaims/0/scope").asString()).isEqualTo("Tests only");
    String list = flow.ok(http.get("/api/public/assets?q=" + id)).toString();
    for (String text : List.of(entry.toString(), list)) {
      assertThat(text)
          .contains("Accepted statement.")
          .doesNotContain(
              "Disputed statement", "Rejected statement", "Private remark", "Another source", "does not say",
              "Private permission record");
    }
  }

  @Test
  void anApprovalDecidesEveryClaimAndExplainsWhatItDoesNotAccept() {
    ready(claim("One."), claim("Two."));
    assertFields(send("approved", verdict(1, "accepted", "")), "claims.2.decision");
    assertFields(
        send("approved", verdict(1, "maybe", ""), verdict(2, "disputed", "why?")),
        "claims.1.decision", "claims.2.note");
    assertFields(
        send("approved", verdict(1, "accepted", ""), verdict(2, "accepted", ""), verdict(3, "accepted", "")),
        "claims");
    assertFields(
        send("approved", verdict(1, "accepted", ""), verdict(1, "accepted", ""), verdict(2, "accepted", "")),
        "claims");
    // Nothing was recorded.
    assertThat(version(flow.ok(http.get("/api/applications/" + id)))).isEqualTo(version(app));
  }

  @Test
  void aClaimWithoutASourceCannotBeAccepted() {
    ready(claim("Older note."));
    // As notes written before claims existed: see V7__cultural_claims.sql.
    jdbc.update(
        "update cultural_claim set kind = null, source = '', scope = '' where revision_id ="
            + " (select id from application_revision where application_id = ?)",
        id);
    assertFields(send("approved", verdict(1, "accepted", "")), "claims.1.decision");
    app = decide("approved", verdict(1, "rejected", "It has no source."));
    flow.publish(id, 1, version(app));
    assertThat(flow.ok(http.get("/api/public/assets/" + id)).get("culturalClaims").size()).isZero();
  }

  @Test
  void aCorrectionKeepsTheClaimsButNotTheirDecisions() {
    ready(claim("One."), claim("Two."));
    // A change request may leave claims undecided.
    app = decide("changes-requested", verdict(2, "rejected", "Name the page of the source."));
    assertThat(app.at("/revisions/0/culturalReview/claims").size()).isEqualTo(1);

    app = flow.startRevision(id, 1, version(app));
    assertThat(statements(app.at("/revisions/1/fields/culturalClaims"))).containsExactly("One.", "Two.");
    app = flow.submit(id, 2, version(app), with(fields, "culturalClaims", List.of(claim("One."))));
    app = flow.approve(id, 2, version(app));
    assertThat(app.at("/revisions/1/culturalReview").isNull()).isTrue();
    // The reviewed revision still shows exactly what was reviewed.
    assertThat(statements(app.at("/revisions/0/fields/culturalClaims"))).containsExactly("One.", "Two.");
  }

  @Test
  void theMigrationTurnsNotesIntoAnUnfinishedClaim() {
    String schema = "upgrade_" + Long.toString(System.nanoTime(), 36);
    upgrade(schema, "6");
    jdbc.execute(
        """
        insert into %1$s.application (id, asset_type, created_by, updated_by, created_at, updated_at, version)
          values ('noted', 'ICON', 'test', 'test', now(), now(), 1), ('plain', 'ICON', 'test', 'test', now(), now(), 1);
        insert into %1$s.application_revision (application_id, number, status, cultural_notes, created_by, updated_by, created_at, updated_at)
          values ('noted', 1, 'DRAFT', 'An older private note.', 'test', 'test', now(), now()),
            ('plain', 1, 'DRAFT', ' ', 'test', 'test', now(), now());
        """
            .formatted(schema));
    upgrade(schema, "7");
    assertThat(
            jdbc.queryForList(
                "select r.application_id, c.number, c.kind, c.statement, c.source from " + schema
                    + ".cultural_claim c join " + schema + ".application_revision r on r.id = c.revision_id"))
        .singleElement()
        .satisfies(
            row -> {
              assertThat(row).containsEntry("application_id", "noted").containsEntry("number", 1);
              assertThat(row).containsEntry("statement", "An older private note.").containsEntry("source", "");
              assertThat(row.get("kind")).isNull();
            });
  }

  private static void upgrade(String schema, String version) {
    Flyway.configure()
        .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
        .schemas(schema)
        .target(version)
        .load()
        .migrate();
  }

  /** Submits revision 1 with these claims and approves it technically. */
  @SafeVarargs
  private void ready(Map<String, Object>... claims) {
    app = flow.submit(id, 1, version(app), with(fields, "culturalClaims", List.of(claims)));
    app = flow.approve(id, 1, version(app));
  }

  private Http.Response submit(List<Map<String, Object>> claims) {
    return http.post(
        path(id, 1) + "/submit",
        Map.of("expectedVersion", version(app), "fields", with(fields, "culturalClaims", claims)));
  }

  @SafeVarargs
  private Http.Response send(String decision, Map<String, Object>... claims) {
    Map<String, Object> body = with(culturalDecision(version(app)), "decision", decision);
    return http.post(path(id, 1) + "/cultural-review", with(body, "claims", List.of(claims)));
  }

  @SafeVarargs
  private JsonNode decide(String decision, Map<String, Object>... claims) {
    return flow.ok(send(decision, claims));
  }

  private static void assertFields(Http.Response refused, String... fields) {
    assertThat(refused.status()).as(String.valueOf(refused.body())).isEqualTo(422);
    assertThat(refused.body().get("fieldErrors").propertyNames()).containsExactlyInAnyOrder(fields);
  }

  private static List<String> statements(JsonNode claims) {
    return claims.valueStream().map(claim -> claim.get("statement").asString()).toList();
  }
}
