package com.khmercanvas.api.publication.repository;

import com.khmercanvas.api.publication.model.CatalogPublication;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface CatalogPublicationRepository extends JpaRepository<CatalogPublication, Long> {

  @EntityGraph(attributePaths = "culturalReview")
  Optional<CatalogPublication> findByApplicationIdAndRevisionNumber(String applicationId, int revisionNumber);

  /** The records of exactly these revisions, for a page of the public list. */
  @EntityGraph(attributePaths = "culturalReview")
  @Query("""
      select p from CatalogPublication p
      where exists (
        select 1 from ApplicationRevision r
        where r.id in :revisionIds and r.application.id = p.applicationId and r.number = p.revisionNumber)
      """)
  List<CatalogPublication> findByRevisions(@Param("revisionIds") Collection<Long> revisionIds);
}
