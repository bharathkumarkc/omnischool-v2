/**
 * Pure graph algorithms over Course → Prerequisite edges.
 * No Prisma here — service.ts loads adjacency, this file does the math.
 */

export type CourseId = string;
export type Adjacency = Map<CourseId, CourseId[]>;

/** Detect a cycle that includes `start` by walking outgoing edges. */
export function hasCycle(adj: Adjacency, start: CourseId): boolean {
  const stack: CourseId[] = [...(adj.get(start) ?? [])];
  const visited = new Set<CourseId>();
  while (stack.length) {
    const node = stack.pop()!;
    if (node === start) return true;
    if (visited.has(node)) continue;
    visited.add(node);
    for (const next of adj.get(node) ?? []) stack.push(next);
  }
  return false;
}

/** Ancestor closure: every node reachable from `target` walking *incoming* edges. */
export function ancestorsOf(adjIn: Adjacency, target: CourseId): Set<CourseId> {
  const out = new Set<CourseId>();
  const queue: CourseId[] = [target];
  while (queue.length) {
    const node = queue.shift()!;
    for (const parent of adjIn.get(node) ?? []) {
      if (!out.has(parent)) {
        out.add(parent);
        queue.push(parent);
      }
    }
  }
  return out;
}

/** Kahn's algorithm restricted to a subset. Returns leaves-up order. */
export function topologicalPath(
  adjIn: Adjacency, target: CourseId,
): CourseId[] {
  const ancestors = ancestorsOf(adjIn, target);
  ancestors.add(target);

  const inDeg = new Map<CourseId, number>();
  const out = new Map<CourseId, CourseId[]>();
  for (const n of ancestors) {
    inDeg.set(n, 0);
    out.set(n, []);
  }
  for (const n of ancestors) {
    for (const parent of adjIn.get(n) ?? []) {
      if (!ancestors.has(parent)) continue;
      inDeg.set(n, (inDeg.get(n) ?? 0) + 1);
      out.get(parent)!.push(n);
    }
  }

  const zero: CourseId[] = [];
  for (const [n, d] of inDeg) if (d === 0) zero.push(n);
  zero.sort();

  const order: CourseId[] = [];
  while (zero.length) {
    const n = zero.shift()!;
    order.push(n);
    for (const child of out.get(n) ?? []) {
      const d = (inDeg.get(child) ?? 0) - 1;
      inDeg.set(child, d);
      if (d === 0) zero.push(child);
    }
  }
  return order;
}

const LETTER_RANK: Record<string, number> = {
  "A*": 9, A1: 8, A2: 7, A: 7, B1: 6, B2: 5, B: 6,
  C1: 4, C2: 3, C: 5, D: 2, E: 1, F: 1, U: 0,
};

export function meetsMinimum(
  got: { letter: string | null; point: number | null },
  need: { letter: string | null; point: number | null },
): boolean {
  if (need.point != null && (got.point ?? 0) < need.point) return false;
  if (need.letter) {
    const g = LETTER_RANK[(got.letter ?? "").toUpperCase()] ?? 0;
    const n = LETTER_RANK[need.letter.toUpperCase()] ?? 0;
    if (g < n) return false;
  }
  return true;
}
