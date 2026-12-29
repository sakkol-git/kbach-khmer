/**
 * Cultural claims: separate statements about an asset's naming, context,
 * meaning or use, each with its own source and scope (document 06). Visitors
 * see only the claims a cultural reviewer accepted.
 */

/** Their names and explanations are messages, `workflow.claimKind.*` and `designer.claims.kindHelp.*`. */
export const CLAIM_KINDS = ["documented", "advice", "project-choice"] as const;

export type ClaimKind = (typeof CLAIM_KINDS)[number];

export interface CulturalClaim {
  /** What the claim rests on; "" while the designer has not chosen. */
  readonly kind: ClaimKind | "";
  readonly statement: string;
  readonly source: string;
  /** Where or when the statement holds. */
  readonly scope: string;
}

/** The API's limit for one revision. */
export const MAX_CLAIMS = 20;

export const EMPTY_CLAIM: CulturalClaim = { kind: "", statement: "", source: "", scope: "" };

export function claimKindOf(value: unknown): ClaimKind | undefined {
  return CLAIM_KINDS.find((kind) => kind === value);
}

/** The API drops a claim without any text. */
export function isBlankClaim({ statement, source, scope }: CulturalClaim): boolean {
  return !statement.trim() && !source.trim() && !scope.trim();
}

/** Only a complete claim can be submitted or accepted. */
export function isCompleteClaim(claim: CulturalClaim): boolean {
  return (
    claim.kind !== "" && !!claim.statement.trim() && !!claim.source.trim() && !!claim.scope.trim()
  );
}

/** `lang` for text that may be in either language. */
export function langOf(text: string): "km" | undefined {
  return /[\u1780-\u17ff]/.test(text) ? "km" : undefined;
}
