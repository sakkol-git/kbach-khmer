package com.khmercanvas.api.source.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * An original uploaded file, addressed by the SHA-256 of its bytes. Written once by an insert that
 * ignores duplicates (see SourceFileRepository) and never changed.
 */
@Entity
@Table(name = "source_file")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SourceFile {

  /** Lowercase hex SHA-256 of {@link #content}, computed by the server. */
  @Id
  @Column(length = 64, updatable = false)
  private String sha256;

  @Column(name = "byte_length", nullable = false, updatable = false)
  private int byteLength;

  @Column(name = "media_type", nullable = false, updatable = false, length = 100)
  private String mediaType;

  /** Name of the first upload with these bytes, sanitized. Later uploads keep this name. */
  @Column(name = "file_name", nullable = false, updatable = false, length = 200)
  private String fileName;

  @Column(nullable = false, updatable = false)
  private byte[] content;

  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "created_by", nullable = false, updatable = false, length = 100)
  private String createdBy;
}
