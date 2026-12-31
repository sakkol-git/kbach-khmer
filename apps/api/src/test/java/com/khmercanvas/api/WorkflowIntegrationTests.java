package com.khmercanvas.api;

import static com.khmercanvas.api.support.Workflow.fields;
import static com.khmercanvas.api.support.Workflow.path;
import static com.khmercanvas.api.support.Workflow.version;
import static com.khmercanvas.api.support.Workflow.with;
import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.TeamTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

class WorkflowIntegrationTests extends TeamTest {

  private Workflow flow;

  @BeforeEach
  void setUp() {
    flow = new Workflow(http);
  }

  // ---------------------------------------------------------------------------
  // Drafts

  @Test
  void createsAnIncompleteDraftAndSavesPartialFields() {
    String id = uniqueId("draft");
    JsonNode app = flow.create(id, "icon");
    assertThat(app.get("kind").asString()).isEqualTo("icon");
    assertThat(app.get("currentStatus").asString()).isEqualTo("draft");
    assertThat(app.get("createdBy").asString()).isEqualTo(DESIGNER);
    assertThat(app.at("/revisions/0/fields/purpose").asString()).isEmpty();
    assertThat(app.at("/history/0/kind").asString()).isEqualTo("created");
    assertThat(app.at("/history/0/by/role").asString()).isEqualTo("designer");

    // Text is trimmed and NFC-normalized; an incomplete draft saves.
    Map<String, Object> partial = new LinkedHashMap<>();
    partial.put("nameEn", "  Café  ");
    partial.put("nameKm", " ទ្វារ ");
    partial.put("color", "#ABCDEF");
    JsonNode saved = flow.ok(http.put(path(id, 1), Map.of("expectedVersion", version(app), "fields", partial)));
    assertThat(version(saved)).isGreaterThan(version(app));
    assertThat(saved.at("/revisions/0/fields/nameEn").asString()).isEqualTo("Café");
    assertThat(saved.at("/revisions/0/fields/nameKm").asString()).isEqualTo("ទ្វារ");
    assertThat(saved.at("/revisions/0/fields/color").asString()).isEqualTo("#abcdef");
    assertThat(saved.at("/revisions/0/status").asString()).isEqualTo("draft");

    // Searchable by the normalized text.
    JsonNode found = flow.ok(http.get("/api/applications?q=caf%C3%A9&kind=icon&status=draft"));
    assertThat(ids(found)).contains(id);
  }

  @Test
  void refusesInvalidValuesOnSaveAndIncompleteOnesOnSubmit() {
    String id = uniqueId("invalid");
    JsonNode app = flow.create(id, "icon");
    long v = version(app);

    Map<String, Object> invalid = new LinkedHashMap<>();
    invalid.put("nameEn", "x".repeat(501));
    invalid.put("color", "brown");
    invalid.put("purpose", "ornamental");
    invalid.put("summary", "bad\u0000byte");
    Http.Response refused = http.put(path(id, 1), Map.of("expectedVersion", v, "fields", invalid));
    assertThat(refused.status()).isEqualTo(422);
    assertThat(refused.code()).isEqualTo("VALIDATION");
    assertThat(names(refused.body().get("fieldErrors"))).contains("nameEn", "color", "purpose", "summary");

    Http.Response incomplete =
        http.post(path(id, 1) + "/submit", Map.of("expectedVersion", v, "fields", Map.of("nameEn", "Gate")));
    assertThat(incomplete.status()).isEqualTo(422);
    assertThat(names(incomplete.body().get("fieldErrors")))
        .containsExactlyInAnyOrder(
            "creator", "source", "reuseTerms", "permissionEvidence", "purpose", "artwork");

    // Nothing changed.
    JsonNode unchanged = flow.ok(http.get("/api/applications/" + id));
    assertThat(version(unchanged)).isEqualTo(v);
    assertThat(unchanged.at("/history").size()).isEqualTo(1);

    assertThat(http.post("/api/applications", Map.of("id", "Not Kebab", "kind", "icon")).status()).isEqualTo(422);
    // IDs of the library's test shapes are reserved.
    Http.Response reserved = http.post("/api/applications", Map.of("id", "dev-book", "kind", "icon"));
    assertThat(reserved.status()).isEqualTo(422);
    assertThat(reserved.body().at("/fieldErrors/id").asString()).contains("reserved");
    Http.Response duplicate = http.post("/api/applications", Map.of("id", id, "kind", "icon"));
    assertThat(duplicate.status()).isEqualTo(422);
    assertThat(duplicate.body().at("/fieldErrors/id").asString()).contains("already used");
    Http.Response badKind = http.post("/api/applications", Map.of("id", uniqueId("k"), "kind", "frame"));
    assertThat(badKind.body().at("/fieldErrors/kind").isMissingNode()).isFalse();
  }

