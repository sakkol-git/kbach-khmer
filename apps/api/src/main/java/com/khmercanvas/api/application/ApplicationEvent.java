package com.khmercanvas.api.application;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.Instant;

/** One entry of an application's history. Never updated after it is written. */
@Entity
@Table(name = "application_event")
public class ApplicationEvent {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "application_id", nullable = false, updatable = false)
  private Application application;

  @Column(name = "revision_number", nullable = false, updatable = false)
  private int revisionNumber;

  @Enumerated(EnumType.STRING)
  @Column(name = "event_type", nullable = false, updatable = false, length = 20)
  private EventType eventType;

  @Enumerated(EnumType.STRING)
  @Column(name = "actor_role", nullable = false, updatable = false, length = 20)
  private ActorRole actorRole;

  @Column(name = "actor_name", nullable = false, updatable = false, length = 100)
  private String actorName;

  @Column(name = "occurred_at", nullable = false, updatable = false)
  private Instant occurredAt;

  /** Required when changes are requested; optional otherwise. */
  @Column(updatable = false, length = 2000)
  private String comment;

  /** Fingerprint of the artwork the event covers, e.g. "sha256:&lt;hex&gt;". */
  @Column(name = "artwork_key", updatable = false, length = 100)
  private String artworkKey;

  protected ApplicationEvent() {}

  ApplicationEvent(
      Application application,
      int revisionNumber,
      EventType eventType,
      ActorRole actorRole,
      String actorName,
      Instant occurredAt,
      String comment,
      String artworkKey) {
    this.application = application;
    this.revisionNumber = revisionNumber;
    this.eventType = eventType;
    this.actorRole = actorRole;
    this.actorName = actorName;
    this.occurredAt = occurredAt;
    this.comment = comment;
    this.artworkKey = artworkKey;
  }

  public Long getId() {
    return id;
  }

  public Application getApplication() {
    return application;
  }

  public int getRevisionNumber() {
    return revisionNumber;
  }

  public EventType getEventType() {
    return eventType;
  }

  public ActorRole getActorRole() {
    return actorRole;
  }

  public String getActorName() {
    return actorName;
  }

  public Instant getOccurredAt() {
    return occurredAt;
  }

  public String getComment() {
    return comment;
  }

  public String getArtworkKey() {
    return artworkKey;
  }
}
