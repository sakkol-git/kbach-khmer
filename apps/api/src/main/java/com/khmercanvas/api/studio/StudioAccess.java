package com.khmercanvas.api.studio;

import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** Single source of the current actor for service authorization and persistence auditing. */
@Component
public class StudioAccess {

  StudioMember currentMember() {
    var auth = SecurityContextHolder.getContext().getAuthentication();
    return auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof StudioMember member
        ? member : null;
  }

  public String actor() {
    StudioMember member = currentMember();
    if (member == null) throw new ApiException(ErrorCode.UNAUTHENTICATED, "Sign in to Studio.");
    return member.id().toString();
  }

  public boolean has(StudioRole role) {
    StudioMember member = currentMember();
    return member != null && member.roles().contains(role);
  }

  public void require(StudioRole role) {
    if (!has(role)) deny();
  }

  public void deny() {
    throw new ApiException(ErrorCode.FORBIDDEN, "You do not have permission to do that.");
  }
}