  /** The website translates field problems from these codes. */
  @Test
  void givesEveryFieldProblemACodeBesideItsText() {
    String id = uniqueId("codes");
    JsonNode app = flow.create(id, "icon");
    long v = version(app);

    Map<String, Object> invalid = new LinkedHashMap<>();
    invalid.put("nameEn", "x".repeat(501));
    invalid.put("color", "brown");
    invalid.put("purpose", "ornamental");
    invalid.put("summary", "bad\u0000byte");
    invalid.put("culturalClaims", List.of(Map.of("kind", "rumor", "statement", "s")));
    assertCodes(
        http.put(path(id, 1), Map.of("expectedVersion", v, "fields", invalid)),
        Map.of(
            "nameEn", "TOO_LONG",
            "color", "INVALID_FORMAT",
            "purpose", "INVALID_FORMAT",
            "summary", "CONTROL_CHARACTERS",
            "culturalClaims.1.kind", "INVALID_FORMAT"));
    assertCodes(
        http.post(path(id, 1) + "/submit", Map.of("expectedVersion", v, "fields", Map.of("nameEn", "Gate"))),
        Map.of(
            "creator", "REQUIRED",
            "source", "REQUIRED",
            "reuseTerms", "REQUIRED",
            "permissionEvidence", "REQUIRED",
            "purpose", "REQUIRED",
            "artwork", "REQUIRED"));
    assertCodes(
        http.post("/api/applications", Map.of("id", "Not Kebab", "kind", "frame")),
        Map.of("id", "INVALID_FORMAT", "kind", "INVALID_FORMAT"));
    assertCodes(
        http.post("/api/applications", Map.of("id", "dev-book", "kind", "icon")), Map.of("id", "RESERVED"));
    assertCodes(http.post("/api/applications", Map.of("id", id, "kind", "icon")), Map.of("id", "TAKEN"));
    assertCodes(
        http.put(path(id, 1), Map.of("fields", Map.of())), Map.of("expectedVersion", "REQUIRED"));

    // An error that is not about a field has no codes.
    assertThat(http.get("/api/applications/" + uniqueId("none")).body().has("fieldErrorCodes")).isFalse();
  }

  private static void assertCodes(Http.Response refused, Map<String, String> codes) {
    assertThat(refused.status()).isEqualTo(422);
    Map<String, String> sent = new LinkedHashMap<>();
    JsonNode body = refused.body().get("fieldErrorCodes");
    body.propertyNames().forEach(name -> sent.put(name, body.get(name).asString()));
    assertThat(sent).isEqualTo(codes);
    assertThat(names(refused.body().get("fieldErrors"))).containsExactlyInAnyOrderElementsOf(codes.keySet());
  }

