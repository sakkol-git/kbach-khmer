package com.khmercanvas.api.source.converter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.base.config.ApiProperties;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import com.khmercanvas.api.support.Workflow;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.util.unit.DataSize;
import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

/** The Node.js bridge's limits, without Spring or a database. */
class SvgConverterTests {

  private static final String BRIDGE = "node/svg-bridge.mjs";
  private static final byte[] ICON = Workflow.icon("unit", 5);

  @TempDir Path temp;

  private static SvgConverter converter(String node, String script, Duration timeout, int slots, DataSize maxOutput) {
    ApiProperties properties =
        new ApiProperties(
            new ApiProperties.Cors(List.of("http://localhost:3000")),
            new ApiProperties.Converter(node, script, timeout, slots, Duration.ZERO, maxOutput),
            new ApiProperties.Limits(DataSize.ofMegabytes(2), 100));
    return new SvgConverter(properties, JsonMapper.builder().build());
  }

  @Test
  void convertsWithTheRealImporter() {
    ConversionResult result =
        converter("node", BRIDGE, Duration.ofSeconds(15), 1, DataSize.ofMegabytes(4)).convert(ICON, AssetType.ICON);
    assertThat(result.ok()).isTrue();
    assertThat(result.converter()).isEqualTo(SvgConverter.SUPPORTED_CONVERTER);
  }

  @Test
  void missingNodeOrScriptIsUnavailable() {
    assertCode(
        () -> converter("/nonexistent/node", BRIDGE, Duration.ofSeconds(5), 1, DataSize.ofMegabytes(4)).convert(ICON, AssetType.ICON),
        ErrorCode.CONVERTER_UNAVAILABLE);
    assertCode(
        () -> converter("node", "missing.mjs", Duration.ofSeconds(5), 1, DataSize.ofMegabytes(4)).convert(ICON, AssetType.ICON),
        ErrorCode.CONVERTER_UNAVAILABLE);
  }

  @Test
  void unbuiltPackagesAreUnavailable() throws Exception {
    // A copy of the bridge where ../../../packages does not exist.
    Path copy = temp.resolve("a/b/c/svg-bridge.mjs");
    Files.createDirectories(copy.getParent());
    Files.copy(Path.of(BRIDGE), copy);
    assertCode(
        () -> converter("node", copy.toString(), Duration.ofSeconds(15), 1, DataSize.ofMegabytes(4)).convert(ICON, AssetType.ICON),
        ErrorCode.CONVERTER_UNAVAILABLE);
  }

  @Test
  void largeOutputFails() {
    assertCode(
        () -> converter("node", BRIDGE, Duration.ofSeconds(15), 1, DataSize.ofBytes(64)).convert(ICON, AssetType.ICON),
        ErrorCode.CONVERTER_FAILED);
  }

  @Test
  void slowRunsAreStoppedAndExtraRunsAreRefused() throws Exception {
    // A stand-in for node that never answers in time.
    Path slow = temp.resolve("slow-node");
    Files.writeString(slow, "#!/bin/sh\nsleep 5\n");
    Files.setPosixFilePermissions(slow, PosixFilePermissions.fromString("rwx------"));
    SvgConverter converter = converter(slow.toString(), BRIDGE, Duration.ofMillis(800), 1, DataSize.ofMegabytes(4));

    long started = System.nanoTime();
    CompletableFuture<Throwable> first =
        CompletableFuture.supplyAsync(
            () -> {
              try {
                converter.convert(ICON, AssetType.ICON);
                return null;
              } catch (Throwable t) {
                return t;
              }
            });
    Thread.sleep(200);
    // The only slot is taken and the queue timeout is zero.
    assertCode(() -> converter.convert(ICON, AssetType.ICON), ErrorCode.CONVERTER_UNAVAILABLE);

    Throwable outcome = first.get(10, TimeUnit.SECONDS);
    assertThat(outcome).isInstanceOf(ApiException.class);
    assertThat(((ApiException) outcome).code()).isEqualTo(ErrorCode.CONVERTER_FAILED);
    assertThat(Duration.ofNanos(System.nanoTime() - started)).isLessThan(Duration.ofSeconds(4));
  }

  @Test
  void aRunThatNeverReadsALargeFileIsStoppedToo() throws Exception {
    // The file is larger than the pipe to the process, so writing it waits for a reader.
    Path stuck = temp.resolve("stuck-node");
    Files.writeString(stuck, "#!/bin/sh\nexec sleep 5\n");
    Files.setPosixFilePermissions(stuck, PosixFilePermissions.fromString("rwx------"));
    SvgConverter converter = converter(stuck.toString(), BRIDGE, Duration.ofMillis(500), 1, DataSize.ofMegabytes(4));
    // The second run shows that the first gave its slot back.
    for (int run = 0; run < 2; run++) {
      long started = System.nanoTime();
      assertCode(() -> converter.convert(new byte[250_000], AssetType.ICON), ErrorCode.CONVERTER_FAILED);
      assertThat(Duration.ofNanos(System.nanoTime() - started)).isLessThan(Duration.ofSeconds(3));
    }
  }

  private static void assertCode(Runnable call, ErrorCode code) {
    assertThatThrownBy(call::run)
        .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo(code));
  }
}
