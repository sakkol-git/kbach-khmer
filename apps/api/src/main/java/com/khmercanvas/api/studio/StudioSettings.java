package com.khmercanvas.api.studio;

import com.khmercanvas.api.meakea.MeakeaSettings;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties("khmercanvas.studio")
public record StudioSettings(@DefaultValue("disabled") Mode mode, @DefaultValue MeakeaSettings meakea) {

  /** MEAKEA signs in people who open Studio from the MEAKEA portal. There is no other way in. */
  public enum Mode { DISABLED, MEAKEA }

  public StudioSettings {
    if (mode == Mode.MEAKEA) meakea.requireComplete();
  }

  /** The mode with members, sessions and role checks. */
  boolean signIn() {
    return mode == Mode.MEAKEA;
  }
}
