package com.khmercanvas.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Consumer;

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
    assertThat(source.get("converter").asString()).isEqualTo("kbach-khmer-svg-import/4");
    assertThat(source.get("viewBox").asString()).isEqualTo("0 0 24 24");
    assertThat(icon.at("/artwork/drawing/shapes").size()).isEqualTo(3);

    assertThat(issueCodes(convert("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><path d=\"M2 2H14V14H2ZM10 10V22H22V10Z\"/></svg>", "icon")))
        .contains("COMPOUND_PATH");
    assertThat(issueCodes(convert("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><script>alert(1)</script><rect width=\"4\" height=\"4\"/></svg>", "icon")))
        .contains("SCRIPT");
    JsonNode entity =
        convert("<?xml version=\"1.0\"?><!DOCTYPE svg [<!ENTITY x \"y\">]><svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\"><rect width=\"4\" height=\"4\"/></svg>", "icon");
    assertThat(entity.get("ok").asBoolean()).isFalse();
    assertThat(convert(new String(Workflow.border(uniqueId("wide"))), "icon").get("ok").asBoolean())
        .as("a 48×16 border is not a square icon")
        .isFalse();
  }

  @Test
  void curvesAndHolesSurviveSavingReviewAndPublication() {
    Workflow flow = new Workflow(http);
    String id = uniqueId("curved");
    JsonNode conversion = flow.artwork(curved(id), "icon");
    JsonNode outline = conversion.at("/artwork/drawing/shapes/0");
    assertThat(outline.get("type").asString()).isEqualTo("outline");
    assertThat(outline.at("/contours/0/hole").asBoolean()).isFalse();
    assertThat(outline.at("/contours/1/hole").asBoolean()).isTrue();
    assertThat(outline.at("/contours/0/segments/0/0").asString()).isEqualTo("C");

    flow.published(id, "icon", conversion);
    JsonNode asset = http.get("/api/public/assets/" + id).body();
    assertThat(asset.at("/asset/shapes/0")).as(asset.toString()).isEqualTo(outline);
    assertThat(asset.at("/asset/provenance/note").asString()).contains("kbach-khmer-svg-import/4");
  }

  @Test
  void aLoaderKeepsItsMovementFromUploadToPublication() {
    Workflow flow = new Workflow(http);
    String id = uniqueId("loader");
    JsonNode conversion = flow.artwork(Workflow.loader(id), "loader");
    JsonNode movement = conversion.at("/artwork/movement");
    assertThat(movement.at("/duration/default").asInt()).isEqualTo(1600);
    assertThat(movement.at("/parts/1/shapes").asInt()).isEqualTo(2);

    flow.published(id, "loader", conversion);
    JsonNode published = http.get("/api/public/assets/" + id).body();
    assertThat(published.get("kind").asString()).isEqualTo("loader");
    assertThat(published.get("purpose").isNull()).isTrue();
    JsonNode asset = published.get("asset");
    assertThat(asset.at("/area/width").asInt()).isEqualTo(64);
    assertThat(asset.at("/parts/0/shapes").size()).isEqualTo(1);
    assertThat(asset.at("/parts/1/shapes").size()).isEqualTo(2);
    assertThat(asset.at("/parts/1/shapes/1")).isEqualTo(conversion.at("/artwork/drawing/shapes/2"));
    assertThat(asset.at("/parts/1/motions")).isEqualTo(movement.at("/parts/1/motions"));
    assertThat(asset.get("duration")).isEqualTo(movement.get("duration"));
    assertThat(asset.at("/size/default").asInt()).as("64 px high").isEqualTo(256);
    JsonNode listed = flow.ok(http.get("/api/public/assets?kind=loader&q=" + id));
    assertThat(listed.get("totalItems").asInt()).isEqualTo(1);
  }

  @Test
  void aPatternIsPublishedAsOneRepeatUnit() {
    Workflow flow = new Workflow(http);
    String id = uniqueId("pattern");
    JsonNode conversion = flow.artwork(Workflow.pattern(id), "repeating-pattern");
    assertThat(conversion.at("/artwork/kind").asString()).isEqualTo("repeating-pattern");
    assertThat(conversion.get("artwork").has("movement")).isFalse();

    flow.published(id, "repeating-pattern", conversion);
    JsonNode published = http.get("/api/public/assets/" + id).body();
    assertThat(published.get("kind").asString()).isEqualTo("repeating-pattern");
    assertThat(published.get("purpose").isNull()).isTrue();
    JsonNode asset = published.get("asset");
    assertThat(asset.at("/repeatUnit/width").asInt()).isEqualTo(30);
    assertThat(asset.at("/repeatUnit/height").asInt()).isEqualTo(20);
    assertThat(asset.get("shapes")).isEqualTo(conversion.at("/artwork/drawing/shapes"));
    assertThat(asset.at("/motifSize/max").asInt()).isEqualTo(256);
    JsonNode listed = flow.ok(http.get("/api/public/assets?kind=repeating-pattern&q=" + id));
    assertThat(listed.get("totalItems").asInt()).isEqualTo(1);
    assertThat(flow.ok(http.get("/api/public/assets?kind=horizontal-border&q=" + id)).get("totalItems").asInt())
        .isZero();
  }

  @Test
  void refusesABordersArtworkForAPattern() {
    Workflow flow = new Workflow(http);
    String id = uniqueId("mixed");
    JsonNode border = flow.artwork(Workflow.border(id), "horizontal-border");
    long version = Workflow.version(flow.create(id, "repeating-pattern"));
    Http.Response refused =
        http.post(
            Workflow.path(id, 1) + "/submit",
            Map.of("expectedVersion", version, "fields", Workflow.fields("repeating-pattern", border)));
    assertThat(refused.status()).isEqualTo(422);
    assertThat(refused.body().path("fieldErrors").has("artwork")).isTrue();
  }

  @Test
  void refusesALoaderWhoseMovementIsNotInItsFile() {
    Workflow flow = new Workflow(http);
    String id = uniqueId("moved");
    JsonNode conversion = flow.artwork(Workflow.loader(id), "loader");
    long version = Workflow.version(flow.create(id, "loader"));
    List<Consumer<ObjectNode>> changes =
        List.of(
            artwork -> artwork.remove("movement"),
            artwork -> ((ObjectNode) artwork.at("/movement/duration")).put("default", 1601),
            artwork -> ((ObjectNode) artwork.at("/movement/parts/0")).put("step", false),
            artwork -> ((ObjectNode) artwork.at("/movement/parts/0/motions/0")).put("phase", 0.25),
            artwork -> ((ObjectNode) artwork.at("/movement/parts/0/motions/0")).put("extra", 1),
            artwork -> ((ArrayNode) artwork.at("/movement/parts")).remove(1));
    for (Consumer<ObjectNode> change : changes) {
      ObjectNode copy = (ObjectNode) conversion.deepCopy();
      change.accept((ObjectNode) copy.get("artwork"));
      Http.Response refused =
          http.post(
              Workflow.path(id, 1) + "/submit",
              Map.of("expectedVersion", version, "fields", Workflow.fields("loader", copy)));
      assertThat(refused.status()).as(copy.toString()).isEqualTo(422);
      assertThat(refused.body().path("fieldErrors").has("artwork")).isTrue();
    }
    assertThat(issueCodes(convert("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 48 16\"><rect width=\"4\" height=\"4\"/></svg>", "loader")))
        .containsOnly("UNGROUPED_SHAPE");
  }

  @Test
  void listRowsCarryTheDrawingForPreviews() {
    Workflow flow = new Workflow(http);
    String id = uniqueId("listed");
    JsonNode app = flow.create(id, "icon");
    JsonNode row = row(flow.ok(http.get("/api/applications?q=" + id)), id);
    assertThat(row.get("drawing").isNull()).as("a new draft has no artwork").isTrue();

    JsonNode conversion = flow.artwork(curved(id), "icon");
    flow.submit(id, 1, Workflow.version(app), Workflow.fields("icon", conversion));
    row = row(flow.ok(http.get("/api/applications?q=" + id)), id);
    assertThat(row.get("drawing")).isEqualTo(conversion.at("/artwork/drawing"));
    assertThat(row.get("color").asString()).isEqualTo("#5a3a1b");
    assertThat(row.has("artwork")).as("the source file reference stays out of lists").isFalse();
  }

  private static JsonNode row(JsonNode page, String id) {
    for (JsonNode item : page.get("items")) if (id.equals(item.get("id").asString())) return item;
    throw new AssertionError(id + " is not in " + page);
  }

  @Test
  void acceptsArtworkSavedByEarlierConvertersOnly() {
    Workflow flow = new Workflow(http);
    String id = uniqueId("earlier");
    JsonNode conversion = flow.artwork(Workflow.icon(id, 5), "icon");
    JsonNode app = flow.create(id, "icon");
    JsonNode saved =
        flow.submit(id, 1, Workflow.version(app), withConverter(conversion, "kbach-khmer-svg-import/1"));
    assertThat(saved.get("version").asLong()).isGreaterThan(Workflow.version(app));

    String second = uniqueId("second");
    app = flow.create(second, "icon");
    flow.submit(second, 1, Workflow.version(app), withConverter(conversion, "kbach-khmer-svg-import/2"));

    String third = uniqueId("third");
    app = flow.create(third, "icon");
    flow.submit(third, 1, Workflow.version(app), withConverter(conversion, "kbach-khmer-svg-import/3"));

    String other = uniqueId("unknown");
    app = flow.create(other, "icon");
    Http.Response refused =
        http.post(
            Workflow.path(other, 1) + "/submit",
            Map.of(
                "expectedVersion",
                Workflow.version(app),
                "fields",
                withConverter(conversion, "kbach-khmer-svg-import/5")));
    assertThat(refused.status()).isEqualTo(422);
    assertThat(refused.body().at("/fieldErrors/artwork").asString()).contains("Import the file again");
  }

  @Test
  void refusesAlteredOrMalformedOutlines() {
    Workflow flow = new Workflow(http);
    String id = uniqueId("altered");
    JsonNode conversion = flow.artwork(curved(id), "icon");
    long version = Workflow.version(flow.create(id, "icon"));
    List<Consumer<ObjectNode>> changes =
        List.of(
            contour -> contour.put("hole", true),
            contour -> contour.put("hole", "false"),
            contour -> contour.remove("hole"),
            contour -> contour.put("extra", 1),
            contour -> ((ArrayNode) contour.get("start")).set(0, 2.0001),
            contour -> ((ArrayNode) contour.at("/segments/0")).set(0, "Q"),
            contour -> ((ArrayNode) contour.at("/segments/0")).add(4),
            contour -> ((ArrayNode) contour.get("segments")).removeAll());
    for (Consumer<ObjectNode> change : changes) {
      ObjectNode copy = (ObjectNode) conversion.deepCopy();
      change.accept((ObjectNode) copy.at("/artwork/drawing/shapes/0/contours/0"));
      Http.Response refused =
          http.post(
              Workflow.path(id, 1) + "/submit",
              Map.of("expectedVersion", version, "fields", Workflow.fields("icon", copy)));
      assertThat(refused.status()).as(copy.toString()).isEqualTo(422);
      assertThat(refused.body().path("fieldErrors").has("artwork")).isTrue();
    }
  }

  /** A curved leaf with a curved hole. */
  private static byte[] curved(String tag) {
    return """
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" data-test="%s">
          <path fill="#5A3A1B" fill-rule="evenodd"
            d="M2 12C6 2 18 2 22 12C18 22 6 22 2 12ZM8 12C10 8 14 8 16 12C14 16 10 16 8 12Z"/>
        </svg>
        """
        .formatted(tag)
        .getBytes(StandardCharsets.UTF_8);
  }

  private static Map<String, Object> withConverter(JsonNode conversion, String converter) {
    ObjectNode copy = (ObjectNode) conversion.deepCopy();
    ((ObjectNode) copy.at("/artwork/origin/source")).put("converter", converter);
    return Workflow.fields("icon", copy);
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
