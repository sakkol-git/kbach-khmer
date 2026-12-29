package com.khmercanvas.api.application;

import com.khmercanvas.api.application.dto.ApplicationDraftRequest;
import com.khmercanvas.api.application.dto.ApplicationResponse;
import com.khmercanvas.api.application.dto.ApplicationSummary;
import com.khmercanvas.api.application.dto.RevisionRequests;
import com.khmercanvas.api.application.enums.ApplicationStatus;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.service.ApplicationService;
import com.khmercanvas.api.base.web.PageQuery;
import com.khmercanvas.api.base.web.PageResponse;
import com.khmercanvas.api.publication.service.PublicationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.util.List;

/** The Studio submission, review and publication workflow. */
@RestController
@RequestMapping("/api/applications")
@RequiredArgsConstructor
public class ApplicationController {

  private final ApplicationService applications;
  private final PublicationService publications;

  @PostMapping
  public ResponseEntity<ApplicationResponse> create(@RequestBody ApplicationDraftRequest request) {
    ApplicationResponse created = applications.create(request);
    return ResponseEntity.created(URI.create("/api/applications/" + created.id())).body(created);
  }

  @GetMapping
  public PageResponse<ApplicationSummary> list(
      @RequestParam(required = false) String q,
      @RequestParam(required = false) AssetType kind,
      @RequestParam(required = false) ApplicationStatus status,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "" + PageQuery.DEFAULT_SIZE) int size) {
    return applications.list(q, kind, status, page, size);
  }

  @GetMapping("/queues/review")
  public PageResponse<ApplicationSummary> reviewQueue(
      @RequestParam(required = false) AssetType kind,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "" + PageQuery.DEFAULT_SIZE) int size) {
    return applications.reviewQueue(kind, page, size);
  }

  /** Approved revisions waiting for a cultural decision. */
  @GetMapping("/queues/cultural-review")
  public PageResponse<ApplicationSummary> culturalQueue(
      @RequestParam(required = false) AssetType kind,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "" + PageQuery.DEFAULT_SIZE) int size) {
    return applications.culturalQueue(kind, page, size);
  }

  @GetMapping("/queues/publish")
  public PageResponse<ApplicationSummary> publishQueue(
      @RequestParam(required = false) AssetType kind,
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "" + PageQuery.DEFAULT_SIZE) int size) {
    return applications.publishQueue(kind, page, size);
  }

  @GetMapping("/{id}")
  public ApplicationResponse get(@PathVariable String id) {
    return applications.get(id);
  }

  @GetMapping("/{id}/events")
  public List<ApplicationResponse.Event> events(@PathVariable String id) {
    return applications.events(id);
  }

  @GetMapping("/{id}/revisions/{number}")
  public ApplicationResponse.Revision revision(@PathVariable String id, @PathVariable int number) {
    return applications.getRevision(id, number);
  }

  /** Designer: save the working draft. Incomplete fields are allowed; invalid ones are not. */
  @PutMapping("/{id}/revisions/{number}")
  public ApplicationResponse save(
      @PathVariable String id, @PathVariable int number, @RequestBody RevisionRequests.Save request) {
    return applications.save(id, number, request);
  }

  /** Designer: save and submit the working draft in one step. */
  @PostMapping("/{id}/revisions/{number}/submit")
  public ApplicationResponse submit(
      @PathVariable String id, @PathVariable int number, @RequestBody RevisionRequests.Save request) {
    return applications.submit(id, number, request);
  }

  @PostMapping("/{id}/revisions/{number}/request-changes")
  public ApplicationResponse requestChanges(
      @PathVariable String id,
      @PathVariable int number,
      @RequestBody RevisionRequests.RequestChanges request) {
    return applications.requestChanges(id, number, request);
  }

  @PostMapping("/{id}/revisions/{number}/approve")
  public ApplicationResponse approve(
      @PathVariable String id, @PathVariable int number, @RequestBody RevisionRequests.Approve request) {
    return applications.approve(id, number, request);
  }

  /** Cultural reviewer: record the decision that publication requires, or request changes. */
  @PostMapping("/{id}/revisions/{number}/cultural-review")
  public ApplicationResponse reviewCulturally(
      @PathVariable String id,
      @PathVariable int number,
      @RequestBody RevisionRequests.CulturalReview request) {
    return applications.reviewCulturally(id, number, request);
  }

  /** Designer: start the next revision as a copy of a changes-requested or published one. */
  @PostMapping("/{id}/revisions")
  @org.springframework.web.bind.annotation.ResponseStatus(HttpStatus.CREATED)
  public ApplicationResponse startRevision(
      @PathVariable String id, @RequestBody RevisionRequests.StartRevision request) {
    return applications.startRevision(id, request);
  }

  /** Publisher: publish exactly this technically and culturally approved revision to the public catalog. */
  @PostMapping("/{id}/revisions/{number}/publish")
  public ApplicationResponse publish(
      @PathVariable String id, @PathVariable int number, @RequestBody RevisionRequests.Publish request) {
    return publications.publish(id, number, request);
  }
}
