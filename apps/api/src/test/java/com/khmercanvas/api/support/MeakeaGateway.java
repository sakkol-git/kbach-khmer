package com.khmercanvas.api.support;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** Answers like MEAKEA's gateway, for tests only. Each code works once, and only with the app's key. */
public final class MeakeaGateway {

  public static final String APP = "khmercanvas";
  public static final String KEY = "mk_app_test-only";

  private final Map<String, String> answers = new ConcurrentHashMap<>();
  private final HttpServer server;

  public MeakeaGateway() {
    try {
      server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
    server.createContext("/api/v1/auth/sso/exchange", this::exchange);
    server.start();
  }

  public String address() {
    return "http://127.0.0.1:" + server.getAddress().getPort();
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
      byte[] body = (known ? answers.remove(code) : "{\"error\":\"refused\"}").getBytes(StandardCharsets.UTF_8);
      exchange.getResponseHeaders().set("Content-Type", "application/json");
      exchange.sendResponseHeaders(known ? 200 : trusted ? 400 : 401, body.length);
      exchange.getResponseBody().write(body);
    }
  }
}
