package com.khmercanvas.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;

/** The profile the deployed container runs with. */
@ActiveProfiles(value = "production", inheritProfiles = false)
@TestPropertySource(
    inheritProperties = false,
    properties = "KHMERCANVAS_ALLOWED_ORIGINS=https://one.example,https://two.example")
class ProductionProfileIntegrationTests extends IntegrationTest {

  @Autowired private Environment env;

  @Test
  void servesTheCatalogWithStudioClosed() {
    assertThat(http.get("/api/public/assets").status()).isEqualTo(200);
    assertThat(http.get("/api/studio/session").body().get("mode").asString()).isEqualTo("disabled");
    assertThat(http.get("/api/applications").status()).isEqualTo(401);
    assertThat(http.get("/api/sources/abc").status()).isEqualTo(401);
    assertThat(http.get("/v3/api-docs/public-catalog").status()).isEqualTo(401);
    assertThat(env.getProperty("server.address")).isEqualTo("0.0.0.0");
    assertThat(env.getProperty("server.servlet.session.cookie.secure")).isEqualTo("true");
  }

  @Test
  void allowsOnlyTheConfiguredWebsitesBeyondTheCatalog() throws IOException, InterruptedException {
    assertThat(from("https://one.example", "GET", "/api/studio/session").statusCode()).isEqualTo(200);
    assertThat(from("https://two.example", "GET", "/api/studio/session").statusCode()).isEqualTo(200);
    assertThat(from("http://localhost:3000", "GET", "/api/studio/session").statusCode()).isEqualTo(403);
  }

  @Test
  void letsAnyWebsiteReadTheCatalogWithoutCookies() throws IOException, InterruptedException {
    for (String origin : List.of("https://one.example", "https://unrelated.example")) {
      var list = from(origin, "GET", "/api/public/assets");
      assertThat(list.statusCode()).isEqualTo(200);
      assertThat(list.headers().firstValue("Access-Control-Allow-Origin")).contains("*");
      assertThat(list.headers().firstValue("Access-Control-Allow-Credentials")).isEmpty();
      // A missing asset is readable too, so a page can tell "not published" from "refused".
      var missing = from(origin, "GET", "/api/public/assets/not-published");
      assertThat(missing.statusCode()).isEqualTo(404);
      assertThat(missing.headers().firstValue("Access-Control-Allow-Origin")).contains("*");
    }
    for (String method : List.of("POST", "PUT", "DELETE")) {
      assertThat(from("https://unrelated.example", method, "/api/public/assets").statusCode()).isEqualTo(403);
    }
  }

  @Test
  void uptimeChecksCanAskForHeadersOnly() {
    assertThat(head("/api/public/assets")).isEqualTo(200);
    assertThat(head("/api/public/assets/not-published")).isEqualTo(404);
    // Everything else stays closed.
    for (String path : List.of("/api/applications", "/api/sources/abc", "/api/studio/members")) {
      assertThat(head(path)).as(path).isEqualTo(401);
    }
  }

  @Test
  void answersInJsonWhateverTheCallerPrefers() {
    for (String accept : List.of("application/xml", "image/svg+xml", "text/html", "nonsense")) {
      var caller = http.withHeader("Accept", accept);
      var list = caller.get("/api/public/assets");
      assertThat(list.status()).as(accept).isEqualTo(200);
      assertThat(list.header("Content-Type")).isEqualTo("application/json");
      var missing = caller.get("/api/public/assets/not-published");
      assertThat(missing.status()).as(accept).isEqualTo(404);
      assertThat(missing.code()).isEqualTo("NOT_FOUND");
    }
  }

  private int head(String path) {
    return http.raw("HEAD", path, "application/json", new byte[0]).status();
  }

  private HttpResponse<Void> from(String origin, String method, String path) throws IOException, InterruptedException {
    var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
        .method(method, HttpRequest.BodyPublishers.noBody())
        .header("Origin", origin).build();
    try (var client = HttpClient.newHttpClient()) {
      return client.send(request, HttpResponse.BodyHandlers.discarding());
    }
  }
}
