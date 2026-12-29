package com.khmercanvas.api.application.service;

import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationRevision;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.error.FieldErrors;

import java.util.Arrays;
import java.util.stream.Collectors;

/**
 * The workflow's preconditions, in one place, checked in the website's order: first that the
 * client's view is current (STALE), then that the action fits the revision's status
 * (INVALID_STATE).
 *
 * <pre>
 *   draft --submit--> submitted --approve--> approved --publish--> published --(later publish)--> superseded
 *                         |                      |
 *                         +--request changes-----+--> changes-requested
 *   changes-requested or published --start revision--> new draft (copy of its fields)
 * </pre>
 *
 * An approved revision needs a recorded cultural approval before it can be published.
 */
public final class LifecycleRules {

  private LifecycleRules() {}

  public static long requireExpectedVersion(Long expectedVersion) {
    if (expectedVersion == null) {
      throw ApiException.field(
          "expectedVersion",
          FieldErrorCode.REQUIRED,
          "Send the application version you loaded as expectedVersion.");
    }
    return expectedVersion;
  }

  /**
   * The revision the client acted on, which must be the working revision of the version it
   * loaded. A revision that does not exist is NOT_FOUND; any other mismatch is STALE.
   */
  public static ApplicationRevision requireCurrent(Application application, long expectedVersion, int number) {
    if (application.revision(number).isEmpty()) {
      throw ApiException.notFound("Application " + application.getId() + " has no revision " + number + ".");
    }
    ApplicationRevision current = application.currentRevision();
    if (application.getVersion() != expectedVersion || current.getNumber() != number) {
      throw new ApiException(
          ErrorCode.STALE,
          "This application changed since you loaded it (now version "
              + application.getVersion()
              + ", working revision "
              + current.getNumber()
              + "). Reload and try again.");
    }
    return current;
  }

  public static void requireStatus(ApplicationRevision revision, String action, ApplicationStatus... allowed) {
    if (Arrays.asList(allowed).contains(revision.getStatus())) return;
    String expected =
        Arrays.stream(allowed).map(ApplicationStatus::apiValue).collect(Collectors.joining(" or "));
    throw new ApiException(
        ErrorCode.INVALID_STATE,
        "Cannot "
            + action
            + ": revision "
            + revision.getNumber()
            + " is "
            + revision.getStatus().apiValue()
            + ", not "
            + expected
            + ".",
        new FieldErrors(),
        java.util.List.of());
  }
}
