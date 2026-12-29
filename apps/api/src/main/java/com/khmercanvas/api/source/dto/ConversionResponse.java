package com.khmercanvas.api.source.dto;

import com.khmercanvas.api.source.service.ArtworkVerifier.Conversion;

import java.util.List;
import java.util.Map;

/**
 * The server's conversion of a stored file. When {@code ok}, {@code artwork} can be sent unchanged
 * as {@code fields.artwork} when saving a revision, and {@code color} is the file's fill color.
 * Otherwise {@code issues} lists every problem the importer found ({@code code}, {@code message},
 * {@code fix} and, where known, {@code element}, {@code attribute}, {@code line}).
 */
public record ConversionResponse(
    boolean ok,
    Map<String, Object> artwork,
    String color,
    List<Map<String, Object>> issues,
    List<Map<String, Object>> notes,
    Map<String, Object> details) {

  public static ConversionResponse of(Conversion c) {
    return new ConversionResponse(c.ok(), c.artwork(), c.color(), c.issues(), c.notes(), c.details());
  }
}
