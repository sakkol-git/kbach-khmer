package com.khmercanvas.api.source.web;

import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.source.dto.ConversionResponse;
import com.khmercanvas.api.source.dto.SourceFileResponse;
import com.khmercanvas.api.source.service.ArtworkVerifier;
import com.khmercanvas.api.source.service.SourceFileService;
import com.khmercanvas.api.source.service.SourceFileService.SourceContent;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;

/** Original SVG uploads and downloads scoped to authorized Studio work. */
@RestController
@RequestMapping("/api/sources")
@RequiredArgsConstructor
public class SourceController {

  private final SourceFileService sources;
  private final ArtworkVerifier verifier;

  /** 201 on first upload by this member, 200 on repeat uploads. */
  @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<SourceFileResponse> upload(@RequestPart(name = "file", required = false) MultipartFile file) {
    SourceFileService.Upload upload = sources.store(file);
    return ResponseEntity.status(upload.created() ? HttpStatus.CREATED : HttpStatus.OK)
        .body(SourceFileResponse.of(upload.file(), upload.created()));
  }

  /** Metadata only. */
  @GetMapping("/{sha256}/info")
  public SourceFileResponse info(@PathVariable String sha256) {
    return SourceFileResponse.of(sources.info(sha256), false);
  }

  /** The exact stored bytes, always as a download, never rendered in the browser. */
  @GetMapping("/{sha256}")
  public ResponseEntity<byte[]> download(@PathVariable String sha256) {
    SourceContent file = sources.file(sha256);
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_OCTET_STREAM)
        .contentLength(file.info().getByteLength())
        .header(
            "Content-Disposition",
            ContentDisposition.attachment()
                .filename(file.info().getFileName(), StandardCharsets.UTF_8)
                .build()
                .toString())
        .header("X-Content-Type-Options", "nosniff")
        .header("Content-Security-Policy", "default-src 'none'; sandbox")
        .cacheControl(CacheControl.noStore())
        .eTag("\"" + file.info().getSha256() + "\"")
        .body(file.content());
  }

  /**
   * Converts the stored file with packages/svg-import. 200 with {@code ok: false} and the issues
   * when the file cannot be used; the file stays stored either way.
   */
  @PostMapping("/{sha256}/conversions")
  public ConversionResponse convert(@PathVariable String sha256, @RequestParam AssetType kind) {
    return ConversionResponse.of(verifier.preview(kind, sha256));
  }
}
