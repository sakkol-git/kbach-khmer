package com.khmercanvas.api.application.model;

import com.khmercanvas.api.application.enums.ActorRole;
import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.enums.EventType;
import com.khmercanvas.api.base.model.BaseAudit;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

/** One submitted asset. Its editable content lives in its revisions. */
@Entity
@Table(name = "application")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Application extends BaseAudit {

  /** Kebab-case, chosen by the designer, and the public URL segment once published. */
  @Id
  @Column(length = 128, updatable = false)
  private String id;

  @Enumerated(EnumType.STRING)
  @Column(name = "asset_type", nullable = false, updatable = false, length = 20)
  private AssetType assetType;

  /**
   * Compared with the client's expectedVersion to refuse stale writes. A wrapper type so that
   * Spring Data treats a new object with an assigned ID as new. Leave unset when building.
   */
  @Version
  @Column(nullable = false)
  private Long version;

  /** Revision number visitors see, or null while nothing is published. */
  @Column(name = "published_revision")
  private Integer publishedRevision;

  /** Oldest first; the last one is the working revision. */
  @Builder.Default
  @OneToMany(mappedBy = "application", cascade = CascadeType.ALL)
  @OrderBy("number")
  private List<ApplicationRevision> revisions = new ArrayList<>();

  /** Oldest first. */
  @Builder.Default
  @OneToMany(mappedBy = "application", cascade = CascadeType.ALL)
  @OrderBy("id")
  private List<ApplicationEvent> events = new ArrayList<>();

  /** At most one per revision, oldest first. */
  @Builder.Default
  @OneToMany(mappedBy = "application", cascade = CascadeType.ALL)
  @OrderBy("revisionNumber")
  private List<CulturalReview> culturalReviews = new ArrayList<>();

  /** Appends the next revision as an empty draft. */
  public ApplicationRevision addRevision() {
    int number = revisions.isEmpty() ? 1 : revisions.getLast().getNumber() + 1;
    ApplicationRevision revision =
        ApplicationRevision.builder().application(this).number(number).build();
    revisions.add(revision);
    return revision;
  }

  /** Appends a history entry for this application. */
  public ApplicationEvent addEvent(
      int revisionNumber,
      EventType type,
      ActorRole role,
      String actorName,
      Instant at,
      String comment,
      String artworkKey) {
    ApplicationEvent event =
        ApplicationEvent.builder()
            .application(this)
            .revisionNumber(revisionNumber)
            .eventType(type)
            .actorRole(role)
            .actorName(actorName)
            .occurredAt(at)
            .comment(comment)
            .artworkKey(artworkKey)
            .build();
    events.add(event);
    return event;
  }

  /** Records the cultural decision on one of this application's revisions. */
  public void addCulturalReview(CulturalReview review) {
    if (review.getApplication() != this) {
      throw new IllegalArgumentException("The review belongs to another application");
    }
    culturalReviews.add(review);
  }

  /** The cultural decision on a revision, if one was recorded. */
  public Optional<CulturalReview> culturalReview(int revisionNumber) {
    return culturalReviews.stream().filter(r -> r.getRevisionNumber() == revisionNumber).findFirst();
  }

  /** The working revision: the latest one. */
  public ApplicationRevision currentRevision() {
    if (revisions.isEmpty()) throw new IllegalStateException("Application " + id + " has no revisions");
    return revisions.getLast();
  }

  public Optional<ApplicationRevision> revision(int number) {
    return revisions.stream().filter(r -> r.getNumber() == number).findFirst();
  }

  /** Points the public catalog at this revision, which must already be marked published. */
  public void pointPublicCatalogAt(ApplicationRevision revision) {
    if (revision.getApplication() != this || revision.getStatus() != ApplicationStatus.PUBLISHED) {
      throw new IllegalStateException("Only a published revision of this application can be public");
    }
    this.publishedRevision = revision.getNumber();
  }

  /**
   * Call in every write. Revisions and events are stored in other tables, so changing them does
   * not by itself increase {@link #version}.
   */
  public void touch() {
    markModified();
  }

  public List<ApplicationRevision> getRevisions() {
    return Collections.unmodifiableList(revisions);
  }

  public List<CulturalReview> getCulturalReviews() {
    return Collections.unmodifiableList(culturalReviews);
  }

  public List<ApplicationEvent> getEvents() {
    return Collections.unmodifiableList(events);
  }
}
