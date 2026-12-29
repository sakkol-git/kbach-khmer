package com.khmercanvas.api.studio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.khmercanvas.api.studio.StudioSettings.Mode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.mock.env.MockEnvironment;

import java.time.Duration;

/** Neither a simulated login nor an anonymous local workspace belongs on a shared listener. */
class StudioSecurityTests {

  @ParameterizedTest
  @EnumSource(value = Mode.class, names = {"LOCAL", "SIMULATOR"})
  void requiresAnExplicitLocalProfileAndLoopbackListener(Mode mode) {
    var settings = new StudioSettings(mode, Duration.ofSeconds(120), "");
    var env = new MockEnvironment().withProperty("server.address", "127.0.0.1");
    assertThatThrownBy(() -> StudioSecurity.validateMode(settings, env)).isInstanceOf(IllegalStateException.class);
    env.setActiveProfiles("local", "production");
    assertThatThrownBy(() -> StudioSecurity.validateMode(settings, env)).isInstanceOf(IllegalStateException.class);

    env.setActiveProfiles("local");
    assertThatCode(() -> StudioSecurity.validateMode(settings, env)).doesNotThrowAnyException();
    env.setProperty("server.address", "0.0.0.0");
    assertThatThrownBy(() -> StudioSecurity.validateMode(settings, env)).isInstanceOf(IllegalStateException.class);
  }

  @Test
  void aDemoRequiresItsOwnProfileAndALongCode() {
    var settings = new StudioSettings(Mode.DEMO, Duration.ofSeconds(120), "a-test-code-of-20-chars");
    var env = new MockEnvironment().withProperty("server.address", "0.0.0.0");
    for (String[] profiles : new String[][] {{}, {"production"}, {"local"}, {"demo", "production"}}) {
      env.setActiveProfiles(profiles);
      assertThatThrownBy(() -> StudioSecurity.validateMode(settings, env)).isInstanceOf(IllegalStateException.class);
    }
    env.setActiveProfiles("demo");
    assertThatCode(() -> StudioSecurity.validateMode(settings, env)).doesNotThrowAnyException();

    for (String code : new String[] {"", "short", " ".repeat(30), "${KHMERCANVAS_DEMO_ACCESS_CODE}"}) {
      assertThatThrownBy(() -> new StudioSettings(Mode.DEMO, Duration.ofSeconds(120), code))
          .isInstanceOf(IllegalArgumentException.class);
    }
  }

  @Test
  void theDemoProfileDoesNotStartWithoutACode() {
    var runner = new ApplicationContextRunner()
        .withInitializer(new ConfigDataApplicationContextInitializer())
        .withUserConfiguration(DemoSettings.class)
        .withPropertyValues("spring.profiles.active=demo", "KHMERCANVAS_ALLOWED_ORIGINS=https://demo.example");
    runner.run(context -> assertThat(context).hasFailed().getFailure()
        .rootCause().hasMessageContaining("demo-access-code"));
    runner.withPropertyValues("KHMERCANVAS_DEMO_ACCESS_CODE=a-test-code-of-20-chars")
        .run(context -> assertThat(context).hasNotFailed());
  }

  @EnableConfigurationProperties(StudioSettings.class)
  static class DemoSettings {}
}
