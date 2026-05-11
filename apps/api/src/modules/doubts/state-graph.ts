import type { DoubtStatus } from "@omnischool/database";

/**
 * Doubt lifecycle:
 *
 *   OPEN ─────────► IN_REVIEW ──► ANSWERED ──► CLOSED
 *     │                │             │
 *     └─► CLOSED       │             └─► IN_REVIEW   (reopened)
 *     └─► ESCALATED ◄──┘
 *
 * `CLOSED` is terminal. `ESCALATED` is a side state that can re-enter
 * the funnel via `IN_REVIEW`.
 */
export const DOUBT_TRANSITIONS: Record<DoubtStatus, DoubtStatus[]> = {
  OPEN:      ["IN_REVIEW", "ANSWERED", "CLOSED", "ESCALATED"],
  IN_REVIEW: ["ANSWERED", "OPEN", "ESCALATED", "CLOSED"],
  ANSWERED:  ["CLOSED", "IN_REVIEW"],
  ESCALATED: ["IN_REVIEW", "ANSWERED", "CLOSED"],
  CLOSED:    [],
};

export function canTransition(from: DoubtStatus, to: DoubtStatus): boolean {
  return DOUBT_TRANSITIONS[from].includes(to);
}
