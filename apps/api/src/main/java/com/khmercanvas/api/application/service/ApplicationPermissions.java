package com.khmercanvas.api.application.service;

import static com.khmercanvas.api.application.enums.ApplicationStatus.APPROVED;
import static com.khmercanvas.api.application.enums.ApplicationStatus.PUBLISHED;
import static com.khmercanvas.api.application.enums.ApplicationStatus.SUBMITTED;
import static com.khmercanvas.api.base.config.AuditingConfig.LOCAL_AUDITOR;
import static com.khmercanvas.api.studio.StudioRole.CULTURAL_REVIEWER;
import static com.khmercanvas.api.studio.StudioRole.DESIGNER;
import static com.khmercanvas.api.studio.StudioRole.PUBLISHER;
import static com.khmercanvas.api.studio.StudioRole.REVIEWER;

import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationRevision;
import com.khmercanvas.api.studio.StudioAccess;
import com.khmercanvas.api.studio.StudioRole;
import lombok.RequiredArgsConstructor;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Component;

import java.util.Set;

/** Studio access follows the immutable creator and the stage of the working revision. */
@Component
@RequiredArgsConstructor
public class ApplicationPermissions {

  private static final Set<ApplicationStatus> PUBLICATION_STAGES = Set.of(APPROVED, PUBLISHED);

  private final StudioAccess access;

  /** Apply access before pagination so totals and searches cannot reveal other drafts. */
  public Specification<ApplicationRevision> scope(StudioRole role) {
    access.require(role);
    String actor = access.actor();
    boolean legacy = access.legacy();
    return (revision, query, cb) -> {
      var creator = revision.get("application").get("createdBy");
      if (legacy || role == DESIGNER) return cb.equal(creator, actor);
      var stage = revision.get("status");
      return cb.and(
          cb.notEqual(creator, LOCAL_AUDITOR),
          switch (role) {
            case REVIEWER -> cb.and(cb.notEqual(creator, actor), cb.equal(stage, SUBMITTED));
            case CULTURAL_REVIEWER ->
                cb.and(
                    cb.notEqual(creator, actor),
                    cb.equal(stage, APPROVED),
                    cb.isNull(revision.get("culturallyApprovedAt")));
            case PUBLISHER -> stage.in(PUBLICATION_STAGES);
            default -> cb.disjunction();
          });
    };
  }

  /** The whole revision history is context for the currently authorized task. */
  public boolean canRead(Application application) {
    return canActAs(DESIGNER, application)
        || canActAs(REVIEWER, application)
        || canActAs(CULTURAL_REVIEWER, application)
        || canActAs(PUBLISHER, application);
  }

  /** Check the action's specific role even if another role would allow reading the same record. */
  public void requireChange(StudioRole role, Application application) {
    if (!canActAs(role, application)) access.deny();
  }

  private boolean canActAs(StudioRole role, Application application) {
    if (!access.has(role)) return false;
    boolean legacyRecord = LOCAL_AUDITOR.equals(application.getCreatedBy());
    if (access.legacy()) return legacyRecord;
    if (legacyRecord) return false;
    boolean owner = access.actor().equals(application.getCreatedBy());
    return switch (role) {
      case DESIGNER -> owner;
      case REVIEWER -> !owner && application.currentRevision().getStatus() == SUBMITTED;
      case CULTURAL_REVIEWER -> !owner && application.currentRevision().awaitsCulturalReview();
      case PUBLISHER -> PUBLICATION_STAGES.contains(application.currentRevision().getStatus());
      default -> false;
    };
  }
}
