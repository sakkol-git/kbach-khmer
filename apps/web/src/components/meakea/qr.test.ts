import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, type QrProgress } from "../../lib/api/client";
import { followQr } from "./qr";

const code = { id: "request", link: "meakea://auth/qr", expiresInSeconds: 90 };

describe("following a QR code", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  function follow(...answers: (QrProgress["state"] | Error)[]) {
    const check = vi.fn(async () => {
      const answer = answers.length > 1 ? answers.shift() : answers[0];
      if (answer instanceof Error) throw answer;
      return { state: answer ?? "waiting" };
    });
    const onScanned = vi.fn();
    const stop = new AbortController();
    const result = followQr(code, check, onScanned, stop.signal);
    result.catch(() => {});
    return { check, onScanned, stop, result };
  }

  it("reports the scan, then the confirmation, and stops", async () => {
    const { check, onScanned, result } = follow("waiting", "scanned", "confirmed");
    await vi.advanceTimersByTimeAsync(60_000);
    await expect(result).resolves.toBe("confirmed");
    expect(onScanned).toHaveBeenCalledOnce();
    expect(check).toHaveBeenCalledTimes(3);
  });

  it("keeps going after a missed answer but not after a refusal", async () => {
    const outage = new ApiError("IDENTITY_UNAVAILABLE", "", { status: 503 });
    const passing = follow(outage, "rejected");
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(passing.result).resolves.toBe("rejected");

    const refusal = new ApiError("FORBIDDEN", "", { status: 403 });
    const refused = follow(refusal);
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(refused.result).rejects.toBe(refusal);
    expect(refused.check).toHaveBeenCalledOnce();
  });

  it("gives up some time after the code expired, and at once when it is stopped", async () => {
    const silent = follow(new ApiError("UNAVAILABLE", ""));
    await vi.advanceTimersByTimeAsync(110_000);
    await expect(silent.result).resolves.toBe("expired");

    const { check, stop, result } = follow("waiting");
    stop.abort();
    await expect(result).rejects.toBe(stop.signal.reason);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(check).not.toHaveBeenCalled();
  });
});
