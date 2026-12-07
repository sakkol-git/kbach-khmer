package com.khmercanvas.api.application;

/** Status of one revision. */
public enum ApplicationStatus {
  DRAFT,
  SUBMITTED,
  CHANGES_REQUESTED,
  APPROVED,
  PUBLISHED,
  /** Was published; replaced by a later published revision. */
  SUPERSEDED
}
