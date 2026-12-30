package com.khmercanvas.api.application.dto;

/**
 * Creates an application with revision 1 as a draft. {@code id}: lowercase letters, digits and
 * single hyphens, at most 128 characters; fixed afterwards. {@code kind}: "icon",
 * "horizontal-border", "repeating-pattern" or "loader"; fixed afterwards. {@code fields} may be
 * omitted or incomplete.
 */
public record ApplicationDraftRequest(String id, String kind, DraftFields fields) {}
