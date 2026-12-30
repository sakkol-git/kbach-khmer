package com.khmercanvas.api.support;

import static org.assertj.core.api.Assertions.assertThat;

import tools.jackson.databind.JsonNode;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Synthetic artwork and the steps of the workflow, for tests. */
public final class Workflow {

  public static final String ICON_SVG =
      """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" data-test="%s">
        <rect x="3" y="3" width="18" height="4" fill="#5A3A1B"/>
        <circle cx="12" cy="15" r="%s" fill="#5A3A1B"/>
        <polygon points="3,21 21,21 12,18" fill="#5A3A1B"/>
      </svg>
      """;

  public static final String BORDER_SVG =
      """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 16" data-test="%s">
        <rect x="0" y="0" width="48" height="2" fill="#7a2e1f"/>
        <polygon points="0,14 12,4 24,14 36,4 48,14 48,16 0,16" fill="#7a2e1f"/>
      </svg>
      """;

  /** One unit of a lattice that fills an area. */
  public static final String PATTERN_SVG =
      """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20" data-test="%s">
        <path fill="#7a2e1f" d="M15 0L30 10L15 20L0 10Z"/>
      </svg>
      """;

  /** Two squares that light up one after the other. */
  public static final String LOADER_SVG =
      """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 16" data-duration="1600" data-test="%s">
        <g id="first" fill="#326453" data-step="true"
          data-motion='[{"type":"trail","from":0.2,"phase":0,"times":1}]'><rect x="4" y="4" width="8" height="8"/></g>
        <g id="second" fill="#326453" data-step="true"
          data-motion='[{"type":"trail","from":0.2,"phase":0.5,"times":1}]'><rect x="36" y="4" width="8" height="8"/>
          <circle cx="56" cy="8" r="4"/></g>
      </svg>
      """;

  private final Http http;

  public Workflow(Http http) {
    this.http = http;
  }

  /** A unique icon file (the tag makes its checksum unique), with circle radius {@code r}. */
  public static byte[] icon(String tag, int r) {
    return ICON_SVG.formatted(tag, r).getBytes(StandardCharsets.UTF_8);
  }

  public static byte[] border(String tag) {
    return BORDER_SVG.formatted(tag).getBytes(StandardCharsets.UTF_8);
  }

  public static byte[] pattern(String tag) {
    return PATTERN_SVG.formatted(tag).getBytes(StandardCharsets.UTF_8);
  }

  public static byte[] loader(String tag) {
    return LOADER_SVG.formatted(tag).getBytes(StandardCharsets.UTF_8);
  }

  /** Uploads and converts a file; returns the conversion response (artwork, color). */
  public JsonNode artwork(byte[] svg, String kind) {
    Http.Response uploaded = http.upload("art.svg", svg);
    assertThat(uploaded.status()).isIn(200, 201);
    Http.Response converted =
        http.post("/api/sources/" + uploaded.body().get("sha256").asString() + "/conversions?kind=" + kind, null);
    assertThat(converted.status()).isEqualTo(200);
    assertThat(converted.body().get("ok").asBoolean()).as(converted.body().toString()).isTrue();
    return converted.body();
  }

  public static Map<String, Object> fields(String kind, JsonNode conversion) {
    Map<String, Object> fields = new LinkedHashMap<>();
    fields.put("nameEn", kind.equals("icon") ? "Test gate" : "Test band");
    fields.put("nameKm", "ទ្វារ");
    fields.put("purpose", kind.equals("icon") ? "functional" : "");
    fields.put("summary", "Synthetic test artwork.");
    fields.put("culturalClaims", List.of(claim("Synthetic claim, public once accepted.")));
    fields.put("creator", "Test suite");
    fields.put("source", "Original synthetic drawing.");
    fields.put("reuseTerms", "Not yet decided (synthetic test data).");
    fields.put("permissionEvidence", "Private permission record.");
    fields.put("color", conversion == null ? "#8b5e34" : conversion.get("color").asString());
    fields.put("artwork", conversion == null ? null : conversion.get("artwork"));
    return fields;
  }

  /** A complete claim with this statement. */
  public static Map<String, Object> claim(String statement) {
    return Map.of(
        "kind", "documented", "statement", statement, "source", "Synthetic source, p. 1", "scope", "Tests only");
  }

  /** The decision on claim {@code number}, counted from 1. */
  public static Map<String, Object> verdict(int number, String decision, String note) {
    return Map.of("claim", number, "decision", decision, "note", note);
  }

  public static Map<String, Object> with(Map<String, Object> fields, String key, Object value) {
    Map<String, Object> copy = new HashMap<>(fields);
    copy.put(key, value);
    return copy;
  }

  public JsonNode create(String id, String kind) {
    Http.Response created = http.post("/api/applications", Map.of("id", id, "kind", kind));
    assertThat(created.status()).as(String.valueOf(created.body())).isEqualTo(201);
    return created.body();
  }

  public JsonNode ok(Http.Response response) {
    assertThat(response.status()).as(String.valueOf(response.body())).isBetween(200, 201);
    return response.body();
  }

  public JsonNode submit(String id, int n, long version, Map<String, Object> fields) {
    return ok(http.post(path(id, n) + "/submit", Map.of("expectedVersion", version, "fields", fields)));
  }

  public JsonNode approve(String id, int n, long version) {
    return ok(http.post(path(id, n) + "/approve", Map.of("expectedVersion", version, "note", "Private approval note.")));
  }

  /** A complete cultural approval of a revision with the claim in {@link #fields}. */
  public static Map<String, Object> culturalDecision(long version) {
    return Map.of(
        "expectedVersion", version,
        "decision", "approved",
        "reviewerName", "Test cultural reviewer",
        "reviewedOn", "2026-12-01",
        "evidence", "Private meeting notes.",
        "note", "Private cultural note.",
        "claims", List.of(verdict(1, "accepted", "")));
  }

  public JsonNode approveCulturally(String id, int n, long version) {
    return ok(http.post(path(id, n) + "/cultural-review", culturalDecision(version)));
  }

  public JsonNode requestChanges(String id, int n, long version) {
    return ok(
        http.post(path(id, n) + "/request-changes", Map.of("expectedVersion", version, "reason", "Make the circle smaller, please.")));
  }

  public JsonNode publish(String id, int n, long version) {
    return ok(http.post(path(id, n) + "/publish", Map.of("expectedVersion", version)));
  }

  public JsonNode startRevision(String id, int from, long version) {
    return ok(http.post("/api/applications/" + id + "/revisions", Map.of("expectedVersion", version, "from", from)));
  }

  /** Creates, submits, approves (technically and culturally) and publishes revision 1. Returns the application. */
  public JsonNode published(String id, String kind, JsonNode conversion) {
    JsonNode app = create(id, kind);
    app = submit(id, 1, version(app), fields(kind, conversion));
    app = approve(id, 1, version(app));
    app = approveCulturally(id, 1, version(app));
    return publish(id, 1, version(app));
  }

  public static long version(JsonNode application) {
    return application.get("version").asLong();
  }

  public static String path(String id, int n) {
    return "/api/applications/" + id + "/revisions/" + n;
  }
}
