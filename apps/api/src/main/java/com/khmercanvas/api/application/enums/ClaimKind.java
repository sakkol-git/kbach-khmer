package com.khmercanvas.api.application.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;
import com.khmercanvas.api.base.support.ApiEnum;

/** What a cultural claim rests on. JSON: "documented", "advice" or "project-choice". */
public enum ClaimKind implements ApiEnum {
  /** A name, meaning or use recorded in a source. */
  DOCUMENTED,
  /** Guidance from an artist or expert. */
  ADVICE,
  /** An adaptation or limit chosen by the project; the source names its author and reason. */
  PROJECT_CHOICE;

  @JsonValue
  @Override
  public String apiValue() {
    return ApiEnum.valueOf(this);
  }

  @JsonCreator
  public static ClaimKind fromApiValue(String value) {
    return ApiEnum.parse(ClaimKind.class, value);
  }
}
