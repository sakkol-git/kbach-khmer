package com.khmercanvas.api.source.service;

import static com.khmercanvas.api.studio.StudioRole.CULTURAL_REVIEWER;
import static com.khmercanvas.api.studio.StudioRole.DESIGNER;
import static com.khmercanvas.api.studio.StudioRole.PUBLISHER;
import static com.khmercanvas.api.studio.StudioRole.REVIEWER;

import com.khmercanvas.api.application.repository.ApplicationRevisionRepository;
import com.khmercanvas.api.application.repository.RevisionSpecifications;
import com.khmercanvas.api.application.service.ApplicationPermissions;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.support.TimeSource;
import com.khmercanvas.api.source.repository.SourceFileRepository;
import com.khmercanvas.api.source.repository.SourceFileRepository.SourceFileInfo;
import com.khmercanvas.api.studio.StudioAccess;
import com.khmercanvas.api.studio.StudioRole;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Stores original SVG files by the SHA-256 of their bytes. Nothing the browser says about a file is
 * kept except a sanitized display name: the checksum, length and media type come from the server.
 */
@Service
@RequiredArgsConstructor
public class SourceFileService {

  /** Same limit as the importer (IMPORT_LIMITS.maxBytes in packages/svg-import). */
  public static final int MAX_BYTES = 262_144;

  public static final String MEDIA_TYPE = "image/svg+xml";

  private static final Pattern SHA256 = Pattern.compile("[0-9a-f]{64}");
  private static final Pattern UNSAFE_NAME_CHARS = Pattern.compile("[^\\p{L}\\p{M}\\p{N} ._()\\-]");
  private static final int MAX_NAME_LENGTH = 200;

  private final SourceFileRepository sources;
  private final TimeSource time;
  private final StudioAccess access;
  private final ApplicationPermissions permissions;
  private final ApplicationRevisionRepository revisions;

  /** The outcome of an upload: whether these bytes were new for this uploader, and the stored file's metadata. */
  public record Upload(boolean created, SourceFileInfo file) {}

  @Transactional
  public Upload store(MultipartFile part) {
    access.require(DESIGNER);
    if (part == null) throw new ApiException(ErrorCode.BAD_REQUEST, "Send the file in a part named \"file\".");
    // Checked before reading or parsing anything. Spring's multipart limit also applies.
    if (part.getSize() > MAX_BYTES) throw tooLarge(part.getSize());
    return store(part.getOriginalFilename(), readBounded(part));
  }

  @Transactional
  public Upload store(String fileName, byte[] bytes) {
    access.require(DESIGNER);
    if (bytes.length > MAX_BYTES) throw tooLarge(bytes.length);
    if (bytes.length == 0) throw ApiException.field("file", FieldErrorCode.REQUIRED, "The file is empty.");
    requireSvgText(bytes);

    String sha256 = sha256(bytes);
    String actor = access.actor();
    Instant now = time.now();
    String name = safeFileName(fileName);
    sources.insertIfAbsent(sha256, bytes.length, MEDIA_TYPE, name, bytes, now, actor);
    int inserted = sources.recordUpload(sha256, actor, name, now);
    return new Upload(inserted == 1, sources.findUpload(sha256, actor).orElseThrow());
  }

  /** Read the metadata for a member's upload or the revision they are currently processing. */
  @Transactional(readOnly = true)
  public SourceFileInfo info(String sha256) {
    if (!isSha256(sha256)) throw missing();
    return ownUpload(sha256)
        .or(() -> workflowUpload(sha256, REVIEWER))
        .or(() -> workflowUpload(sha256, CULTURAL_REVIEWER))
        .or(() -> workflowUpload(sha256, PUBLISHER))
        .orElseThrow(SourceFileService::missing);
  }

  private Optional<SourceFileInfo> ownUpload(String sha256) {
    return access.has(DESIGNER) ? sources.findUpload(sha256, access.actor()) : Optional.empty();
  }

  private Optional<SourceFileInfo> workflowUpload(String sha256, StudioRole role) {
    if (!access.has(role)) return Optional.empty();
    var visible = RevisionSpecifications.current(null, null, null)
        .and(permissions.scope(role))
        .and((revision, query, cb) -> cb.equal(revision.get("sourceSha256"), sha256));
    return revisions.findBy(visible, result -> result.first())
        .flatMap(revision -> sources.findUpload(sha256, revision.getApplication().getCreatedBy()));
  }

