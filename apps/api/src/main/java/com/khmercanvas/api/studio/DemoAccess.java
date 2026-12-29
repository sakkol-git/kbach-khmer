package com.khmercanvas.api.studio;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.base.error.FieldErrorCode;
import com.khmercanvas.api.base.support.TimeSource;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;

/**
 * The shared code in front of a demo's test accounts. A browser that sent it once may choose any
 * account, the administrator included, until its session ends.
 */
@Component
@RequiredArgsConstructor
class DemoAccess {

  static final int MAX_FAILURES = 10;
  static final Duration WINDOW = Duration.ofMinutes(1);
  private static final String GRANTED = DemoAccess.class.getName();

  private final StudioSettings settings;
  private final TimeSource time;
  private final Deque<Instant> failures = new ArrayDeque<>();

  /** Whether this browser still has to send the code. Always false outside a demo. */
  boolean missing(HttpServletRequest request) {
    if (!settings.demo()) return false;
    HttpSession session = request.getSession(false);
    return session == null || session.getAttribute(GRANTED) == null;
  }

  void require(HttpServletRequest request) {
    if (missing(request)) throw new ApiException(ErrorCode.UNAUTHENTICATED, "Enter the demo access code first.");
  }

  static void grant(HttpSession session) {
    session.setAttribute(GRANTED, true);
  }

  /**
   * Refuses a wrong code. The limit counts everyone's failures together: a caller's address cannot
   * be trusted behind the website's proxy.
   */
  synchronized void check(String code) {
    Instant now = time.now();
    while (!failures.isEmpty() && !now.isBefore(failures.peek().plus(WINDOW))) failures.remove();
    if (failures.size() >= MAX_FAILURES) {
      throw new ApiException(ErrorCode.TOO_MANY_ATTEMPTS, "Too many wrong codes. Wait a minute, then try again.");
    }
    if (code == null || !MessageDigest.isEqual(digest(code.strip()), digest(settings.demoAccessCode()))) {
      failures.add(now);
      throw ApiException.field("code", FieldErrorCode.INVALID_FORMAT, "This access code is not correct.");
    }
  }

  private static byte[] digest(String value) {
    try {
      return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
