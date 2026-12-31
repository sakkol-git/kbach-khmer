package com.khmercanvas.api.base.config;

import com.khmercanvas.api.base.support.ApiEnum;
import com.khmercanvas.api.base.web.RequestSizeLimitFilter;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.convert.converter.Converter;
import org.springframework.core.convert.converter.ConverterFactory;
import org.springframework.format.FormatterRegistry;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.config.annotation.ContentNegotiationConfigurer;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@EnableConfigurationProperties(ApiProperties.class)
public class WebConfig implements WebMvcConfigurer {

  private final ApiProperties properties;

  public WebConfig(ApiProperties properties) {
    this.properties = properties;
  }

  /**
   * Every answer is JSON (a downloaded file sets its own type). A caller that prefers something
   * else still gets it, errors included, instead of a failure that reads as "Sign in to Studio".
   */
  @Override
  public void configureContentNegotiation(ContentNegotiationConfigurer configurer) {
    configurer.ignoreAcceptHeader(true).defaultContentType(MediaType.APPLICATION_JSON);
  }

  @Override
  public void addCorsMappings(CorsRegistry registry) {
    // Any website may read the published catalog, but never with a visitor's cookies. The first
    // matching rule applies, so this one must come before the rule for the rest of the API.
    registry
        .addMapping("/api/public/assets/**")
        .allowedOrigins("*")
        .allowedMethods("GET")
        .allowCredentials(false)
        .maxAge(3600);
    registry
        .addMapping("/api/**")
        .allowedOrigins(properties.cors().allowedOrigins().toArray(String[]::new))
        .allowedMethods("GET", "POST", "PUT", "OPTIONS")
        .allowedHeaders("Content-Type", "X-CSRF-TOKEN")
        .allowCredentials(true)
        .exposedHeaders("Content-Disposition")
        .maxAge(3600);
  }

  /** Query parameters use the same values as JSON, e.g. {@code ?kind=horizontal-border}. */
  @Override
  public void addFormatters(FormatterRegistry registry) {
    registry.addConverterFactory(new ApiEnumConverterFactory());
  }

  @Bean
  FilterRegistrationBean<RequestSizeLimitFilter> requestSizeLimitFilter() {
    var registration =
        new FilterRegistrationBean<>(
            new RequestSizeLimitFilter(properties.limits().maxJsonBody().toBytes()));
    registration.addUrlPatterns("/api/*");
    registration.setOrder(Ordered.HIGHEST_PRECEDENCE + 10);
    return registration;
  }

  @SuppressWarnings({"rawtypes", "unchecked"})
  private static final class ApiEnumConverterFactory implements ConverterFactory<String, Enum> {
    @Override
    public <T extends Enum> Converter<String, T> getConverter(Class<T> targetType) {
      if (ApiEnum.class.isAssignableFrom(targetType)) {
        return source -> (T) ApiEnum.parse((Class) targetType, source.trim());
      }
      return source -> (T) Enum.valueOf(targetType, source.trim());
    }
  }
}