  /** Never expose a different uploader's metadata from the shared content row. */
  public record SourceContent(SourceFileInfo info, byte[] content) {}

  @Transactional(readOnly = true)
  public SourceContent file(String sha256) {
    return withContent(info(sha256));
  }

  /** Reading another person's submission never grants permission to convert or attach its SVG. */
  @Transactional(readOnly = true)
  public SourceContent forConversion(String sha256) {
    if (!isSha256(sha256)) throw missing();
    return withContent(ownUpload(sha256).orElseThrow(SourceFileService::missing));
  }

  @Transactional(readOnly = true)
  public SourceContent forAttachment(String sha256) {
    Optional<SourceFileInfo> upload = ownUpload(sha256);
    if (upload.isEmpty() && !access.legacy()) access.deny();
    return withContent(upload.orElseThrow(
        () -> ApiException.field(
            "artwork",
            FieldErrorCode.ARTWORK_INVALID,
            "The source file is not stored on the server. Upload it again.")));
  }

  private SourceContent withContent(SourceFileInfo info) {
    return new SourceContent(info, sources.findById(info.getSha256()).orElseThrow().getContent());
  }

  private static ApiException missing() {
    return ApiException.notFound("No source file has this SHA-256.");
  }

  public static boolean isSha256(String value) {
    return value != null && SHA256.matcher(value).matches();
  }

  /**
   * A display name safe for storage and for a Content-Disposition header: the last path segment,
   * NFC, letters, digits, spaces and {@code . _ ( ) -} only, at most 200 characters.
   */
  public static String safeFileName(String original) {
    if (original == null) return "source.svg";
    String name = original.replace('\\', '/');
    name = name.substring(name.lastIndexOf('/') + 1);
    name = Normalizer.normalize(name, Normalizer.Form.NFC);
    name = UNSAFE_NAME_CHARS.matcher(name).replaceAll("_").strip();
    while (name.startsWith(".")) name = name.substring(1);
    if (name.length() > MAX_NAME_LENGTH) {
      int end = MAX_NAME_LENGTH;
      if (Character.isHighSurrogate(name.charAt(end - 1))) end--;
      name = name.substring(0, end);
    }
    return name.isBlank() ? "source.svg" : name;
  }

  static String sha256(byte[] bytes) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  /** Reads at most MAX_BYTES + 1 bytes, whatever size the part declared. */
  private static byte[] readBounded(MultipartFile part) {
    try (InputStream in = part.getInputStream()) {
      byte[] bytes = in.readNBytes(MAX_BYTES + 1);
      if (bytes.length > MAX_BYTES) throw tooLarge(bytes.length);
      return bytes;
    } catch (IOException e) {
      throw new ApiException(ErrorCode.BAD_REQUEST, "The uploaded file could not be read.");
    }
  }

  /**
   * A cheap first check so arbitrary binaries are not stored: strict UTF-8 that starts with
   * markup. The importer checks everything else when the file is converted.
   */
  private static void requireSvgText(byte[] bytes) {
    String text;
    try {
      text =
          StandardCharsets.UTF_8
              .newDecoder()
              .onMalformedInput(CodingErrorAction.REPORT)
              .onUnmappableCharacter(CodingErrorAction.REPORT)
              .decode(ByteBuffer.wrap(bytes))
              .toString();
    } catch (CharacterCodingException e) {
      throw ApiException.field(
          "file",
          FieldErrorCode.INVALID_FORMAT,
          "The file is not UTF-8 text. Save the SVG with UTF-8 encoding.");
    }
    String start = text.startsWith("﻿") ? text.substring(1) : text;
    if (!start.stripLeading().startsWith("<")) {
      throw ApiException.field(
          "file", FieldErrorCode.INVALID_FORMAT, "The file is not an SVG document.");
    }
  }

  private static ApiException tooLarge(long size) {
    return new ApiException(
        ErrorCode.PAYLOAD_TOO_LARGE,
        "The file is " + (size + 1023) / 1024 + " KB or more; the limit is " + MAX_BYTES / 1024 + " KB.");
  }
}
