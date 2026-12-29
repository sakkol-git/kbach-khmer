package com.khmercanvas.api.application.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.khmercanvas.api.base.support.ApiEnum;

/** The outcome of a cultural review. JSON: approved, changes-requested. */
public enum CulturalDecision implements ApiEnum {
  APPROVED,
  CHANGES_REQUESTED;

  /** The website's name for this value, used in JSON and query parameters. */
  @JsonValue
  @Override
  public String apiValue() {
    return ApiEnum.valueOf(this);
  }

  @JsonCreator
  public static CulturalDecision fromApiValue(String value) {
    return ApiEnum.parse(CulturalDecision.class, value);
  }
}
