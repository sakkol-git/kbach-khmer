package com.khmercanvas.api.source.converter;

import java.util.List;
import java.util.Map;

/**
 * What {@code importSvg} from packages/svg-import returned for a stored file: on success the
 * converted {@code artwork} ({@code kind}, {@code drawing}, {@code color}, {@code counts}); on
 * failure the {@code issues}. {@code details} holds the file's viewBox, colors and byte length.
 */
public record ConversionResult(
    boolean ok,
    String converter,
    Map<String, Object> artwork,
    List<Map<String, Object>> issues,
    List<Map<String, Object>> notes,
    Map<String, Object> details) {}
