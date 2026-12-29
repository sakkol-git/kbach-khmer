package com.khmercanvas.api.studio;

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

/** Server-to-server exchange from MEAKEA's collaboration guide. No live host is configured. */
final class MeakeaClient {

  record Ticket(String code, String appId) {}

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

  UUID exchange(Ticket ticket) {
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

  static UUID verifiedUser(JsonNode result) {
    if (result == null || !result.path("valid").isBoolean() || !result.path("valid").asBoolean()
        || !"CLIENT".equals(result.path("clientRole").asString(""))) {
      throw new ApiException(ErrorCode.FORBIDDEN, "A verified MEAKEA Client is required.");
    }
    String id = result.path("userId").asString("");
    try {
      UUID uuid = UUID.fromString(id);
      if (uuid.toString().equalsIgnoreCase(id)) return uuid;
    } catch (IllegalArgumentException ignored) {
      // An invalid or missing identifier can never be linked by email.
    }
    throw new ApiException(ErrorCode.FORBIDDEN, "A valid MEAKEA identity is required.");
  }

  static ApiException invalid() {
    return new ApiException(ErrorCode.UNAUTHENTICATED, "This sign-in has expired or is invalid. Start again.");
  }

  private static ApiException unavailable() {
    return new ApiException(ErrorCode.IDENTITY_UNAVAILABLE, "Sign-in is unavailable. Please try again later.");
  }
}
