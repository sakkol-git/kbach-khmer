"use client";

/**
 * Loading API data in the studio screens.
 *
 * Every screen distinguishes four situations and shows each differently:
 * the first load, a background refresh (data stays on screen), an empty
 * result, and a service error. An unreachable API is an error, never an empty
 * list, and there is no fallback to locally stored records.
 *
 * Data is re-read when the window regains focus and on explicit refresh, so a
 * change made in another browser shows up without a reload.
 */
import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { ApiError, applicationsApi, isApiError } from "../api/client";
import type { Application } from "./model";

function asApiError(error: unknown): ApiError {
  if (isApiError(error)) return error;
  return new ApiError("BAD_RESPONSE", error instanceof Error ? error.message : String(error));
}

// A former reader can lose access as a revision changes stage or membership ends.
// Only keep the prior screen during a transient failure, never after an access denial.
function accessEnded(error: ApiError): boolean {
  return error.status === 401 || error.status === 403 || error.status === 404;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Re-run `onFocus` when the tab becomes visible or the window regains focus. */
export function useRefetchOnFocus(onFocus: () => void): void {
  const handler = useEffectEvent(onFocus);
  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === "visible") handler();
    };
    const focus = () => handler();
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
}

export type Resource<T> =
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly error: ApiError }
  | {
      readonly status: "ready";
      readonly data: T;
      /** A background refresh is running; `data` stays on screen. */
      readonly refreshing: boolean;
      /** The last background refresh failed; `data` is what was loaded before. */
      readonly refreshError: ApiError | null;
    };

interface ResourceState<T> {
  readonly key: string;
  readonly data?: T;
  readonly error?: ApiError;
  readonly refreshing: boolean;
  readonly refreshError: ApiError | null;
}

/**
 * Load `key` with `load`; reload when `key` changes, on focus and on
 * `refresh()`. A new key shows the loading state until its data arrives.
 */
export function useResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
): Resource<T> & { readonly refresh: () => void } {
  const [state, setState] = useState<ResourceState<T>>({
    key: "",
    refreshing: false,
    refreshError: null,
  });
  const [tick, setTick] = useState(0);
  const run = useEffectEvent((signal: AbortSignal) => load(signal));

  useEffect(() => {
    const controller = new AbortController();
    run(controller.signal).then(
      (data) => setState({ key, data, refreshing: false, refreshError: null }),
      (error: unknown) => {
        if (isAbort(error)) return;
        const failure = asApiError(error);
        setState((previous) =>
          previous.key === key && previous.data !== undefined && !accessEnded(failure)
            ? { ...previous, refreshing: false, refreshError: failure }
            : { key, error: failure, refreshing: false, refreshError: null },
        );
      },
    );
    return () => controller.abort();
  }, [key, tick]);

  const refresh = useCallback(() => {
    setState((previous) => ({ ...previous, refreshing: true }));
    setTick((value) => value + 1);
  }, []);
  useRefetchOnFocus(refresh);

  let resource: Resource<T>;
  if (state.key !== key) resource = { status: "loading" };
  else if (state.data !== undefined) {
    resource = {
      status: "ready",
      data: state.data,
      refreshing: state.refreshing,
      refreshError: state.refreshError,
    };
  } else if (state.error) resource = { status: "error", error: state.error };
  else resource = { status: "loading" };
  return { ...resource, refresh };
}

// ---------------------------------------------------------------------------
// One application, pinned

export type PinnedApplication =
  | { readonly status: "loading" }
  | { readonly status: "not-found" }
  | { readonly status: "error"; readonly error: ApiError }
  | {
      readonly status: "ready";
      /** The copy this screen shows and acts on. */
      readonly app: Application;
      /** The server's copy as last re-read; differs from `app` when someone acted elsewhere. */
      readonly live: Application;
      /** True when the server's copy has moved on since `app` was loaded. */
      readonly stale: boolean;
      readonly refreshing: boolean;
      readonly refreshError: ApiError | null;
    };

interface PinState {
  readonly id: string;
  readonly pinned: Application | null;
  readonly live: Application | null;
  readonly notFound: boolean;
  readonly error: ApiError | null;
  readonly refreshing: boolean;
}

/**
 * The application as this screen first loaded it, plus the live record. The
 * screen keeps showing (and acting on) the pinned copy, so a reviewer never
 * approves something different from what they read; writes send the pinned
 * `version` and the server refuses them (STALE) if it has moved on. When the
 * live record differs, `stale` is true: `reload()` switches to it, and
 * `adopt(app)` takes the server's answer after this screen's own write.
 */
export function useApplication(id: string): PinnedApplication & {
  readonly refresh: () => void;
  readonly reload: () => Promise<Application | null>;
  readonly adopt: (app: Application) => void;
} {
  const [state, setState] = useState<PinState>({
    id: "",
    pinned: null,
    live: null,
    notFound: false,
    error: null,
    refreshing: false,
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    applicationsApi.get(id, controller.signal).then(
      (app) =>
        setState((previous) => ({
          id,
          pinned: previous.id === id && previous.pinned ? previous.pinned : app,
          live: app,
          notFound: false,
          error: null,
          refreshing: false,
        })),
      (error: unknown) => {
        if (isAbort(error)) return;
        const failure = asApiError(error);
        setState((previous) => {
          const known = previous.id === id && previous.pinned !== null;
          if (failure.code === "NOT_FOUND") {
            return { id, pinned: null, live: null, notFound: true, error: null, refreshing: false };
          }
          return known && !accessEnded(failure)
            ? { ...previous, error: failure, refreshing: false }
            : { id, pinned: null, live: null, notFound: false, error: failure, refreshing: false };
        });
      },
    );
    return () => controller.abort();
  }, [id, tick]);

  const refresh = useCallback(() => {
    setState((previous) => ({ ...previous, refreshing: true }));
    setTick((value) => value + 1);
  }, []);
  useRefetchOnFocus(refresh);

  const adopt = useCallback(
    (app: Application) =>
      setState({
        id: app.id,
        pinned: app,
        live: app,
        notFound: false,
        error: null,
        refreshing: false,
      }),
    [],
  );

  const reload = useCallback(async () => {
    setState((previous) => ({ ...previous, refreshing: true }));
    try {
      const app = await applicationsApi.get(id);
      adopt(app);
      return app;
    } catch (error) {
      setState((previous) => ({ ...previous, error: asApiError(error), refreshing: false }));
      return null;
    }
  }, [adopt, id]);

  const extra = { refresh, reload, adopt };
  if (state.id !== id) return { status: "loading", ...extra };
  if (state.pinned && state.live) {
    return {
      status: "ready",
      app: state.pinned,
      live: state.live,
      stale: state.live.version !== state.pinned.version,
      refreshing: state.refreshing,
      refreshError: state.error,
      ...extra,
    };
  }
  if (state.notFound) return { status: "not-found", ...extra };
  if (state.error) return { status: "error", error: state.error, ...extra };
  return { status: "loading", ...extra };
}
