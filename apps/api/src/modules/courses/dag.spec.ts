import { describe, it, expect } from "vitest";
import { hasCycle, ancestorsOf, topologicalPath, meetsMinimum, type Adjacency } from "./dag";

const adj = (pairs: [string, string][]): Adjacency => {
  const m: Adjacency = new Map();
  for (const [from, to] of pairs) {
    if (!m.has(from)) m.set(from, []);
    m.get(from)!.push(to);
  }
  return m;
};

describe("hasCycle", () => {
  it("detects a self loop", () => {
    expect(hasCycle(adj([["A", "A"]]), "A")).toBe(true);
  });
  it("detects a 3-cycle", () => {
    expect(hasCycle(adj([["A", "B"], ["B", "C"], ["C", "A"]]), "A")).toBe(true);
  });
  it("returns false for a DAG", () => {
    expect(hasCycle(adj([["A", "B"], ["B", "C"]]), "A")).toBe(false);
  });
});

describe("topologicalPath", () => {
  it("orders prereqs before target", () => {
    // adjIn: child -> [parents]
    const adjIn = adj([["B", "A"], ["C", "B"], ["D", "C"], ["D", "A"]]);
    const order = topologicalPath(adjIn, "D");
    expect(order.indexOf("A")).toBeLessThan(order.indexOf("D"));
    expect(order.indexOf("B")).toBeLessThan(order.indexOf("D"));
  });
});

describe("ancestorsOf", () => {
  it("returns transitive parents only", () => {
    const adjIn = adj([["B", "A"], ["C", "B"], ["X", "Y"]]);
    expect([...ancestorsOf(adjIn, "C")].sort()).toEqual(["A", "B"]);
  });
});

describe("meetsMinimum", () => {
  it("passes equal-rank letter", () => {
    expect(meetsMinimum({ letter: "B1", point: 8 }, { letter: "B1", point: 7 })).toBe(true);
  });
  it("fails low point", () => {
    expect(meetsMinimum({ letter: "A1", point: 6 }, { letter: null, point: 7 })).toBe(false);
  });
});
