package com.khmercanvas.api.base.error;

import com.khmercanvas.api.base.web.RequestSizeLimitFilter.RequestTooLargeException;
import jakarta.persistence.OptimisticLockException;
import jakarta.persistence.PessimisticLockException;
import org.apache.tomcat.util.http.InvalidParameterException;
import org.hibernate.exception.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Turns every failure into an {@link ApiError}. Messages are written for API users; stack traces,
 * SQL and constraint details go to the log only.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

  private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  @ExceptionHandler(ApiException.class)
  ResponseEntity<ApiError> api(ApiException e) {
    return respond(
        new ApiError(
            e.code(),
            e.getMessage(),
            e.fieldErrors().messages(),
            e.fieldErrors().codes(),
            e.issues()));
  }

  @ExceptionHandler({
    OptimisticLockingFailureException.class,
    OptimisticLockException.class,
    PessimisticLockingFailureException.class,
    PessimisticLockException.class
  })
  ResponseEntity<ApiError> concurrentChange(Exception e) {
    log.info("Concurrent change refused: {}", e.getMessage());
    return respond(
        ApiError.of(
            ErrorCode.STALE,
            "Someone else changed this application at the same time. Refresh to see the current version."));
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<ApiError> integrity(DataIntegrityViolationException e) {
    String constraint = constraintName(e);
    log.info("Constraint {} refused a write: {}", constraint, e.getMostSpecificCause().getMessage());
    if ("application_pkey".equals(constraint)) {
      String message = "This ID is already used. Choose another.";
      return respond(
          ApiError.validation(
              "That ID is taken.", FieldErrors.of("id", FieldErrorCode.TAKEN, message)));
    }
    if (constraint != null
        && (constraint.contains("one_published")
            || constraint.contains("one_publication")
            || constraint.contains("one_approval")
            || constraint.equals("catalog_publication_once"))) {
      return respond(
          ApiError.of(ErrorCode.INVALID_STATE, "This revision has already been decided or published."));
    }
    return respond(
        ApiError.of(
            ErrorCode.STALE,
            "The change conflicts with the stored record. Refresh to see the current version."));
  }

  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  ResponseEntity<ApiError> typeMismatch(MethodArgumentTypeMismatchException e) {
    String message = "Unsupported value.";
    return respond(
        ApiError.validation(
            "Check the request parameters.",
            FieldErrors.of(e.getName(), FieldErrorCode.INVALID_FORMAT, message)));
  }

  @ExceptionHandler(MissingServletRequestParameterException.class)
  ResponseEntity<ApiError> missingParameter(MissingServletRequestParameterException e) {
    return respond(
        ApiError.validation(
            "A required parameter is missing.",
            FieldErrors.of(e.getParameterName(), FieldErrorCode.REQUIRED, "Required.")));
  }

  /** Tomcat could not decode the query, for example because it is not UTF-8. */
  @ExceptionHandler(InvalidParameterException.class)
  ResponseEntity<ApiError> undecodable() {
    return respond(
        ApiError.of(ErrorCode.BAD_REQUEST, "The request parameters are not valid UTF-8 text."));
  }

  @ExceptionHandler(HttpMessageNotReadableException.class)
  ResponseEntity<ApiError> unreadable(HttpMessageNotReadableException e) {
    for (Throwable cause = e; cause != null; cause = cause.getCause()) {
      if (cause instanceof RequestTooLargeException) return tooLarge();
    }
    return respond(
        ApiError.of(
            ErrorCode.BAD_REQUEST,
            "The request body is missing, is not valid JSON, or has a value of the wrong type."));
  }

  @ExceptionHandler(MaxUploadSizeExceededException.class)
  ResponseEntity<ApiError> uploadTooLarge() {
    return respond(
        ApiError.of(ErrorCode.PAYLOAD_TOO_LARGE, "The file is larger than the 256 KB limit."));
  }

  @ExceptionHandler(RequestTooLargeException.class)
  ResponseEntity<ApiError> tooLarge() {
    return respond(ApiError.of(ErrorCode.PAYLOAD_TOO_LARGE, "The request body is too large."));
  }

  @ExceptionHandler({MissingServletRequestPartException.class, MultipartException.class})
  ResponseEntity<ApiError> badMultipart(Exception e) {
    return respond(
        ApiError.of(
            ErrorCode.BAD_REQUEST,
            "Send the file as multipart/form-data in a part named \"file\"."));
  }

  @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
  ResponseEntity<ApiError> mediaType(HttpMediaTypeNotSupportedException e) {
    return respond(ApiError.of(ErrorCode.UNSUPPORTED_MEDIA_TYPE, "Unsupported content type."));
  }

  @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
  ResponseEntity<ApiError> method(HttpRequestMethodNotSupportedException e) {
    return respond(ApiError.of(ErrorCode.METHOD_NOT_ALLOWED, "This method is not supported here."));
  }

  @ExceptionHandler(NoResourceFoundException.class)
  ResponseEntity<ApiError> noRoute(NoResourceFoundException e) {
    return respond(ApiError.of(ErrorCode.NOT_FOUND, "Not found."));
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<ApiError> unexpected(Exception e) {
    log.error("Unexpected error", e);
    return respond(ApiError.of(ErrorCode.INTERNAL, "Something went wrong. Nothing was changed."));
  }

  private static ResponseEntity<ApiError> respond(ApiError error) {
    return ResponseEntity.status(error.code().status()).body(error);
  }

  private static String constraintName(Throwable e) {
    for (Throwable cause = e; cause != null; cause = cause.getCause()) {
      if (cause instanceof ConstraintViolationException violation) {
        return violation.getConstraintName();
      }
    }
    return null;
  }
}
