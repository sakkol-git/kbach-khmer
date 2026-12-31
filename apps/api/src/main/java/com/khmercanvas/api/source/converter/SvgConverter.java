package com.khmercanvas.api.source.converter;

import com.khmercanvas.api.application.enums.AssetType;
import com.khmercanvas.api.base.config.ApiProperties;
import com.khmercanvas.api.base.error.ApiException;
import com.khmercanvas.api.base.error.ErrorCode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Runs the workspace's JavaScript packages through {@code node/svg-bridge.mjs}: the SVG importer
 * ({@code packages/svg-import}) and the library's asset validator and renderer.
 *
 * <p>The command is a fixed argument list started without a shell; the only variable argument is
 * the asset kind, taken from an enum. Input goes to stdin. Each run is bounded in time and output
 * size, and at most {@code maxConcurrent} runs happen at once.
 */
@Component
public class SvgConverter {

  /** The converter and rule version this API runs. New artwork records it. */
  public static final String SUPPORTED_CONVERTER = "kbach-khmer-svg-import/4";

  /**
   * Versions whose saved artwork is still accepted. Version 2 added curves and holes,
   * version 3 loaders and version 4 repeating patterns. Each converts every file an earlier version accepted to the same geometry,
   * and the verifier compares exactly.
   */
  public static final Set<String> ACCEPTED_CONVERTERS =
      Set.of(
          "kbach-khmer-svg-import/1",
          "kbach-khmer-svg-import/2",
          "kbach-khmer-svg-import/3",
          SUPPORTED_CONVERTER);

  private static final Logger log = LoggerFactory.getLogger(SvgConverter.class);

  private final ApiProperties.Converter config;
  private final ObjectMapper json;
  private final Semaphore slots;
  private final ExecutorService pipes = Executors.newVirtualThreadPerTaskExecutor();

  public SvgConverter(ApiProperties properties, ObjectMapper json) {
    this.config = properties.converter();
    this.json = json;
    this.slots = new Semaphore(Math.max(1, config.maxConcurrent()), true);
  }

  /** Converts a stored file as {@code kind}, exactly as the website's importer would. */
  @SuppressWarnings("unchecked")
  public ConversionResult convert(byte[] svg, AssetType kind) {
    Map<String, Object> out = run(List.of("convert", kind.apiValue()), svg);
    String converter = String.valueOf(out.get("converter"));
    if (!SUPPORTED_CONVERTER.equals(converter)) {
      throw failed("The converter reports version " + converter + ", not " + SUPPORTED_CONVERTER);
    }
    return new ConversionResult(
        Boolean.TRUE.equals(out.get("ok")),
        converter,
        (Map<String, Object>) out.get("artwork"),
        (List<Map<String, Object>>) out.getOrDefault("issues", List.of()),
        (List<Map<String, Object>>) out.getOrDefault("notes", List.of()),
        (Map<String, Object>) out.getOrDefault("details", Map.of()));
  }

  /**
   * Validates a library asset definition with the library itself ({@code validateIconAsset},
   * {@code validateBorderAsset}, {@code validatePatternAsset} or {@code validateLoaderAsset}) and
   * renders it.
   *
   * @return null when valid, otherwise the library's message
   */
  public String checkAsset(Map<String, Object> asset) {
    byte[] input = json.writeValueAsBytes(Map.of("asset", asset));
    Map<String, Object> out = run(List.of("check-asset"), input);
    return Boolean.TRUE.equals(out.get("ok")) ? null : String.valueOf(out.get("message"));
  }

  /** Logs at startup whether conversion will work, so a missing build is noticed early. */
  @EventListener(ApplicationReadyEvent.class)
  public void reportAvailability() {
    try {
      Map<String, Object> out = run(List.of("self-check"), new byte[0]);
      log.info("SVG converter ready: {}", out.get("converter"));
    } catch (ApiException e) {
      log.warn(
          "SVG converter unavailable: {} Uploads still work; saving artwork, submitting and"
              + " publishing will fail until this is fixed.",
          e.getMessage());
    }
  }

