package com.khmercanvas.api.publication.dto;

import com.khmercanvas.api.base.web.PageResponse;
import io.swagger.v3.oas.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

import java.util.List;

/**
 * One page of the public catalog. {@code closestSearch} is set only when nothing matched and a
 * search with other words, close to the ones asked for, would find something.
 */
public record PublicAssetPage(
    List<PublicAssetResponse> items,
    int page,
    int size,
    long totalItems,
    int totalPages,
    @Schema(nullable = true) @Nullable String closestSearch) {

  public static PublicAssetPage of(PageResponse<PublicAssetResponse> page, @Nullable String closestSearch) {
    return new PublicAssetPage(
        page.items(), page.page(), page.size(), page.totalItems(), page.totalPages(), closestSearch);
  }
}
