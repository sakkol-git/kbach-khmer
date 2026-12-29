package com.khmercanvas.api.base.error;

/**
 * What kind of problem a request field has, so that a client can explain it in its own language.
 * The English text in {@code fieldErrors} can be more precise than its code.
 */
public enum FieldErrorCode {
  /** Missing or empty. */
  REQUIRED,
  TOO_LONG,
  TOO_SHORT,
  /** Not one of the allowed values, or not written in the expected form. */
  INVALID_FORMAT,
  /** Contains control characters. */
  CONTROL_CHARACTERS,
  /** The ID belongs to another application. */
  TAKEN,
  /** The ID is kept for the package's own development fixtures. */
  RESERVED,
  /** The artwork, or its source file, cannot be used; {@code issues} can say why. */
  ARTWORK_INVALID
}
