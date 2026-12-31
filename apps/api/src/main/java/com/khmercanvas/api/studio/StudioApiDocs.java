package com.khmercanvas.api.studio;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.ObjectSchema;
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
        .addOpenApiCustomizer(api -> {
          api.setInfo(new Info().title("KhmerCanvas public catalog").version("1.0.0")
              .description("Published Khmer ornament assets. Read-only, without sign-in."));
          describeAsset(api);
        })
        .build();
  }

  @Bean
  GroupedOpenApi internalDocumentation() {
    return GroupedOpenApi.builder().group("internal").pathsToMatch("/api/**")
        .addOpenApiCustomizer(studioDocumentation()).build();
  }

  @Bean
  OpenApiCustomizer studioDocumentation() {
    return api -> {
      api.setInfo(new Info().title("KhmerCanvas Studio and catalog").version("1")
          .description("Internal development reference. Use the public-catalog group for anonymous routes."));
      describeAsset(api);
    };
  }

  /** The drawing itself: its fields depend on the kind, and the kbach-khmer package reads them. */
  private static void describeAsset(OpenAPI api) {
    api.schema("AssetDefinition", new ObjectSchema().additionalProperties(true)
        .description("The asset definition that the kbach-khmer package renders. Its fields depend on the kind."));
  }
}
