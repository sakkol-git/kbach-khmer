package com.khmercanvas.api.studio;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/** Store only a reference in the browser's server-side session. Recheck membership on every request. */
@RequiredArgsConstructor
final class StudioSessionFilter extends OncePerRequestFilter {

  private static final String PRINCIPAL = StudioSessionFilter.class.getName();
  private final StudioSettings settings;
  private final StudioMembers members;

  private record Login(UUID id, long version) {}

  static void signIn(HttpSession session, StudioMember member) {
    session.setAttribute(PRINCIPAL, new Login(member.id(), member.version()));
  }

  @Override
  protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws IOException, ServletException {
    if (settings.loopbackOnly()
        && (!StudioSecurity.LOOPBACK.contains(request.getServerName())
            || !StudioSecurity.LOOPBACK.contains(request.getRemoteAddr()))) {
      response.setStatus(HttpServletResponse.SC_FORBIDDEN);
      return;
    }
    if (settings.simulator() && !request.getServletPath().startsWith("/api/public/")) {
      HttpSession session = request.getSession(false);
      if (session != null && session.getAttribute(PRINCIPAL) instanceof Login login) {
        var current = members.active(login.id()).filter(member -> member.version() == login.version());
        if (current.isPresent()) {
          StudioMember member = current.get();
          var authorities = member.roles().stream()
              .map(role -> new SimpleGrantedAuthority("ROLE_" + role.name())).toList();
          var context = SecurityContextHolder.createEmptyContext();
          context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(member, null, authorities));
          SecurityContextHolder.setContext(context);
        } else {
          session.invalidate();
        }
      }
    }
    chain.doFilter(request, response);
  }
}
