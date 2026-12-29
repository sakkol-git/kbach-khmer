package com.khmercanvas.api.base.config;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.List;

/** A mistyped website origin stops the start instead of silently blocking the website. */
class ApiPropertiesTests {

  @ParameterizedTest
  @ValueSource(strings = {"http://localhost:3000", "https://example.org", "https://web-1.example.app"})
  void acceptsOrigins(String origin) {
    assertThatCode(() -> new ApiProperties.Cors(List.of(origin))).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "*", "example.org", "https://example.org/", "https://example.org/catalog",
      "${KHMERCANVAS_ALLOWED_ORIGINS}"})
  void refusesAnythingElse(String origin) {
    assertThatThrownBy(() -> new ApiProperties.Cors(List.of(origin))).isInstanceOf(IllegalArgumentException.class);
  }
}
