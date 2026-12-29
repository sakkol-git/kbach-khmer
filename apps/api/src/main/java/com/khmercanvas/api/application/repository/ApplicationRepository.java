package com.khmercanvas.api.application.repository;

import com.khmercanvas.api.application.model.Application;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ApplicationRepository extends JpaRepository<Application, String> {

  /**
   * Loads an application for a change and locks its row until the transaction ends, so changes to
   * one application run one after another and each sees the version the previous one committed.
   */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from Application a where a.id = :id")
  Optional<Application> findForUpdate(@Param("id") String id);

  /** A designer's own submissions, most recently changed first. */
  List<Application> findByCreatedByOrderByUpdatedAtDesc(String createdBy);

  /** Public catalog. Show only the revision named by publishedRevision. */
  List<Application> findByPublishedRevisionIsNotNull();

  /** Public detail: an unpublished ID gives the same empty result as an unknown one. */
  Optional<Application> findByIdAndPublishedRevisionIsNotNull(String id);
}
