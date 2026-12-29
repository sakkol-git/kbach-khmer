package com.khmercanvas.api.application;

import com.khmercanvas.api.application.dto.ApplicationResponse;
import com.khmercanvas.api.application.dto.ApplicationSummary;
import com.khmercanvas.api.application.dto.DraftFields;
import com.khmercanvas.api.application.enums.ClaimKind;
import com.khmercanvas.api.application.enums.IconPurpose;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationEvent;
import com.khmercanvas.api.application.model.ApplicationRevision;
import com.khmercanvas.api.application.model.ClaimDecision;
import com.khmercanvas.api.application.model.CulturalReview;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.ReportingPolicy;

/** Entities to response DTOs. Entities never leave the service layer. */
@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.ERROR)
public interface ApplicationMapper {

  @Mapping(target = "kind", source = "assetType")
  @Mapping(target = "currentRevision", expression = "java(application.currentRevision().getNumber())")
  @Mapping(target = "currentStatus", expression = "java(application.currentRevision().getStatus())")
  @Mapping(target = "history", source = "events")
  ApplicationResponse toResponse(Application application);

  @Mapping(target = "fields", source = ".")
  @Mapping(
      target = "culturalReview",
      expression =
          "java(revision.getApplication().culturalReview(revision.getNumber()).map(this::toCulturalReview).orElse(null))")
  ApplicationResponse.Revision toRevision(ApplicationRevision revision);

  ApplicationResponse.CulturalReview toCulturalReview(CulturalReview review);

  @Mapping(target = "claim", source = "number")
  ApplicationResponse.ClaimDecision toClaimDecision(ClaimDecision decision);

  DraftFields toFields(ApplicationRevision revision);

  @Mapping(target = "kind", source = "eventType")
  @Mapping(target = "revision", source = "revisionNumber")
  @Mapping(target = "at", source = "occurredAt")
  @Mapping(
      target = "by",
      expression = "java(new ApplicationResponse.Actor(event.getActorRole(), event.getActorName()))")
  ApplicationResponse.Event toEvent(ApplicationEvent event);

  /** A working revision as a list row. */
  @Mapping(target = "id", source = "application.id")
  @Mapping(target = "kind", source = "application.assetType")
  @Mapping(target = "version", source = "application.version")
  @Mapping(target = "publishedRevision", source = "application.publishedRevision")
  @Mapping(target = "revision", source = "number")
  @Mapping(target = "updatedAt", source = "application.updatedAt")
  @Mapping(
      target = "drawing",
      expression = "java(revision.getArtwork() == null ? null : revision.getArtwork().get(\"drawing\"))")
  ApplicationSummary toSummary(ApplicationRevision revision);

  /** The website's convention: "" while no purpose is chosen. */
  default String purpose(IconPurpose purpose) {
    return purpose == null ? "" : purpose.apiValue();
  }

  /** Likewise for a claim whose type is not chosen. */
  default String claimKind(ClaimKind kind) {
    return kind == null ? "" : kind.apiValue();
  }
}
