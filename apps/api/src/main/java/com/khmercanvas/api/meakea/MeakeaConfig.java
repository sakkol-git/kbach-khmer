package com.khmercanvas.api.meakea;

import com.khmercanvas.api.studio.StudioSettings;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.net.URI;

/** The connection to MEAKEA, only in the mode that uses it. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "khmercanvas.studio.mode", havingValue = "meakea")
class MeakeaConfig {

  @Bean
  MeakeaClient liveMeakeaClient(StudioSettings settings) {
    MeakeaSettings app = settings.meakea();
    return new MeakeaClient(URI.create(app.gateway()), app.appId(), app.appKey());
  }
}
