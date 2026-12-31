import { isApiError, type QrCode, type QrProgress } from "../../lib/api/client";

const PAUSE = 2_000;
/** MEAKEA ends a code itself. This is only for when it no longer answers. */
const GRACE = 15_000;

function wait(milliseconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, milliseconds);
    signal.addEventListener("abort", stop, { once: true });
  });
}

/** The API or MEAKEA did not answer this time. The next check can still succeed. */
function passing(error: unknown): boolean {
  return (
    isApiError(error) && (error.code === "UNAVAILABLE" || error.code === "IDENTITY_UNAVAILABLE")
  );
}

/**
 * Checks a code, one request at a time, until someone confirms or refuses it or
 * it expires. A phone that opened the MEAKEA app pauses this page, so the time
 * limit is only looked at after a check.
 */
export async function followQr(
  code: QrCode,
  check: (id: string, signal: AbortSignal) => Promise<QrProgress>,
  onScanned: () => void,
  signal: AbortSignal,
): Promise<"confirmed" | "rejected" | "expired"> {
  const end = Date.now() + code.expiresInSeconds * 1_000 + GRACE;
  for (;;) {
    await wait(PAUSE, signal);
    try {
      const { state } = await check(code.id, signal);
      signal.throwIfAborted();
      if (state === "scanned") onScanned();
      else if (state !== "waiting") return state;
    } catch (error) {
      if (signal.aborted || !passing(error)) throw error;
    }
    if (Date.now() > end) return "expired";
  }
}
