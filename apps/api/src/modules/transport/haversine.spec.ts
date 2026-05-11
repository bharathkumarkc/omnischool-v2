import { describe, it, expect } from "vitest";
import { haversineMetres, nearestStop } from "./haversine";

describe("haversineMetres", () => {
  it("returns 0 for identical points", () => {
    expect(haversineMetres(12.97, 77.59, 12.97, 77.59)).toBeCloseTo(0, 1);
  });
  it("Bangalore -> Mysore is ~140 km", () => {
    const m = haversineMetres(12.9716, 77.5946, 12.2958, 76.6394);
    expect(m).toBeGreaterThan(135_000);
    expect(m).toBeLessThan(150_000);
  });
  it("two adjacent points (~250m) measure correctly", () => {
    const m = haversineMetres(12.9716, 77.5946, 12.9716, 77.5969);
    expect(m).toBeGreaterThan(240);
    expect(m).toBeLessThan(260);
  });
});

describe("nearestStop", () => {
  it("returns null on empty list", () => {
    expect(nearestStop(0, 0, [])).toBeNull();
  });
  it("picks the closest stop", () => {
    const stops = [
      { id: "A", latitude: 12.9716, longitude: 77.5946 },
      { id: "B", latitude: 13.0000, longitude: 77.6000 },
      { id: "C", latitude: 12.9700, longitude: 77.5900 },
    ];
    const r = nearestStop(12.9710, 77.5910, stops)!;
    expect(r.stop.id).toBe("C");
    expect(r.distanceM).toBeLessThan(500);
  });
});
