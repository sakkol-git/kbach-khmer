package com.khmercanvas.api.studio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.khmercanvas.api.meakea.MeakeaSettings;
import com.khmercanvas.api.studio.StudioSettings.Mode;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

/** What may run where: the live connection to MEAKEA, and the API reference. */
class StudioSecurityTests {

  private static final MeakeaSettings NO_APP = new MeakeaSettings("", "", "");

  @Test
  void theApiReferenceStaysOnADevelopersOwnMachine() {
    var env = new MockEnvironment().withProperty("server.address", "127.0.0.1");
    for (String[] profiles : new String[][] {{}, {"production"}, {"local", "production"}}) {
      env.setActiveProfiles(profiles);
      assertThat(StudioSecurity.documentsTheApi(env)).isFalse();
    }
    env.setActiveProfiles("local");
    assertThat(StudioSecurity.documentsTheApi(env)).isTrue();
    env.setProperty("server.address", "0.0.0.0");
    assertThat(StudioSecurity.documentsTheApi(env)).isFalse();
  }

  @Test
  void aLiveConnectionNeedsAnEncryptedGatewayAndAllItsCredentials() {
    for (MeakeaSettings app : new MeakeaSettings[] {
        NO_APP,
        new MeakeaSettings("https://gateway.example", "studio", ""),
        new MeakeaSettings("https://gateway.example", "studio", "${KHMERCANVAS_MEAKEA_APP_KEY}"),
        new MeakeaSettings("http://gateway.example", "studio", "key"),
        new MeakeaSettings("https://gateway.example/prefix?key=1", "studio", "key"),
        new MeakeaSettings("gateway.example", "studio", "key")}) {
      assertThatThrownBy(() -> live(app)).isInstanceOf(IllegalArgumentException.class);
    }
    var app = new MeakeaSettings("https://gateway.example/api/backend/gateway/", "studio", "secret-key");
    assertThat(app.gateway()).isEqualTo("https://gateway.example/api/backend/gateway");
    assertThat(live(app).toString()).doesNotContain("secret-key");

    var env = new MockEnvironment().withProperty("server.address", "0.0.0.0");
    for (String[] profiles : new String[][] {{}, {"demo"}, {"local", "production"}}) {
      env.setActiveProfiles(profiles);
      assertThatThrownBy(() -> StudioSecurity.validateMode(live(app), env)).isInstanceOf(IllegalStateException.class);
    }
    env.setActiveProfiles("production");
    assertThatCode(() -> StudioSecurity.validateMode(live(app), env)).doesNotThrowAnyException();
  }

  private static StudioSettings live(MeakeaSettings app) {
    return new StudioSettings(Mode.MEAKEA, app);
  }
}
