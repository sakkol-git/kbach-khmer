package com.khmercanvas.api.application;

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

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** One submitted asset. Its editable content lives in its revisions. */
@Entity
@Table(name = "application")
public class Application {

  /** Kebab-case, chosen by the designer, and the public URL segment once published. */
  @Id
  @Column(length = 128, updatable = false)
  private String id;

  @Enumerated(EnumType.STRING)
  @Column(name = "asset_type", nullable = false, updatable = false, length = 20)
  private AssetType assetType;

  @Column(name = "created_by", nullable = false, updatable = false, length = 100)
  private String createdBy;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  /** Changes with every write, including writes to a revision: see {@link #touch}. */
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  /**
   * Compared with the client's expectedVersion to refuse stale writes. A wrapper type so that
   * Spring Data treats a new object with an assigned ID as new.
   */
  @Version
  @Column(nullable = false)
  private Long version;

  /** Revision number visitors see, or null while nothing is published. */
  @Column(name = "published_revision")
  private Integer publishedRevision;

  /** Oldest first; the last one is the working revision. */
  @OneToMany(mappedBy = "application", cascade = CascadeType.ALL)
  @OrderBy("number")
  private List<ApplicationRevision> revisions = new ArrayList<>();

  /** Oldest first. */
  @OneToMany(mappedBy = "application", cascade = CascadeType.ALL)
  @OrderBy("id")
  private List<ApplicationEvent> events = new ArrayList<>();

  protected Application() {}

  public Application(String id, AssetType assetType, String createdBy, Instant now) {
    this.id = id;
    this.assetType = assetType;
    this.createdBy = createdBy;
    this.createdAt = now;
    this.updatedAt = now;
  }

  /** Appends the next revision as an empty draft. */
  ApplicationRevision addRevision(Instant now) {
    int number = revisions.isEmpty() ? 1 : revisions.getLast().getNumber() + 1;
    ApplicationRevision revision = new ApplicationRevision(this, number, now);
    revisions.add(revision);
    return revision;
  }

  void addEvent(ApplicationEvent event) {
    events.add(event);
  }

  /**
   * Call in every write. Revisions and events are stored in other tables, so changing them does
   * not by itself increase {@link #version}.
   */
  void touch(Instant now) {
    this.updatedAt = now;
  }

  void setPublishedRevision(Integer publishedRevision) {
    this.publishedRevision = publishedRevision;
  }

  public String getId() {
    return id;
  }

  public AssetType getAssetType() {
    return assetType;
  }

  public String getCreatedBy() {
    return createdBy;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  public Long getVersion() {
    return version;
  }

  public Integer getPublishedRevision() {
    return publishedRevision;
  }

  public List<ApplicationRevision> getRevisions() {
    return Collections.unmodifiableList(revisions);
  }

  public List<ApplicationEvent> getEvents() {
    return Collections.unmodifiableList(events);
  }
}
