package com.khmercanvas.api.studio;

import com.khmercanvas.api.base.error.ApiError;
import com.khmercanvas.api.base.error.ErrorCode;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.NullSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.util.Arrays;
import java.util.Set;

@Configuration
@EnableConfigurationProperties(StudioSettings.class)
class StudioSecurity {

  static final Set<String> LOOPBACK = Set.of("127.0.0.1", "localhost", "::1", "[::1]", "0:0:0:0:0:0:0:1");

  static void validateMode(StudioSettings settings, Environment env) {
    if (settings.demo() && !Arrays.equals(env.getActiveProfiles(), new String[] {"demo"})) {
      throw new IllegalStateException("Studio demo mode requires only the demo profile.");
    }
    if (!settings.loopbackOnly()) return;
    if (!Arrays.equals(env.getActiveProfiles(), new String[] {"local"})
        || !LOOPBACK.contains(env.getProperty("server.address", ""))) {
      throw new IllegalStateException("Studio development modes require only the local profile and a loopback address.");
    }
  }

  @Bean
  HttpSessionCsrfTokenRepository csrfTokens() {
    return new HttpSessionCsrfTokenRepository();
  }

  @Bean
  SecurityFilterChain studioSecurityFilterChain(HttpSecurity http, Environment env, StudioSettings settings,
      StudioMembers members, ObjectMapper json, HttpSessionCsrfTokenRepository tokens) {
    validateMode(settings, env);
    boolean local = settings.mode() == StudioSettings.Mode.LOCAL;
    http.cors(Customizer.withDefaults())
        .securityContext(context -> context.securityContextRepository(new NullSecurityContextRepository()))
        .requestCache(cache -> cache.disable())
        .logout(logout -> logout.disable())
        .csrf(csrf -> {
          if (local) csrf.disable();
          else csrf.csrfTokenRepository(tokens);
        })
        .exceptionHandling(errors -> errors
            .authenticationEntryPoint((request, response, error) ->
                fail(response, json, ErrorCode.UNAUTHENTICATED, "Sign in to Studio."))
            .accessDeniedHandler((request, response, error) ->
                fail(response, json, ErrorCode.FORBIDDEN, "Access denied. Check permissions or refresh your session.")))
        .authorizeHttpRequests(routes -> {
          routes.requestMatchers(HttpMethod.GET, "/api/public/assets", "/api/public/assets/**",
              "/api/studio/session").permitAll();
          // The same answer without its body: uptime checks and link checkers ask this way.
          routes.requestMatchers(HttpMethod.HEAD, "/api/public/assets", "/api/public/assets/**").permitAll();
          if (settings.loopbackOnly()) {
            routes.requestMatchers(HttpMethod.GET, "/v3/api-docs", "/v3/api-docs/**",
                "/swagger-ui.html", "/swagger-ui/**").permitAll();
          }
          if (settings.simulator()) {
            routes.requestMatchers(HttpMethod.POST, "/api/studio/simulator/launch", "/api/studio/callback").permitAll()
                .requestMatchers("/api/studio/members/**").hasRole("ADMIN")
                .requestMatchers("/api/studio/logout", "/api/applications/**", "/api/sources/**").authenticated();
          }
          if (settings.demo()) routes.requestMatchers(HttpMethod.POST, "/api/studio/demo/access").permitAll();
          if (local) routes.requestMatchers("/api/**").permitAll();
          routes.anyRequest().denyAll();
        });
    if (settings.mode() != StudioSettings.Mode.DISABLED) {
      http.addFilterBefore(new StudioSessionFilter(settings, members), CsrfFilter.class);
    }
    return http.build();
  }

  private static void fail(HttpServletResponse response, ObjectMapper json, ErrorCode code, String message)
      throws IOException {
    response.setStatus(code.status().value());
    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
    json.writeValue(response.getOutputStream(), ApiError.of(code, message));
  }
}
