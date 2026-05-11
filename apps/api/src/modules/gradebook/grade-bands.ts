/**
 * Curriculum-aware grade band tables.
 * One source of truth for "raw % -> letter + grade point + IB band".
 */

import type { Curriculum } from "@omnischool/database";

export interface BandResult {
  letter: string | null;
  point: number | null;
  ibBand: number | null;
}

const CBSE_BANDS: Array<[number, string, number]> = [
  [91, "A1", 10],
  [81, "A2", 9],
  [71, "B1", 8],
  [61, "B2", 7],
  [51, "C1", 6],
  [41, "C2", 5],
  [33, "D",  4],
  [0,  "E",  0],
];

const ICSE_BANDS: Array<[number, string, number]> = [
  [80, "A", 10],
  [60, "B",  8],
  [40, "C",  6],
  [35, "D",  4],
  [0,  "E",  0],
];

const IGCSE_BANDS: Array<[number, string, number]> = [
  [90, "A*", 9],
  [80, "A",  8],
  [70, "B",  7],
  [60, "C",  6],
  [50, "D",  5],
  [40, "E",  4],
  [30, "F",  3],
  [0,  "U",  0],
];

const IB_BANDS: Array<[number, number]> = [
  [85, 7], [75, 6], [65, 5], [50, 4], [35, 3], [20, 2], [0, 1],
];

export function gradeFor(curriculum: Curriculum, percentage: number): BandResult {
  if (curriculum === "IB") {
    for (const [threshold, band] of IB_BANDS) {
      if (percentage >= threshold) {
        return { letter: null, point: null, ibBand: band };
      }
    }
    return { letter: null, point: null, ibBand: 1 };
  }
  const table = pickTable(curriculum);
  for (const [threshold, letter, point] of table) {
    if (percentage >= threshold) {
      return { letter, point, ibBand: null };
    }
  }
  return { letter: "E", point: 0, ibBand: null };
}

function pickTable(curriculum: Curriculum): Array<[number, string, number]> {
  switch (curriculum) {
    case "CBSE":  return CBSE_BANDS;
    case "ICSE":  return ICSE_BANDS;
    case "IGCSE": return IGCSE_BANDS;
    case "STATE": return CBSE_BANDS;
    default:      return CBSE_BANDS;
  }
}

const LETTER_RANK: Record<string, number> = {
  "A*": 9, A1: 8, A2: 7, A: 7,
  B1: 6, B2: 5, B: 6,
  C1: 4, C2: 3, C: 5,
  D: 2, E: 1, F: 1, U: 0,
};

export function meetsMinimum(
  got: { letter: string | null; point: number | null },
  needLetter: string | null | undefined,
  needPoint: number | null | undefined,
): boolean {
  if (needPoint != null && (got.point ?? 0) < needPoint) return false;
  if (needLetter) {
    const gotRank = LETTER_RANK[(got.letter ?? "").toUpperCase()] ?? 0;
    const needRank = LETTER_RANK[needLetter.toUpperCase()] ?? 0;
    if (gotRank < needRank) return false;
  }
  return true;
}
