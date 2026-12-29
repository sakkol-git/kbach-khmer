package com.khmercanvas.api.base.error;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/** The problems found in a request, one for each field: a code for clients and an English text. */
public final class FieldErrors {

  private final Map<String, String> messages = new LinkedHashMap<>();
  private final Map<String, FieldErrorCode> codes = new LinkedHashMap<>();

  public static FieldErrors of(String field, FieldErrorCode code, String message) {
    FieldErrors errors = new FieldErrors();
    errors.put(field, code, message);
    return errors;
  }

  /** Records a problem, replacing an earlier one of the same field. */
  public void put(String field, FieldErrorCode code, String message) {
    messages.put(field, message);
    codes.put(field, code);
  }

  public void putAll(FieldErrors other) {
    messages.putAll(other.messages);
    codes.putAll(other.codes);
  }

  public boolean has(String field) {
    return messages.containsKey(field);
  }

  public boolean isEmpty() {
    return messages.isEmpty();
  }

  public Map<String, String> messages() {
    return Collections.unmodifiableMap(messages);
  }

  public Map<String, FieldErrorCode> codes() {
    return Collections.unmodifiableMap(codes);
  }
}
