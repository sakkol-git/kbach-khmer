"use client";

/**
 * Browser storage for the workflow demonstration. Records persist in this
 * browser's localStorage only. Components call the named operations below;
 * every rule is applied by the pure functions in `model.ts`.
 *
 * When the Spring Boot API exists, replace the bodies of these operations
 * with HTTP calls (see document 13) and keep their names and arguments.
 */
import { useSyncExternalStore } from "react";
import { DEMO_WORKFLOW_ENABLED } from "./flag";
import * as model from "./model";
import type {
  Actor,
  AssetFields,
  AssetKind,
  Role,
  Target,
  WorkflowAsset,
  WorkflowState,
} from "./model";

const STATE_KEY = "khmercanvas.demo-workflow.v1";
/** Original uploaded files (source evidence), base64 by SHA-256. */
const SOURCES_KEY = "khmercanvas.demo-sources.v1";
const ROLE_KEY = "khmercanvas.demo-role.v1";

const ACTOR_NAMES: Record<Role, string> = {
  designer: "Demo designer",
  reviewer: "Demo reviewer",
  publisher: "Demo publisher",
  visitor: "Visitor",
};

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedState: WorkflowState = model.EMPTY_STATE;

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab changed the records or the role.
  const onStorage = (event: StorageEvent) => {
    if (event.key === STATE_KEY || event.key === ROLE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Current records. Stable identity while storage is unchanged. */
export function readState(): WorkflowState {
  if (!DEMO_WORKFLOW_ENABLED) return model.EMPTY_STATE;
  const raw = readRaw(STATE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedState = model.parseState(raw);
  }
  return cachedState;
}

function writeState(state: WorkflowState): void {
  window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
  emit();
}

export function readRole(): Role {
  const raw = DEMO_WORKFLOW_ENABLED ? readRaw(ROLE_KEY) : null;
  return model.ROLES.some((r) => r.id === raw) ? (raw as Role) : "visitor";
}

export function setRole(role: Role): void {
  window.localStorage.setItem(ROLE_KEY, role);
  emit();
}

export function actorFor(role: Role): Actor {
  return { role, name: ACTOR_NAMES[role] };
}

/** Records, re-rendering on change (also from other tabs). Empty on the server. */
export function useWorkflowState(): WorkflowState {
  return useSyncExternalStore(subscribe, readState, () => model.EMPTY_STATE);
}

/** `false` during server rendering and hydration, then `true`. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export function useRole(): Role {
  return useSyncExternalStore(subscribe, readRole, () => "visitor" as Role);
}

function now(): string {
  return new Date().toISOString();
}

function commit(update: (state: WorkflowState, actor: Actor) => WorkflowState): void {
  // Read fresh from storage, so an action from a stale screen is detected.
  cachedRaw = undefined;
  const next = update(readState(), actorFor(readRole()));
  persistSources(next);
  writeState(next);
}

// Source evidence ---------------------------------------------------------------
// The original file is kept apart from the converted revision, addressed by
// its SHA-256. A file is staged when it is converted and stored only when a
// draft that refers to it is saved, so a failed or abandoned import leaves
// nothing behind. The API will store these bytes as an immutable object.

const staged = new Map<string, Uint8Array>();

/** Keep a converted file's bytes until a draft that uses it is saved. */
export function stageSource(sha256: string, bytes: Uint8Array): void {
  staged.set(sha256, bytes);
}

function readSources(): Record<string, string> {
  try {
    const value = JSON.parse(readRaw(SOURCES_KEY) ?? "{}") as unknown;
    return value && typeof value === "object" ? (value as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function persistSources(state: WorkflowState): void {
  const sources = readSources();
  const referenced = new Set<string>();
  for (const asset of state.assets) {
    for (const revision of asset.revisions) {
      const origin = revision.fields.artwork?.origin;
      if (origin?.type === "svg-import") referenced.add(origin.source.sha256);
    }
  }
  let changed = false;
  for (const sha of referenced) {
    const bytes = staged.get(sha);
    if (!(sha in sources) && bytes) {
      sources[sha] = toBase64(bytes);
      changed = true;
    }
  }
  if (!changed) return;
  try {
    window.localStorage.setItem(SOURCES_KEY, JSON.stringify(sources));
  } catch {
    throw new model.WorkflowError(
      "VALIDATION",
      "This browser's storage for the demo is full, so the original file could not be kept.",
      { artwork: "Delete demo records on the Studio page, then try again." },
    );
  }
}

/** The stored original file, or `null` if this browser does not have it. */
export function readSource(sha256: string): Uint8Array | null {
  const base64 = readSources()[sha256] ?? null;
  if (base64 === null) return staged.get(sha256) ?? null;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Named operations -----------------------------------------------------------

export function createDraft(input: {
  id: string;
  kind: AssetKind;
  fields: AssetFields;
}): WorkflowAsset {
  let created: WorkflowAsset | undefined;
  commit((state, actor) => {
    const result = model.createDraft(state, actor, input, now());
    created = result.asset;
    return result.state;
  });
  return created as WorkflowAsset;
}

export function saveDraft(target: Target, fields: AssetFields): void {
  commit((state, actor) => model.saveDraft(state, actor, target, fields, now()));
}

export function submitRevision(target: Target, fields: AssetFields): void {
  commit((state, actor) => model.submitRevision(state, actor, target, fields, now()));
}

export function requestChanges(target: Target, reason: string): void {
  commit((state, actor) => model.requestChanges(state, actor, target, reason, now()));
}

export function approveRevision(target: Target, note = ""): void {
  commit((state, actor) => model.approveRevision(state, actor, target, note, now()));
}

export function startRevision(target: Target): void {
  commit((state, actor) => model.startRevision(state, actor, target, now()));
}

export function publishRevision(target: Target): void {
  commit((state, actor) => model.publishRevision(state, actor, target, now()));
}

/** Development only: remove every demonstration record from this browser. */
export function resetDemo(): void {
  window.localStorage.removeItem(STATE_KEY);
  window.localStorage.removeItem(SOURCES_KEY);
  staged.clear();
  emit();
}
