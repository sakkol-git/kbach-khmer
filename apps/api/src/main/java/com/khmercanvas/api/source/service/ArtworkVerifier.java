package com.khmercanvas.api.source.service;

import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.error.FieldErrors;
import com.khmercanvas.api.base.support.TimeSource;
import com.khmercanvas.api.source.converter.ConversionResult;
import com.khmercanvas.api.source.converter.SvgConverter;
import com.khmercanvas.api.source.service.SourceFileService.SourceContent;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Checks artwork a client sends against the stored source file and returns the server's own copy.
 *
 * <p>The client's artwork is only a claim. The verifier loads the stored bytes named by
 * {@code origin.source.sha256}, converts them again with packages/svg-import (which applies the
 * library's technical limits), and requires the client's drawing, and a loader's movement, to equal
 * the result exactly. The
 * artwork it returns is built from the server's conversion and the stored file's metadata; of the
 * client's values only the display file name and import time are kept, after checking.
 *
 * <p>Runs a Node.js process, so call it outside a database transaction.
 */
@Component
@RequiredArgsConstructor
public class ArtworkVerifier {

  /** Shapes and points per shape, as in the library's TECHNICAL_LIMITS. */
  private static final int MAX_SHAPES = 256;

  private static final int MAX_POINTS = 256;

  private static final int MAX_CONTOURS = 256;

  /** Lines and curves of all outlines in a drawing together. */
  private static final int MAX_SEGMENTS = 4096;

  private final SourceFileService sources;
  private final SvgConverter converter;
  private final TimeSource time;

  /** Verified artwork and the SHA-256 of its source file. */
  public record Verified(Map<String, Object> artwork, String sourceSha256) {}

  /**
   * Like {@link #verify(AssetType, Object)}, without converting the file again when the client
   * sends back exactly the {@code stored} artwork. That is this verifier's own earlier result.
   */
  public Verified verify(AssetType kind, Object input, Verified stored) {
    if (stored != null
        && SvgConverter.SUPPORTED_CONVERTER.equals(converterOf(stored.artwork()))
        && comparable(stored.artwork()).equals(comparable(input))) {
      return stored;
    }
    return verify(kind, input);
  }

  private static Object converterOf(Map<String, Object> artwork) {
    return artwork.get("origin") instanceof Map<?, ?> origin && origin.get("source") instanceof Map<?, ?> source
        ? source.get("converter")
        : null;
  }

  /** Null for null input (a draft without artwork). */
  public Verified verify(AssetType kind, Object input) {
    if (input == null) return null;
    Map<?, ?> artwork = object(input, "Artwork must be an object.");
    if (!kind.apiValue().equals(artwork.get("kind"))) {
      throw invalid(
          "The artwork was converted as "
              + artwork.get("kind")
              + ", but this application is "
              + kind.apiValue()
              + ". Convert the file as "
              + kind.apiValue()
              + ".");
    }
    Map<?, ?> origin = object(artwork.get("origin"), "The artwork has no origin.");
    if (!"svg-import".equals(origin.get("type"))) {
      throw invalid("Import an SVG file. Sample artwork cannot be submitted to the API.");
    }
    Map<?, ?> claimed = object(origin.get("source"), "The artwork has no source file reference.");
    Object sha = claimed.get("sha256");
    if (!(sha instanceof String sha256) || !SourceFileService.isSha256(sha256)) {
      throw invalid("The source file reference is incomplete. Import the file again.");
    }
    if (!(claimed.get("converter") instanceof String version)
        || !SvgConverter.ACCEPTED_CONVERTERS.contains(version)) {
      throw invalid(
          "The artwork was converted by "
              + claimed.get("converter")
              + "; this API accepts "
              + SvgConverter.SUPPORTED_CONVERTER
              + ". Import the file again.");
    }
    SourceContent file = sources.forAttachment(sha256);
    if (claimed.get("byteLength") != null
        && !(claimed.get("byteLength") instanceof Number n && n.longValue() == file.info().getByteLength()
            && n.doubleValue() == n.longValue())) {
      throw invalid("The artwork's file size does not match the stored file. Import the file again.");
    }
    if (claimed.get("mediaType") != null && !SourceFileService.MEDIA_TYPE.equals(claimed.get("mediaType"))) {
      throw invalid("The source file must be image/svg+xml.");
    }

    Geometry sent;
    try {
      sent = Geometry.parse(artwork.get("drawing"));
    } catch (IllegalArgumentException e) {
      throw invalid("The artwork's drawing is malformed: " + e.getMessage());
    }
    ConversionResult result = convert(file, kind);
    Geometry expected = Geometry.parse(result.artwork().get("drawing"));
    // A loader's movement is in its source file too, so a change to it is another file.
    boolean sameMovement =
        Objects.equals(
            comparable(artwork.get("movement")), comparable(result.artwork().get("movement")));
    if (!sent.equals(expected) || !sameMovement) {
      throw invalid("The artwork does not match its source file. Import the file again.");
    }

    String fileName =
        claimed.get("fileName") instanceof String name && !name.isBlank()
            ? SourceFileService.safeFileName(name)
            : file.info().getFileName();
    return new Verified(
        canonical(kind, result, file, fileName, importedAt(claimed.get("importedAt"))), sha256);
  }

  /**
   * Converts a stored file and, when it converts, returns artwork ready to save. Failures are
   * returned, not thrown, so the client can show every issue.
   */
  public Conversion preview(AssetType kind, String sha256) {
    SourceContent file = sources.forConversion(sha256);
    ConversionResult result = converter.convert(file.content(), kind);
    if (!result.ok()) return new Conversion(false, null, null, result.issues(), result.notes(), result.details());
    return new Conversion(
        true,
        canonical(kind, result, file, file.info().getFileName(), time.now()),
        String.valueOf(result.artwork().get("color")),
        List.of(),
        result.notes(),
        result.details());
  }

  /** Result of {@link #preview}: artwork and the file's color, or the importer's issues. */
  public record Conversion(
      boolean ok,
      Map<String, Object> artwork,
      String color,
      List<Map<String, Object>> issues,
      List<Map<String, Object>> notes,
      Map<String, Object> details) {}

  private ConversionResult convert(SourceContent file, AssetType kind) {
    ConversionResult result = converter.convert(file.content(), kind);
    if (!result.ok()) {
      throw new ApiException(
          ErrorCode.VALIDATION,
          "The source file cannot be used as " + kind.apiValue() + " artwork.",
          FieldErrors.of(
              "artwork",
              FieldErrorCode.ARTWORK_INVALID,
              "The source file cannot be converted. See issues."),
          result.issues());
    }
    return result;
  }

  private static Map<String, Object> canonical(
      AssetType kind, ConversionResult result, SourceContent file, String fileName, Instant importedAt) {
    Map<?, ?> viewBox = (Map<?, ?>) result.details().get("viewBox");
    List<String> notes = new ArrayList<>();
    for (Map<String, Object> note : result.notes()) notes.add(String.valueOf(note.get("message")));

    Map<String, Object> source = new LinkedHashMap<>();
    source.put("fileName", fileName);
    source.put("sha256", file.info().getSha256());
    source.put("byteLength", file.info().getByteLength());
    source.put("mediaType", SourceFileService.MEDIA_TYPE);
    source.put("converter", result.converter());
    source.put(
        "viewBox",
        number(viewBox.get("minX"))
            + " "
            + number(viewBox.get("minY"))
            + " "
            + number(viewBox.get("width"))
            + " "
            + number(viewBox.get("height")));
    // Milliseconds, as in JavaScript, so that saving a conversion's artwork leaves it unchanged.
    source.put("importedAt", importedAt.truncatedTo(ChronoUnit.MILLIS).toString());
    source.put("notes", notes);

    Map<String, Object> origin = new LinkedHashMap<>();
    origin.put("type", "svg-import");
    origin.put("source", source);

    Map<String, Object> artwork = new LinkedHashMap<>();
    artwork.put("kind", kind.apiValue());
    artwork.put("drawing", result.artwork().get("drawing"));
    if (result.artwork().get("movement") != null) {
      artwork.put("movement", result.artwork().get("movement"));
    }
    artwork.put("origin", origin);
    return artwork;
  }

  /** A JSON value with every number as a double, so that 1 and 1.0 are equal. */
  private static Object comparable(Object value) {
    if (value instanceof Number number) return number.doubleValue();
    if (value instanceof List<?> list) return list.stream().map(ArtworkVerifier::comparable).toList();
    if (value instanceof Map<?, ?> map) {
      Map<Object, Object> copy = new LinkedHashMap<>();
      map.forEach((key, item) -> copy.put(key, comparable(item)));
      return copy;
    }
    return value;
  }

  /** The client's import time when it is a plausible instant, otherwise now. */
  private Instant importedAt(Object value) {
    Instant now = time.now();
    if (value instanceof String text && text.length() <= 40) {
      try {
        Instant at = Instant.parse(text).truncatedTo(ChronoUnit.MILLIS);
        if (!at.isAfter(now.plus(5, ChronoUnit.MINUTES))
            && at.isAfter(Instant.parse("2020-01-01T00:00:00Z"))) {
          return at;
        }
      } catch (DateTimeParseException ignored) {
        // fall through
      }
    }
    return now;
  }

  /** JavaScript's number formatting for the values the importer produces. */
  private static String number(Object value) {
    double d = ((Number) value).doubleValue();
    if (d == Math.rint(d) && Math.abs(d) < 1e15) return Long.toString((long) d);
    return Double.toString(d);
  }

  private static Map<?, ?> object(Object value, String message) {
    if (value instanceof Map<?, ?> map) return map;
    throw invalid(message);
  }

  private static ApiException invalid(String message) {
    return ApiException.field("artwork", FieldErrorCode.ARTWORK_INVALID, message);
  }

  /** A drawing reduced to typed values, compared exactly. */
  record Geometry(double width, double height, List<Shape> shapes) {

    sealed interface Shape {}

    record Rect(double x, double y, double width, double height) implements Shape {}

    record Circle(double cx, double cy, double r) implements Shape {}

    record Polygon(List<List<Double>> points) implements Shape {}

    record Outline(List<Contour> contours) implements Shape {}

    record Contour(List<Double> start, List<Segment> segments, boolean hole) {}

    /** {@code L} with an end point, or {@code C} with two control points and an end point. */
    record Segment(String command, List<Double> values) {}

    static Geometry parse(Object value) {
      if (!(value instanceof Map<?, ?> drawing)) throw new IllegalArgumentException("not an object");
      keys(drawing, Set.of("width", "height", "shapes"), "drawing");
      if (!(drawing.get("shapes") instanceof List<?> list)) {
        throw new IllegalArgumentException("shapes must be a list");
      }
      if (list.isEmpty() || list.size() > MAX_SHAPES) {
        throw new IllegalArgumentException("must have 1 to " + MAX_SHAPES + " shapes");
      }
      List<Shape> shapes = new ArrayList<>(list.size());
      for (Object item : list) shapes.add(shape(item));
      long segments =
          shapes.stream()
              .filter(Outline.class::isInstance)
              .flatMap(s -> ((Outline) s).contours().stream())
              .mapToLong(c -> c.segments().size())
              .sum();
      if (segments > MAX_SEGMENTS) {
        throw new IllegalArgumentException("outlines may have " + MAX_SEGMENTS + " segments together");
      }
      return new Geometry(
          finite(drawing.get("width")), finite(drawing.get("height")), List.copyOf(shapes));
    }

    private static Shape shape(Object value) {
      if (!(value instanceof Map<?, ?> shape)) throw new IllegalArgumentException("a shape is not an object");
      Object type = shape.get("type");
      if ("rect".equals(type)) {
        keys(shape, Set.of("type", "x", "y", "width", "height"), "rect");
        return new Rect(
            finite(shape.get("x")),
            finite(shape.get("y")),
            finite(shape.get("width")),
            finite(shape.get("height")));
      }
      if ("circle".equals(type)) {
        keys(shape, Set.of("type", "cx", "cy", "r"), "circle");
        return new Circle(finite(shape.get("cx")), finite(shape.get("cy")), finite(shape.get("r")));
      }
      if ("polygon".equals(type)) {
        keys(shape, Set.of("type", "points"), "polygon");
        if (!(shape.get("points") instanceof List<?> raw) || raw.size() < 3 || raw.size() > MAX_POINTS) {
          throw new IllegalArgumentException("a polygon needs 3 to " + MAX_POINTS + " points");
        }
        List<List<Double>> points = new ArrayList<>(raw.size());
        for (Object point : raw) {
          if (!(point instanceof List<?> xy) || xy.size() != 2) {
            throw new IllegalArgumentException("a point must be [x, y]");
          }
          points.add(List.of(finite(xy.get(0)), finite(xy.get(1))));
        }
        return new Polygon(List.copyOf(points));
      }
      if ("outline".equals(type)) {
        keys(shape, Set.of("type", "contours"), "outline");
        if (!(shape.get("contours") instanceof List<?> raw) || raw.isEmpty() || raw.size() > MAX_CONTOURS) {
          throw new IllegalArgumentException("an outline needs 1 to " + MAX_CONTOURS + " contours");
        }
        List<Contour> contours = new ArrayList<>(raw.size());
        for (Object contour : raw) contours.add(contour(contour));
        return new Outline(List.copyOf(contours));
      }
      throw new IllegalArgumentException("unknown shape type " + Objects.toString(type));
    }

    private static Contour contour(Object value) {
      if (!(value instanceof Map<?, ?> contour)) throw new IllegalArgumentException("a contour is not an object");
      keys(contour, Set.of("start", "segments", "hole"), "contour");
      if (!(contour.get("start") instanceof List<?> start) || start.size() != 2) {
        throw new IllegalArgumentException("a contour's start must be [x, y]");
      }
      if (!(contour.get("hole") instanceof Boolean hole)) {
        throw new IllegalArgumentException("a contour's hole must be true or false");
      }
      if (!(contour.get("segments") instanceof List<?> raw) || raw.isEmpty() || raw.size() > MAX_SEGMENTS) {
        throw new IllegalArgumentException("a contour needs 1 to " + MAX_SEGMENTS + " segments");
      }
      List<Segment> segments = new ArrayList<>(raw.size());
      for (Object item : raw) {
        if (!(item instanceof List<?> parts)
            || parts.isEmpty()
            || !(("L".equals(parts.get(0)) && parts.size() == 3)
                || ("C".equals(parts.get(0)) && parts.size() == 7))) {
          throw new IllegalArgumentException(
              "a segment must be [\"L\", x, y] or [\"C\", x1, y1, x2, y2, x, y]");
        }
        List<Double> values = new ArrayList<>(parts.size() - 1);
        for (Object number : parts.subList(1, parts.size())) values.add(finite(number));
        segments.add(new Segment((String) parts.get(0), List.copyOf(values)));
      }
      return new Contour(
          List.of(finite(start.get(0)), finite(start.get(1))), List.copyOf(segments), hole);
    }

    private static void keys(Map<?, ?> map, Set<String> expected, String what) {
      if (!map.keySet().equals(expected)) {
        throw new IllegalArgumentException(what + " must have exactly the fields " + expected);
      }
    }

    private static double finite(Object value) {
      if (value instanceof Number n && !(value instanceof Double d && !Double.isFinite(d))) {
        double v = n.doubleValue();
        if (Double.isFinite(v)) return v;
      }
      throw new IllegalArgumentException("coordinates must be finite numbers");
    }
  }
}
