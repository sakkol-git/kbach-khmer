package com.khmercanvas.api.meakea;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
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

  private static final Logger log = LoggerFactory.getLogger(MeakeaClient.class);
  private static final int MAX_LOGGED = 300;

  private final RestClient client;
  private final String appId;
  private final String key;

  MeakeaClient(URI gateway, String appId, String key) {
    this.appId = appId;
    this.key = key;
    var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2))
        .followRedirects(HttpClient.Redirect.NEVER).build();
    var factory = new JdkClientHttpRequestFactory(http);
    factory.setReadTimeout(Duration.ofSeconds(3));
    client = RestClient.builder().baseUrl(gateway).requestFactory(factory)
        .defaultHeader("X-Tenant-App-Key", key).build();
  }

  public User exchange(Ticket ticket) {
    if (ticket.code() == null || ticket.code().isBlank()) throw invalid();
    if (!appId.equals(ticket.appId())) {
      log.warn("Refused a MEAKEA launch for app \"{}\": this server is set up as \"{}\"",
          loggable(ticket.appId(), ticket), appId);
      throw invalid();
    }
    try {
      JsonNode result = client.post().uri("/api/v1/auth/sso/exchange")
          .contentType(MediaType.APPLICATION_JSON).body(ticket).retrieve()
          .onStatus(status -> status.is3xxRedirection(), (request, response) -> {
            log.error("MEAKEA answered the code exchange with a redirect ({}). Check the gateway address",
                response.getStatusCode().value());
            throw unavailable();
          })
          .body(JsonNode.class);
      return verifiedUser(result);
    } catch (RestClientResponseException ex) {
      throw refused(ex, ticket);
    } catch (RestClientException ex) {
      log.error("The MEAKEA code exchange failed: {}", loggable(ex.getMessage(), ticket));
      throw unavailable();
    }
  }

  /**
   * The key identifies this app, so 401 and 403 are about the key; other 4xx answers are about the
   * code. MEAKEA's guide does not list its answers, so the log keeps what it really said.
   */
  private ApiException refused(RestClientResponseException ex, Ticket ticket) {
    int status = ex.getStatusCode().value();
    String answer = loggable(ex.getResponseBodyAsString(), ticket);
    if (status == HttpStatus.UNAUTHORIZED.value() || status == HttpStatus.FORBIDDEN.value()) {
      log.error("MEAKEA refused app \"{}\" with HTTP {}. Check KHMERCANVAS_MEAKEA_APP_KEY. Answer: {}",
          appId, status, answer);
      return new ApiException(ErrorCode.IDENTITY_REJECTED, "MEAKEA did not accept this app's sign-in request.");
    }
    if (ex.getStatusCode().is4xxClientError()) {
      log.warn("MEAKEA refused a sign-in code with HTTP {}. Answer: {}", status, answer);
      return invalid();
    }
    log.error("MEAKEA failed the code exchange with HTTP {}. Answer: {}", status, answer);
    return unavailable();
  }

  /** Text from outside on one short line, without the key or the code in case it repeats them. */
  private String loggable(String text, Ticket ticket) {
    if (text == null || text.isBlank()) return "(empty)";
    String line = text.replace(key, "[key]").replace(ticket.code(), "[code]")
        .replaceAll("[\\p{Cntrl}\\u2028\\u2029]+", " ").strip();
    return line.length() <= MAX_LOGGED ? line : line.substring(0, MAX_LOGGED) + "…";
  }

  static User verifiedUser(JsonNode result) {
    if (result == null || !result.path("valid").isBoolean() || !result.path("valid").asBoolean()
        || !"CLIENT".equals(result.path("clientRole").asString(""))) {
      // Only what was missing: the answer itself has personal details.
      log.warn("MEAKEA did not confirm a Client: valid={}, clientRole is CLIENT={}",
          result != null && result.path("valid").asBoolean(false),
          result != null && "CLIENT".equals(result.path("clientRole").asString("")));
      throw new ApiException(ErrorCode.FORBIDDEN, "A verified MEAKEA Client is required.");
    }
    String id = result.path("userId").asString("");
    try {
      UUID uuid = UUID.fromString(id);
      if (uuid.toString().equalsIgnoreCase(id)) return new User(uuid, result.path("username").asString(""));
    } catch (IllegalArgumentException ignored) {
      // An invalid or missing identifier can never be linked by email.
    }
    log.warn("MEAKEA confirmed a Client without a valid userId");
    throw new ApiException(ErrorCode.FORBIDDEN, "A valid MEAKEA identity is required.");
  }

  public static ApiException invalid() {
    return new ApiException(ErrorCode.UNAUTHENTICATED, "This sign-in has expired or is invalid. Start again.");
  }

  private static ApiException unavailable() {
    return new ApiException(ErrorCode.IDENTITY_UNAVAILABLE, "Sign-in is unavailable. Please try again later.");
  }
}
