package com.khmercanvas.api;

import static com.khmercanvas.api.support.Workflow.fields;
import static com.khmercanvas.api.support.Workflow.path;
import static com.khmercanvas.api.support.Workflow.version;
import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Exercises the browser session, simulator exchange, role checks and workflow over real HTTP. */
@TestPropertySource(inheritProperties = false, properties = "khmercanvas.studio.mode=simulator")
class StudioIntegrationTests extends IntegrationTest {

  private static final String SESSION = "/api/studio/session";
  private static final String LAUNCH = "/api/studio/simulator/launch";
  private static final String CALLBACK = "/api/studio/callback";
  private static final String MEMBERS = "/api/studio/members";
  private static final String APPLICATIONS = "/api/applications";
  private static final String REVIEW = APPLICATIONS + "/queues/review";
  private static final String CULTURE = APPLICATIONS + "/queues/cultural-review";
  private static final String PUBLISH = APPLICATIONS + "/queues/publish";
  private static final String CSRF = "X-CSRF-TOKEN";

  private String designer;
  private String reviewer;
  private String publisher;
  private String admin;
  private String unassigned;
  private String secondDesigner;
  private String culturalReviewer;

  @BeforeEach
  void simulatorIdentities() {
    var session = http.get(SESSION);
    assertThat(session.status()).isEqualTo(200);
    assertThat(session.body().get("mode").asString()).isEqualTo("simulator");
    JsonNode identities = session.body().get("identities");
    designer = identities.at("/0/id").asString();
    reviewer = identities.at("/1/id").asString();
    publisher = identities.at("/2/id").asString();
    admin = identities.at("/3/id").asString();
    unassigned = identities.at("/4/id").asString();
    secondDesigner = identities.at("/5/id").asString();
    culturalReviewer = identities.at("/6/id").asString();
  }

  @Test
  void publicCatalogIsAnonymousAndClaimedIdentityHeadersNeverGrantAccess() {
    var visitor = http.withHeader("X-Meakea-Verified", "true")
        .withHeader("X-Meakea-Client-Role", "CLIENT")
        .withHeader("X-Meakea-User-Id", admin);
    assertThat(visitor.get("/api/public/assets").status()).isEqualTo(200);
    for (String path : List.of(APPLICATIONS, REVIEW, CULTURE, PUBLISH, MEMBERS, "/api/sources/" + "a".repeat(64))) {
      assertThat(visitor.get(path).status()).as(path).isEqualTo(401);
    }
    var docs = http.get("/v3/api-docs");
    assertThat(docs.status()).isEqualTo(200);
    assertThat(docs.body().get("openapi").asString()).startsWith("3.");
    assertThat(docs.body().get("paths").size()).isPositive();
    assertThat(docs.body().at("/servers/0/url").asString()).isNotBlank();
    assertThat(docs.body().at("/paths/~1api~1applications/post/security/0").toString())
        .contains("studioSession", "csrf");
    var catalog = http.get("/v3/api-docs/public-catalog");
    assertThat(catalog.status()).isEqualTo(200);
    assertThat(catalog.body().get("paths").size()).isEqualTo(2);
    assertThat(catalog.body().toString()).contains("/api/public/assets")
        .doesNotContain("studioSession", "csrfToken", "/api/studio/", "/api/sources", "studio_member");
  }

