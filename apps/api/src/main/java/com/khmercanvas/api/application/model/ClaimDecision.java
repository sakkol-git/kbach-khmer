package com.khmercanvas.api.application.model;

import com.khmercanvas.api.application.enums.ClaimVerdict;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

/**
 * The cultural reviewer's decision on claim {@code number} (from 1) of the reviewed revision.
 * {@code note} is required unless the claim is accepted, and is private.
 */
@Embeddable
public record ClaimDecision(
    @Column(name = "revision_id", nullable = false) Long revisionId,
    @Column(nullable = false) int number,
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) ClaimVerdict decision,
    @Column(length = 2000) String note) {}
