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
public class StudioSecurity {

  private static final Set<String> LOOPBACK = Set.of("127.0.0.1", "localhost", "::1");

  public static void validateMode(StudioSettings settings, Environment env) {
    if (settings.signIn() && !Arrays.equals(env.getActiveProfiles(), new String[] {"production"})
        && !Arrays.equals(env.getActiveProfiles(), new String[] {"local"})) {
      throw new IllegalStateException("Studio MEAKEA mode requires only the production or the local profile.");
    }
  }

  /** The API reference is for development: only the local profile, and only on this machine. */
  static boolean documentsTheApi(Environment env) {
    return Arrays.equals(env.getActiveProfiles(), new String[] {"local"})
        && LOOPBACK.contains(env.getProperty("server.address", ""));
  }

  @Bean
  HttpSessionCsrfTokenRepository csrfTokens() {
    return new HttpSessionCsrfTokenRepository();
  }

  @Bean
  SecurityFilterChain studioSecurityFilterChain(HttpSecurity http, Environment env, StudioSettings settings,
      StudioMembers members, ObjectMapper json, HttpSessionCsrfTokenRepository tokens) {
    validateMode(settings, env);
    boolean documented = documentsTheApi(env);
    http.cors(Customizer.withDefaults())
        .securityContext(context -> context.securityContextRepository(new NullSecurityContextRepository()))
        .requestCache(cache -> cache.disable())
        .logout(logout -> logout.disable())
        .csrf(csrf -> csrf.csrfTokenRepository(tokens))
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
          if (documented) {
            routes.requestMatchers(HttpMethod.GET, "/v3/api-docs", "/v3/api-docs/**",
                "/swagger-ui.html", "/swagger-ui/**").permitAll();
          }
          if (settings.signIn()) {
            routes.requestMatchers(HttpMethod.POST, "/api/studio/callback", "/api/studio/qr",
                    "/api/studio/qr/status", "/api/studio/qr/cancel").permitAll()
                .requestMatchers("/api/studio/members/**").hasRole("ADMIN")
                .requestMatchers("/api/studio/logout", "/api/applications/**", "/api/sources/**").authenticated();
          }
          routes.anyRequest().denyAll();
        });
    if (settings.signIn()) {
      http.addFilterBefore(new StudioSessionFilter(members), CsrfFilter.class);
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
