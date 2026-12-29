package com.khmercanvas.api.application.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.khmercanvas.api.base.support.ApiEnum;

/** The role used for a specific workflow event, preserved even if membership later changes. */
public enum ActorRole implements ApiEnum {
  DESIGNER,
  REVIEWER,
  CULTURAL_REVIEWER,
  PUBLISHER;

  /** The website's name for this value, used in JSON and query parameters. */
  @JsonValue
  @Override
  public String apiValue() {
    return ApiEnum.valueOf(this);
  }

  @JsonCreator
  public static ActorRole fromApiValue(String value) {
    return ApiEnum.parse(ActorRole.class, value);
  }
}
