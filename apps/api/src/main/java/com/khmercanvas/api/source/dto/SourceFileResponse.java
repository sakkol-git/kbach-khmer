package com.khmercanvas.api.source.dto;

import com.khmercanvas.api.source.repository.SourceFileRepository.SourceFileInfo;

import java.time.Instant;

/**
 * A stored source file. {@code sha256}, {@code byteLength} and {@code mediaType} are computed by
 * the server from the received bytes. {@code fileName} is the sanitized name of the first upload
 * of these bytes by this member. {@code created} is false for their repeat uploads.
 */
public record SourceFileResponse(
    String sha256,
    int byteLength,
    String mediaType,
    String fileName,
    Instant createdAt,
    boolean created,
    String downloadUrl) {

  public static SourceFileResponse of(SourceFileInfo info, boolean created) {
    return new SourceFileResponse(
        info.getSha256(),
        info.getByteLength(),
        info.getMediaType(),
        info.getFileName(),
        info.getCreatedAt(),
        created,
        "/api/sources/" + info.getSha256());
  }
}
