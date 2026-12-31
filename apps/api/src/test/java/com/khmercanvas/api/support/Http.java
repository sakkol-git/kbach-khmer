package com.khmercanvas.api.support;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;

/** A minimal real-HTTP client for the tests: JSON in, JSON out. */
public final class Http {

  private final String base;
  private final ObjectMapper json;
  private final HttpClient client;
  private final Map<String, String> headers;
  /** Which client answers for a path, or null when this one sends its own requests. */
  private final Function<String, Http> route;

  public Http(String base, ObjectMapper json) {
    this(base, json, HttpClient.newHttpClient(), Map.of(), null);
  }

  private Http(String base, ObjectMapper json, HttpClient client, Map<String, String> headers,
      Function<String, Http> route) {
    this.base = base;
    this.json = json;
    this.client = client;
    this.headers = headers;
    this.route = route;
  }

  /** Several signed-in people behind one client: {@code route} picks who sends each request. */
  public Http routed(Function<String, Http> route) {
    return new Http(base, json, client, Map.of(), route);
  }

  /** Independent browser session, retaining cookies across requests. */
  public Http browser() {
    return new Http(base, json, HttpClient.newBuilder().cookieHandler(new CookieManager()).build(), Map.of(), null);
  }

  /** Share the cookie jar, for example when refreshing the CSRF header after sign-in. */
  public Http withHeader(String name, String value) {
    if (route != null) return routed(path -> route.apply(path).withHeader(name, value));
    Map<String, String> copy = new HashMap<>(headers);
    copy.put(name, value);
    return new Http(base, json, client, Map.copyOf(copy), null);
  }

  /** Status, headers and the parsed body (null when empty or not JSON). */
  public record Response(int status, HttpResponse<byte[]> raw, JsonNode body) {
    public String header(String name) {
      return raw.headers().firstValue(name).orElse(null);
    }

    public String code() {
      return body == null ? null : body.path("code").asString(null);
    }
  }

  public Response get(String path) {
    return send(HttpRequest.newBuilder(URI.create(base + path)).GET());
  }

  public Response post(String path, Object body) {
    return send(json(path, "POST", body));
  }

  public Response put(String path, Object body) {
    return send(json(path, "PUT", body));
  }

  /** Sends {@code body} exactly as given, with the given content type. */
  public Response raw(String method, String path, String contentType, byte[] body) {
    return send(
        HttpRequest.newBuilder(URI.create(base + path))
            .header("Content-Type", contentType)
            .method(method, HttpRequest.BodyPublishers.ofByteArray(body)));
  }

  /** Multipart upload of one part named "file". */
  public Response upload(String fileName, byte[] content) {
    String boundary = "----test" + UUID.randomUUID();
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    String head =
        "--" + boundary + "\r\n"
            + "Content-Disposition: form-data; name=\"file\"; filename=\"" + fileName + "\"\r\n"
            + "Content-Type: image/svg+xml\r\n\r\n";
    out.writeBytes(head.getBytes(StandardCharsets.UTF_8));
    out.writeBytes(content);
    out.writeBytes(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
    return raw("POST", "/api/sources", "multipart/form-data; boundary=" + boundary, out.toByteArray());
  }

  private HttpRequest.Builder json(String path, String method, Object body) {
    byte[] bytes = body == null ? new byte[0] : json.writeValueAsBytes(body);
    return HttpRequest.newBuilder(URI.create(base + path))
        .header("Content-Type", "application/json")
        .method(method, HttpRequest.BodyPublishers.ofByteArray(bytes));
  }

  private Response send(HttpRequest.Builder request) {
    if (route != null) return route.apply(request.build().uri().getPath()).send(request);
    try {
      headers.forEach(request::header);
      HttpResponse<byte[]> response = client.send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
      JsonNode body = null;
      String type = response.headers().firstValue("Content-Type").orElse("");
      boolean plain = response.headers().firstValue("Content-Encoding").isEmpty();
      if (plain && response.body().length > 0 && type.contains("json")) body = json.readTree(response.body());
      return new Response(response.statusCode(), response, body);
    } catch (IOException e) {
      throw new IllegalStateException(e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException(e);
    }
  }
}
