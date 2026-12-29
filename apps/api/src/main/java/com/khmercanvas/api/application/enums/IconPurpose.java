package com.khmercanvas.api.application.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.khmercanvas.api.base.support.ApiEnum;

/** Icons only. JSON: "functional" or "decorative". */
public enum IconPurpose implements ApiEnum {
  FUNCTIONAL,
  DECORATIVE;

  /** The website's name for this value, used in JSON and query parameters. */
  @JsonValue
  @Override
  public String apiValue() {
    return ApiEnum.valueOf(this);
  }

  @JsonCreator
  public static IconPurpose fromApiValue(String value) {
    return ApiEnum.parse(IconPurpose.class, value);
  }
}
