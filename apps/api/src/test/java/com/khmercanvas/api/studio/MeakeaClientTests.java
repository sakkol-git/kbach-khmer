package com.khmercanvas.api.studio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.base.support.TimeSource;
import com.khmercanvas.api.studio.StudioSettings.Mode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.mock.env.MockEnvironment;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/** Test the exchange independently of browser checks and the database. */
class MeakeaClientTests {

  private final ObjectMapper json = new ObjectMapper();

  @ParameterizedTest
  @ValueSource(strings = {
      "{}",
      "{\"valid\":true,\"clientRole\":\"CLIENT\",\"email\":\"member@example.org\"}",
      "{\"valid\":true,\"userId\":\"1-2-3-4-5\",\"clientRole\":\"CLIENT\"}",
      "{\"valid\":\"true\",\"userId\":\"12345678-1234-1234-1234-123456789abc\",\"clientRole\":\"CLIENT\"}",
      "{\"valid\":false,\"userId\":\"12345678-1234-1234-1234-123456789abc\",\"clientRole\":\"CLIENT\"}",
      "{\"valid\":true,\"userId\":\"12345678-1234-1234-1234-123456789abc\",\"clientRole\":\"TENANT\"}"
  })
  void rejectsMissingMalformedOrUnverifiedIdentity(String response) {
    assertThatThrownBy(() -> MeakeaClient.verifiedUser(json.readTree(response)))
        .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.code()).isEqualTo(ErrorCode.FORBIDDEN));
  }

  @Test
  void providerRejectsReplayAndExpiryAndNeverFallsBackOnOutage() throws Exception {
    var env = new MockEnvironment().withProperty("server.address", "127.0.0.1");
    env.setActiveProfiles("local");
    var clock = new TestClock();
    var settings = new StudioSettings(Mode.SIMULATOR, Duration.ofSeconds(120), "");
    MeakeaClient client;
    MeakeaClient.Ticket pending;
    try (var provider = new LocalMeakea(env, settings, clock, json)) {
      UUID id = provider.identities().getFirst().id();
      client = provider.meakeaClient();
      var ticket = provider.launch(id);
      assertThat(client.exchange(ticket)).isEqualTo(id);
      assertInvalid(client, ticket);
      var expired = provider.launch(id);
      clock.time = clock.time.plusSeconds(120);
      assertInvalid(client, expired);
      pending = provider.launch(id);
    }
    assertThatThrownBy(() -> client.exchange(pending)).isInstanceOfSatisfying(
        ApiException.class, error -> assertThat(error.code()).isEqualTo(ErrorCode.IDENTITY_UNAVAILABLE));
  }

  private void assertInvalid(MeakeaClient client, MeakeaClient.Ticket ticket) {
    assertThatThrownBy(() -> client.exchange(ticket)).isInstanceOfSatisfying(
        ApiException.class, error -> assertThat(error.code()).isEqualTo(ErrorCode.UNAUTHENTICATED));
  }

  private static final class TestClock extends TimeSource {
    Instant time = Instant.EPOCH;

    @Override
    public Instant now() {
      return time;
    }
  }
}
