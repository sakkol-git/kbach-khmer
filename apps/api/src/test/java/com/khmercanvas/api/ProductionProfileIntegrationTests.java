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
  void allowsOnlyTheConfiguredWebsites() throws IOException, InterruptedException {
    assertThat(statusFrom("https://one.example")).isEqualTo(200);
    assertThat(statusFrom("https://two.example")).isEqualTo(200);
    assertThat(statusFrom("http://localhost:3000")).isEqualTo(403);
  }

  private int statusFrom(String origin) throws IOException, InterruptedException {
    var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/public/assets"))
        .header("Origin", origin).build();
    try (var client = HttpClient.newHttpClient()) {
      return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
    }
  }
}
