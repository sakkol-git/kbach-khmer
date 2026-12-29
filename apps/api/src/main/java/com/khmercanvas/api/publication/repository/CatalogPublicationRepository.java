package com.khmercanvas.api.publication.repository;

import com.khmercanvas.api.publication.model.CatalogPublication;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface CatalogPublicationRepository extends JpaRepository<CatalogPublication, Long> {

  @EntityGraph(attributePaths = "culturalReview")
  Optional<CatalogPublication> findByApplicationIdAndRevisionNumber(String applicationId, int revisionNumber);

  /** Publication records of several applications, for a page of the public list. */
  @EntityGraph(attributePaths = "culturalReview")
  List<CatalogPublication> findByApplicationIdIn(Collection<String> applicationIds);
}
