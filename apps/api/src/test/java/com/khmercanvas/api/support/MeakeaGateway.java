package com.khmercanvas.api.support;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/** Answers like MEAKEA's gateway, for tests only. Each code works once, and only with the app's key. */
public final class MeakeaGateway {

  public static final String APP = "khmercanvas";
  public static final String KEY = "mk_app_test-only";
  /** MEAKEA's gateway is below its website, not at the root of the address. */
  private static final String PREFIX = "/api/backend/gateway";

  private final Map<String, String> answers = new ConcurrentHashMap<>();
  private final Map<String, Qr> requests = new ConcurrentHashMap<>();
  private final HttpServer server;

  /** {@code answer} is what the status check says besides the status. */
  private record Qr(String nonce, String status, String answer) {}

  public MeakeaGateway() {
    try {
      server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
    server.createContext(PREFIX + "/api/v1/auth/sso/exchange", this::exchange);
    server.createContext(PREFIX + "/api/v1/auth/qr/", this::qr);
    server.start();
  }

  /** The person scans the code in the MEAKEA app: {@code link} is what the QR code shows. */
  public void scan(String link) {
    move(link, "SCANNED", "");
  }

  /** The person confirms with their PIN. */
  public void confirm(String link, String userId) {
    move(link, "CONFIRMED", ",\"ssoCode\":\"" + launch(userId).get("code") + "\"");
  }

  public void move(String link, String status, String answer) {
    var found = Pattern.compile("^meakea://auth/qr\\?requestId=([^&]+)&nonce=([^&]+)$").matcher(link);
    if (!found.matches()) throw new IllegalArgumentException(link);
    requests.compute(found.group(1), (id, qr) -> {
      if (qr == null || !qr.nonce().equals(found.group(2))) throw new IllegalArgumentException(link);
      return new Qr(qr.nonce(), status, answer);
    });
  }

  public String qrStatus(String id) {
    return requests.get(id).status();
  }

  public String address() {
    return "http://127.0.0.1:" + server.getAddress().getPort() + PREFIX;
  }

  /** What the portal adds to the address when this person opens Studio. */
  public Map<String, String> launch(String userId) {
    return launchAnswering("""
        {"valid":true,"userId":"%s","username":"Sok Dara","email":"dara@example.org","clientRole":"CLIENT"}
        """.formatted(userId));
  }

  /** A launch that the gateway answers with exactly this JSON. */
  public Map<String, String> launchAnswering(String answer) {
    String code = "mk_sso_" + UUID.randomUUID();
    answers.put(code, answer);
    return Map.of("code", code, "appId", APP);
  }

  private void exchange(HttpExchange exchange) throws IOException {
    try (exchange) {
      String request = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
      String code = answers.keySet().stream().filter(request::contains).findFirst().orElse(null);
      boolean trusted = KEY.equals(exchange.getRequestHeaders().getFirst("X-Tenant-App-Key"));
      boolean known = trusted && code != null;
      if (known) answer(exchange, 200, answers.remove(code));
      else answer(exchange, 401, refusal(trusted ? "INVALID_TOKEN" : "CLIENT_INVALID"));
    }
  }

  private void qr(HttpExchange exchange) throws IOException {
    try (exchange) {
      String request = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
      String[] path = exchange.getRequestURI().getPath().substring((PREFIX + "/api/v1/auth/qr/").length()).split("/");
      String call = exchange.getRequestMethod() + " " + path[path.length - 1];
      if (call.equals("POST cancel")) {
        boolean cancelled = requests.computeIfPresent(path[0], (id, qr) ->
            request.contains(qr.nonce()) ? new Qr(qr.nonce(), "REJECTED", "") : qr) != null;
        answer(exchange, cancelled ? 200 : 404, "{}");
      } else if (!KEY.equals(exchange.getRequestHeaders().getFirst("X-Tenant-App-Key"))) {
        answer(exchange, 401, refusal("CLIENT_INVALID"));
      } else if (call.equals("POST init") && !APP.equals(exchange.getRequestHeaders().getFirst("X-Tenant-App-Id"))) {
        answer(exchange, 401, refusal("CLIENT_INVALID"));
      } else if (call.equals("POST init")) {
        String id = UUID.randomUUID().toString();
        String nonce = UUID.randomUUID().toString().replace("-", "");
        requests.put(id, new Qr(nonce, "PENDING", ""));
        answer(exchange, 201, "{\"requestId\":\"%s\",\"nonce\":\"%s\",\"status\":\"PENDING\",\"ttlSeconds\":90,\"remainingSeconds\":89}"
            .formatted(id, nonce));
      } else if (call.equals("GET status")) {
        Qr qr = requests.get(path[1]);
        if (qr == null || !("nonce=" + qr.nonce()).equals(exchange.getRequestURI().getQuery())) {
          answer(exchange, 400, refusal("INVALID_CREDENTIALS"));
        } else {
          answer(exchange, 200, "{\"requestId\":\"%s\",\"status\":\"%s\"%s}".formatted(path[1], qr.status(), qr.answer()));
        }
      } else {
        answer(exchange, 400, refusal("BAD_REQUEST"));
      }
    }
  }

  private static String refusal(String code) {
    return "{\"success\":false,\"errorCode\":\"" + code + "\"}";
  }

  private static void answer(HttpExchange exchange, int status, String text) throws IOException {
    byte[] body = text.getBytes(StandardCharsets.UTF_8);
    exchange.getResponseHeaders().set("Content-Type", "application/json");
    exchange.sendResponseHeaders(status, body.length);
    exchange.getResponseBody().write(body);
  }
}
