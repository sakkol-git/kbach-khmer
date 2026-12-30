package com.khmercanvas.api.studio;

import com.khmercanvas.api.application.dto.ApplicationDraftRequest;
import com.khmercanvas.api.application.dto.DraftFields;
import com.khmercanvas.api.application.dto.RevisionRequests.Approve;
import com.khmercanvas.api.application.dto.RevisionRequests.RequestChanges;
import com.khmercanvas.api.application.dto.RevisionRequests.Save;
import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.application.repository.ApplicationRepository;
import com.khmercanvas.api.application.service.ApplicationService;
import com.khmercanvas.api.source.service.ArtworkVerifier;
import com.khmercanvas.api.source.service.SourceFileService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.function.Supplier;

/**
 * Gives a new demo something in every queue up to cultural review. The test accounts do the work
 * through the normal services, so each rule applies.
 *
 * <p>The shapes are plain geometry. No sample is culturally approved or published: that would
 * record a review that never took place.
 */
@Component
@Profile("demo")
@Order(1) // After the test accounts exist.
@RequiredArgsConstructor
class DemoSamples implements ApplicationRunner {

  private static final Logger log = LoggerFactory.getLogger(DemoSamples.class);

  private static final String DOTS = """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 16"><circle cx="12" cy="8" r="4" fill="#3f6b54"/>\
      <rect x="28" y="4" width="16" height="8" fill="#3f6b54"/></svg>""";
  private static final String OVALS = """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 24"><path fill-rule="evenodd" fill="#a3312a" \
      d="M10 11C15 0 33 0 38 11C33 21 15 21 10 11ZM17 11C20 6 28 6 31 11C28 15 20 15 17 11Z"/>\
      <rect x="0" y="21" width="48" height="3" fill="#a3312a"/></svg>""";
  private static final String DROP = """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill-rule="evenodd" fill="#2f4b7c" \
      d="M12 2C17 6 20 9 20 13A8 8 0 0 1 4 13C4 9 7 6 12 2ZM12 8A4 4 0 1 0 12 16A4 4 0 1 0 12 8Z"/></svg>""";
  private static final String STEPS = """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 24"><path fill="#8b5e34" \
      d="M0 24V16H8V8H16V0H32V8H40V16H48V24Z"/></svg>""";

  private static final String CHECKS = """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#5b4a8a" \
      d="M0 0H8L16 8L24 0H32V8L24 16L32 24V32H24L16 24L8 32H0V24L8 16L0 8Z"/></svg>""";

  private static final String PULSE = """
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 16" data-duration="1200">\
      <g id="left" fill="#2f6f73" data-step="true" data-motion='[{"type":"trail","from":0.2,"phase":0,"times":1}]'>\
      <rect x="2" y="4" width="8" height="8"/></g>\
      <g id="middle" fill="#2f6f73" data-step="true" data-motion='[{"type":"trail","from":0.2,"phase":0.6667,"times":1}]'>\
      <rect x="20" y="4" width="8" height="8"/></g>\
      <g id="right" fill="#2f6f73" data-step="true" data-motion='[{"type":"trail","from":0.2,"phase":0.3333,"times":1}]'>\
      <rect x="38" y="4" width="8" height="8"/></g></svg>""";

  private enum Stage { DRAFT, SUBMITTED, CHANGES_REQUESTED, APPROVED }

  private record Sample(String id, String name, AssetType kind, String svg, Stage stage) {}

  private static final List<Sample> SAMPLES = List.of(
      new Sample("demo-dot-band", "Demo dot band", AssetType.HORIZONTAL_BORDER, DOTS, Stage.DRAFT),
      new Sample("demo-oval-band", "Demo oval band", AssetType.HORIZONTAL_BORDER, OVALS, Stage.SUBMITTED),
      new Sample("demo-drop", "Demo drop", AssetType.ICON, DROP, Stage.CHANGES_REQUESTED),
      new Sample("demo-step-band", "Demo step band", AssetType.HORIZONTAL_BORDER, STEPS, Stage.APPROVED),
      new Sample("demo-square-loader", "Demo square loader", AssetType.LOADER, PULSE, Stage.SUBMITTED),
      new Sample("demo-lattice-pattern", "Demo lattice pattern", AssetType.REPEATING_PATTERN, CHECKS, Stage.SUBMITTED));

  private final ApplicationRepository applications;
  private final ApplicationService workflow;
  private final SourceFileService sources;
  private final ArtworkVerifier verifier;
  private final StudioMembers members;

  @Override
  public void run(ApplicationArguments args) {
    for (Sample sample : SAMPLES) {
      if (applications.existsById(sample.id())) continue;
      try {
        create(sample);
      } catch (RuntimeException e) {
        // A demo without samples is still usable.
        log.warn("Demo sample {} was not created: {}", sample.id(), e.getMessage());
      }
    }
  }

  private void create(Sample sample) {
    var draft = as(StudioRole.DESIGNER, () -> {
      byte[] svg = sample.svg().getBytes(StandardCharsets.UTF_8);
      String sha256 = sources.store(sample.id() + ".svg", svg).file().getSha256();
      var conversion = verifier.preview(sample.kind(), sha256);
      if (!conversion.ok()) throw new IllegalStateException("The importer refused it: " + conversion.issues());
      var fields = new DraftFields(
          sample.name(),
          "",
          sample.kind() == AssetType.ICON ? "decorative" : "",
          "Plain geometry for trying Studio. Not Khmer artwork.",
          List.of(),
          "Demo data",
          "Drawn for this demo. Not based on a source artwork.",
          "Test data. No reuse rights granted.",
          "Test data. No permission needed.",
          conversion.color(),
          conversion.artwork());
      var saved = workflow.create(new ApplicationDraftRequest(sample.id(), sample.kind().apiValue(), fields));
      return sample.stage() == Stage.DRAFT
          ? saved : workflow.submit(sample.id(), 1, new Save(saved.version(), fields));
    });
    if (sample.stage() == Stage.CHANGES_REQUESTED) {
      as(StudioRole.REVIEWER, () -> workflow.requestChanges(sample.id(), 1,
          new RequestChanges(draft.version(), "Test feedback: make the opening larger so it reads at 16 px.")));
    } else if (sample.stage() == Stage.APPROVED) {
      as(StudioRole.REVIEWER, () -> workflow.approve(sample.id(), 1, new Approve(draft.version(), "Test approval.")));
    }
  }

  private <T> T as(StudioRole role, Supplier<T> work) {
    StudioMember member = members.active(LocalMeakea.firstWith(role)).orElseThrow();
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(member, null, List.of()));
    SecurityContextHolder.setContext(context);
    try {
      return work.get();
    } finally {
      SecurityContextHolder.clearContext();
    }
  }
}
