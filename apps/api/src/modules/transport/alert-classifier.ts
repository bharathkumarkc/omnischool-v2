import type { AlertKind } from "@omnischool/database";

export interface ClassifierInput {
  speedKmph: number;
  proximityDistanceM: number | null;
  isStale: boolean;
  isIdleTooLong: boolean;
}

export const APPROACH_RADIUS_M = 250;
export const OVERSPEED_LIMIT_KMPH = 60;
export const IDLE_DWELL_SECONDS = 600;
export const STALE_PING_SECONDS = 120;

/**
 * Classification priority (highest first):
 *   1. Device Offline  (stale ping wins over everything else)
 *   2. Overspeed       (safety-critical)
 *   3. Approaching Stop (parent UX)
 *   4. Idle Too Long
 *   5. null            (no alert)
 *
 * The order matters: a single ping fires at most one alert.
 */
export function classifyAlert(input: ClassifierInput): AlertKind | null {
  if (input.isStale) return "DEVICE_OFFLINE";
  if (input.speedKmph > OVERSPEED_LIMIT_KMPH) return "OVERSPEED";
  if (input.proximityDistanceM !== null && input.proximityDistanceM <= APPROACH_RADIUS_M) {
    return "APPROACHING_STOP";
  }
  if (input.isIdleTooLong) return "IDLE_TOO_LONG";
  return null;
}
