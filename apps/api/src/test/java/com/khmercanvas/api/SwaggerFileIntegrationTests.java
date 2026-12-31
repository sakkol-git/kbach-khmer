package com.khmercanvas.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.nio.file.Path;

/** The file that registers this app at MEAKEA describes the public catalog as it is, and nothing else. */
class SwaggerFileIntegrationTests extends IntegrationTest {

  private static final Path FILE = Path.of("meakea/swagger.json");

  @Test
  void theFileForMeakeaMatchesThePublicCatalog() {
    JsonNode api = http.get("/v3/api-docs/public-catalog").body();
    JsonNode file = json.readTree(FILE);
    assertThat(file.get("openapi").asString()).startsWith("3.0.");
    assertThat(file.at("/servers/0/url").asString()).startsWith("https://").doesNotEndWith("/");
    for (String part : new String[] {"info", "paths", "components"}) {
      assertThat(file.get(part)).as("%s: see document/20-connect-meakea.md to update the file", part)
          .isEqualTo(api.get(part));
    }
    assertThat(file.get("paths").propertyNames())
        .containsExactlyInAnyOrder("/api/public/assets", "/api/public/assets/{id}");
    assertThat(file.toString()).doesNotContain("studio", "csrfToken", "/api/sources", "/api/applications");
  }

  @Test
  void theInternalReferenceIsSeparate() {
    var internal = http.get("/v3/api-docs");
    assertThat(internal.status()).isEqualTo(200);
    assertThat(internal.body().get("paths").toString()).contains("/api/studio/", "/api/sources");
  }
}
