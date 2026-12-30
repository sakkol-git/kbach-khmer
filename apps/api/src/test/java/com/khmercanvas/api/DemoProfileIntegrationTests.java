package com.khmercanvas.api;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** The public demo server: Studio's test accounts behind one shared code. */
@ActiveProfiles(value = "demo", inheritProfiles = false)
@TestPropertySource(
    inheritProperties = false,
    properties = {
      "KHMERCANVAS_ALLOWED_ORIGINS=https://demo.example",
      "KHMERCANVAS_DEMO_ACCESS_CODE=" + DemoProfileIntegrationTests.CODE,
      // The test client talks plain HTTP and would not send a secure cookie back.
      "server.servlet.session.cookie.secure=false"
    })
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class DemoProfileIntegrationTests extends IntegrationTest {

  static final String CODE = "test-only-access-code-123";
  private static final String SESSION = "/api/studio/session";
  private static final String ACCESS = "/api/studio/demo/access";
  private static final String LAUNCH = "/api/studio/simulator/launch";

  @Autowired private Environment env;

  @Test
  @Order(1)
  void showsNothingPrivateWithoutTheCode() {
    var session = http.get(SESSION).body();
    assertThat(session.get("mode").asString()).isEqualTo("demo");
    assertThat(session.get("codeRequired").asBoolean()).isTrue();
    assertThat(session.get("identities")).isEmpty();
    assertThat(http.get("/api/public/assets").status()).isEqualTo(200);
    for (String path : List.of("/api/applications", "/api/studio/members", "/v3/api-docs", "/swagger-ui/index.html")) {
      assertThat(http.get(path).status()).as(path).isEqualTo(401);
    }
    assertThat(env.getProperty("server.address")).isEqualTo("0.0.0.0");
  }

  @Test
  @Order(2)
  void aKnownAccountCannotBeOpenedWithoutTheCode() {
    Http visitor = browser();
    String admin = unlocked().body().at("/identities/3/id").asString();
    var refused = visitor.post(LAUNCH, Map.of("userId", admin));
    assertThat(refused.status()).isEqualTo(401);
    assertThat(refused.code()).isEqualTo("UNAUTHENTICATED");
    assertThat(visitor.post(ACCESS, Map.of("code", CODE + "x")).status()).isEqualTo(422);
    assertThat(visitor.post(ACCESS, Map.of()).status()).isEqualTo(422);
    assertThat(visitor.post(LAUNCH, Map.of("userId", admin)).status()).isEqualTo(401);
    // The code alone, without the session's CSRF token, is refused as well.
    assertThat(http.post(ACCESS, Map.of("code", CODE)).status()).isEqualTo(403);
  }

  @Test
  @Order(3)
  void theCodeOpensEveryAccountAndSurvivesSwitching() {
    Http visitor = browser();
    var unlocked = visitor.post(ACCESS, Map.of("code", " " + CODE + " ")).body();
    assertThat(unlocked.get("codeRequired").asBoolean()).isFalse();
    assertThat(unlocked.get("identities")).hasSize(7);

    visitor = signIn(visitor, unlocked, 1);
    JsonNode review = visitor.get("/api/applications/queues/review").body();
    assertThat(review.get("items")).extracting(row -> row.get("id").asString()).contains("demo-oval-band");
    assertThat(visitor.post("/api/studio/logout", null).status()).isEqualTo(204);
    assertThat(visitor.get("/api/applications").status()).isEqualTo(401);

    var again = visitor.get(SESSION).body();
    assertThat(again.get("codeRequired").asBoolean()).isFalse();
    visitor = signIn(visitor.withHeader("X-CSRF-TOKEN", again.get("csrfToken").asString()), again, 0);
    JsonNode mine = visitor.get("/api/applications?q=demo").body().get("items");
    assertThat(mine).extracting(row -> row.get("id").asString() + " " + row.get("status").asString())
        .containsExactlyInAnyOrder(
            "demo-dot-band draft",
            "demo-oval-band submitted",
            "demo-drop changes-requested",
            "demo-step-band approved",
            "demo-square-loader submitted",
            "demo-lattice-pattern submitted");
  }

  @Test
  @Order(4)
  void noSampleClaimsACulturalReviewOrIsPublished() {
    assertThat(jdbc.queryForList(
        "SELECT DISTINCT asset_type FROM application WHERE id LIKE 'demo-%'", String.class))
        .containsExactlyInAnyOrder("ICON", "HORIZONTAL_BORDER", "REPEATING_PATTERN", "LOADER");
    assertThat(jdbc.queryForObject(
        "SELECT count(*) FROM application WHERE id LIKE 'demo-%' AND published_revision IS NOT NULL", Integer.class)).isZero();
    assertThat(jdbc.queryForObject(
        "SELECT count(*) FROM cultural_review WHERE application_id LIKE 'demo-%'", Integer.class)).isZero();
  }

  /** Any website may read the catalog, but not Studio, even through a signed-in person's browser. */
  @Test
  @Order(5)
  void otherWebsitesCannotUseASignedInPersonsStudio() {
    Http visitor = browser();
    Http signedIn = signIn(visitor, visitor.post(ACCESS, Map.of("code", CODE)).body(), 0);
    Http elsewhere = signedIn.withHeader("Origin", "https://unrelated.example");
    var catalog = elsewhere.get("/api/public/assets");
    assertThat(catalog.status()).isEqualTo(200);
    assertThat(catalog.header("Access-Control-Allow-Origin")).isEqualTo("*");
    assertThat(catalog.header("Access-Control-Allow-Credentials")).isNull();

    assertThat(signedIn.get("/api/applications").status()).isEqualTo(200);
    for (String path : List.of(SESSION, "/api/applications", "/api/applications/demo-drop")) {
      var refused = elsewhere.get(path);
      assertThat(refused.status()).as(path).isEqualTo(403);
      assertThat(refused.header("Access-Control-Allow-Origin")).as(path).isNull();
    }
    assertThat(elsewhere.post("/api/studio/logout", null).status()).isEqualTo(403);
    assertThat(signedIn.get("/api/applications").status()).isEqualTo(200);
  }

  /** Last: it uses up the attempts that every browser shares. */
  @Test
  @Order(6)
  void repeatedWrongCodesAreStoppedForEveryone() {
    Http guesser = browser();
    int status = 0;
    for (int i = 0; i < 11 && status != 429; i++) status = guesser.post(ACCESS, Map.of("code", "guess " + i)).status();
    assertThat(status).isEqualTo(429);
    var correct = browser().post(ACCESS, Map.of("code", CODE));
    assertThat(correct.status()).isEqualTo(429);
    assertThat(correct.code()).isEqualTo("TOO_MANY_ATTEMPTS");
  }

  private Http browser() {
    Http browser = http.browser();
    return browser.withHeader("X-CSRF-TOKEN", browser.get(SESSION).body().get("csrfToken").asString());
  }

  private Http.Response unlocked() {
    return browser().post(ACCESS, Map.of("code", CODE));
  }

  private static Http signIn(Http browser, JsonNode session, int account) {
    String id = session.at("/identities/" + account + "/id").asString();
    JsonNode ticket = browser.post(LAUNCH, Map.of("userId", id)).body();
    var signedIn = browser.post("/api/studio/callback", ticket);
    assertThat(signedIn.status()).isEqualTo(200);
    assertThat(signedIn.body().at("/member/id").asString()).isEqualTo(id);
    return browser.withHeader("X-CSRF-TOKEN", signedIn.body().get("csrfToken").asString());
  }
}
