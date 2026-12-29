package com.khmercanvas.api.source.repository;

import com.khmercanvas.api.source.model.SourceFile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface SourceFileRepository extends JpaRepository<SourceFile, String> {

  /** Metadata without the file bytes. */
  interface SourceFileInfo {
    String getSha256();

    int getByteLength();

    String getMediaType();

    String getFileName();

    Instant getCreatedAt();
  }

  /** A duplicate upload by another member must not reveal the first uploader's metadata. */
  @Query(
      value =
          """
          select f.sha256, f.byte_length as "byteLength", f.media_type as "mediaType",
                 u.file_name as "fileName", u.uploaded_at as "createdAt"
          from source_file f join source_upload u on u.sha256 = f.sha256
          where f.sha256 = :sha256 and u.uploaded_by = :actor
          """,
      nativeQuery = true)
  Optional<SourceFileInfo> findUpload(@Param("sha256") String sha256, @Param("actor") String actor);

  /** A member acquires their own grant only by uploading the bytes. */
  @Modifying
  @Query(
      value =
          """
          insert into source_upload (sha256, uploaded_by, file_name, uploaded_at)
          values (:sha256, :actor, :fileName, :now)
          on conflict (sha256, uploaded_by) do nothing
          """,
      nativeQuery = true)
  int recordUpload(
      @Param("sha256") String sha256,
      @Param("actor") String actor,
      @Param("fileName") String fileName,
      @Param("now") Instant now);

  /**
   * Stores the bytes unless a file with the same SHA-256 exists. Safe when the same file is
   * uploaded twice at once: one insert wins and the other changes nothing.
   *
   * @return 1 when stored, 0 when the file already existed
   */
  @Modifying
  @Query(
      value =
          """
          insert into source_file
              (sha256, byte_length, media_type, file_name, content, created_at, created_by)
          values (:sha256, :byteLength, :mediaType, :fileName, :content, :createdAt, :createdBy)
          on conflict (sha256) do nothing
          """,
      nativeQuery = true)
  int insertIfAbsent(
      @Param("sha256") String sha256,
      @Param("byteLength") int byteLength,
      @Param("mediaType") String mediaType,
      @Param("fileName") String fileName,
      @Param("content") byte[] content,
      @Param("createdAt") Instant createdAt,
      @Param("createdBy") String createdBy);
}
