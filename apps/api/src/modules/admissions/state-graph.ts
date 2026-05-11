import type { LeadState, LeadSource } from "@omnischool/database";

/**
 * Admissions funnel — declared once, enforced everywhere.
 *
 *   Inquiry
 *     └─> Tour Scheduled ──> Tour Completed ──> Application Submitted
 *                                                       │
 *                                                       ▼
 *                                              Documents Verified
 *                                                       │
 *                                                       ▼
 *                                            Interview Scheduled
 *                                                       │
 *                                                       ▼
 *                                            Interview Completed
 *                                                       │
 *                                       ┌──────────────┼──────────────┐
 *                                       ▼              ▼              ▼
 *                                  Offer Made     Waitlisted      Rejected
 *                                       │
 *                                       ▼
 *                                  Offer Accepted ─> Enrolled
 *                                       │
 *                                       └─> Withdrew
 *
 * `Enrolled`, `Rejected`, `Withdrew` are terminal.
 */
export interface StateMeta {
  next: LeadState[];
  slaHours: number;
  score: number;
  terminal: boolean;
}

export const STATE_GRAPH: Record<LeadState, StateMeta> = {
  INQUIRY: {
    next: ["TOUR_SCHEDULED", "APPLICATION_SUBMITTED", "REJECTED", "WITHDREW"],
    slaHours: 24, score: 5, terminal: false,
  },
  TOUR_SCHEDULED: {
    next: ["TOUR_COMPLETED", "INQUIRY", "WITHDREW"],
    slaHours: 48, score: 10, terminal: false,
  },
  TOUR_COMPLETED: {
    next: ["APPLICATION_SUBMITTED", "WITHDREW"],
    slaHours: 72, score: 15, terminal: false,
  },
  APPLICATION_SUBMITTED: {
    next: ["DOCUMENTS_VERIFIED", "REJECTED", "WITHDREW"],
    slaHours: 48, score: 25, terminal: false,
  },
  DOCUMENTS_VERIFIED: {
    next: ["INTERVIEW_SCHEDULED", "REJECTED", "WITHDREW"],
    slaHours: 48, score: 35, terminal: false,
  },
  INTERVIEW_SCHEDULED: {
    next: ["INTERVIEW_COMPLETED", "WITHDREW"],
    slaHours: 168, score: 45, terminal: false,
  },
  INTERVIEW_COMPLETED: {
    next: ["OFFER_MADE", "WAITLISTED", "REJECTED", "WITHDREW"],
    slaHours: 72, score: 55, terminal: false,
  },
  OFFER_MADE: {
    next: ["OFFER_ACCEPTED", "REJECTED", "WITHDREW", "WAITLISTED"],
    slaHours: 168, score: 70, terminal: false,
  },
  OFFER_ACCEPTED: {
    next: ["ENROLLED", "WITHDREW"],
    slaHours: 168, score: 85, terminal: false,
  },
  ENROLLED:    { next: [], slaHours: 0, score: 100, terminal: true },
  WAITLISTED:  { next: ["OFFER_MADE", "REJECTED", "WITHDREW"], slaHours: 720, score: 30, terminal: false },
  REJECTED:    { next: [], slaHours: 0, score: 0,  terminal: true },
  WITHDREW:    { next: [], slaHours: 0, score: 0,  terminal: true },
};

/**
 * Source-quality bonus added to the lead score on every save. Top-of-funnel
 * referrals nudge a lead higher in the counsellor's queue automatically.
 */
export const SOURCE_QUALITY: Record<LeadSource, number> = {
  REFERRAL:        25,
  EDUCATION_FAIR:  15,
  WALK_IN:         15,
  WEBSITE:         10,
  SCHOOL_APP:      10,
  GOOGLE_AD:        8,
  FACEBOOK_AD:      5,
  INSTAGRAM:        5,
  OTHER:            0,
};

export function isTerminalState(state: LeadState): boolean {
  return STATE_GRAPH[state].terminal;
}

export function canTransition(from: LeadState, to: LeadState): boolean {
  return STATE_GRAPH[from].next.includes(to);
}

export function slaDeadline(from: Date, state: LeadState): Date | null {
  const sla = STATE_GRAPH[state].slaHours;
  if (sla === 0) return null;
  return new Date(from.getTime() + sla * 3_600_000);
}
