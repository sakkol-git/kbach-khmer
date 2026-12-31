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
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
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

  /** A sign-in that waits for someone to scan it with the MEAKEA app. */
  public record QrRequest(String id, String nonce, int expiresInSeconds) {

    /** What the QR code holds. The MEAKEA app reads this address, and a phone opens the app with it. */
    public String link() {
      return "meakea://auth/qr?requestId=" + encoded(id) + "&nonce=" + encoded(nonce);
    }

    private static String encoded(String value) {
      return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
  }

  public enum QrState { WAITING, SCANNED, CONFIRMED, REJECTED, EXPIRED }

  /** {@code ticket} is there only when {@code state} is {@code CONFIRMED}. */
  public record QrStatus(QrState state, Ticket ticket) {}

  private static final Logger log = LoggerFactory.getLogger(MeakeaClient.class);
  private static final int MAX_LOGGED = 300;
  private static final int DEFAULT_QR_SECONDS = 90;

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
          loggable(ticket.appId(), ticket.code()), appId);
      throw invalid();
    }
    try {
      return verifiedUser(answer("code exchange", client.post().uri("/api/v1/auth/sso/exchange")
          .contentType(MediaType.APPLICATION_JSON).body(ticket), ticket.code()));
    } catch (RestClientResponseException ex) {
      throw refused("sign-in code", ex, ticket.code());
    }
  }

  /** Ask for a new QR code. MEAKEA shows {@code userAgent} to the person who scans it. */
  public QrRequest startQr(String userAgent) {
    JsonNode result;
    try {
      result = answer("QR request", client.post().uri("/api/v1/auth/qr/tenant/init")
          .header("X-Tenant-App-Id", appId).contentType(MediaType.APPLICATION_JSON)
          .body(Map.of("userAgent", userAgent)));
    } catch (RestClientResponseException ex) {
      ApiException refusal = refused("QR request", ex);
      // Nobody has signed in yet, so nothing of theirs can have expired.
      throw refusal.code() == ErrorCode.UNAUTHENTICATED ? unavailable() : refusal;
    }
    String id = text(result, "requestId");
    String nonce = text(result, "nonce");
    if (id.isBlank() || nonce.isBlank()) {
      log.error("MEAKEA answered a QR request without a requestId or nonce. It has: {}", fields(result));
      throw unavailable();
    }
    int seconds = result.path("remainingSeconds").asInt(result.path("ttlSeconds").asInt(DEFAULT_QR_SECONDS));
    return new QrRequest(id, nonce, seconds);
  }

  public QrStatus qrStatus(QrRequest qr) {
    JsonNode result;
    try {
      result = answer("QR status", client.get()
          .uri("/api/v1/auth/qr/tenant/{id}/status?nonce={nonce}", qr.id(), qr.nonce()), qr.nonce());
    } catch (RestClientResponseException ex) {
      ApiException refusal = refused("QR status check", ex, qr.nonce());
      if (refusal.code() == ErrorCode.UNAUTHENTICATED) return new QrStatus(QrState.EXPIRED, null);
      throw refusal;
    }
    String status = text(result, "status");
    return switch (status) {
      case "PENDING" -> new QrStatus(QrState.WAITING, null);
      case "SCANNED" -> new QrStatus(QrState.SCANNED, null);
      case "CONFIRMED" -> {
        // MEAKEA gives it only once.
        String code = text(result, "ssoCode");
        if (code.isBlank()) {
          log.error("MEAKEA confirmed a QR sign-in without a code. It has: {}", fields(result));
          throw new ApiException(ErrorCode.IDENTITY_REJECTED, "MEAKEA did not finish this sign-in.");
        }
        yield new QrStatus(QrState.CONFIRMED, new Ticket(code, appId));
      }
      case "REJECTED" -> new QrStatus(QrState.REJECTED, null);
      case "EXPIRED" -> new QrStatus(QrState.EXPIRED, null);
      default -> {
        log.error("MEAKEA answered a QR status check with an unknown status \"{}\"", loggable(status, qr.nonce()));
        throw unavailable();
      }
    };
  }

  /** So that a code nobody needs any more cannot be used. It expires by itself if this fails. */
  public void cancelQr(QrRequest qr) {
    try {
      client.post().uri("/api/v1/auth/qr/{id}/cancel", qr.id()).contentType(MediaType.APPLICATION_JSON)
          .body(Map.of("nonce", qr.nonce())).retrieve().toBodilessEntity();
    } catch (RestClientException ex) {
      log.warn("Could not cancel a MEAKEA QR request: {}", loggable(ex.getMessage(), qr.nonce()));
    }
  }

  /** The answer's body. A refusal is left to the caller, who knows what was refused. */
  private JsonNode answer(String what, RestClient.RequestHeadersSpec<?> request, String... secrets) {
    try {
      return request.retrieve()
          .onStatus(status -> status.is3xxRedirection(), (sent, response) -> {
            log.error("MEAKEA answered the {} with a redirect ({}). Check the gateway address",
                what, response.getStatusCode().value());
            throw unavailable();
          })
          .body(JsonNode.class);
    } catch (RestClientResponseException ex) {
      throw ex;
    } catch (RestClientException ex) {
      log.error("The MEAKEA {} failed: {}", what, loggable(ex.getMessage(), secrets));
      throw unavailable();
    }
  }

  /**
   * The key identifies this app, so 401 and 403 are about the key; other 4xx answers are about the
   * code. The exception is a used or expired code, which MEAKEA answers with 401 INVALID_TOKEN.
   * Its guide does not list its answers, so the log keeps what it really said.
   */
  private ApiException refused(String what, RestClientResponseException ex, String... secrets) {
    int status = ex.getStatusCode().value();
    String answer = loggable(ex.getResponseBodyAsString(), secrets);
    boolean aboutTheKey = status == HttpStatus.UNAUTHORIZED.value() || status == HttpStatus.FORBIDDEN.value();
    if (aboutTheKey && !ex.getResponseBodyAsString().contains("\"INVALID_TOKEN\"")) {
      log.error("MEAKEA refused app \"{}\" with HTTP {}. Check KHMERCANVAS_MEAKEA_APP_ID, "
          + "KHMERCANVAS_MEAKEA_APP_KEY and that the app is approved. Answer: {}",
          appId, status, answer);
      return new ApiException(ErrorCode.IDENTITY_REJECTED, "MEAKEA did not accept this app's sign-in request.");
    }
    if (ex.getStatusCode().is4xxClientError()) {
      log.warn("MEAKEA refused a {} with HTTP {}. Answer: {}", what, status, answer);
      return invalid();
    }
    log.error("MEAKEA failed a {} with HTTP {}. Answer: {}", what, status, answer);
    return unavailable();
  }

  private static String text(JsonNode result, String field) {
    return result == null ? "" : result.path(field).asString("");
  }

  /** Only the names: the values can be codes or personal details. */
  private String fields(JsonNode result) {
    return result == null ? "(empty)" : loggable(String.join(", ", result.propertyNames()));
  }

  /** Text from outside on one short line, without the key or a code in case it repeats them. */
  private String loggable(String text, String... secrets) {
    if (text == null || text.isBlank()) return "(empty)";
    String line = text.replace(key, "[key]");
    for (String secret : secrets) line = line.replace(secret, "[code]");
    line = line.replaceAll("[\\p{Cntrl}\\u2028\\u2029]+", " ").strip();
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
