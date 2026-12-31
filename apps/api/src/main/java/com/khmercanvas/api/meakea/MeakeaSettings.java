package com.khmercanvas.api.meakea;

import org.springframework.boot.context.properties.bind.DefaultValue;

import java.net.URI;
import java.util.Set;

/**
 * What MEAKEA issues for a registered app. The key is a secret: only this server may know it.
 * {@code gateway} is MEAKEA's address with the prefix of its gateway, for example
 * {@code https://sit-meakea.site/api/backend/gateway}.
 */
public record MeakeaSettings(
    @DefaultValue("") String gateway, @DefaultValue("") String appId, @DefaultValue("") String appKey) {

  private static final Set<String> THIS_MACHINE = Set.of("localhost", "127.0.0.1");

  public MeakeaSettings {
    // Every path that is added to it starts with a slash.
    gateway = gateway.strip().replaceAll("/+$", "");
  }

  public void requireComplete() {
    for (String value : new String[] {gateway, appId, appKey}) {
      if (value.isBlank() || value.contains("${")) {
        throw new IllegalArgumentException(
            "MEAKEA mode needs khmercanvas.studio.meakea.gateway, app-id and app-key.");
      }
    }
    URI uri = URI.create(gateway);
    boolean encrypted = "https".equals(uri.getScheme());
    boolean local = "http".equals(uri.getScheme()) && THIS_MACHINE.contains(uri.getHost());
    if (uri.getHost() == null || uri.getQuery() != null || uri.getFragment() != null || !(encrypted || local)) {
      throw new IllegalArgumentException(
          "khmercanvas.studio.meakea.gateway must be an https:// address with the gateway's prefix.");
    }
  }

  /** Never the key: settings can reach a log. */
  @Override
  public String toString() {
    return "MeakeaSettings[gateway=" + gateway + ", appId=" + appId + "]";
  }
}
