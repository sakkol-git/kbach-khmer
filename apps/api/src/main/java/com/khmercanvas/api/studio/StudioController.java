package com.khmercanvas.api.studio;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.studio.LocalMeakea.Identity;
import com.khmercanvas.api.studio.MeakeaClient.Ticket;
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

  private static final String PENDING = StudioController.class.getName() + ".pending";

  private final StudioSettings settings;
  private final StudioAccess access;
  private final StudioMembers members;
  private final Optional<LocalMeakea> simulator;
  private final Optional<MeakeaClient> client;
  private final HttpSessionCsrfTokenRepository tokens;
  private final DemoAccess demo;

  /** {@code codeRequired}: a demo that this browser has not unlocked yet. It lists no accounts. */
  record Session(
      String mode, StudioMember member, String csrfToken, List<Identity> identities, boolean codeRequired) {}
  record Launch(UUID userId) {}
  record AccessCode(String code) {}

  @GetMapping("/session")
  @Operation(summary = "Read Studio mode and current member. Use the CSRF token on subsequent writes.")
  Session session(HttpServletRequest request) {
    return describe(request, access.currentMember());
  }

  @PostMapping("/demo/access")
  @Operation(summary = "Unlock the demo's test accounts for this browser with the shared access code")
  Session unlock(@RequestBody AccessCode access, HttpServletRequest request) {
    if (!settings.demo()) throw ApiException.notFound("This Studio has no access code.");
    demo.check(access.code());
    request.getSession();
    request.changeSessionId();
    DemoAccess.grant(request.getSession());
    return describe(request, this.access.currentMember());
  }

  @PostMapping("/simulator/launch")
  @Operation(summary = "Start a local simulated launch for this browser")
  Ticket launch(@RequestBody Launch launch, HttpServletRequest request) {
    demo.require(request);
    requireSignedOut();
    Ticket ticket = simulator.orElseThrow().launch(launch.userId());
    request.getSession().setAttribute(PENDING, ticket.code());
    return ticket;
  }

  @PostMapping("/callback")
  @Operation(summary = "Redeem a browser-bound, single-use launch and rotate the session")
  Session callback(@RequestBody Ticket ticket, HttpServletRequest request, HttpServletResponse response) {
    requireSignedOut();
    HttpSession browser = request.getSession(false);
    if (browser == null || ticket.code() == null || !ticket.code().equals(browser.getAttribute(PENDING))) {
      throw MeakeaClient.invalid();
    }
    browser.removeAttribute(PENDING);
    UUID id = client.orElseThrow().exchange(ticket);
    StudioMember member = members.active(id).orElseThrow(() ->
        new ApiException(ErrorCode.FORBIDDEN, "This account has no active Studio membership. Ask a team administrator."));
    browser.invalidate();
    StudioSessionFilter.signIn(request.getSession(true), member);
    // Only an unlocked browser can hold a ticket, so the new session is unlocked too.
    if (settings.demo()) DemoAccess.grant(request.getSession());
    new XorCsrfTokenRequestAttributeHandler().handle(request, response, tokens.loadDeferredToken(request, response));
    return describe(request, member);
  }

  @PostMapping("/logout")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(summary = "End the current Studio session")
  void logout(HttpServletRequest request) {
    requireSimulator();
    request.getSession().invalidate();
    // Switching accounts does not need the code again.
    if (settings.demo()) DemoAccess.grant(request.getSession(true));
  }

  @GetMapping("/members")
  @Operation(summary = "List team memberships (administrator)")
  List<StudioMember> list() {
    requireSimulator();
    return members.list();
  }

  @PutMapping("/members/{id}")
  @Operation(summary = "Grant or change membership by identity UUID and revoke previous sessions (administrator)")
  StudioMember update(@PathVariable UUID id, @RequestBody StudioMembers.Change change) {
    requireSimulator();
    return members.change(id, change);
  }

  private void requireSimulator() {
    if (!settings.simulator()) throw ApiException.notFound("Studio identity management is disabled.");
  }

  private void requireSignedOut() {
    requireSimulator();
    if (access.currentMember() != null) throw new ApiException(ErrorCode.INVALID_STATE, "Sign out before switching accounts.");
  }

  private Session describe(HttpServletRequest request, StudioMember member) {
    boolean locked = demo.missing(request);
    String token = settings.simulator() ? ((CsrfToken) request.getAttribute(CsrfToken.class.getName())).getToken() : null;
    return new Session(settings.mode().name().toLowerCase(Locale.ROOT), member, token,
        locked ? List.of() : simulator.map(LocalMeakea::identities).orElseGet(List::of), locked);
  }
}