  @Test
  void refusesArtworkThatDoesNotMatchItsStoredSource() {
    String id = uniqueId("tamper");
    JsonNode app = flow.create(id, "icon");
    JsonNode conversion = flow.artwork(Workflow.icon(uniqueId("tamper"), 5), "icon");

    ObjectNode moved = (ObjectNode) conversion.get("artwork").deepCopy();
    ((ObjectNode) moved.at("/drawing/shapes/0")).put("width", 17);
    expectArtworkError(id, version(app), moved, "does not match");

    ObjectNode unknown = (ObjectNode) conversion.get("artwork").deepCopy();
    ((ObjectNode) unknown.at("/origin/source")).put("sha256", "a".repeat(64));
    Http.Response notUploaded =
        http.put(path(id, 1), Map.of("expectedVersion", version(app), "fields", Map.of("artwork", unknown)));
    assertThat(notUploaded.status()).isEqualTo(403);

    ObjectNode sample = (ObjectNode) conversion.get("artwork").deepCopy();
    sample.set("origin", json.readTree("{\"type\":\"demo-sample\",\"sampleId\":null}"));
    expectArtworkError(id, version(app), sample, "Import an SVG file");

    ObjectNode extra = (ObjectNode) conversion.get("artwork").deepCopy();
    ((ObjectNode) extra.at("/drawing/shapes/0")).put("onclick", "x");
    expectArtworkError(id, version(app), extra, "malformed");

    // A border file is not icon artwork.
    JsonNode border = flow.artwork(Workflow.border(uniqueId("b")), "horizontal-border");
    expectArtworkError(id, version(app), border.get("artwork"), "but this application is icon");

    // Client-supplied metadata is replaced by the server's.
    ObjectNode renamed = (ObjectNode) conversion.get("artwork").deepCopy();
    ((ObjectNode) renamed.at("/origin/source")).put("viewBox", "1 2 3 4");
    ((ObjectNode) renamed.at("/origin/source")).put("fileName", "../evil<script>.svg");
    JsonNode saved =
        flow.ok(http.put(path(id, 1), Map.of("expectedVersion", version(app), "fields", Map.of("artwork", renamed))));
    JsonNode source = saved.at("/revisions/0/fields/artwork/origin/source");
    assertThat(source.get("viewBox").asString()).isEqualTo("0 0 24 24");
    assertThat(source.get("fileName").asString()).isEqualTo("evil_script_.svg");
  }

  // ---------------------------------------------------------------------------
  // The full sequence

  @Test
  void requestChangesNewRevisionResubmitApproveAndPublish() {
    String id = uniqueId("gate");
    JsonNode v1 = flow.artwork(Workflow.icon(uniqueId("v1"), 5), "icon");
    JsonNode v2 = flow.artwork(Workflow.icon(uniqueId("v2"), 4), "icon");

    JsonNode app = flow.create(id, "icon");
    app = flow.ok(http.put(path(id, 1), Map.of("expectedVersion", version(app), "fields", fields("icon", v1))));
    app = flow.submit(id, 1, version(app), fields("icon", v1));
    assertThat(app.get("currentStatus").asString()).isEqualTo("submitted");
    assertThat(flow.ok(http.get("/api/applications/queues/review?kind=icon")).toString()).contains(id);

    // Reviewed content is read-only.
    assertThat(http.put(path(id, 1), Map.of("expectedVersion", version(app), "fields", fields("icon", v1))).code())
        .isEqualTo("INVALID_STATE");
    Http.Response tooShort =
        http.post(path(id, 1) + "/request-changes", Map.of("expectedVersion", version(app), "reason", " fix  "));
    assertThat(tooShort.status()).isEqualTo(422);
    assertThat(tooShort.body().has("fieldErrors")).isTrue();

    app = flow.requestChanges(id, 1, version(app));
    assertThat(app.get("currentStatus").asString()).isEqualTo("changes-requested");
    assertThat(http.post(path(id, 1) + "/approve", Map.of("expectedVersion", version(app))).code())
        .isEqualTo("STALE");

    app = flow.startRevision(id, 1, version(app));
    assertThat(app.get("currentRevision").asInt()).isEqualTo(2);
    assertThat(app.at("/revisions/1/fields/nameEn").asString()).isEqualTo("Test gate");
    assertThat(app.at("/revisions/0/status").asString()).isEqualTo("changes-requested");
    // The old revision is no longer the working one.
    assertThat(http.post(path(id, 1) + "/submit", Map.of("expectedVersion", version(app), "fields", fields("icon", v1))).code())
        .isEqualTo("STALE");

    app = flow.submit(id, 2, version(app), fields("icon", v2));
    app = flow.approve(id, 2, version(app));
    app = flow.approveCulturally(id, 2, version(app));
    assertThat(flow.ok(http.get("/api/applications/queues/publish")).toString()).contains(id);
    assertThat(http.get("/api/public/assets/" + id).status()).isEqualTo(404);

    app = flow.publish(id, 2, version(app));
    assertThat(app.get("publishedRevision").asInt()).isEqualTo(2);
    assertThat(app.at("/revisions/1/status").asString()).isEqualTo("published");
    assertThat(app.at("/revisions/1/publishedAt").isNull()).isFalse();

    List<String> kinds = new ArrayList<>();
    flow.ok(http.get("/api/applications/" + id + "/events")).forEach(e -> kinds.add(e.get("kind").asString()));
    assertThat(kinds)
        .containsExactly(
            "created", "saved", "submitted", "changes-requested", "revision-started",
            "artwork-replaced", "submitted", "approved", "culturally-approved", "published");
    JsonNode events = flow.ok(http.get("/api/applications/" + id + "/events"));
    assertThat(events.get(3).get("comment").asString()).isEqualTo("Make the circle smaller, please.");
    assertThat(events.get(3).at("/by/role").asString()).isEqualTo("reviewer");
    assertThat(events.get(7).get("artworkKey").asString())
        .isEqualTo("sha256:" + v2.at("/artwork/origin/source/sha256").asString());
    assertThat(events.get(9).at("/by/role").asString()).isEqualTo("publisher");

    JsonNode r1 = flow.ok(http.get("/api/applications/" + id + "/revisions/1"));
    assertThat(r1.get("status").asString()).isEqualTo("changes-requested");
    assertThat(http.get("/api/applications/" + id + "/revisions/9").status()).isEqualTo(404);

    // Publication record with the review evidence.
    Map<String, Object> record =
        jdbc.queryForMap(
            "select p.*, e.event_type from catalog_publication p join application_event e on e.id = p.approval_event_id"
                + " where p.application_id = ?",
            id);
    assertThat(record.get("revision_number")).isEqualTo(2);
    assertThat(record.get("event_type")).isEqualTo("APPROVED");
    assertThat(record.get("source_sha256")).isEqualTo(v2.at("/artwork/origin/source/sha256").asString());
    assertThat(record.get("review_note")).isEqualTo("Private approval note.");
    assertThat((String) record.get("review_scope")).contains("cultural review is recorded separately");
  }

