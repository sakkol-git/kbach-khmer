package com.khmercanvas.api.application.service;

import com.khmercanvas.api.application.ApplicationMapper;
import com.khmercanvas.api.application.dto.ApplicationResponse;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationRevision;
import com.khmercanvas.api.application.repository.ApplicationRepository;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.studio.StudioRole;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.function.BiConsumer;

/**
 * Runs one change to one application as a single transaction:
 *
 * <ol>
 *   <li>lock the application row ({@code SELECT ... FOR UPDATE}), so changes to it run one at a
 *       time and each sees the previous one's result;
 *   <li>authorize the action for the current owner and stage;
 *   <li>check that {@code expectedVersion} and the revision number are current (else STALE);
 *   <li>apply the change, which checks the status and adds history entries;
 *   <li>mark the application changed, so its version increases even when only child rows changed,
 *       and flush, so constraint violations surface here and roll everything back.
 * </ol>
 *
 * Slow work (running the converter) happens before this, never while the row is locked.
 */
@Component
@RequiredArgsConstructor
public class ApplicationChanges {

  private final ApplicationRepository applications;
  private final TransactionTemplate tx;
  private final ApplicationMapper mapper;
  private final ApplicationPermissions permissions;

  public ApplicationResponse apply(
      StudioRole role,
      String id,
      long expectedVersion,
      int revisionNumber,
      BiConsumer<Application, ApplicationRevision> change) {
    return tx.execute(
        status -> {
          Application application = applications.findForUpdate(id).orElseThrow(() -> notFound(id));
          permissions.requireChange(role, application, revisionNumber);
          ApplicationRevision revision =
              LifecycleRules.requireCurrent(application, expectedVersion, revisionNumber);
          change.accept(application, revision);
          application.touch();
          applications.flush();
          return mapper.toResponse(application);
        });
  }

  public static ApiException notFound(String id) {
    return ApiException.notFound("No application has the ID " + id + ".");
  }
}