  @Test
  void localStudioCanSendCredentialedRequestsFromTheAllowedOriginOnly() throws Exception {
    String studio = "http://localhost:3000";
    var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + CALLBACK))
        .method("OPTIONS", HttpRequest.BodyPublishers.noBody())
        .header("Origin", studio)
        .header("Access-Control-Request-Method", "POST")
        .header("Access-Control-Request-Headers", "content-type,x-csrf-token")
        .build();
    try (var client = HttpClient.newHttpClient()) {
      var allowed = client.send(request, HttpResponse.BodyHandlers.discarding());
      assertThat(allowed.headers().firstValue("Access-Control-Allow-Origin")).contains(studio);
      assertThat(allowed.headers().firstValue("Access-Control-Allow-Credentials")).contains("true");
      var rejected = HttpRequest.newBuilder(request, (name, value) -> true)
          .setHeader("Origin", "https://unrelated.example").build();
      assertThat(client.send(rejected, HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(403);
    }
    var session = http.get(SESSION);
    String cookie = session.header("Set-Cookie");
    assertThat(cookie != null && cookie.contains("HttpOnly") && cookie.contains("SameSite=Strict")).isTrue();
  }

  @Test
  void onlyTheInitiatingBrowserCanUseATicketAndOnlyOnce() {
    Http first = newSession();
    Http second = newSession();
    assertThat(second.post(CALLBACK, launch(first, designer)).status()).isEqualTo(401);
    JsonNode wrongApp = launch(first, designer);
    assertThat(first.post(CALLBACK, Map.of("code", wrongApp.get("code"), "appId", "another-app")).status())
        .isEqualTo(401);
    assertThat(first.get(APPLICATIONS).status()).isEqualTo(401);

    JsonNode ticket = launch(first, designer);
    var signedIn = first.post(CALLBACK, ticket);
    assertThat(signedIn.status()).isEqualTo(200);
    assertThat(signedIn.body().at("/member/id").asString()).isEqualTo(designer);
    assertThat(signedIn.body().toString()).doesNotContain(ticket.get("code").asString());
    // The cookie jar now holds the signed-in session. The pre-login CSRF token is obsolete.
    assertThat(first.post("/api/studio/logout", null).status()).isEqualTo(403);
    assertThat(first.get(APPLICATIONS).status()).isEqualTo(200);
    Http signedInBrowser = first.withHeader(CSRF, signedIn.body().get("csrfToken").asString());
    assertThat(signedInBrowser.post(LAUNCH, Map.of("userId", admin)).status()).isEqualTo(409);
    assertThat(signedInBrowser.get(MEMBERS).status()).isEqualTo(403);
    assertThat(second.post(CALLBACK, ticket).status()).isEqualTo(401);
    assertThat(second.get(APPLICATIONS).status()).isEqualTo(401);
  }

  @Test
  void unaffiliatedClientAndRequestsWithoutCsrfCannotChangeState() {
    Http outsider = newSession();
    assertThat(outsider.post(CALLBACK, launch(outsider, unassigned)).status()).isEqualTo(403);
    assertThat(outsider.get(APPLICATIONS).status()).isEqualTo(401);
    assertThat(http.browser().post(LAUNCH, Map.of("userId", designer)).status()).isEqualTo(403);

    Http member = login(designer);
    String id = uniqueId("csrf");
    var blocked = member.withHeader(CSRF, "invalid").post(APPLICATIONS, Map.of("id", id, "kind", "icon"));
    assertThat(blocked.status()).isEqualTo(403);
    assertThat(member.get(APPLICATIONS + "/" + id).status()).isEqualTo(404);
    assertThat(member.post("/api/studio/logout", null).status()).isEqualTo(204);
    assertThat(member.get(APPLICATIONS).status()).isEqualTo(401);
    assertThat(member.get("/api/public/assets").status()).isEqualTo(200);
  }

  @Test
  void memberAdministrationRequiresAdminAndRevocationAppliesToAnExistingSession() {
    Http manager = login(admin);
    Http artist = login(designer);
    Http approver = login(reviewer);
    Http idleApprover = login(reviewer);
    assertThat(manager.get(MEMBERS).status()).isEqualTo(200);
    assertThat(manager.get(REVIEW).status()).isEqualTo(403);
    assertThat(artist.get(MEMBERS).status()).isEqualTo(403);
    assertThat(artist.put(MEMBERS + "/" + designer, membership("Artist", true, "ADMIN")).status()).isEqualTo(403);
    assertThat(manager.put(MEMBERS + "/" + admin, membership("Admin", false, "ADMIN")).status()).isEqualTo(403);

    UUID memberId = UUID.randomUUID();
    String invite = MEMBERS + "/" + memberId;
    assertThat(manager.put(invite, membership("New artist", true)).status()).isIn(400, 422);
    var added = manager.put(invite, membership("New artist", true, "DESIGNER"));
    assertThat(added.status()).isIn(200, 201);
    assertThat(added.body().get("displayName").asString()).isEqualTo("New artist");
    assertThat(added.body().at("/roles/0").asString()).isEqualTo("DESIGNER");
    assertThat(jdbc.queryForObject("select changed_by from studio_member_change where member_id = ?",
        UUID.class, memberId)).isEqualTo(UUID.fromString(admin));

    String name = approver.get(SESSION).body().at("/member/displayName").asString();
    try {
      setMembership(manager, reviewer, membership(name, false, "REVIEWER"));
      assertThat(approver.get(REVIEW).status()).isIn(401, 403);
      Http fresh = newSession();
      assertThat(fresh.post(CALLBACK, launch(fresh, reviewer)).status()).isEqualTo(403);
      assertThat(artist.get(APPLICATIONS).status()).isEqualTo(200);
    } finally {
      setMembership(manager, reviewer, membership(name, true, "REVIEWER"));
    }
    // Even a session that made no requests while disabled must reauthenticate.
    assertThat(idleApprover.get(REVIEW).status()).isIn(401, 403);
    assertThat(login(reviewer).get(REVIEW).status()).isEqualTo(200);
    assertThat(jdbc.queryForList("""
        select active from studio_member_change
        where member_id = ? and changed_by = ? order by version desc limit 2
        """, Boolean.class, UUID.fromString(reviewer), UUID.fromString(admin))).containsExactly(true, false);
  }

  @Test
  void savingAMemberWithoutAChangeKeepsThemSignedIn() {
    Http manager = login(admin);
    Http artist = login(designer);
    var member = artist.get(SESSION).body().get("member");
    String history = "select count(*) from studio_member_change where member_id = ?";
    Integer before = jdbc.queryForObject(history, Integer.class, UUID.fromString(designer));

    var same = manager.put(MEMBERS + "/" + designer,
        membership(member.get("displayName").asString(), true, "DESIGNER"));
    assertThat(same.status()).isEqualTo(200);
    assertThat(same.body()).isEqualTo(member);
    assertThat(artist.get(APPLICATIONS).status()).isEqualTo(200);
    assertThat(jdbc.queryForObject(history, Integer.class, UUID.fromString(designer))).isEqualTo(before);
  }

  @Test
  void designersCannotReadOrLinkAnotherDesignersDraftOrSource() {
    Http artist = login(designer);
    Http other = login(secondDesigner);
    Workflow owner = new Workflow(artist);
    byte[] file = Workflow.icon(uniqueId("private"), 5);
    JsonNode artwork = owner.artwork(file, "icon");
    String source = sourcePath(artwork);
    String id = uniqueId("private");
    var app = owner.create(id, "icon");
    var body = Map.of("expectedVersion", version(app), "fields", fields("icon", artwork));
    assertThat(other.get(APPLICATIONS + "?q=" + id).body().get("totalItems").asInt()).isZero();
    for (String endpoint : List.of(APPLICATIONS + "/" + id, APPLICATIONS + "/" + id + "/events",
        path(id, 1), source, source + "/info")) {
      assertThat(other.get(endpoint).status()).as(endpoint).isEqualTo(404);
    }
    assertThat(other.post(source + "/conversions?kind=icon", null).status()).isEqualTo(404);
    assertThat(other.put(path(id, 1), body).status()).isEqualTo(403);
    String otherId = uniqueId("foreign-source");
    var otherDraft = new Workflow(other).create(otherId, "icon");
    assertThat(other.put(path(otherId, 1),
        Map.of("expectedVersion", version(otherDraft), "fields", fields("icon", artwork))).status()).isEqualTo(403);

    // Identical bytes grant the second uploader access to their own copy of the metadata.
    assertThat(other.upload("second.svg", file).status()).isEqualTo(201);
    assertThat(other.upload("second.svg", file).status()).isEqualTo(200);
    assertThat(other.get(source + "/info").body().get("fileName").asString()).isEqualTo("second.svg");
    assertThat(artist.get(source + "/info").body().get("fileName").asString()).isEqualTo("art.svg");
    assertThat(other.get(APPLICATIONS + "/" + id).status()).isEqualTo(404);
  }

  @Test
  void membersWithBothRolesCannotReviewTheirOwnWork() {
    Http manager = login(admin);
    Http artist = login(secondDesigner);
    String name = artist.get(SESSION).body().at("/member/displayName").asString();
    try {
      setMembership(manager, secondDesigner, membership(name, true, "DESIGNER", "REVIEWER", "CULTURAL_REVIEWER"));
      Http dual = login(secondDesigner);
      Workflow flow = new Workflow(dual);
      String id = uniqueId("self-review");
      var draft = flow.create(id, "icon");
      JsonNode artwork = flow.artwork(Workflow.icon(id, 5), "icon");
      var submitted = flow.submit(id, 1, version(draft), fields("icon", artwork));
      var decision = Map.of("expectedVersion", version(submitted));
      assertThat(dual.get(REVIEW).body().toString()).doesNotContain(id);
      assertThat(dual.post(path(id, 1) + "/approve", decision).status()).isEqualTo(403);
      assertThat(dual.post(path(id, 1) + "/request-changes",
          Map.of("expectedVersion", version(submitted), "reason", "Try a different color.")).status()).isEqualTo(403);

      var approved = new Workflow(login(reviewer)).approve(id, 1, version(submitted));
      assertThat(dual.get(CULTURE).body().toString()).doesNotContain(id);
      assertThat(dual.post(path(id, 1) + "/cultural-review", Workflow.culturalDecision(version(approved))).status())
          .isEqualTo(403);
    } finally {
      setMembership(manager, secondDesigner, membership(name, true, "DESIGNER"));
    }
  }

  @Test
  void separateMembersReviseReviewAndPublishOnlyTheApprovedIcon() {
    Http artist = login(designer);
    Http critic = login(reviewer);
    Http editor = login(publisher);
    Workflow design = new Workflow(artist);
    Workflow review = new Workflow(critic);
    String id = uniqueId("studio");
    String publicPath = "/api/public/assets/" + id;
    var draft = design.create(id, "icon");
    assertThat(draft.get("createdBy").asString()).isEqualTo(designer);
    assertThat(critic.get(path(id, 1)).status()).isEqualTo(404);
    assertThat(artist.get(REVIEW).status()).isEqualTo(403);
    assertThat(critic.get(PUBLISH).status()).isEqualTo(403);

    JsonNode first = design.artwork(Workflow.icon(id, 5), "icon");
    assertThat(critic.get(sourcePath(first)).status()).isEqualTo(404);
    var submitted = design.submit(id, 1, version(draft), fields("icon", first));
    assertThat(critic.get(sourcePath(first)).status()).isEqualTo(200);
    assertThat(critic.post(sourcePath(first) + "/conversions?kind=icon", null).status()).isEqualTo(404);
    assertThat(editor.get(sourcePath(first)).status()).isEqualTo(404);
    assertThat(review.ok(critic.get(REVIEW)).toString()).contains(id);
    assertThat(artist.post(path(id, 1) + "/approve", Map.of("expectedVersion", version(submitted))).status())
        .isEqualTo(403);

    var returned = review.requestChanges(id, 1, version(submitted));
    assertThat(critic.get(sourcePath(first)).status()).isEqualTo(404);
    assertThat(critic.get(APPLICATIONS + "/" + id + "/events").status()).isEqualTo(404);
    var next = design.startRevision(id, 1, version(returned));
    JsonNode revised = design.artwork(Workflow.icon(id, 4), "icon");
    var resubmitted = design.submit(id, 2, version(next), fields("icon", revised));
    var approved = review.approve(id, 2, version(resubmitted));
    var publish = Map.of("expectedVersion", version(approved));
    assertThat(critic.get(sourcePath(revised)).status()).isEqualTo(404);
    assertThat(critic.get(APPLICATIONS + "/" + id).status()).isEqualTo(404);
    assertThat(http.get(publicPath).status()).isEqualTo(404);
    assertThat(critic.post(path(id, 2) + "/publish", publish).status()).isEqualTo(403);

    // Only a cultural reviewer can unlock publication, and only while the decision is open.
    var early = editor.post(path(id, 2) + "/publish", publish);
    assertThat(early.status()).isEqualTo(409);
    assertThat(early.body().get("message").asString()).contains("no recorded cultural approval");
    Http elder = login(culturalReviewer);
    assertThat(elder.get(REVIEW).status()).isEqualTo(403);
    assertThat(critic.get(CULTURE).status()).isEqualTo(403);
    for (Http other : List.of(artist, critic, editor)) {
      assertThat(other.post(path(id, 2) + "/cultural-review", Workflow.culturalDecision(version(approved))).status())
          .isEqualTo(403);
    }
    assertThat(design.ok(elder.get(CULTURE)).toString()).contains(id);
    assertThat(elder.get(sourcePath(revised)).status()).isEqualTo(200);
    var cleared = new Workflow(elder).approveCulturally(id, 2, version(approved));
    assertThat(elder.get(APPLICATIONS + "/" + id).status()).isEqualTo(404);
    assertThat(elder.get(sourcePath(revised)).status()).isEqualTo(404);
    publish = Map.of("expectedVersion", version(cleared));
    assertThat(elder.post(path(id, 2) + "/publish", publish).status()).isEqualTo(403);
    assertThat(editor.get(sourcePath(revised)).status()).isEqualTo(200);
    assertThat(editor.post(path(id, 1) + "/publish", publish).status()).isEqualTo(409);
    var released = new Workflow(editor).publish(id, 2, version(cleared));
    assertThat(released.get("updatedBy").asString()).isEqualTo(publisher);

    var entry = design.ok(http.get(publicPath));
    assertThat(entry.get("revision").asString()).isEqualTo("r2");
    assertThat(entry.toString()).doesNotContain(designer, reviewer, culturalReviewer, publisher, "/api/sources", "Private approval note");
    assertThat(http.get(sourcePath(revised)).status()).isEqualTo(401);
    var events = design.ok(artist.get(APPLICATIONS + "/" + id + "/events"));
    for (var event : events) {
      String actor = switch (event.at("/by/role").asString()) {
        case "designer" -> designer;
        case "reviewer" -> reviewer;
        case "cultural-reviewer" -> culturalReviewer;
        case "publisher" -> publisher;
        default -> throw new AssertionError(event);
      };
      assertThat(event.at("/by/name").asString()).isEqualTo(actor);
    }
    assertThat(events.toString()).contains("changes-requested", "approved", "published");
  }

  @Test
  void whoeverActsSecondIsToldThatTheRecordChanged() {
    Http artist = login(designer);
    Http critic = login(reviewer);
    Http elder = login(culturalReviewer);
    Http editor = login(publisher);
    Workflow design = new Workflow(artist);
    String id = uniqueId("second");
    JsonNode artwork = design.artwork(Workflow.icon(id, 5), "icon");
    var draft = design.create(id, "icon");
    // Nobody but the owner learns anything about a draft.
    assertThat(critic.post(path(id, 1) + "/approve", Map.of("expectedVersion", version(draft))).status()).isEqualTo(403);
    var submitted = design.submit(id, 1, version(draft), fields("icon", artwork));
    assertThat(elder.post(path(id, 1) + "/cultural-review", Workflow.culturalDecision(version(submitted))).status())
        .isEqualTo(403);

    // The same request again stands for a second person, or a second tab, with the same page open.
    var approval = Map.of("expectedVersion", version(submitted), "note", "Fine.");
    var approved = design.ok(critic.post(path(id, 1) + "/approve", approval));
    assertChanged(critic.post(path(id, 1) + "/approve", approval));
    assertChanged(critic.post(path(id, 1) + "/request-changes",
        Map.of("expectedVersion", version(submitted), "reason", "Make the circle smaller.")));

    var decision = Workflow.culturalDecision(version(approved));
    var cleared = design.ok(elder.post(path(id, 1) + "/cultural-review", decision));
    assertChanged(elder.post(path(id, 1) + "/cultural-review", decision));

    var publication = Map.of("expectedVersion", version(cleared));
    var published = design.ok(editor.post(path(id, 1) + "/publish", publication));
    design.startRevision(id, 1, version(published));
    assertChanged(editor.post(path(id, 1) + "/publish", publication));
    // Not even its publisher learns anything about the new draft.
    assertThat(editor.post(path(id, 2) + "/publish", publication).status()).isEqualTo(403);
  }

  /** The answer says to reload, and nothing about a record that this member can no longer open. */
  private static void assertChanged(Http.Response response) {
    assertThat(response.status()).as(String.valueOf(response.body())).isEqualTo(409);
    assertThat(response.code()).isEqualTo("STALE");
    assertThat(response.body().get("message").asString()).doesNotContain("version", "revision");
  }

  private Http newSession() {
    Http browser = http.browser();
    return browser.withHeader(CSRF, browser.get(SESSION).body().get("csrfToken").asString());
  }

  private JsonNode launch(Http browser, String id) {
    var launch = browser.post(LAUNCH, Map.of("userId", id));
    assertThat(launch.status()).as(String.valueOf(launch.body())).isEqualTo(200);
    assertThat(launch.body().get("code").asString()).isNotBlank();
    assertThat(launch.body().get("appId").asString()).isNotBlank();
    return launch.body();
  }

  private Http login(String id) {
    Http browser = newSession();
    var response = browser.post(CALLBACK, launch(browser, id));
    assertThat(response.status()).as(String.valueOf(response.body())).isEqualTo(200);
    assertThat(response.body().at("/member/id").asString()).isEqualTo(id);
    return browser.withHeader(CSRF, response.body().get("csrfToken").asString());
  }

  private static String sourcePath(JsonNode conversion) {
    return "/api/sources/" + conversion.at("/artwork/origin/source/sha256").asString();
  }

  private static Map<String, Object> membership(String name, boolean active, String... roles) {
    return Map.of("displayName", name, "roles", List.of(roles), "active", active);
  }

  private static void setMembership(Http manager, String id, Map<String, Object> member) {
    var response = manager.put(MEMBERS + "/" + id, member);
    assertThat(response.status()).as(String.valueOf(response.body())).isEqualTo(200);
  }
}