  @SuppressWarnings("unchecked")
  private Map<String, Object> run(List<String> arguments, byte[] input) {
    Path script = Path.of(config.script()).toAbsolutePath().normalize();
    if (!Files.isRegularFile(script)) {
      throw unavailable(
          "The converter script was not found at " + script + ". Start the API from apps/api.");
    }
    if (!acquire()) {
      throw unavailable("The SVG converter is busy. Try again in a moment.");
    }
    try {
      List<String> command = new ArrayList<>();
      command.add(config.nodeCommand());
      command.add(script.toString());
      command.addAll(arguments);
      Process process;
      try {
        process =
            new ProcessBuilder(command)
                .redirectError(ProcessBuilder.Redirect.DISCARD)
                .start();
      } catch (IOException e) {
        throw unavailable(
            "Node.js could not be started with the command \""
                + config.nodeCommand()
                + "\". Install Node.js 22.12 or later, or set khmercanvas.converter.node-command.");
      }
      byte[] output = exchange(process, input);
      Map<String, Object> result;
      try {
        result = json.readValue(output, Map.class);
      } catch (JacksonException e) {
        throw failed("The converter returned unreadable output.");
      }
      if ("MODULES_UNAVAILABLE".equals(result.get("error"))) {
        throw unavailable(String.valueOf(result.get("message")));
      }
      if (result.get("error") != null && !"INVALID_ASSET".equals(result.get("error"))
          && !"UNSUPPORTED_SCHEMA_VERSION".equals(result.get("error"))) {
        log.warn("Converter error: {}", result);
        throw failed("The converter failed: " + result.get("message"));
      }
      return result;
    } finally {
      slots.release();
    }
  }

  private byte[] exchange(Process process, byte[] input) {
    long maxOutput = config.maxOutput().toBytes();
    Future<byte[]> stdout = pipes.submit(() -> readBounded(process.getInputStream(), maxOutput));
    // Not on this thread: a process that stops reading would block it before the timeout starts.
    pipes.execute(() -> write(process.getOutputStream(), input));
    try {
      long timeoutMillis = config.timeout().toMillis();
      if (!process.waitFor(timeoutMillis, TimeUnit.MILLISECONDS)) {
        process.destroyForcibly();
        throw failed("The converter did not finish within " + config.timeout().toSeconds() + " s.");
      }
      byte[] output = stdout.get(timeoutMillis, TimeUnit.MILLISECONDS);
      if (output == null) throw failed("The converter's output is larger than allowed.");
      return output;
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      process.destroyForcibly();
      throw failed("The conversion was interrupted.");
    } catch (TimeoutException | java.util.concurrent.ExecutionException e) {
      process.destroyForcibly();
      throw failed("The converter's output could not be read.");
    } finally {
      if (process.isAlive()) process.destroyForcibly();
    }
  }

  private static void write(OutputStream stdin, byte[] input) {
    try (stdin) {
      stdin.write(input);
    } catch (IOException e) {
      // The process ended early; its output says why.
    }
  }

  /** The whole stream, or null when it is longer than {@code max} bytes. */
  private static byte[] readBounded(InputStream in, long max) throws IOException {
    try (in) {
      ByteArrayOutputStream out = new ByteArrayOutputStream();
      byte[] buffer = new byte[16 * 1024];
      for (int n; (n = in.read(buffer)) >= 0; ) {
        if (out.size() + (long) n > max) return null;
        out.write(buffer, 0, n);
      }
      return out.toByteArray();
    }
  }

  private boolean acquire() {
    try {
      return slots.tryAcquire(config.queueTimeout().toMillis(), TimeUnit.MILLISECONDS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return false;
    }
  }

  private static ApiException unavailable(String message) {
    return new ApiException(ErrorCode.CONVERTER_UNAVAILABLE, message);
  }

  private static ApiException failed(String message) {
    return new ApiException(ErrorCode.CONVERTER_FAILED, message);
  }

  static String utf8(byte[] bytes) {
    return new String(bytes, StandardCharsets.UTF_8);
  }
}
