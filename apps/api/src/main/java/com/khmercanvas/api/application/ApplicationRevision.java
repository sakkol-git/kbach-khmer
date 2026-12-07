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
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;

/**
 * One version of an application's content. Text fields may be empty while the revision is a
 * draft; required fields are checked on submission.
 */
@Entity
@Table(name = "application_revision")
public class ApplicationRevision {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "application_id", nullable = false, updatable = false)
  private Application application;

  @Column(nullable = false, updatable = false)
  private int number;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private ApplicationStatus status = ApplicationStatus.DRAFT;

  @Column(name = "name_en", nullable = false, length = 500)
  private String nameEn = "";

  /** Entered by a person, never generated. Normalize to NFC before storing. */
  @Column(name = "name_km", nullable = false, length = 500)
  private String nameKm = "";

  /** Icons only; null for borders and while not yet chosen. */
  @Enumerated(EnumType.STRING)
  @Column(length = 20)
  private IconPurpose purpose;

  @Column(nullable = false, length = 500)
  private String summary = "";

  @Column(name = "cultural_notes", nullable = false, length = 2000)
  private String culturalNotes = "";

  @Column(nullable = false, length = 500)
  private String creator = "";

  @Column(nullable = false, length = 500)
  private String source = "";

  @Column(name = "reuse_terms", nullable = false, length = 500)
  private String reuseTerms = "";

  /** Lowercase #rrggbb. */
  @Column(nullable = false, length = 7)
  private String color = "#8b5e34";

  /** The web client's Artwork object: kind, drawing and origin. Null until a file is imported. */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(columnDefinition = "jsonb")
  private Map<String, Object> artwork;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @Column(name = "submitted_at")
  private Instant submittedAt;

  /** When a reviewer approved the revision or requested changes. */
  @Column(name = "decided_at")
  private Instant decidedAt;

  @Column(name = "published_at")
  private Instant publishedAt;

  protected ApplicationRevision() {}

  ApplicationRevision(Application application, int number, Instant now) {
    this.application = application;
    this.number = number;
    this.createdAt = now;
    this.updatedAt = now;
  }

  public Long getId() {
    return id;
  }

  public Application getApplication() {
    return application;
  }

  public int getNumber() {
    return number;
  }

  public ApplicationStatus getStatus() {
    return status;
  }

  void setStatus(ApplicationStatus status) {
    this.status = status;
  }

  public String getNameEn() {
    return nameEn;
  }

  void setNameEn(String nameEn) {
    this.nameEn = nameEn;
  }

  public String getNameKm() {
    return nameKm;
  }

  void setNameKm(String nameKm) {
    this.nameKm = nameKm;
  }

  public IconPurpose getPurpose() {
    return purpose;
  }

  void setPurpose(IconPurpose purpose) {
    this.purpose = purpose;
  }

  public String getSummary() {
    return summary;
  }

  void setSummary(String summary) {
    this.summary = summary;
  }

  public String getCulturalNotes() {
    return culturalNotes;
  }

  void setCulturalNotes(String culturalNotes) {
    this.culturalNotes = culturalNotes;
  }

  public String getCreator() {
    return creator;
  }

  void setCreator(String creator) {
    this.creator = creator;
  }

  public String getSource() {
    return source;
  }

  void setSource(String source) {
    this.source = source;
  }

  public String getReuseTerms() {
    return reuseTerms;
  }

  void setReuseTerms(String reuseTerms) {
    this.reuseTerms = reuseTerms;
  }

  public String getColor() {
    return color;
  }

  void setColor(String color) {
    this.color = color;
  }

  public Map<String, Object> getArtwork() {
    return artwork;
  }

  /** Pass a new map; do not modify the one returned by {@link #getArtwork}. */
  void setArtwork(Map<String, Object> artwork) {
    this.artwork = artwork;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  void setUpdatedAt(Instant updatedAt) {
    this.updatedAt = updatedAt;
  }

  public Instant getSubmittedAt() {
    return submittedAt;
  }

  void setSubmittedAt(Instant submittedAt) {
    this.submittedAt = submittedAt;
  }

  public Instant getDecidedAt() {
    return decidedAt;
  }

  void setDecidedAt(Instant decidedAt) {
    this.decidedAt = decidedAt;
  }

  public Instant getPublishedAt() {
    return publishedAt;
  }

  void setPublishedAt(Instant publishedAt) {
    this.publishedAt = publishedAt;
  }
}
