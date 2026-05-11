import { describe, it, expect } from "vitest";
import { gradeFor, meetsMinimum } from "./grade-bands";

describe("gradeFor", () => {
  it("CBSE A1 at 95%", () => {
    expect(gradeFor("CBSE", 95)).toEqual({ letter: "A1", point: 10, ibBand: null });
  });
  it("CBSE E at 20%", () => {
    expect(gradeFor("CBSE", 20)).toEqual({ letter: "E", point: 0, ibBand: null });
  });
  it("IGCSE A* at 92%", () => {
    expect(gradeFor("IGCSE", 92)).toEqual({ letter: "A*", point: 9, ibBand: null });
  });
  it("ICSE D at 36%", () => {
    expect(gradeFor("ICSE", 36)).toEqual({ letter: "D", point: 4, ibBand: null });
  });
  it("IB band 7 at 90%", () => {
    expect(gradeFor("IB", 90)).toEqual({ letter: null, point: null, ibBand: 7 });
  });
  it("IB band 1 at 10%", () => {
    expect(gradeFor("IB", 10)).toEqual({ letter: null, point: null, ibBand: 1 });
  });
});

describe("meetsMinimum", () => {
  it("passes when grade exceeds threshold", () => {
    expect(meetsMinimum({ letter: "A1", point: 10 }, "B1", 7)).toBe(true);
  });
  it("fails when point too low", () => {
    expect(meetsMinimum({ letter: "B1", point: 6 }, "B1", 7)).toBe(false);
  });
  it("fails when letter rank too low", () => {
    expect(meetsMinimum({ letter: "C1", point: 6 }, "B1", null)).toBe(false);
  });
  it("passes when no minimum is set", () => {
    expect(meetsMinimum({ letter: "E", point: 0 }, null, null)).toBe(true);
  });
});
