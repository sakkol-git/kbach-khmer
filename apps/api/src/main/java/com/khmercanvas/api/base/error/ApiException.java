package com.khmercanvas.api.base.error;

import java.util.List;
import java.util.Map;

/** An expected failure, returned to the client as an {@link ApiError}. */
public class ApiException extends RuntimeException {

  private final ErrorCode code;
  private final Map<String, String> fieldErrors;
  private final List<Map<String, Object>> issues;

  public ApiException(ErrorCode code, String message) {
    this(code, message, Map.of(), List.of());
  }

  public ApiException(
      ErrorCode code,
      String message,
      Map<String, String> fieldErrors,
      List<Map<String, Object>> issues) {
    super(message);
    this.code = code;
    this.fieldErrors = Map.copyOf(fieldErrors);
    this.issues = List.copyOf(issues);
  }

  public static ApiException notFound(String message) {
    return new ApiException(ErrorCode.NOT_FOUND, message);
  }

  public static ApiException validation(String message, Map<String, String> fieldErrors) {
    return new ApiException(ErrorCode.VALIDATION, message, fieldErrors, List.of());
  }

  public static ApiException field(String field, String message) {
    return validation(message, Map.of(field, message));
  }

  public ErrorCode code() {
    return code;
  }

  public Map<String, String> fieldErrors() {
    return fieldErrors;
  }

  public List<Map<String, Object>> issues() {
    return issues;
  }
}