  @Test
  void publicEndpointsShowOnlyThePublishedRevision() {
    String icon = uniqueId("pub-icon");
    String border = uniqueId("pub-border");
    String draft = uniqueId("pub-draft");
    JsonNode iconApp = flow.published(icon, "icon", flow.artwork(Workflow.icon(uniqueId("p1"), 5), "icon"));
    flow.published(border, "horizontal-border", flow.artwork(Workflow.border(uniqueId("p2")), "horizontal-border"));
    JsonNode draftApp = flow.create(draft, "icon");
    JsonNode conversion = flow.artwork(Workflow.icon(uniqueId("p3"), 5), "icon");
    flow.submit(draft, 1, version(draftApp), fields("icon", conversion));

    JsonNode entry = flow.ok(http.get("/api/public/assets/" + icon));
    assertThat(entry.get("revision").asString()).isEqualTo("r1");
    assertThat(entry.get("importPath").isNull()).isTrue();
    assertThat(entry.at("/asset/provenance/kind").asString()).isEqualTo("catalog-publication");
    assertThat(entry.at("/asset/provenance/publication").asString()).isEqualTo(icon + "/r1");
    assertThat(entry.at("/asset/review/status").asString()).isEqualTo("not-reviewed");
    assertThat(entry.at("/publication/culturalReview").asString()).isEqualTo("approved");
    assertThat(entry.has("permissionEvidence")).isFalse();
    assertThat(entry.has("history")).isFalse();
    assertThat(entry.has("revisions")).isFalse();
    assertThat(entry.toString()).doesNotContain("/api/sources", "Private approval note", "Private permission record");

    JsonNode borderEntry = flow.ok(http.get("/api/public/assets/" + border));
    assertThat(borderEntry.at("/asset/repeatUnit/width").asInt()).isEqualTo(48);
    assertThat(borderEntry.get("purpose").isNull()).isTrue();

    assertThat(http.get("/api/public/assets/" + draft).status()).isEqualTo(404);
    assertThat(http.get("/api/public/assets/" + draft).body().toString()).doesNotContain(draft + " is");
    assertThat(http.get("/api/public/assets/never-existed").status()).isEqualTo(404);

    JsonNode list = flow.ok(http.get("/api/public/assets?q=pub-&size=100"));
    assertThat(ids(list)).contains(icon, border).doesNotContain(draft);
    assertThat(ids(flow.ok(http.get("/api/public/assets?kind=horizontal-border&size=100")))).contains(border).doesNotContain(icon);
    assertThat(ids(flow.ok(http.get("/api/public/assets?q=" + icon)))).containsExactly(icon);

    // The words can come in any order. A typing mistake finds nothing, and says what was meant.
    assertThat(ids(flow.ok(http.get("/api/public/assets?q=GATE+test&size=100")))).contains(icon);
    assertThat(flow.ok(http.get("/api/public/assets?q=gate")).get("closestSearch").isNull()).isTrue();
    JsonNode mistyped = flow.ok(http.get("/api/public/assets?q=tset+gate"));
    assertThat(mistyped.get("totalItems").asInt()).isZero();
    assertThat(mistyped.get("closestSearch").asString()).isEqualTo("test gate");
    JsonNode nothing = flow.ok(http.get("/api/public/assets?q=zzzzzzz"));
    assertThat(nothing.get("closestSearch").isNull()).isTrue();

    // A newer revision in progress, and even approved, leaves the published one public.
    JsonNode app = flow.startRevision(icon, 1, version(iconApp));
    JsonNode v2 = flow.artwork(Workflow.icon(uniqueId("p4"), 3), "icon");
    app = flow.submit(icon, 2, version(app), with(fields("icon", v2), "nameEn", "Renamed gate"));
    app = flow.approve(icon, 2, version(app));
    app = flow.approveCulturally(icon, 2, version(app));
    JsonNode stillOld = flow.ok(http.get("/api/public/assets/" + icon));
    assertThat(stillOld.get("revision").asString()).isEqualTo("r1");
    assertThat(stillOld.get("nameEn").asString()).isEqualTo("Test gate");
    assertThat(ids(flow.ok(http.get("/api/public/assets?q=Renamed")))).doesNotContain(icon);

    // Replacing: r1 superseded, r2 public, both publication records kept.
    app = flow.publish(icon, 2, version(app));
    assertThat(app.at("/revisions/0/status").asString()).isEqualTo("superseded");
    assertThat(flow.ok(http.get("/api/public/assets/" + icon)).get("revision").asString()).isEqualTo("r2");
    assertThat(jdbc.queryForObject("select count(*) from catalog_publication where application_id = ?", Long.class, icon))
        .isEqualTo(2);
  }

