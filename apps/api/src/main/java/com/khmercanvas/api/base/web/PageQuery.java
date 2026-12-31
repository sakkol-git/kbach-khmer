package com.khmercanvas.api.base.web;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.error.FieldErrors;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;


/** Bounds and checks the {@code page}, {@code size} and {@code q} query parameters. */
public final class PageQuery {

  public static final int DEFAULT_SIZE = 20;
  public static final int MAX_PAGE = 10_000;
  public static final int MAX_SEARCH_LENGTH = 100;

  private PageQuery() {}

  public static PageRequest of(int page, int size, int maxSize, Sort sort) {
    FieldErrors errors = new FieldErrors();
    if (page < 0 || page > MAX_PAGE) {
      errors.put(
          "page", FieldErrorCode.INVALID_FORMAT, "Use a page from 0 to " + MAX_PAGE + ".");
    }
    if (size < 1 || size > maxSize) {
      errors.put(
          "size", FieldErrorCode.INVALID_FORMAT, "Use a size from 1 to " + maxSize + ".");
    }
    if (!errors.isEmpty()) throw ApiException.validation("Check the paging parameters.", errors);
    return PageRequest.of(page, size, sort);
  }

  /** Trimmed, NFC-normalized search text, or null when empty. */
  public static String search(String q) {
    if (q == null || q.isBlank()) return null;
    String text = java.text.Normalizer.normalize(q.trim(), java.text.Normalizer.Form.NFC);
    // PostgreSQL cannot hold this character, so the query itself would fail.
    if (text.indexOf('\0') >= 0) {
      throw ApiException.field("q", FieldErrorCode.CONTROL_CHARACTERS, "Remove control characters.");
    }
    if (text.length() > MAX_SEARCH_LENGTH) {
      throw ApiException.field(
          "q", FieldErrorCode.TOO_LONG, "Use at most " + MAX_SEARCH_LENGTH + " characters.");
    }
    return text;
  }
}
