package com.khmercanvas.api.base.error;

import org.springframework.http.HttpStatus;

/** Stable error codes returned as {@code code} in every error body. */
public enum ErrorCode {
  UNAUTHENTICATED(HttpStatus.UNAUTHORIZED),
  FORBIDDEN(HttpStatus.FORBIDDEN),
  IDENTITY_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE),
  /** MEAKEA refused this app, most likely its key. Trying again does not help; the log has the details. */
  IDENTITY_REJECTED(HttpStatus.BAD_GATEWAY),
  /** Missing or invalid fields; see {@code fieldErrors} (and {@code issues} for artwork). */
  VALIDATION(HttpStatus.UNPROCESSABLE_CONTENT),
  /** The record changed since the client loaded it (version or revision differs). */
  STALE(HttpStatus.CONFLICT),
  /** The action does not apply to the revision's current status. */
  INVALID_STATE(HttpStatus.CONFLICT),
  /** Unknown ID, or any unpublished asset requested from a public endpoint. */
  NOT_FOUND(HttpStatus.NOT_FOUND),
  /** The body is not valid JSON, or a required part or parameter is missing. */
  BAD_REQUEST(HttpStatus.BAD_REQUEST),
  /** An uploaded file or a request body is larger than allowed. */
  PAYLOAD_TOO_LARGE(HttpStatus.CONTENT_TOO_LARGE),
  UNSUPPORTED_MEDIA_TYPE(HttpStatus.UNSUPPORTED_MEDIA_TYPE),
  METHOD_NOT_ALLOWED(HttpStatus.METHOD_NOT_ALLOWED),
  /** Node.js or the built packages are missing, or every converter slot is busy. */
  CONVERTER_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE),
  /** The converter crashed, timed out or returned unreadable output. */
  CONVERTER_FAILED(HttpStatus.BAD_GATEWAY),
  INTERNAL(HttpStatus.INTERNAL_SERVER_ERROR);

  private final HttpStatus status;

  ErrorCode(HttpStatus status) {
    this.status = status;
  }

  public HttpStatus status() {
    return status;
  }
}
