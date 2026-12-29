package com.khmercanvas.api.base.support;

import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * The current time, cut to microseconds: PostgreSQL stores no finer precision, so values in a
 * response match the same values read back later.
 */
@Component
public class TimeSource {

  private final Clock clock = Clock.systemUTC();

  public Instant now() {
    return Instant.now(clock).truncatedTo(ChronoUnit.MICROS);
  }
}
