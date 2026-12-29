package com.khmercanvas.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.khmercanvas.api.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

/** A deployment without an enabled local Studio must still serve the public catalog. */
@ActiveProfiles(value = "test", inheritProfiles = false)
@TestPropertySource(inheritProperties = false, properties = "khmercanvas.studio.mode=disabled")
class StudioDisabledIntegrationTests extends IntegrationTest {

  @Test
  void publicCatalogWorksWithoutExposingStudioOrItsSimulator() {
    assertThat(http.get("/api/public/assets").status()).isEqualTo(200);
    var session = http.get("/api/studio/session");
    assertThat(session.status()).isEqualTo(200);
    assertThat(session.body().get("mode").asString()).isEqualTo("disabled");
    assertThat(session.body().get("identities").size()).isZero();
    assertThat(http.get("/api/applications").status()).isEqualTo(401);
    assertThat(http.get("/api/studio/members").status()).isEqualTo(401);
    assertThat(http.get("/v3/api-docs").status()).isEqualTo(401);
    assertThat(http.post("/api/studio/simulator/launch", null).status()).isIn(401, 403, 404);
  }
}
