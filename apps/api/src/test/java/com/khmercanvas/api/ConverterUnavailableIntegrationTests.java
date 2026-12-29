package com.khmercanvas.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import java.util.Map;

/** Without Node.js the API still starts and stores files, and says clearly what is missing. */
@TestPropertySource(properties = "khmercanvas.converter.node-command=/nonexistent/node-for-test")
class ConverterUnavailableIntegrationTests extends IntegrationTest {

  @Test
  void conversionAndArtworkFailWithServiceUnavailable() {
    Http.Response uploaded = http.upload("a.svg", Workflow.icon(uniqueId("nonode"), 5));
    assertThat(uploaded.status()).isEqualTo(201);

    Http.Response converted =
        http.post("/api/sources/" + uploaded.body().get("sha256").asString() + "/conversions?kind=icon", null);
    assertThat(converted.status()).isEqualTo(503);
    assertThat(converted.code()).isEqualTo("CONVERTER_UNAVAILABLE");
    assertThat(converted.body().get("message").asString()).contains("Node.js");

    // Drafts without artwork still work.
    assertThat(http.post("/api/applications", Map.of("id", uniqueId("nonode"), "kind", "icon")).status())
        .isEqualTo(201);
  }
}
