package com.khmercanvas.api.application.service;

import com.khmercanvas.api.application.dto.ApplicationDraftRequest;
import com.khmercanvas.api.application.dto.ApplicationResponse;
import com.khmercanvas.api.application.dto.ApplicationSummary;
import com.khmercanvas.api.application.dto.RevisionRequests;
import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.base.web.PageResponse;
import org.jspecify.annotations.Nullable;

import java.util.List;

/**
 * The submission and review workflow, up to approval. Publication is in {@code
 * PublicationService}. Application IDs are the designer-chosen kebab-case strings.
 *
 * <p>Every change locks the application row, checks {@code expectedVersion} and the revision
 * number, applies the change and its history entries, and increases the application's version, in
 * one transaction. A failed check changes nothing.
 */
public interface ApplicationService {

  ApplicationResponse create(ApplicationDraftRequest request);

  ApplicationResponse get(String id);

  ApplicationResponse.Revision getRevision(String id, int number);

  List<ApplicationResponse.Event> events(String id);

  /** Working revisions, most recently changed application first. */
  PageResponse<ApplicationSummary> list(
      @Nullable String q, @Nullable AssetType kind, @Nullable ApplicationStatus status, int page, int size);

  /** Submitted revisions, oldest submission first. */
  PageResponse<ApplicationSummary> reviewQueue(@Nullable AssetType kind, int page, int size);

  /** Approved revisions without a cultural decision, oldest approval first. */
  PageResponse<ApplicationSummary> culturalQueue(@Nullable AssetType kind, int page, int size);

  /** Culturally approved revisions, oldest cultural approval first. */
  PageResponse<ApplicationSummary> publishQueue(@Nullable AssetType kind, int page, int size);

  ApplicationResponse save(String id, int number, RevisionRequests.Save request);

  ApplicationResponse submit(String id, int number, RevisionRequests.Save request);

  ApplicationResponse requestChanges(String id, int number, RevisionRequests.RequestChanges request);

  ApplicationResponse approve(String id, int number, RevisionRequests.Approve request);

  /** Records the cultural decision. Publication needs an approval recorded here. */
  ApplicationResponse reviewCulturally(String id, int number, RevisionRequests.CulturalReview request);

  ApplicationResponse startRevision(String id, RevisionRequests.StartRevision request);
}
