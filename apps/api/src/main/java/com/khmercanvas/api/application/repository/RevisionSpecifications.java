package com.khmercanvas.api.application.repository;

import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.model.Application;
import com.khmercanvas.api.application.model.ApplicationRevision;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Filters for lists of revisions, one row per application. */
public final class RevisionSpecifications {

  private RevisionSpecifications() {}

  /**
   * Each application's working (latest) revision, optionally filtered by type, status of that
   * revision, and words in the ID or names.
   */
  public static Specification<ApplicationRevision> current(
      AssetType kind, ApplicationStatus status, String search) {
    return (root, query, cb) -> {
      Path<Application> application = root.get("application");
      Subquery<Integer> latest = query.subquery(Integer.class);
      var other = latest.from(ApplicationRevision.class);
      latest
          .select(cb.max(other.get("number")))
          .where(cb.equal(other.get("application"), application));

      List<Predicate> where = new ArrayList<>();
      where.add(cb.equal(root.get("number"), latest));
      if (status != null) where.add(cb.equal(root.get("status"), status));
      addCommon(where, cb, root, application, kind, search);
      return cb.and(where.toArray(Predicate[]::new));
    };
  }

  /** Revisions with, or without, a recorded cultural approval. */
  public static Specification<ApplicationRevision> culturallyApproved(boolean approved) {
    return (root, query, cb) -> {
      Path<?> recorded = root.get("culturallyApprovedAt");
      return approved ? cb.isNotNull(recorded) : cb.isNull(recorded);
    };
  }

  /** Each application's published revision only: the public catalog. */
  public static Specification<ApplicationRevision> published(AssetType kind, String search) {
    return (root, query, cb) -> {
      Path<Application> application = root.get("application");
      List<Predicate> where = new ArrayList<>();
      where.add(cb.equal(root.get("number"), application.get("publishedRevision")));
      where.add(cb.equal(root.get("status"), ApplicationStatus.PUBLISHED));
      addCommon(where, cb, root, application, kind, search);
      return cb.and(where.toArray(Predicate[]::new));
    };
  }

  private static void addCommon(
      List<Predicate> where,
      CriteriaBuilder cb,
      Path<ApplicationRevision> revision,
      Path<Application> application,
      AssetType kind,
      String search) {
    if (kind != null) where.add(cb.equal(application.get("assetType"), kind));
    if (search != null) {
      // Every word has to be there, in any order.
      for (String word : search.toLowerCase(Locale.ROOT).trim().split("\\s+")) {
        String pattern = "%" + escapeLike(word) + "%";
        where.add(
            cb.or(
                cb.like(cb.lower(application.get("id")), pattern, '\\'),
                cb.like(cb.lower(revision.get("nameEn")), pattern, '\\'),
                cb.like(cb.lower(revision.get("nameKm")), pattern, '\\')));
      }
    }
  }

  private static String escapeLike(String text) {
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
  }
}
