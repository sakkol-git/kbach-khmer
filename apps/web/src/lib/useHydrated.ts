"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/** `false` during server rendering and hydration, then `true`. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
