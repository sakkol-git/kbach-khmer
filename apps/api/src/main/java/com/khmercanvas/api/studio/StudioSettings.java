package com.khmercanvas.api.studio;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties("khmercanvas.studio")
public record StudioSettings(
    @DefaultValue("disabled") Mode mode,
    @DefaultValue("120s") Duration ticketTtl,
    @DefaultValue("") String demoAccessCode) {

  /** LOCAL and SIMULATOR stay on one machine. DEMO is the simulator on a public test server, behind a code. */
  public enum Mode { DISABLED, LOCAL, SIMULATOR, DEMO }

  static final int MIN_CODE_LENGTH = 20;

  public StudioSettings {
    if (ticketTtl.isNegative() || ticketTtl.isZero() || ticketTtl.compareTo(Duration.ofSeconds(120)) > 0) {
      throw new IllegalArgumentException("Studio tickets must expire within 120 seconds.");
    }
    // Spring binds a reference that it cannot resolve as its literal text, which is not a secret.
    if (mode == Mode.DEMO
        && (demoAccessCode.strip().length() < MIN_CODE_LENGTH || demoAccessCode.contains("${"))) {
      throw new IllegalArgumentException(
          "Demo mode needs khmercanvas.studio.demo-access-code with at least " + MIN_CODE_LENGTH + " characters.");
    }
    demoAccessCode = demoAccessCode.strip();
  }

  /** Test identities with sessions and role checks, on this machine or in a demo. */
  boolean simulator() {
    return mode == Mode.SIMULATOR || mode == Mode.DEMO;
  }

  /** A public test server: every review recorded here is a test, not a real decision. */
  public boolean demo() {
    return mode == Mode.DEMO;
  }

  /** The modes that must never leave this machine. */
  boolean loopbackOnly() {
    return mode == Mode.LOCAL || mode == Mode.SIMULATOR;
  }
}
