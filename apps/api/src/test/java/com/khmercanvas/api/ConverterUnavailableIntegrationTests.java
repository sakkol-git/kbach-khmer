package com.khmercanvas.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.source.converter.SvgConverter;
import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import java.util.HashMap;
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

  @Test
  void textCanBeSavedWhileTheArtworkStaysTheSame() {
    String id = uniqueId("nonode");
    String sha256 = http.upload("a.svg", Workflow.icon(id, 5)).body().get("sha256").asString();
    var created = http.post("/api/applications", Map.of("id", id, "kind", "icon")).body();
    // Artwork that an earlier save verified, while Node.js still worked.
    String artwork =
        """
        {"kind": "icon",
         "drawing": {"width": 24, "height": 24, "shapes": [{"type": "circle", "cx": 12, "cy": 15.5, "r": 5}]},
         "origin": {"type": "svg-import", "source": {"fileName": "a.svg", "sha256": "%s", "converter": "%s"}}}
        """.formatted(sha256, SvgConverter.SUPPORTED_CONVERTER);
    jdbc.update(
        "UPDATE application_revision SET artwork = ?::jsonb, source_sha256 = ? WHERE application_id = ?",
        artwork, sha256, id);

    var stored = http.get(Workflow.path(id, 1)).body().get("fields");
    Map<String, Object> fields = new HashMap<>(json.convertValue(stored, Map.class));
    fields.put("nameEn", "Corrected name");
    Http.Response saved = save(id, Workflow.version(created), fields);
    assertThat(saved.status()).as(String.valueOf(saved.body())).isEqualTo(200);
    var after = saved.body().at("/revisions/0/fields");
    assertThat(after.get("nameEn").asString()).isEqualTo("Corrected name");
    assertThat(after.get("artwork")).isEqualTo(stored.get("artwork"));

    // Any other artwork, and every submission, is still checked against the source file.
    long version = Workflow.version(saved.body());
    assertThat(http.post(Workflow.path(id, 1) + "/submit", Map.of("expectedVersion", version, "fields", fields)).code())
        .isEqualTo("CONVERTER_UNAVAILABLE");
    fields.put("artwork", json.readTree(artwork.replace("15.5", "15")));
    assertThat(save(id, version, fields).code()).isEqualTo("CONVERTER_UNAVAILABLE");
  }

  private Http.Response save(String id, long version, Map<String, Object> fields) {
    return http.put(Workflow.path(id, 1), Map.of("expectedVersion", version, "fields", fields));
  }
}
