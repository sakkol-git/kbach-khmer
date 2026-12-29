package com.khmercanvas.api.application.model;

import com.khmercanvas.api.application.enums.ClaimKind;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

/**
 * One statement about an asset's naming, context, meaning or use. {@code scope} says where or when
 * it holds. A draft's claim may be incomplete ({@code kind} null, text empty).
 */
@Embeddable
public record CulturalClaim(
    @Enumerated(EnumType.STRING) @Column(length = 20) ClaimKind kind,
    @Column(nullable = false, length = 2000) String statement,
    @Column(nullable = false, length = 500) String source,
    @Column(nullable = false, length = 500) String scope) {

  public boolean isComplete() {
    return kind != null && !statement.isEmpty() && !source.isEmpty() && !scope.isEmpty();
  }
}
