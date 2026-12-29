package com.khmercanvas.api.studio;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.time.Duration;

@ConfigurationProperties("khmercanvas.studio")
public record StudioSettings(@DefaultValue("disabled") Mode mode, @DefaultValue("120s") Duration ticketTtl) {

  public enum Mode { DISABLED, LOCAL, SIMULATOR }

  public StudioSettings {
    if (ticketTtl.isNegative() || ticketTtl.isZero() || ticketTtl.compareTo(Duration.ofSeconds(120)) > 0) {
      throw new IllegalArgumentException("Studio tickets must expire within 120 seconds.");
    }
  }

  boolean simulator() {
    return mode == Mode.SIMULATOR;
  }
}
