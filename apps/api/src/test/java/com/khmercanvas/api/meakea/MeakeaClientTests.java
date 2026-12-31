package com.khmercanvas.api.meakea;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.meakea.MeakeaClient.Ticket;
import com.khmercanvas.api.support.MeakeaGateway;
import com.sun.net.httpserver.HttpServer;
import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Why MEAKEA refused a sign-in: what the person is told, and what the log keeps. */
@ExtendWith(OutputCaptureExtension.class)
class MeakeaClientTests {

  private static final String KEY = "mk_app_secret";
  private static final Ticket TICKET = new Ticket("mk_sso_secret", "app");

  @Test
  void aWrongKeyIsNotAnExpiredCode(CapturedOutput output) {
    var gateway = new MeakeaGateway();
    var launch = gateway.launch(UUID.randomUUID().toString());
    var ticket = new Ticket(launch.get("code"), launch.get("appId"));

    assertThat(failure(gateway.address(), "mk_app_wrong", ticket)).isEqualTo(ErrorCode.IDENTITY_REJECTED);
    assertThat(output).contains("ERROR", "HTTP 401", "KHMERCANVAS_MEAKEA_APP_KEY")
        .doesNotContain("mk_app_wrong", ticket.code());

    var used = new Ticket("mk_sso_used", MeakeaGateway.APP);
    assertThat(failure(gateway.address(), MeakeaGateway.KEY, used)).isEqualTo(ErrorCode.UNAUTHENTICATED);
    assertThat(output).contains("refused a sign-in code with HTTP 401").doesNotContain("mk_sso_used");
  }

  @Test
  void eachAnswerHasItsOwnError() throws Exception {
    assertThat(answer(401, "")).isEqualTo(ErrorCode.IDENTITY_REJECTED);
    assertThat(answer(403, "")).isEqualTo(ErrorCode.IDENTITY_REJECTED);
    assertThat(answer(410, "")).isEqualTo(ErrorCode.UNAUTHENTICATED);
    assertThat(answer(302, "")).isEqualTo(ErrorCode.IDENTITY_UNAVAILABLE);
    assertThat(answer(500, "")).isEqualTo(ErrorCode.IDENTITY_UNAVAILABLE);
    assertThat(answer(200, "{\"valid\":false}")).isEqualTo(ErrorCode.FORBIDDEN);
  }

  @Test
  void aQrAnswerThatCannotBeUsedIsExplainedInTheLog(CapturedOutput output) {
    var gateway = new MeakeaGateway();
    var wrongKey = new MeakeaClient(URI.create(gateway.address()), MeakeaGateway.APP, "mk_app_wrong");
    assertThat(failureOf(() -> wrongKey.startQr("Browser"))).isEqualTo(ErrorCode.IDENTITY_REJECTED);

    var client = new MeakeaClient(URI.create(gateway.address()), MeakeaGateway.APP, MeakeaGateway.KEY);
    var qr = client.startQr("Browser");
    gateway.move(qr.link(), "CONFIRMED", ",\"ssoTicket\":\"mk_sso_private\"");
    assertThat(failureOf(() -> client.qrStatus(qr))).isEqualTo(ErrorCode.IDENTITY_REJECTED);
    assertThat(output).contains("without a code. It has: requestId, status, ssoTicket")
        .doesNotContain("mk_sso_private", qr.nonce());

    gateway.move(qr.link(), "PAUSED", "");
    assertThat(failureOf(() -> client.qrStatus(qr))).isEqualTo(ErrorCode.IDENTITY_UNAVAILABLE);
    assertThat(output).contains("unknown status \"PAUSED\"");
    assertThat(client.qrStatus(new MeakeaClient.QrRequest(qr.id(), "other", 1)).state())
        .isEqualTo(MeakeaClient.QrState.EXPIRED);
  }

  @Test
  void theLogKeepsOneShortLineWithoutSecrets(CapturedOutput output) throws Exception {
    answer(401, "bad " + KEY + " for " + TICKET.code() + "\r\nFORGED line " + "x".repeat(1000));
    assertThat(output).contains("bad [key] for [code] FORGED line").doesNotContain(KEY, TICKET.code(), "x".repeat(400));

    answer(200, "{\"valid\":true,\"clientRole\":\"TENANT\",\"email\":\"dara@example.org\"}");
    assertThat(output).contains("did not confirm a Client: valid=true").doesNotContain("dara@example.org");

    failure("http://127.0.0.1:1", KEY, new Ticket("mk_sso_secret", "another-app"));
    assertThat(output).contains("launch for app \"another-app\"");
  }

  private static ErrorCode answer(int status, String body) throws Exception {
    var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext("/", exchange -> {
      try (exchange) {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getRequestBody().readAllBytes();
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
        exchange.getResponseBody().write(bytes);
      }
    });
    server.start();
    try {
      return failure("http://127.0.0.1:" + server.getAddress().getPort(), KEY, TICKET);
    } finally {
      server.stop(0);
    }
  }

  private static ErrorCode failure(String gateway, String key, Ticket ticket) {
    var client = new MeakeaClient(URI.create(gateway), ticket.appId().equals("another-app") ? "app" : ticket.appId(), key);
    return failureOf(() -> client.exchange(ticket));
  }

  private static ErrorCode failureOf(ThrowingCallable call) {
    return catchThrowableOfType(ApiException.class, call).code();
  }
}