  @Test
  void repeatedPublishIsAConflictAndNeverDuplicates() {
    String id = uniqueId("twice");
    JsonNode app = flow.create(id, "horizontal-border");
    JsonNode conversion = flow.artwork(Workflow.border(uniqueId("tw")), "horizontal-border");
    app = flow.submit(id, 1, version(app), fields("horizontal-border", conversion));
    app = flow.approve(id, 1, version(app));
    app = flow.approveCulturally(id, 1, version(app));
    long before = version(app);
    app = flow.publish(id, 1, before);

    Http.Response sameRequest = http.post(path(id, 1) + "/publish", Map.of("expectedVersion", before));
    assertThat(sameRequest.status()).isEqualTo(409);
    assertThat(sameRequest.code()).isEqualTo("STALE");
    Http.Response fresh = http.post(path(id, 1) + "/publish", Map.of("expectedVersion", version(app)));
    assertThat(fresh.status()).isEqualTo(409);
    assertThat(fresh.code()).isEqualTo("INVALID_STATE");

    assertThat(count("select count(*) from catalog_publication where application_id = ?", id)).isEqualTo(1);
    assertThat(count("select count(*) from application_event where application_id = ? and event_type = 'PUBLISHED'", id))
        .isEqualTo(1);
    assertThat(version(flow.ok(http.get("/api/applications/" + id)))).isEqualTo(version(app));
  }

