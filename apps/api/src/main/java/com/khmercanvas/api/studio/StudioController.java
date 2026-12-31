package com.khmercanvas.api.studio;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.meakea.MeakeaClient;
import com.khmercanvas.api.meakea.MeakeaClient.QrRequest;
import com.khmercanvas.api.meakea.MeakeaClient.QrState;
import com.khmercanvas.api.meakea.MeakeaClient.Ticket;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/studio")
@RequiredArgsConstructor
class StudioController {

  private static final String QR = StudioController.class.getName() + ".qr";
  private static final int MAX_USER_AGENT = 300;

  private final StudioSettings settings;
  private final StudioAccess access;
  private final StudioMembers members;
  private final Optional<MeakeaClient> client;
  private final HttpSessionCsrfTokenRepository tokens;

  record Session(String mode, StudioMember member, String csrfToken) {}

  /** {@code link} is what the QR code shows. */
  record QrCode(String id, String link, int expiresInSeconds) {}

  record QrId(String id) {}

  /** {@code session} is there only when {@code state} is {@code confirmed}. */
  record QrProgress(String state, Session session) {}

  @GetMapping("/session")
  @Operation(summary = "Read Studio mode and current member. Use the CSRF token on subsequent writes.")
  Session session(HttpServletRequest request) {
    return describe(request, access.currentMember());
  }

  @PostMapping("/callback")
  @Operation(summary = "Redeem a single-use launch and rotate the session")
  Session callback(@RequestBody Ticket ticket, HttpServletRequest request, HttpServletResponse response) {
    requireSignedOut();
    requireBrowser(request);
    return signIn(client.orElseThrow().exchange(ticket), request, response);
  }

  @PostMapping("/qr")
  @Operation(summary = "Start a sign-in that is confirmed by scanning a QR code with the MEAKEA app")
  QrCode startQr(HttpServletRequest request) {
    requireSignedOut();
    HttpSession browser = requireBrowser(request);
    dropQr(browser);
    String agent = Optional.ofNullable(request.getHeader("User-Agent")).orElse("Web Browser");
    QrRequest qr = client.orElseThrow()
        .startQr(agent.length() <= MAX_USER_AGENT ? agent : agent.substring(0, MAX_USER_AGENT));
    browser.setAttribute(QR, qr);
    return new QrCode(qr.id(), qr.link(), qr.expiresInSeconds());
  }

  /** Only the browser that asked for the code can finish with it, so a code cannot be passed on. */
  @PostMapping("/qr/status")
  @Operation(summary = "Check a QR sign-in, and sign in once it is confirmed")
  QrProgress qrStatus(@RequestBody QrId wanted, HttpServletRequest request, HttpServletResponse response) {
    requireSignedOut();
    HttpSession browser = requireBrowser(request);
    // Another tab may have asked for a newer code, which ended this one.
    if (!(browser.getAttribute(QR) instanceof QrRequest qr) || !qr.id().equals(wanted.id())) {
      return progress(QrState.EXPIRED, null);
    }
    MeakeaClient.QrStatus status = client.orElseThrow().qrStatus(qr);
    if (status.state() == QrState.WAITING || status.state() == QrState.SCANNED) return progress(status.state(), null);
    browser.removeAttribute(QR);
    if (status.state() != QrState.CONFIRMED) return progress(status.state(), null);
    return progress(status.state(), signIn(client.orElseThrow().exchange(status.ticket()), request, response));
  }

  @PostMapping("/qr/cancel")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(summary = "Cancel this browser's QR sign-in")
  void cancelQr(@RequestBody QrId wanted, HttpServletRequest request) {
    requireSignedOut();
    HttpSession browser = requireBrowser(request);
    if (browser.getAttribute(QR) instanceof QrRequest qr && qr.id().equals(wanted.id())) dropQr(browser);
  }

  private void dropQr(HttpSession browser) {
    if (browser.getAttribute(QR) instanceof QrRequest qr) {
      browser.removeAttribute(QR);
      client.orElseThrow().cancelQr(qr);
    }
  }

  private static QrProgress progress(QrState state, Session session) {
    return new QrProgress(state.name().toLowerCase(Locale.ROOT), session);
  }

  private static HttpSession requireBrowser(HttpServletRequest request) {
    HttpSession browser = request.getSession(false);
    if (browser == null) throw MeakeaClient.invalid();
    return browser;
  }

  private Session signIn(MeakeaClient.User user, HttpServletRequest request, HttpServletResponse response) {
    members.joinAsDesigner(user);
    StudioMember member = members.active(user.id()).orElseThrow(() ->
        new ApiException(ErrorCode.FORBIDDEN, "This account has no active Studio membership. Ask a team administrator."));
    request.getSession().invalidate();
    StudioSessionFilter.signIn(request.getSession(true), member);
    new XorCsrfTokenRequestAttributeHandler().handle(request, response, tokens.loadDeferredToken(request, response));
    return describe(request, member);
  }

  @PostMapping("/logout")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(summary = "End the current Studio session")
  void logout(HttpServletRequest request) {
    requireSignIn();
    request.getSession().invalidate();
  }

  @GetMapping("/members")
  @Operation(summary = "List team memberships (administrator)")
  List<StudioMember> list() {
    requireSignIn();
    return members.list();
  }

  @PutMapping("/members/{id}")
  @Operation(summary = "Grant or change membership by identity UUID and revoke previous sessions (administrator)")
  StudioMember update(@PathVariable UUID id, @RequestBody StudioMembers.Change change) {
    requireSignIn();
    return members.change(id, change);
  }

  private void requireSignIn() {
    if (!settings.signIn()) throw ApiException.notFound("Studio identity management is disabled.");
  }

  private void requireSignedOut() {
    requireSignIn();
    if (access.currentMember() != null) throw new ApiException(ErrorCode.INVALID_STATE, "Sign out before switching accounts.");
  }

  private Session describe(HttpServletRequest request, StudioMember member) {
    String token = settings.signIn() ? ((CsrfToken) request.getAttribute(CsrfToken.class.getName())).getToken() : null;
    return new Session(settings.mode().name().toLowerCase(Locale.ROOT), member, token);
  }
}
