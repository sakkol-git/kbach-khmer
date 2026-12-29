package com.khmercanvas.api.base.support;

/**
 * An enum whose JSON and query-parameter value differs from its Java name. The API uses the
 * website's lowercase, hyphenated names (for example {@code CHANGES_REQUESTED} is
 * {@code "changes-requested"}); the database stores the Java name.
 */
public interface ApiEnum {

  String apiValue();

  /** The constant whose {@link #apiValue()} is {@code value}; unknown values are rejected. */
  static <E extends Enum<E> & ApiEnum> E parse(Class<E> type, String value) {
    for (E constant : type.getEnumConstants()) {
      if (constant.apiValue().equals(value)) return constant;
    }
    throw new IllegalArgumentException("Unsupported value: " + value);
  }

  /** The Java constant name converted to the API form, e.g. HORIZONTAL_BORDER to horizontal-border. */
  static String valueOf(Enum<?> constant) {
    return constant.name().toLowerCase(java.util.Locale.ROOT).replace('_', '-');
  }
}
