package com.khmercanvas.api.application.dto;

import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.AssetType;

import java.time.Instant;

/**
 * A row in the application list and the review and publish queues: the working revision.
 *
 * @param drawing the artwork's drawing for a small preview, or null for a draft without artwork
 */
public record ApplicationSummary(
    String id,
    AssetType kind,
    long version,
    Integer publishedRevision,
    int revision,
    ApplicationStatus status,
    String nameEn,
    String nameKm,
    String color,
    Object drawing,
    Instant submittedAt,
    Instant decidedAt,
    Instant culturallyApprovedAt,
    Instant updatedAt) {}
