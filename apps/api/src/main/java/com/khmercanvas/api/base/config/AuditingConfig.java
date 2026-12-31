package com.khmercanvas.api.base.config;

import com.khmercanvas.api.base.support.TimeSource;
import com.khmercanvas.api.studio.StudioAccess;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.auditing.DateTimeProvider;
import org.springframework.data.domain.AuditorAware;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;

import java.util.Optional;

@Configuration
@EnableJpaAuditing(dateTimeProviderRef = "auditingDateTimeProvider")
public class AuditingConfig {

  /** Creator of records from before Studio had sign-in. Members never see those records. */
  public static final String LOCAL_AUDITOR = "local-dev";

  @Bean
  AuditorAware<String> auditorAware(StudioAccess access) {
    return () -> Optional.of(access.actor());
  }

  /** Audit timestamps use the same clock and precision as the rest of the API. */
  @Bean
  DateTimeProvider auditingDateTimeProvider(TimeSource time) {
    return () -> Optional.of(time.now());
  }
}
