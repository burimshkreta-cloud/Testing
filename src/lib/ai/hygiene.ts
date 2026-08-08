import { clampScore, riskLevelFromScore, type RiskAssessment } from "./types";

export interface TempLogLike {
  withinRange: boolean;
}

export interface ComplianceTaskLike {
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "OVERDUE";
  dueDate: Date | string;
}

/** HACCP audit readiness: 0-100, weighted 60% temperature-log compliance / 40% compliance-task completion. */
export function computeAuditReadinessScore(
  tempLogs: TempLogLike[],
  complianceTasks: ComplianceTaskLike[]
): number {
  const tempScore =
    tempLogs.length === 0
      ? 100
      : (tempLogs.filter((l) => l.withinRange).length / tempLogs.length) * 100;

  const now = Date.now();
  const taskScore =
    complianceTasks.length === 0
      ? 100
      : complianceTasks.reduce((sum, t) => {
          if (t.status === "COMPLETED") return sum + 100;
          const overdue = new Date(t.dueDate).getTime() < now;
          return sum + (overdue ? 0 : 70);
        }, 0) / complianceTasks.length;

  return clampScore(tempScore * 0.6 + taskScore * 0.4);
}

/** Predicts risk of failing a compliance audit from the readiness score (inverted). */
export function assessAuditFailureRisk(readinessScore: number): RiskAssessment {
  const riskScore = clampScore(100 - readinessScore);
  const level = riskLevelFromScore(riskScore);
  const reason =
    level === "HIGH"
      ? `Audit readiness is ${readinessScore}/100 — high risk of audit failure. Review temperature logs and open compliance tasks.`
      : level === "MEDIUM"
        ? `Audit readiness is ${readinessScore}/100 — some gaps to close before the next inspection.`
        : `Audit readiness is ${readinessScore}/100 — on track for a successful audit.`;
  return { level, score: riskScore, reason };
}

/** Simple trend classifier for a series of recent temperature readings (most-recent last). */
export function temperatureTrend(readings: number[]): "STABLE" | "RISING" | "FALLING" {
  if (readings.length < 3) return "STABLE";
  const first = readings.slice(0, Math.ceil(readings.length / 2));
  const second = readings.slice(Math.ceil(readings.length / 2));
  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const delta = avg(second) - avg(first);
  if (delta > 1) return "RISING";
  if (delta < -1) return "FALLING";
  return "STABLE";
}
