package com.khmercanvas.api.application.repository;

import com.khmercanvas.api.application.enums.EventType;
import com.khmercanvas.api.application.model.ApplicationEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/** Read-only use: events are written through {@code Application.addEvent} and never changed. */
@Repository
public interface ApplicationEventRepository extends JpaRepository<ApplicationEvent, Long> {

  /** An application's history in the order it happened. */
  List<ApplicationEvent> findByApplicationIdOrderByIdAsc(String applicationId);

  Optional<ApplicationEvent> findFirstByApplicationIdAndRevisionNumberAndEventTypeOrderByIdDesc(
      String applicationId, int revisionNumber, EventType eventType);
}