  // ---------------------------------------------------------------------------
  // Lists and request handling

  @Test
  void listsArePagedOrderedAndFiltered() {
    String prefix = uniqueId("list");
    for (int i = 0; i < 3; i++) flow.create(prefix + "-" + i, i == 2 ? "horizontal-border" : "icon");

    JsonNode page0 = flow.ok(http.get("/api/applications?q=" + prefix + "&size=2&page=0"));
    assertThat(page0.get("totalItems").asInt()).isEqualTo(3);
    assertThat(page0.get("totalPages").asInt()).isEqualTo(2);
    // Most recently changed first.
    assertThat(ids(page0)).containsExactly(prefix + "-2", prefix + "-1");
    assertThat(ids(flow.ok(http.get("/api/applications?q=" + prefix + "&size=2&page=1")))).containsExactly(prefix + "-0");
    assertThat(ids(flow.ok(http.get("/api/applications?q=" + prefix + "&kind=horizontal-border")))).containsExactly(prefix + "-2");
    assertThat(ids(flow.ok(http.get("/api/applications?q=" + prefix + "&status=submitted")))).isEmpty();
    // LIKE wildcards in the search are literal.
    assertThat(ids(flow.ok(http.get("/api/applications?q=%25")))).isEmpty();

    assertThat(http.get("/api/applications?size=101").code()).isEqualTo("VALIDATION");
    assertThat(http.get("/api/applications?page=-1").code()).isEqualTo("VALIDATION");
    assertThat(http.get("/api/applications?status=HORIZONTAL").status()).isEqualTo(422);
    assertThat(http.get("/api/applications?q=" + "x".repeat(101)).status()).isEqualTo(422);
  }

  @Test
  void savingAConversionStoresExactlyItsArtwork() {
    // An equal artwork is not converted again, see ConverterUnavailableIntegrationTests.
    String id = uniqueId("same");
    var app = flow.create(id, "icon");
    var conversion = flow.artwork(Workflow.icon(id, 5), "icon");
    var saved = flow.ok(http.put(Workflow.path(id, 1),
        Map.of("expectedVersion", Workflow.version(app), "fields", Workflow.fields("icon", conversion))));
    assertThat(saved.at("/revisions/0/fields/artwork")).isEqualTo(conversion.get("artwork"));
  }

  @Test
  void aSearchThatCannotBeReadIsTheCallersMistake() {
    for (String list : List.of("/api/public/assets", "/api/applications")) {
      Http.Response control = http.get(list + "?q=a%00b");
      assertThat(control.status()).as(list).isEqualTo(422);
      assertThat(control.body().at("/fieldErrorCodes/q").asString()).isEqualTo("CONTROL_CHARACTERS");
      Http.Response notUtf8 = http.get(list + "?q=%ff");
      assertThat(notUtf8.status()).as(list).isEqualTo(400);
      assertThat(notUtf8.code()).isEqualTo("BAD_REQUEST");
    }
  }

  @Test
  void largeAnswersAreCompressedForClientsThatAcceptIt() throws Exception {
    // A list of artwork is mostly numbers: compressed, it is about six times smaller.
    for (int i = 0; i < 2; i++) {
      String id = uniqueId("compressed");
      flow.published(id, "icon", flow.artwork(Workflow.icon(id, 5), "icon"));
    }
    String path = "/api/public/assets?q=compressed";
    Http.Response plain = http.get(path);
    assertThat(plain.header("Content-Encoding")).isNull();
    Http.Response compressed = http.withHeader("Accept-Encoding", "gzip").get(path);
    assertThat(compressed.header("Content-Encoding")).isEqualTo("gzip");
    byte[] body = compressed.raw().body();
    assertThat(body.length).isLessThan(plain.raw().body().length / 2);
    try (var unzipped = new java.util.zip.GZIPInputStream(new java.io.ByteArrayInputStream(body))) {
      assertThat(unzipped.readAllBytes()).isEqualTo(plain.raw().body());
    }
  }

