import { clampScore, riskLevelFromScore, type RiskAssessment } from "./types";

export interface ShiftLike {
  recommendedStaffCount: number;
  actualStaffCount: number;
  predictedBusyLevel: "QUIET" | "NORMAL" | "BUSY" | "PEAK";
}

const BUSY_LEVEL_ADJUSTMENT: Record<ShiftLike["predictedBusyLevel"], number> = {
  QUIET: -10,
  NORMAL: 0,
  BUSY: 8,
  PEAK: 15,
};

/** Prediction: "Understaffed shift risk" — deficit vs. recommended headcount, weighted by predicted demand. */
export function assessUnderstaffedRisk(shift: ShiftLike): RiskAssessment {
  const deficit = shift.recommendedStaffCount - shift.actualStaffCount;
  const base = shift.recommendedStaffCount > 0 ? (deficit / shift.recommendedStaffCount) * 100 : 0;
  const score = clampScore(base + BUSY_LEVEL_ADJUSTMENT[shift.predictedBusyLevel]);
  const level = riskLevelFromScore(score);

  const reason =
    deficit <= 0
      ? `Staffing meets or exceeds the recommended headcount (${shift.actualStaffCount}/${shift.recommendedStaffCount}).`
      : `Shift is short ${deficit} staff member${deficit === 1 ? "" : "s"} (${shift.actualStaffCount}/${shift.recommendedStaffCount}) during ${shift.predictedBusyLevel.toLowerCase()} demand.`;

  return { level, score, reason };
}

export interface AttendanceLike {
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";
  minutesLate: number;
}

/** Reliability score: starts at 100, penalized for lateness and absences. */
export function computeReliabilityScore(records: AttendanceLike[]): number {
  if (records.length === 0) return 70;
  let score = 100;
  for (const r of records) {
    if (r.status === "ABSENT") score -= 15;
    if (r.status === "LATE") score -= Math.min(10, 3 + r.minutesLate / 10);
  }
  return clampScore(score);
}

export interface PerformanceMetricLike {
  speedEfficiency: number;
  reliabilityScore: number;
  teamworkScore: number;
}

/** Overall employee performance score: even weighting across speed, reliability and teamwork. */
export function computeOverallPerformance(metric: PerformanceMetricLike): number {
  return clampScore((metric.speedEfficiency + metric.reliabilityScore + metric.teamworkScore) / 3);
}
