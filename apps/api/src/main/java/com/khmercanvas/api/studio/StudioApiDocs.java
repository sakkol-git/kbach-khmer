package com.khmercanvas.api.studio;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.models.GroupedOpenApi;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Keep the catalog-only export independent of the internal OpenAPI contract. */
@Configuration
class StudioApiDocs {

  @Bean
  GroupedOpenApi catalogDocumentation() {
    return GroupedOpenApi.builder().group("public-catalog").pathsToMatch("/api/public/**")
        .addOpenApiCustomizer(api -> api.setInfo(new Info().title("KhmerCanvas public catalog")
            .version("1").description("Anonymous read access to published asset definitions.")))
        .build();
  }

  @Bean
  GroupedOpenApi internalDocumentation(StudioSettings settings) {
    return GroupedOpenApi.builder().group("internal").pathsToMatch("/api/**")
        .addOpenApiCustomizer(studioDocumentation(settings)).build();
  }

  @Bean
  OpenApiCustomizer studioDocumentation(StudioSettings settings) {
    return api -> {
      api.setInfo(new Info().title("KhmerCanvas Studio and catalog").version("1")
          .description("Internal development reference. Use the public-catalog group for anonymous routes."));
      if (!settings.simulator()) return;
      Components components = api.getComponents();
      components.addSecuritySchemes("studioSession", new SecurityScheme().type(SecurityScheme.Type.APIKEY)
          .in(SecurityScheme.In.COOKIE).name("KC_STUDIO"));
      components.addSecuritySchemes("csrf", new SecurityScheme().type(SecurityScheme.Type.APIKEY)
          .in(SecurityScheme.In.HEADER).name("X-CSRF-TOKEN")
          .description("Use csrfToken from GET /api/studio/session. Refresh after login."));
      api.getPaths().forEach((path, item) -> {
        if (path.startsWith("/api/public/") || path.equals("/api/studio/session")) return;
        item.readOperationsMap().forEach((method, operation) -> {
          var requirement = new SecurityRequirement();
          if (!path.equals("/api/studio/simulator/launch") && !path.equals("/api/studio/callback")) {
            requirement.addList("studioSession");
          }
          if (!method.name().equals("GET")) requirement.addList("csrf");
          operation.addSecurityItem(requirement);
          operation.getResponses().addApiResponse("401", new ApiResponse().description("Sign-in required or expired"));
          operation.getResponses().addApiResponse("403", new ApiResponse().description("Forbidden or invalid CSRF token"));
        });
      });
    };
  }
}
