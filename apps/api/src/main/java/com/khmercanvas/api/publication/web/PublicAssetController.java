package com.khmercanvas.api.publication.web;

import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.base.web.PageQuery;
import com.khmercanvas.api.base.web.PageResponse;
import com.khmercanvas.api.publication.dto.PublicAssetResponse;
import com.khmercanvas.api.publication.service.PublicAssetService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The public catalog: published revisions only, read-only. */
@RestController
@RequestMapping("/api/public/assets")
@RequiredArgsConstructor
public class PublicAssetController {

  private final PublicAssetService assets;

  /** Sorted by ID. {@code culturalReview} is "approved", "test-review" or "not-reviewed". */
  @GetMapping
  public PageResponse<PublicAssetResponse> list(
      @RequestParam(required = false) String q,
      @RequestParam(required = false) AssetType kind,
      @RequestParam(required = false) String culturalReview,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "" + PageQuery.DEFAULT_SIZE) int size) {
    return assets.list(q, kind, culturalReview, page, size);
  }

  /** 404 for an unknown ID and for one with nothing published, alike. */
  @GetMapping("/{id}")
  public PublicAssetResponse get(@PathVariable String id) {
    return assets.get(id);
  }
}
