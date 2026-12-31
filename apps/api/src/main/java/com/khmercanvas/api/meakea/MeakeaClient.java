package com.khmercanvas.api.meakea;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.UUID;

/** Server-to-server exchange from MEAKEA's collaboration guide (https://sit-meakea.site/collab). */
public final class MeakeaClient {

  public record Ticket(String code, String appId) {}

  /** {@code username} is only a label, and can be empty. The ID alone identifies a person. */
  public record User(UUID id, String username) {

    private static final int MAX_NAME = 100;

    /** The name a new member starts with, short enough for the database. */
    public String displayName() {
      String name = username.replaceAll("\\p{Cntrl}", " ").strip();
      if (name.isBlank()) return "MEAKEA " + id.toString().substring(0, 8);
      return name.codePointCount(0, name.length()) <= MAX_NAME
          ? name : name.substring(0, name.offsetByCodePoints(0, MAX_NAME)).strip();
    }
  }

  private final RestClient client;
  private final String appId;

  MeakeaClient(URI gateway, String appId, String key) {
    this.appId = appId;
    var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2))
        .followRedirects(HttpClient.Redirect.NEVER).build();
    var factory = new JdkClientHttpRequestFactory(http);
    factory.setReadTimeout(Duration.ofSeconds(3));
    client = RestClient.builder().baseUrl(gateway).requestFactory(factory)
        .defaultHeader("X-Tenant-App-Key", key).build();
  }

  public User exchange(Ticket ticket) {
    if (!appId.equals(ticket.appId()) || ticket.code() == null || ticket.code().isBlank()) throw invalid();
    try {
      JsonNode result = client.post().uri("/api/v1/auth/sso/exchange")
          .contentType(MediaType.APPLICATION_JSON).body(ticket).retrieve()
          .onStatus(status -> status.is3xxRedirection(), (request, response) -> { throw unavailable(); })
          .body(JsonNode.class);
      return verifiedUser(result);
    } catch (RestClientResponseException ex) {
      if (ex.getStatusCode().is4xxClientError()) throw invalid();
      throw unavailable();
    } catch (RestClientException ex) {
      throw unavailable();
    }
  }

  static User verifiedUser(JsonNode result) {
    if (result == null || !result.path("valid").isBoolean() || !result.path("valid").asBoolean()
        || !"CLIENT".equals(result.path("clientRole").asString(""))) {
      throw new ApiException(ErrorCode.FORBIDDEN, "A verified MEAKEA Client is required.");
    }
    String id = result.path("userId").asString("");
    try {
      UUID uuid = UUID.fromString(id);
      if (uuid.toString().equalsIgnoreCase(id)) return new User(uuid, result.path("username").asString(""));
    } catch (IllegalArgumentException ignored) {
      // An invalid or missing identifier can never be linked by email.
    }
    throw new ApiException(ErrorCode.FORBIDDEN, "A valid MEAKEA identity is required.");
  }

  public static ApiException invalid() {
    return new ApiException(ErrorCode.UNAUTHENTICATED, "This sign-in has expired or is invalid. Start again.");
  }

  private static ApiException unavailable() {
    return new ApiException(ErrorCode.IDENTITY_UNAVAILABLE, "Sign-in is unavailable. Please try again later.");
  }
}
