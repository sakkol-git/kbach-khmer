package com.khmercanvas.api.application.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.khmercanvas.api.base.support.ApiEnum;

/** A cultural reviewer's decision on one claim. JSON: "accepted", "disputed" or "rejected". */
public enum ClaimVerdict implements ApiEnum {
  /** Shown to visitors once the revision is published. */
  ACCEPTED,
  /** Sources or experts differ. Kept in the record with the reason, and private. */
  DISPUTED,
  REJECTED;

  @JsonValue
  @Override
  public String apiValue() {
    return ApiEnum.valueOf(this);
  }

  @JsonCreator
  public static ClaimVerdict fromApiValue(String value) {
    return ApiEnum.parse(ClaimVerdict.class, value);
  }
}
