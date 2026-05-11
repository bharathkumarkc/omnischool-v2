import { describe, it, expect } from "vitest";
import { canTransition, DOUBT_TRANSITIONS } from "./state-graph";

describe("doubt state graph", () => {
  it("OPEN can move to IN_REVIEW", () => {
    expect(canTransition("OPEN", "IN_REVIEW")).toBe(true);
  });
  it("CLOSED is terminal", () => {
    expect(DOUBT_TRANSITIONS.CLOSED).toEqual([]);
    expect(canTransition("CLOSED", "OPEN")).toBe(false);
  });
  it("ANSWERED can re-open via IN_REVIEW", () => {
    expect(canTransition("ANSWERED", "IN_REVIEW")).toBe(true);
  });
  it("ESCALATED can re-enter funnel", () => {
    expect(canTransition("ESCALATED", "IN_REVIEW")).toBe(true);
  });
  it("OPEN cannot jump straight to ESCALATED via invalid path? — actually allowed", () => {
    // Spec validation: explicitly verify the legal direct edge
    expect(canTransition("OPEN", "ESCALATED")).toBe(true);
  });
});
