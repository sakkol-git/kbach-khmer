package com.khmercanvas.api.base.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.util.unit.DataSize;

import java.time.Duration;
import java.util.List;

/** Settings under {@code khmercanvas.*} in application.yaml. */
@ConfigurationProperties("khmercanvas")
public record ApiProperties(
    @DefaultValue Cors cors, @DefaultValue Converter converter, @DefaultValue Limits limits) {

  /**
   * Browser origins allowed to call /api/** (by default, the website's dev server). The published
   * catalog is the exception: any website may read it.
   */
  public record Cors(@DefaultValue("http://localhost:3000") List<String> allowedOrigins) {
    public Cors {
      for (String origin : allowedOrigins) {
        // Browsers send exactly this form, so anything else (a trailing slash, a path, an unset
        // environment variable's placeholder) would silently never match.
        if (!origin.matches("https?://[a-z0-9.-]+(:\\d+)?")) {
          throw new IllegalArgumentException(
              "khmercanvas.cors.allowed-origins needs origins like https://example.org, not \"" + origin + "\".");
        }
      }
    }
  }

  /** The Node.js bridge to packages/svg-import and the library. */
  public record Converter(
      @DefaultValue("node") String nodeCommand,
      /** Resolved from the working directory, which is apps/api for the documented commands. */
      @DefaultValue("node/svg-bridge.mjs") String script,
      @DefaultValue("15s") Duration timeout,
      @DefaultValue("2") int maxConcurrent,
      /** How long a request waits for a free converter slot before giving up. */
      @DefaultValue("5s") Duration queueTimeout,
      @DefaultValue("4MB") DataSize maxOutput) {}

  public record Limits(
      /** Largest JSON request body. Artwork geometry is the large part. */
      @DefaultValue("2MB") DataSize maxJsonBody,
      @DefaultValue("100") int maxPageSize) {}
}
