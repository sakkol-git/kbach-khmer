package com.khmercanvas.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Real public responses, fetched over HTTP, validated and rendered by the JavaScript library
 * (packages/kbach-khmer/dist) in a separate Node.js process.
 */
class RendererCompatibilityIntegrationTests extends IntegrationTest {

  @Test
  void publishedArtworkRendersWithTheLibrary() throws Exception {
    Workflow flow = new Workflow(http);
    String tag = uniqueId("render");
    flow.published(tag + "-icon", "icon", flow.artwork(Workflow.icon(tag, 5), "icon"));
    flow.published(tag + "-border", "horizontal-border", flow.artwork(Workflow.border(tag), "horizontal-border"));
    flow.published(tag + "-pattern", "repeating-pattern", flow.artwork(Workflow.pattern(tag), "repeating-pattern"));
    flow.published(tag + "-loader", "loader", flow.artwork(Workflow.loader(tag), "loader"));

    Http.Response page = http.get("/api/public/assets?q=" + tag + "&size=10");
    assertThat(page.body().get("totalItems").asInt()).isEqualTo(4);

    Path library = Path.of("../../packages/kbach-khmer/dist/index.js").toAbsolutePath().normalize();
    Process node =
        new ProcessBuilder(List.of("node", "src/test/node/check-public-assets.mjs", library.toString()))
            .redirectError(ProcessBuilder.Redirect.INHERIT)
            .start();
    try (var stdin = node.getOutputStream()) {
      stdin.write(page.raw().body());
    }
    byte[] output = node.getInputStream().readAllBytes();
    assertThat(node.waitFor(30, TimeUnit.SECONDS)).isTrue();

    JsonNode result = json.readTree(output);
    assertThat(result.get("ok").asBoolean()).as(result.toString()).isTrue();
    assertThat(result.get("results").size()).isEqualTo(4);
    result.get("results").forEach(entry -> {
      assertThat(entry.get("provenance").asString()).isEqualTo("catalog-publication");
      assertThat(entry.get("svg").asInt()).isPositive();
    });
  }
}
