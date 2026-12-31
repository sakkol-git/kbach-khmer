package com.khmercanvas.api.application.service;

import com.khmercanvas.api.application.dto.DraftFields;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.enums.ClaimKind;
import com.khmercanvas.api.application.enums.IconPurpose;
import com.khmercanvas.api.application.model.CulturalClaim;
import com.khmercanvas.api.application.model.RevisionContent;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.error.FieldErrors;
import com.khmercanvas.api.source.service.ArtworkVerifier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.ArrayList;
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
  static final int MAX_CLAIMS = 20;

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
    return prepare(kind, fields, forSubmission, null);
  }

  /**
   * The same for saving over a draft. Artwork equal to {@code stored}, the draft's verified
   * artwork, is kept without running the converter, so text can be saved while it is busy.
   */
  public RevisionContent prepareSave(AssetType kind, DraftFields fields, ArtworkVerifier.Verified stored) {
    return prepare(kind, fields, false, stored);
  }

  private RevisionContent prepare(
      AssetType kind, DraftFields fields, boolean forSubmission, ArtworkVerifier.Verified stored) {
    if (fields == null) throw ApiException.field("fields", FieldErrorCode.REQUIRED, "Send the revision's fields.");
    FieldErrors errors = new FieldErrors();
    List<Map<String, Object>> issues = new ArrayList<>();

    String nameEn = text(fields.nameEn(), "nameEn", MAX_TEXT, errors);
    String nameKm = text(fields.nameKm(), "nameKm", MAX_TEXT, errors);
    String summary = text(fields.summary(), "summary", MAX_TEXT, errors);
    List<CulturalClaim> claims = claims(fields.culturalClaims(), forSubmission, errors);
    String creator = text(fields.creator(), "creator", MAX_TEXT, errors);
    String source = text(fields.source(), "source", MAX_TEXT, errors);
    String reuseTerms = text(fields.reuseTerms(), "reuseTerms", MAX_TEXT, errors);
    String permission = text(fields.permissionEvidence(), "permissionEvidence", MAX_TEXT, errors);
    IconPurpose purpose = purpose(kind, fields.purpose(), errors);
    String color = color(fields.color(), errors);

    if (forSubmission) {
      require(nameEn, "nameEn", "Enter a working name in English.", errors);
      require(creator, "creator", "Enter who drew the artwork.", errors);
      require(source, "source", "Describe the source drawing, or state that it is original.", errors);
      require(reuseTerms, "reuseTerms", "State the reuse terms, or that they are not yet decided.", errors);
      require(
          permission,
          "permissionEvidence",
          "Say where the creator's permission can be checked.",
          errors);
      if (kind == AssetType.ICON && purpose == null && !errors.has("purpose")) {
        errors.put("purpose", FieldErrorCode.REQUIRED, "Choose functional or decorative.");
      }
      if (fields.artwork() == null) errors.put("artwork", FieldErrorCode.REQUIRED, "Import an SVG file.");
    }

    ArtworkVerifier.Verified artwork = null;
    try {
      artwork = verifier.verify(kind, fields.artwork(), stored);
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
        claims,
        creator,
        source,
        reuseTerms,
        permission,
        color,
        artwork == null ? null : artwork.artwork(),
        artwork == null ? null : artwork.sourceSha256());
  }

  /** A reviewer's reason or note: trimmed, NFC, no control characters except line breaks and tabs. */
  public static String comment(String value, String field, int min, int max, String tooShort) {
    FieldErrors errors = new FieldErrors();
    String text = text(value, field, max, errors);
    if (errors.isEmpty() && text.codePointCount(0, text.length()) < min) {
      errors.put(field, FieldErrorCode.TOO_SHORT, tooShort);
    }
    if (!errors.isEmpty()) throw ApiException.validation(errors.messages().get(field), errors);
    return text;
  }

  static String text(String value, String field, int max, FieldErrors errors) {
    if (value == null) return "";
    String text = Normalizer.normalize(value, Normalizer.Form.NFC).strip();
    if (CONTROL.matcher(text).find()) {
      errors.put(field, FieldErrorCode.CONTROL_CHARACTERS, "Remove control characters.");
    } else if (text.codePointCount(0, text.length()) > max) {
      errors.put(field, FieldErrorCode.TOO_LONG, "Use at most " + max + " characters.");
    }
    return text;
  }

  /** Errors are keyed {@code culturalClaims.<number>.<part>}, counting the claims as sent, from 1. */
  private static List<CulturalClaim> claims(
      List<DraftFields.Claim> sent, boolean forSubmission, FieldErrors errors) {
    if (sent == null) return List.of();
    if (sent.size() > MAX_CLAIMS) {
      errors.put("culturalClaims", FieldErrorCode.TOO_LONG, "Use at most " + MAX_CLAIMS + " claims.");
      return List.of();
    }
    List<CulturalClaim> claims = new ArrayList<>();
    for (int i = 0; i < sent.size(); i++) {
      DraftFields.Claim claim = sent.get(i);
      if (claim == null) continue;
      String key = "culturalClaims." + (i + 1) + ".";
      String statement = text(claim.statement(), key + "statement", MAX_NOTES, errors);
      String source = text(claim.source(), key + "source", MAX_TEXT, errors);
      String scope = text(claim.scope(), key + "scope", MAX_TEXT, errors);
      if (statement.isEmpty() && source.isEmpty() && scope.isEmpty()) continue;
      ClaimKind kind = null;
      try {
        if (claim.kind() != null && !claim.kind().isBlank()) {
          kind = ClaimKind.fromApiValue(claim.kind().strip());
        } else if (forSubmission) {
          errors.put(key + "kind", FieldErrorCode.REQUIRED, "Choose what this claim rests on.");
        }
      } catch (IllegalArgumentException e) {
        errors.put(key + "kind", FieldErrorCode.INVALID_FORMAT, "Choose documented, advice or project-choice.");
      }
      if (forSubmission) {
        require(statement, key + "statement", "Write the statement, or remove this claim.", errors);
        require(source, key + "source", "Name the source of this statement.", errors);
        require(scope, key + "scope", "Say where or when this statement holds.", errors);
      }
      claims.add(new CulturalClaim(kind, statement, source, scope));
    }
    return claims;
  }

  private static IconPurpose purpose(AssetType kind, String value, FieldErrors errors) {
    if (kind != AssetType.ICON || value == null || value.isBlank()) return null;
    try {
      return IconPurpose.fromApiValue(value.strip());
    } catch (IllegalArgumentException e) {
      errors.put("purpose", FieldErrorCode.INVALID_FORMAT, "Choose functional or decorative.");
      return null;
    }
  }

  private static String color(String value, FieldErrors errors) {
    if (value == null || value.isBlank()) return DEFAULT_COLOR;
    String color = value.strip();
    if (!COLOR.matcher(color).matches()) {
      errors.put("color", FieldErrorCode.INVALID_FORMAT, "Use a #RRGGBB color.");
      return DEFAULT_COLOR;
    }
    return color.toLowerCase(java.util.Locale.ROOT);
  }

  private static void require(String value, String field, String message, FieldErrors errors) {
    if (value.isEmpty() && !errors.has(field)) errors.put(field, FieldErrorCode.REQUIRED, message);
  }
}
