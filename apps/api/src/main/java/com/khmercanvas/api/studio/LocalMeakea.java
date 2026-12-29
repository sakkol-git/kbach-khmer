package com.khmercanvas.api.studio;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.support.TimeSource;
import com.khmercanvas.api.studio.MeakeaClient.Ticket;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * An ephemeral loopback provider with no external network or real credentials. A demo server runs it
 * too, behind {@link DemoAccess}.
 */
@Configuration(proxyBeanMethods = false)
@Profile({"local", "demo"})
@ConditionalOnExpression("{'simulator', 'demo'}.contains('${khmercanvas.studio.mode:}'.toLowerCase())")
class LocalMeakea implements AutoCloseable {

  record Identity(UUID id, String displayName) {}
  private record Persona(Identity identity, StudioRole initialRole) {
    Persona(String id, String name, StudioRole role) {
      this(new Identity(UUID.fromString(id), name), role);
    }
  }

  private record Grant(UUID userId, Instant expiresAt) {}

  // Stable UUIDs keep membership and ownership intact if a display label is edited.
  private static final List<Persona> PERSONAS = List.of(
      new Persona("19e00a3b-3efa-3030-ba60-faf877bd775b", "Dara · Designer", StudioRole.DESIGNER),
      new Persona("4da78fd0-7b6b-3e7a-a823-85a0d29063a4", "Rotha · Reviewer", StudioRole.REVIEWER),
      new Persona("d096f26b-f199-310f-8e29-dab7cbbcaddd", "Vicheka · Publisher", StudioRole.PUBLISHER),
      new Persona("3de6bd83-a68a-3702-8e46-461d6e2f7cf9", "Sokha · Administrator", StudioRole.ADMIN),
      new Persona("ddb828b9-891e-3b96-a83a-059c8f142ba6", "Guest · Unassigned", null),
      new Persona("9c107a62-3bb3-3234-bed1-4f275851ecc2", "Bopha · Second designer", StudioRole.DESIGNER),
      new Persona("5b0f6f0e-5d0c-3f0b-9a57-2f6d1c1f7a43", "Chanthy · Cultural reviewer", StudioRole.CULTURAL_REVIEWER));

  private static final String APP_ID = "khmercanvas-local";
  private final String key = UUID.randomUUID().toString();
  private final Map<String, Grant> pending = new ConcurrentHashMap<>();
  private final HttpServer provider;
  private final ObjectMapper json;
  private final StudioSettings settings;
  private final TimeSource time;

  LocalMeakea(Environment env, StudioSettings settings, TimeSource time, ObjectMapper json) throws IOException {
    StudioSecurity.validateMode(settings, env);
    this.settings = settings;
    this.time = time;
    this.json = json;
    provider = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    provider.createContext("/api/v1/auth/sso/exchange", this::redeem);
    provider.start();
  }

  @Bean
  MeakeaClient meakeaClient() {
    return new MeakeaClient(URI.create("http://127.0.0.1:" + provider.getAddress().getPort()), APP_ID, key);
  }

  @Bean
  @Order(0)
  ApplicationRunner seedSimulatorMembers(JdbcTemplate jdbc) {
    return args -> {
      for (Persona persona : PERSONAS) {
        if (persona.initialRole() == null) continue;
        Identity identity = persona.identity();
        jdbc.update("""
            INSERT INTO studio_member(id, display_name, roles, active) VALUES (?, ?, ARRAY[?]::text[], true)
            ON CONFLICT (id) DO NOTHING
            """, identity.id(), identity.displayName(), persona.initialRole().name());
      }
    };
  }

  /** The first test account that starts with this role. */
  static UUID firstWith(StudioRole role) {
    return PERSONAS.stream().filter(persona -> persona.initialRole() == role).findFirst().orElseThrow().identity().id();
  }

  List<Identity> identities() {
    return PERSONAS.stream().map(Persona::identity).toList();
  }

  Ticket launch(UUID id) {
    if (identities().stream().noneMatch(identity -> identity.id().equals(id))) {
      throw ApiException.field("userId", FieldErrorCode.INVALID_FORMAT, "Select a simulator identity.");
    }
    Instant now = time.now();
    pending.values().removeIf(grant -> !now.isBefore(grant.expiresAt()));
    String code = "mk_sso_" + UUID.randomUUID();
    pending.put(code, new Grant(id, now.plus(settings.ticketTtl())));
    return new Ticket(code, APP_ID);
  }

  private void redeem(HttpExchange exchange) throws IOException {
    try (exchange) {
      if (!"POST".equals(exchange.getRequestMethod())
          || !key.equals(exchange.getRequestHeaders().getFirst("X-Tenant-App-Key"))) {
        exchange.sendResponseHeaders(403, -1);
        return;
      }
      Ticket ticket;
      try {
        ticket = json.readValue(exchange.getRequestBody().readNBytes(1024), Ticket.class);
      } catch (JacksonException ex) {
        exchange.sendResponseHeaders(400, -1);
        return;
      }
      Grant grant = ticket != null && ticket.code() != null && APP_ID.equals(ticket.appId())
          ? pending.remove(ticket.code()) : null;
      if (grant == null || !time.now().isBefore(grant.expiresAt())) {
        exchange.sendResponseHeaders(401, -1);
        return;
      }
      byte[] body = json.writeValueAsBytes(
          Map.of("valid", true, "userId", grant.userId(), "clientRole", "CLIENT"));
      exchange.getResponseHeaders().set("Content-Type", "application/json");
      exchange.sendResponseHeaders(200, body.length);
      exchange.getResponseBody().write(body);
    }
  }

  @Override
  public void close() {
    provider.stop(0);
  }
}
