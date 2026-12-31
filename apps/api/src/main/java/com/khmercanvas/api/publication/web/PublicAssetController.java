package com.khmercanvas.api.publication.web;

import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.base.web.PageQuery;
import com.khmercanvas.api.publication.dto.PublicAssetPage;
import com.khmercanvas.api.publication.dto.PublicAssetResponse;
import com.khmercanvas.api.publication.service.PublicAssetService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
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
@Tag(name = "Public catalog")
public class PublicAssetController {

  private final PublicAssetService assets;

  /** Sorted by ID. {@code culturalReview} is "approved" or "not-reviewed". */
  @Operation(
      operationId = "listAssets",
      summary = "List published assets",
      description = "Published Khmer ornament assets, sorted by ID. No sign-in is needed.")
  @ApiResponse(responseCode = "200", description = "One page of published assets")
  @ApiResponse(responseCode = "422", description = "A filter or page value is not valid", content = @Content)
  @GetMapping
  public PublicAssetPage list(
      @Parameter(description = "Words to find in the names, summary or ID") @RequestParam(required = false) String q,
      @Parameter(description = "Only this kind of asset") @RequestParam(required = false) AssetType kind,
      @Parameter(description = "Only assets with this cultural review status",
              schema = @Schema(allowableValues = {"approved", "not-reviewed"}))
          @RequestParam(required = false) String culturalReview,
      @Parameter(description = "Page number, from 0") @RequestParam(defaultValue = "0") int page,
      @Parameter(description = "Assets on each page, 1 to 100")
          @RequestParam(defaultValue = "" + PageQuery.DEFAULT_SIZE) int size) {
    return assets.list(q, kind, culturalReview, page, size);
  }

  /** 404 for an unknown ID and for one with nothing published, alike. */
  @Operation(
      operationId = "getAsset",
      summary = "Read one published asset",
      description = "The published revision of one asset, with its drawing. No sign-in is needed.")
  @ApiResponse(responseCode = "200", description = "The published asset")
  @ApiResponse(responseCode = "404", description = "Nothing is published under this ID", content = @Content)
  @GetMapping("/{id}")
  public PublicAssetResponse get(
      @Parameter(description = "Asset ID, for example from the list") @PathVariable String id) {
    return assets.get(id);
  }
}
