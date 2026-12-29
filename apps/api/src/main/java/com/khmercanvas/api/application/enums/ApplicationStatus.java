package com.khmercanvas.api.application.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.khmercanvas.api.base.support.ApiEnum;

/** Status of one revision. JSON: draft, submitted, changes-requested, approved, published, superseded. */
public enum ApplicationStatus implements ApiEnum {
  DRAFT,
  SUBMITTED,
  CHANGES_REQUESTED,
  APPROVED,
  PUBLISHED,
  /** Was published; replaced by a later published revision. */
  SUPERSEDED;

  /** The website's name for this value, used in JSON and query parameters. */
  @JsonValue
  @Override
  public String apiValue() {
    return ApiEnum.valueOf(this);
  }

  @JsonCreator
  public static ApplicationStatus fromApiValue(String value) {
    return ApiEnum.parse(ApplicationStatus.class, value);
  }
}