  @Test
  void errorsAreConsistentJson() {
    String id = uniqueId("err");
    JsonNode app = flow.create(id, "icon");

    Http.Response malformed = http.raw("POST", "/api/applications", "application/json", "{\"id\":".getBytes());
    assertThat(malformed.status()).isEqualTo(400);
    assertThat(malformed.code()).isEqualTo("BAD_REQUEST");
    assertThat(malformed.body().get("message").asString()).doesNotContain("Exception", "tools.jackson");

    assertThat(http.raw("POST", "/api/applications", "text/plain", "x".getBytes()).status()).isEqualTo(415);
    assertThat(http.raw("DELETE", "/api/applications/" + id, "application/json", new byte[0]).status()).isEqualTo(405);
    assertThat(http.get("/api/applications/" + uniqueId("missing")).code()).isEqualTo("NOT_FOUND");
    assertThat(http.get("/api/nothing-here").status()).isEqualTo(403);

    Http.Response noVersion = http.put(path(id, 1), Map.of("fields", Map.of()));
    assertThat(noVersion.status()).isEqualTo(422);
    assertThat(noVersion.body().at("/fieldErrors/expectedVersion").isMissingNode()).isFalse();
    Http.Response stale = http.put(path(id, 1), Map.of("expectedVersion", version(app) + 5, "fields", Map.of()));
    assertThat(stale.status()).isEqualTo(409);
    assertThat(stale.code()).isEqualTo("STALE");
    assertThat(http.put(path(id, 3), Map.of("expectedVersion", version(app), "fields", Map.of())).status()).isEqualTo(404);
    assertThat(http.put("/api/applications/" + id + "/revisions/one", Map.of()).status()).isEqualTo(422);

    byte[] huge = ("{\"id\":\"" + "a".repeat(3 * 1024 * 1024) + "\"}").getBytes();
    Http.Response tooLarge = http.raw("POST", "/api/applications", "application/json", huge);
    assertThat(tooLarge.status()).isEqualTo(413);
    assertThat(tooLarge.code()).isEqualTo("PAYLOAD_TOO_LARGE");
  }

  @Test
  void allowsTheLocalWebsiteOrigin() {
    var request =
        java.net.http.HttpRequest.newBuilder(java.net.URI.create("http://localhost:" + port + "/api/applications"))
            .method("OPTIONS", java.net.http.HttpRequest.BodyPublishers.noBody())
            .header("Origin", "http://localhost:3000")
            .header("Access-Control-Request-Method", "PUT")
            .header("Access-Control-Request-Headers", "content-type")
            .build();
    try {
      var response =
          java.net.http.HttpClient.newHttpClient().send(request, java.net.http.HttpResponse.BodyHandlers.discarding());
      assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).contains("http://localhost:3000");
      var other =
          java.net.http.HttpClient.newHttpClient()
              .send(
                  java.net.http.HttpRequest.newBuilder(request.uri())
                      .method("OPTIONS", java.net.http.HttpRequest.BodyPublishers.noBody())
                      .header("Origin", "http://evil.example")
                      .header("Access-Control-Request-Method", "PUT")
                      .build(),
                  java.net.http.HttpResponse.BodyHandlers.discarding());
      assertThat(other.statusCode()).isEqualTo(403);
    } catch (Exception e) {
      throw new AssertionError(e);
    }
  }

  // ---------------------------------------------------------------------------

  private void expectArtworkError(String id, long version, JsonNode artwork, String message) {
    Map<String, Object> fields = new LinkedHashMap<>();
    fields.put("artwork", artwork);
    Http.Response response = http.put(path(id, 1), Map.of("expectedVersion", version, "fields", fields));
    assertThat(response.status()).as(String.valueOf(response.body())).isEqualTo(422);
    assertThat(response.body().at("/fieldErrors/artwork").asString()).contains(message);
  }

  private long count(String sql, String id) {
    return jdbc.queryForObject(sql, Long.class, id);
  }

  private static List<String> ids(JsonNode page) {
    List<String> ids = new ArrayList<>();
    page.get("items").forEach(item -> ids.add(item.get("id").asString()));
    return ids;
  }

  private static List<String> names(JsonNode object) {
    List<String> names = new ArrayList<>();
    object.propertyNames().forEach(names::add);
    return names;
  }
}
