package com.khmercanvas.api.publication.model;

import com.khmercanvas.api.application.model.CulturalReview;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.Map;

/**
 * The record that a revision was published to the catalog: which revision, when, from which
 * source file, on which approval, and the exact library asset definition that was validated and is
 * served publicly. Written once per revision (unique on application and revision) and never
 * changed; a later publication of the same application adds a new record.
 */
@Entity
@Table(name = "catalog_publication")
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class CatalogPublication {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "application_id", nullable = false, updatable = false, length = 128)
  private String applicationId;

  @Column(name = "revision_number", nullable = false, updatable = false)
  private int revisionNumber;

  @Column(name = "published_at", nullable = false, updatable = false)
  private Instant publishedAt;

  /** The publisher’s audit identity at publication time. */
  @Column(name = "published_by", nullable = false, updatable = false, length = 100)
  private String publishedBy;

  @Column(name = "source_sha256", nullable = false, updatable = false, length = 64)
  private String sourceSha256;

  @Column(nullable = false, updatable = false, length = 100)
  private String converter;

  @Column(name = "approval_event_id", nullable = false, updatable = false)
  private Long approvalEventId;

  @Column(name = "approved_at", nullable = false, updatable = false)
  private Instant approvedAt;

  /** What the technical approval covered. The cultural approval is a separate record. */
  @Column(name = "review_scope", nullable = false, updatable = false, length = 500)
  private String reviewScope;

  /** The reviewer's approval note. Private: never in public responses. */
  @Column(name = "review_note", updatable = false, length = 2000)
  private String reviewNote;

  /** The cultural approval this publication rests on; null only for records older than the rule. */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "cultural_review_id", updatable = false)
  private CulturalReview culturalReview;

  /** The library asset definition, as validated by the library at publication. */
  @JdbcTypeCode(SqlTypes.JSON)
  @Column(name = "asset_definition", nullable = false, updatable = false, columnDefinition = "jsonb")
  private Map<String, Object> assetDefinition;

  /** "&lt;application id&gt;/r&lt;revision&gt;", as in the asset's provenance. */
  public String reference() {
    return applicationId + "/r" + revisionNumber;
  }
}
