package com.khmercanvas.api.application.service;

import com.khmercanvas.api.application.dto.DraftFields;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.enums.IconPurpose;
import com.khmercanvas.api.application.model.RevisionContent;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.source.service.ArtworkVerifier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Turns the fields a client sends into revision content, with the website's rules
 * ({@code cleanFields} and {@code submissionErrors} in apps/web/src/lib/workflow/model.ts).
 *
 * <p>Text is trimmed and normalized to Unicode NFC, so Khmer text typed or pasted in different
 * but equivalent forms is stored and searched the same way. Lengths count code points, as
 * PostgreSQL does. An incomplete draft can be saved; an invalid value (too long, malformed color,
 * unknown purpose, control characters, artwork that does not match its source file) is refused
 * on every save. Submission also requires the fields reviewers need.
 */
@Component
@RequiredArgsConstructor
public class DraftFieldsValidator {

  public static final String DEFAULT_COLOR = "#8b5e34";
  static final int MAX_TEXT = 500;
  static final int MAX_NOTES = 2000;

  private static final Pattern COLOR = Pattern.compile("#[0-9a-fA-F]{6}");
  /** C0 and C1 controls other than tab, line feed and carriage return, which PostgreSQL or screens mishandle. */
  private static final Pattern CONTROL = Pattern.compile("[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F-\\x9F]");

  private final ArtworkVerifier verifier;

  /**
   * Validates and normalizes {@code fields} and verifies the artwork against its stored source
   * file (which runs the converter, so call this outside a transaction). Throws VALIDATION with
   * every problem at once.
   */
  public RevisionContent prepare(AssetType kind, DraftFields fields, boolean forSubmission) {
    if (fields == null) throw ApiException.field("fields", "Send the revision's fields.");
    Map<String, String> errors = new LinkedHashMap<>();
    List<Map<String, Object>> issues = new ArrayList<>();

    String nameEn = text(fields.nameEn(), "nameEn", MAX_TEXT, errors);
    String nameKm = text(fields.nameKm(), "nameKm", MAX_TEXT, errors);
    String summary = text(fields.summary(), "summary", MAX_TEXT, errors);
    String culturalNotes = text(fields.culturalNotes(), "culturalNotes", MAX_NOTES, errors);
    String creator = text(fields.creator(), "creator", MAX_TEXT, errors);
    String source = text(fields.source(), "source", MAX_TEXT, errors);
    String reuseTerms = text(fields.reuseTerms(), "reuseTerms", MAX_TEXT, errors);
    IconPurpose purpose = purpose(kind, fields.purpose(), errors);
    String color = color(fields.color(), errors);

    if (forSubmission) {
      require(nameEn, "nameEn", "Enter a working name in English.", errors);
      require(creator, "creator", "Enter who drew the artwork.", errors);
      require(source, "source", "Describe the source drawing, or state that it is original.", errors);
      require(reuseTerms, "reuseTerms", "State the reuse terms, or that they are not yet decided.", errors);
      if (kind == AssetType.ICON && purpose == null && !errors.containsKey("purpose")) {
        errors.put("purpose", "Choose functional or decorative.");
      }
      if (fields.artwork() == null) errors.put("artwork", "Import an SVG file.");
    }

    ArtworkVerifier.Verified artwork = null;
    try {
      artwork = verifier.verify(kind, fields.artwork());
    } catch (ApiException e) {
      if (e.code() != ErrorCode.VALIDATION) throw e;
      errors.putAll(e.fieldErrors());
      issues.addAll(e.issues());
    }

    if (!errors.isEmpty()) {
      throw new ApiException(
          ErrorCode.VALIDATION,
          forSubmission ? "Some required information is missing or invalid." : "Check the highlighted fields.",
          errors,
          issues);
    }
    return new RevisionContent(
        nameEn,
        nameKm,
        purpose,
        summary,
        culturalNotes,
        creator,
        source,
        reuseTerms,
        color,
        artwork == null ? null : artwork.artwork(),
        artwork == null ? null : artwork.sourceSha256());
  }

  /** A reviewer's reason or note: trimmed, NFC, no control characters except line breaks and tabs. */
  public static String comment(String value, String field, int min, int max, String tooShort) {
    Map<String, String> errors = new LinkedHashMap<>();
    String text = text(value, field, max, errors);
    if (errors.isEmpty() && text.codePointCount(0, text.length()) < min) errors.put(field, tooShort);
    if (!errors.isEmpty()) throw ApiException.validation(errors.get(field), errors);
    return text;
  }

  static String text(String value, String field, int max, Map<String, String> errors) {
    if (value == null) return "";
    String text = Normalizer.normalize(value, Normalizer.Form.NFC).strip();
    if (CONTROL.matcher(text).find()) {
      errors.put(field, "Remove control characters.");
    } else if (text.codePointCount(0, text.length()) > max) {
      errors.put(field, "Use at most " + max + " characters.");
    }
    return text;
  }

  private static IconPurpose purpose(AssetType kind, String value, Map<String, String> errors) {
    if (kind != AssetType.ICON || value == null || value.isBlank()) return null;
    try {
      return IconPurpose.fromApiValue(value.strip());
    } catch (IllegalArgumentException e) {
      errors.put("purpose", "Choose functional or decorative.");
      return null;
    }
  }

  private static String color(String value, Map<String, String> errors) {
    if (value == null || value.isBlank()) return DEFAULT_COLOR;
    String color = value.strip();
    if (!COLOR.matcher(color).matches()) {
      errors.put("color", "Use a #RRGGBB color.");
      return DEFAULT_COLOR;
    }
    return color.toLowerCase(java.util.Locale.ROOT);
  }

  private static void require(String value, String field, String message, Map<String, String> errors) {
    if (value.isEmpty()) errors.putIfAbsent(field, message);
  }
}
