package com.khmercanvas.api.support;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.ObjectMapper;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;

/**
 * Base for tests that run the whole API over HTTP against a real PostgreSQL in a throwaway
 * container.
 *
 * <p>Isolation from development data: application.yaml reads POSTGRES_* from apps/api/.env, which
 * points at the developer's database. Every datasource and Flyway connection property is replaced
 * here with the container's, which take precedence over .env and environment variables, and
 * {@link #onTheTestContainer()} fails any test that would run against another database. Tests
 * never drop or reset anything; each one uses its own IDs.
 */
@ActiveProfiles("local")
@TestPropertySource(
    properties = {
      "khmercanvas.studio.mode=meakea",
      "khmercanvas.studio.meakea.app-id=" + MeakeaGateway.APP,
      "khmercanvas.studio.meakea.app-key=" + MeakeaGateway.KEY
    })
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
public abstract class IntegrationTest {

  /** Started once for all test classes; Testcontainers' Ryuk removes it when the JVM exits. */
  protected static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:18.6-alpine");

  /** Stands in for MEAKEA. Everyone who signs in during these tests comes through it. */
  protected static final MeakeaGateway MEAKEA = new MeakeaGateway();

  protected static final String SESSION = "/api/studio/session";
  protected static final String CALLBACK = "/api/studio/callback";
  protected static final String CSRF = "X-CSRF-TOKEN";

  static {
    POSTGRES.start();
  }

  @DynamicPropertySource
  static void database(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
    registry.add("spring.datasource.username", POSTGRES::getUsername);
    registry.add("spring.datasource.password", POSTGRES::getPassword);
    registry.add("spring.flyway.url", POSTGRES::getJdbcUrl);
    registry.add("spring.flyway.user", POSTGRES::getUsername);
    registry.add("spring.flyway.password", POSTGRES::getPassword);
  }

  @DynamicPropertySource
  static void gateway(DynamicPropertyRegistry registry) {
    registry.add("khmercanvas.studio.meakea.gateway", MEAKEA::address);
  }

  @LocalServerPort protected int port;
  @Autowired protected ObjectMapper json;
  @Autowired protected JdbcTemplate jdbc;
  @Autowired private DataSource dataSource;

  protected Http http;

  @BeforeEach
  void onTheTestContainer() throws SQLException {
    try (Connection connection = dataSource.getConnection()) {
      assertThat(connection.getMetaData().getURL()).isEqualTo(POSTGRES.getJdbcUrl());
    }
    http = new Http("http://localhost:" + port, json);
  }

  /** A browser that nobody has signed in on. */
  protected Http newSession() {
    Http browser = http.browser();
    return browser.withHeader(CSRF, browser.get(SESSION).body().get("csrfToken").asString());
  }

  /** A browser in which this person opened Studio from MEAKEA. */
  protected Http login(String id) {
    Http browser = newSession();
    var response = browser.post(CALLBACK, MEAKEA.launch(id));
    assertThat(response.status()).as(String.valueOf(response.body())).isEqualTo(200);
    assertThat(response.body().at("/member/id").asString()).isEqualTo(id);
    return browser.withHeader(CSRF, response.body().get("csrfToken").asString());
  }

  protected void addMember(String id, String role) {
    jdbc.update("""
        INSERT INTO studio_member (id, display_name, active, roles) VALUES (?::uuid, ?, true, ARRAY[?]::text[])
        ON CONFLICT DO NOTHING
        """, id, "Test " + role, role);
  }

  /** A unique, valid application ID for one test. */
  protected static String uniqueId(String prefix) {
    return prefix + "-" + Long.toString(System.nanoTime(), 36);
  }
}
