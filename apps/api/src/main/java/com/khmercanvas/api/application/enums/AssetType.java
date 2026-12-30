package com.khmercanvas.api.application.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.khmercanvas.api.base.support.ApiEnum;

/** JSON: "icon", "horizontal-border" and "loader", as in the website and the library. */
public enum AssetType implements ApiEnum {
  ICON,
  HORIZONTAL_BORDER,
  /** A loading animation. */
  LOADER;

  /** The website's name for this value, used in JSON and query parameters. */
  @JsonValue
  @Override
  public String apiValue() {
    return ApiEnum.valueOf(this);
  }

  @JsonCreator
  public static AssetType fromApiValue(String value) {
    return ApiEnum.parse(AssetType.class, value);
  }
}
