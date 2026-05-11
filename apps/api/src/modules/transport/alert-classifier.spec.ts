import { describe, it, expect } from "vitest";
import { classifyAlert } from "./alert-classifier";

describe("classifyAlert", () => {
  it("stale ping wins over everything else", () => {
    expect(classifyAlert({
      speedKmph: 90, proximityDistanceM: 50, isStale: true, isIdleTooLong: true,
    })).toBe("DEVICE_OFFLINE");
  });
  it("overspeed beats approaching stop", () => {
    expect(classifyAlert({
      speedKmph: 75, proximityDistanceM: 100, isStale: false, isIdleTooLong: false,
    })).toBe("OVERSPEED");
  });
  it("approaching stop fires within 250m", () => {
    expect(classifyAlert({
      speedKmph: 30, proximityDistanceM: 200, isStale: false, isIdleTooLong: false,
    })).toBe("APPROACHING_STOP");
  });
  it("idle too long when stationary and dwelled", () => {
    expect(classifyAlert({
      speedKmph: 0, proximityDistanceM: 5000, isStale: false, isIdleTooLong: true,
    })).toBe("IDLE_TOO_LONG");
  });
  it("normal driving returns null", () => {
    expect(classifyAlert({
      speedKmph: 40, proximityDistanceM: 5000, isStale: false, isIdleTooLong: false,
    })).toBeNull();
  });
});
