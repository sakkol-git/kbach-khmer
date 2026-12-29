package com.khmercanvas.api.studio;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.khmercanvas.api.studio.StudioSettings.Mode;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.mock.env.MockEnvironment;

import java.time.Duration;

/** Neither a simulated login nor an anonymous local workspace belongs on a shared listener. */
class StudioSecurityTests {

  @ParameterizedTest
  @EnumSource(value = Mode.class, names = {"LOCAL", "SIMULATOR"})
  void requiresAnExplicitLocalProfileAndLoopbackListener(Mode mode) {
    var settings = new StudioSettings(mode, Duration.ofSeconds(120));
    var env = new MockEnvironment().withProperty("server.address", "127.0.0.1");
    assertThatThrownBy(() -> StudioSecurity.validateLocalMode(settings, env)).isInstanceOf(IllegalStateException.class);
    env.setActiveProfiles("local", "production");
    assertThatThrownBy(() -> StudioSecurity.validateLocalMode(settings, env)).isInstanceOf(IllegalStateException.class);

    env.setActiveProfiles("local");
    assertThatCode(() -> StudioSecurity.validateLocalMode(settings, env)).doesNotThrowAnyException();
    env.setProperty("server.address", "0.0.0.0");
    assertThatThrownBy(() -> StudioSecurity.validateLocalMode(settings, env)).isInstanceOf(IllegalStateException.class);
  }
}
