package com.khmercanvas.api.studio;

import com.fasterxml.jackson.annotation.JsonIgnore;

import java.util.Set;
import java.util.UUID;

/** A verified UUID may have a Studio membership. Changes revoke earlier sessions. */
public record StudioMember(
    UUID id, String displayName, Set<StudioRole> roles, boolean active, @JsonIgnore long version) {}
