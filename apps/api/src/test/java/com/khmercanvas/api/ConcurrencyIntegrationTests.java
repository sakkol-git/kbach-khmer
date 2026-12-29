package com.khmercanvas.api;

import static com.khmercanvas.api.support.Workflow.fields;
import static com.khmercanvas.api.support.Workflow.path;
import static com.khmercanvas.api.support.Workflow.version;
import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.Http;
import com.khmercanvas.api.support.IntegrationTest;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** Many clients acting on the same version at once: exactly one wins, the rest get a conflict. */
class ConcurrencyIntegrationTests extends IntegrationTest {

  private static final int CLIENTS = 8;
  private Workflow flow;

  @BeforeEach
  void setUp() {
    flow = new Workflow(http);
  }

  @Test
  void concurrentSavesOfOneVersionLetExactlyOneThrough() throws Exception {
    String id = uniqueId("race-save");
    long v = version(flow.create(id, "icon"));
    List<Http.Response> responses =
        race(i -> http.put(path(id, 1), Map.of("expectedVersion", v, "fields", Map.of("nameEn", "Writer " + i))));

    assertThat(statuses(responses)).containsOnly(200, 409);
    assertThat(statuses(responses).stream().filter(s -> s == 200)).hasSize(1);
    responses.stream().filter(r -> r.status() == 409).forEach(r -> assertThat(r.code()).isEqualTo("STALE"));
    assertThat(jdbc.queryForObject(
            "select count(*) from application_event where application_id = ? and event_type = 'SAVED'", Long.class, id))
        .isEqualTo(1);
    assertThat(version(flow.ok(http.get("/api/applications/" + id)))).isEqualTo(v + 1);
  }

  @Test
  void concurrentPublishCreatesOnePublication() throws Exception {
    String id = uniqueId("race-pub");
    JsonNode app = flow.create(id, "icon");
    app = flow.submit(id, 1, version(app), fields("icon", flow.artwork(Workflow.icon(uniqueId("rp"), 5), "icon")));
    app = flow.approve(id, 1, version(app));
    long v = version(flow.approveCulturally(id, 1, version(app)));

    List<Http.Response> responses = race(i -> http.post(path(id, 1) + "/publish", Map.of("expectedVersion", v)));

    assertThat(statuses(responses)).containsOnly(200, 409);
    assertThat(statuses(responses).stream().filter(s -> s == 200)).hasSize(1);
    assertThat(jdbc.queryForObject("select count(*) from catalog_publication where application_id = ?", Long.class, id))
        .isEqualTo(1);
    assertThat(jdbc.queryForObject(
            "select count(*) from application_event where application_id = ? and event_type = 'PUBLISHED'", Long.class, id))
        .isEqualTo(1);
    assertThat(http.get("/api/public/assets/" + id).status()).isEqualTo(200);
  }

  @Test
  void approveAndRequestChangesRaceHasOneOutcome() throws Exception {
    String id = uniqueId("race-review");
    JsonNode app = flow.create(id, "icon");
    long v = version(flow.submit(id, 1, version(app), fields("icon", flow.artwork(Workflow.icon(uniqueId("rr"), 5), "icon"))));

    List<Http.Response> responses =
        race(
            i ->
                i % 2 == 0
                    ? http.post(path(id, 1) + "/approve", Map.of("expectedVersion", v))
                    : http.post(path(id, 1) + "/request-changes", Map.of("expectedVersion", v, "reason", "Racing reviewer " + i)));

    assertThat(statuses(responses).stream().filter(s -> s == 200)).hasSize(1);
    assertThat(jdbc.queryForObject(
            "select count(*) from application_event where application_id = ? and event_type in ('APPROVED', 'CHANGES_REQUESTED')",
            Long.class,
            id))
        .isEqualTo(1);
  }

  @Test
  void concurrentCreatesWithOneIdCreateOneApplication() throws Exception {
    String id = uniqueId("race-create");
    List<Http.Response> responses = race(i -> http.post("/api/applications", Map.of("id", id, "kind", "icon")));
    assertThat(statuses(responses)).containsOnly(201, 422);
    assertThat(statuses(responses).stream().filter(s -> s == 201)).hasSize(1);
    responses.stream()
        .filter(r -> r.status() == 422)
        .forEach(r -> assertThat(r.body().at("/fieldErrors/id").asString()).contains("already used"));
  }

  private interface Action {
    Http.Response run(int client);
  }

  /** Starts every client at the same moment. */
  private static List<Http.Response> race(Action action) throws Exception {
    CountDownLatch start = new CountDownLatch(1);
    List<Callable<Http.Response>> calls = new ArrayList<>();
    for (int i = 0; i < CLIENTS; i++) {
      int client = i;
      calls.add(
          () -> {
            start.await();
            return action.run(client);
          });
    }
    List<Http.Response> responses = new ArrayList<>();
    try (var pool = Executors.newFixedThreadPool(CLIENTS)) {
      List<Future<Http.Response>> futures = new ArrayList<>();
      for (Callable<Http.Response> call : calls) futures.add(pool.submit(call));
      start.countDown();
      for (Future<Http.Response> future : futures) responses.add(future.get());
    }
    return responses;
  }

  private static List<Integer> statuses(List<Http.Response> responses) {
    return responses.stream().map(Http.Response::status).toList();
  }
}
