package com.khmercanvas.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

class SourceIntegrationTests extends IntegrationTest {

  @Test
  void storesBytesUnderTheServerComputedChecksum() throws Exception {
    byte[] svg = Workflow.icon(uniqueId("sha"), 5);
    String expected = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(svg));

    Http.Response first = http.upload("../../etc/Gate Ⅰ<x>.svg", svg);
    assertThat(first.status()).isEqualTo(201);
    assertThat(first.body().get("sha256").asString()).isEqualTo(expected);
    assertThat(first.body().get("byteLength").asInt()).isEqualTo(svg.length);
    assertThat(first.body().get("mediaType").asString()).isEqualTo("image/svg+xml");
    assertThat(first.body().get("fileName").asString()).isEqualTo("Gate Ⅰ_x_.svg");
    assertThat(first.body().get("created").asBoolean()).isTrue();

    Http.Response again = http.upload("renamed.svg", svg);
    assertThat(again.status()).isEqualTo(200);
    assertThat(again.body().get("created").asBoolean()).isFalse();
    assertThat(again.body().get("fileName").asString()).isEqualTo("Gate Ⅰ_x_.svg");
    assertThat(jdbc.queryForObject("select count(*) from source_file where sha256 = ?", Long.class, expected))
        .isEqualTo(1);

    Http.Response download = http.get("/api/sources/" + expected);
    assertThat(download.status()).isEqualTo(200);
    assertThat(download.raw().body()).isEqualTo(svg);
    assertThat(download.header("Content-Type")).isEqualTo("application/octet-stream");
    assertThat(download.header("Content-Disposition")).startsWith("attachment;");
    assertThat(download.header("X-Content-Type-Options")).isEqualTo("nosniff");
  }

  @Test
  void concurrentIdenticalUploadsStoreOneFile() throws Exception {
    byte[] svg = Workflow.icon(uniqueId("race"), 5);
    List<Callable<Integer>> uploads = new ArrayList<>();
    for (int i = 0; i < 8; i++) uploads.add(() -> http.upload("race.svg", svg).status());
    List<Integer> statuses = new ArrayList<>();
    try (var pool = Executors.newFixedThreadPool(8)) {
      for (Future<Integer> f : pool.invokeAll(uploads)) statuses.add(f.get());
    }
    assertThat(statuses).containsOnly(200, 201);
    assertThat(statuses.stream().filter(s -> s == 201)).hasSize(1);
  }

  @Test
  void refusesOversizedEmptyAndNonTextFiles() {
    byte[] big = new byte[262_145];
    java.util.Arrays.fill(big, (byte) ' ');
    big[0] = '<';
    Http.Response tooLarge = http.upload("big.svg", big);
    assertThat(tooLarge.status()).isEqualTo(413);
    assertThat(tooLarge.code()).isEqualTo("PAYLOAD_TOO_LARGE");

    // Exactly the limit is accepted as an upload (the importer decides whether it converts).
    byte[] limit = new byte[262_144];
    java.util.Arrays.fill(limit, (byte) ' ');
    byte[] head = ("<svg data-test=\"" + uniqueId("limit") + "\"/>").getBytes(StandardCharsets.UTF_8);
    System.arraycopy(head, 0, limit, 0, head.length);
    assertThat(http.upload("limit.svg", limit).status()).isEqualTo(201);

    assertThat(http.upload("empty.svg", new byte[0]).status()).isEqualTo(422);
    Http.Response binary = http.upload("x.svg", new byte[] {(byte) 0xff, (byte) 0xfe, 0, 1});
    assertThat(binary.status()).isEqualTo(422);
    assertThat(binary.body().path("fieldErrors").has("file")).isTrue();
    assertThat(http.get("/api/sources/" + "0".repeat(64)).status()).isEqualTo(404);
    assertThat(http.get("/api/sources/not-a-sha").status()).isEqualTo(404);
  }

  @Test
  void convertsSupportedFilesAndReportsUnsupportedOnes() {
    Workflow flow = new Workflow(http);
    JsonNode icon = flow.artwork(Workflow.icon(uniqueId("ok"), 5), "icon");
    assertThat(icon.get("color").asString()).isEqualTo("#5a3a1b");
    JsonNode source = icon.at("/artwork/origin/source");
    assertThat(source.get("converter").asString()).isEqualTo("kbach-khmer-svg-import/1");
    assertThat(source.get("viewBox").asString()).isEqualTo("0 0 24 24");
    assertThat(icon.at("/artwork/drawing/shapes").size()).isEqualTo(3);

    assertThat(issueCodes(convert("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path d=\"M0 0 Q 5 5 10 0 Z\"/></svg>", "icon")))
        .contains("CURVE");
    assertThat(issueCodes(convert("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><script>alert(1)</script><rect width=\"4\" height=\"4\"/></svg>", "icon")))
        .contains("SCRIPT");
    JsonNode entity =
        convert("<?xml version=\"1.0\"?><!DOCTYPE svg [<!ENTITY x \"y\">]><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><rect width=\"4\" height=\"4\"/></svg>", "icon");
    assertThat(entity.get("ok").asBoolean()).isFalse();
    assertThat(convert(new String(Workflow.border(uniqueId("wide"))), "icon").get("ok").asBoolean())
        .as("a 48×16 border is not a square icon")
        .isFalse();
  }

  private JsonNode convert(String svg, String kind) {
    String withTag = svg.replace("<svg ", "<svg data-test=\"" + uniqueId("t") + "\" ");
    Http.Response uploaded = http.upload("t.svg", withTag.getBytes(StandardCharsets.UTF_8));
    assertThat(uploaded.status()).isIn(200, 201);
    Http.Response converted =
        http.post("/api/sources/" + uploaded.body().get("sha256").asString() + "/conversions?kind=" + kind, null);
    assertThat(converted.status()).isEqualTo(200);
    return converted.body();
  }

  private static List<String> issueCodes(JsonNode conversion) {
    assertThat(conversion.get("ok").asBoolean()).isFalse();
    List<String> codes = new ArrayList<>();
    conversion.get("issues").forEach(issue -> codes.add(issue.get("code").asString()));
    return codes;
  }
}
