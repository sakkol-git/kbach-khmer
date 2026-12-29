package com.khmercanvas.api.application.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.khmercanvas.api.base.support.ApiEnum;

/**
 * History entries. JSON: created, saved, artwork-replaced, submitted, changes-requested, approved,
 * culturally-approved, published, revision-started.
 */
public enum EventType implements ApiEnum {
  CREATED,
  SAVED,
  ARTWORK_REPLACED,
  SUBMITTED,
  CHANGES_REQUESTED,
  APPROVED,
  CULTURALLY_APPROVED,
  PUBLISHED,
  REVISION_STARTED;

  /** The website's name for this value, used in JSON and query parameters. */
  @JsonValue
  @Override
  public String apiValue() {
    return ApiEnum.valueOf(this);
  }

  @JsonCreator
  public static EventType fromApiValue(String value) {
    return ApiEnum.parse(EventType.class, value);
  }
}
