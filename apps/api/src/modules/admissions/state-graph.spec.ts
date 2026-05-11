import { describe, it, expect } from "vitest";
import {
  STATE_GRAPH, canTransition, isTerminalState, slaDeadline,
} from "./state-graph";

describe("state-graph", () => {
  it("Inquiry can advance to Tour Scheduled", () => {
    expect(canTransition("INQUIRY", "TOUR_SCHEDULED")).toBe(true);
  });
  it("Inquiry cannot jump to Enrolled", () => {
    expect(canTransition("INQUIRY", "ENROLLED")).toBe(false);
  });
  it("Enrolled is terminal — no outgoing edges", () => {
    expect(STATE_GRAPH.ENROLLED.next).toEqual([]);
    expect(isTerminalState("ENROLLED")).toBe(true);
  });
  it("Withdrew and Rejected are terminal", () => {
    expect(isTerminalState("WITHDREW")).toBe(true);
    expect(isTerminalState("REJECTED")).toBe(true);
  });
  it("Waitlisted can re-enter the funnel", () => {
    expect(canTransition("WAITLISTED", "OFFER_MADE")).toBe(true);
  });
  it("slaDeadline returns null for terminal states", () => {
    expect(slaDeadline(new Date(), "ENROLLED")).toBeNull();
  });
  it("slaDeadline computes 24h for Inquiry", () => {
    const now = new Date("2026-05-01T00:00:00Z");
    const due = slaDeadline(now, "INQUIRY")!;
    expect(due.getTime() - now.getTime()).toBe(24 * 3_600_000);
  });
});
