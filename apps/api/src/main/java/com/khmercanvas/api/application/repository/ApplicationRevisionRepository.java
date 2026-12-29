package com.khmercanvas.api.application.repository;

import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.model.ApplicationRevision;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ApplicationRevisionRepository
    extends JpaRepository<ApplicationRevision, Long>, JpaSpecificationExecutor<ApplicationRevision> {

  Optional<ApplicationRevision> findByApplicationIdAndNumber(String applicationId, int number);

  /**
   * Review queue (SUBMITTED) and publish queue (APPROVED), oldest first. The application is loaded
   * with each revision.
   */
  @EntityGraph(attributePaths = "application")
  List<ApplicationRevision> findByStatusOrderByUpdatedAt(ApplicationStatus status);

  /** Filtered, paged lists (see RevisionSpecifications); loads each revision's application. */
  @Override
  @EntityGraph(attributePaths = "application")
  Page<ApplicationRevision> findAll(Specification<ApplicationRevision> spec, Pageable pageable);
}
