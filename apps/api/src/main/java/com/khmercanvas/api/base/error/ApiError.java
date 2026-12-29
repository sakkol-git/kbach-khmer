package com.khmercanvas.api.base.error;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;
import java.util.Map;

/**
 * Body of every error response. {@code fieldErrors} names request fields (for example
 * {@code nameEn}, {@code artwork}, {@code id}, {@code reason}, {@code expectedVersion});
 * {@code fieldErrorCodes} gives the kind of problem of each of those fields, for translation;
 * {@code issues} lists the SVG importer's findings when artwork is refused.
 */
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public record ApiError(
    ErrorCode code,
    String message,
    Map<String, String> fieldErrors,
    Map<String, FieldErrorCode> fieldErrorCodes,
    List<Map<String, Object>> issues) {

  public static ApiError of(ErrorCode code, String message) {
    return new ApiError(code, message, Map.of(), Map.of(), List.of());
  }

  static ApiError validation(String message, FieldErrors errors) {
    return new ApiError(
        ErrorCode.VALIDATION, message, errors.messages(), errors.codes(), List.of());
  }
}
