"use client";

/**
 * A safety copy of draft input that the API did not accept yet.
 *
 * Keep edits across browser history navigation and failed writes (network,
 * conflict or validation). The recovery copy survives a reload
 * so nothing has to be retyped or redrawn. It is kept in this tab only,
 * is never sent anywhere by itself, and is removed once the API accepts a
 * save. Imported artwork in it refers to a file the API already stores.
 */
import { EMPTY_CLAIM } from "../claims";
import { EMPTY_FIELDS, type AssetFields, type AssetKind } from "./model";

const PREFIX = "khmercanvas.unsaved-draft.v1:";

export interface UnsavedDraft {
  readonly savedAt: string;
  readonly kind: AssetKind;
  /** For a new asset: the ID typed so far. */
  readonly id: string;
  /** The revision the input belongs to (1 for a new asset). */
  readonly revision: number;
  readonly fields: AssetFields;
}

/** `scope` names the member and the draft, so nobody else on this browser is offered the copy. */
function key(scope: string): string {
  return `${PREFIX}${scope}`;
}

export function keepUnsaved(scope: string, draft: Omit<UnsavedDraft, "savedAt">): void {
  try {
    window.sessionStorage.setItem(
      key(scope),
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() }),
    );
  } catch {
    // Storage full or blocked: the input is still on screen.
  }
}

export function readUnsaved(scope: string): UnsavedDraft | null {
  try {
    const raw = window.sessionStorage.getItem(key(scope));
    if (!raw) return null;
    const value = JSON.parse(raw) as UnsavedDraft;
    if (typeof value?.fields !== "object" || value.fields === null) return null;
    // A copy kept before claims existed has one notes text: offer it as an unfinished claim.
    const { culturalNotes, ...kept } = value.fields as AssetFields & { culturalNotes?: string };
    const culturalClaims =
      kept.culturalClaims ??
      (culturalNotes
        ? [{ ...EMPTY_CLAIM, statement: culturalNotes }]
        : EMPTY_FIELDS.culturalClaims);
    return { ...value, fields: { ...EMPTY_FIELDS, ...kept, culturalClaims } };
  } catch {
    return null;
  }
}

export function clearUnsaved(scope: string): void {
  try {
    window.sessionStorage.removeItem(key(scope));
  } catch {
    // Nothing to do.
  }
}
