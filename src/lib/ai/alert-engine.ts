import { predictStockoutRisk, assessSupplierDelayRisk } from "./inventory";
import { assessFailureRisk } from "./maintenance";
import { assessUnderstaffedRisk } from "./staffing";
import { computeAuditReadinessScore, assessAuditFailureRisk } from "./hygiene";
import { detectInefficiencyPatterns } from "./operations";
import type { RiskLevel } from "./types";
import type { OpsAiContext } from "./opsai";

export type AlertCandidateType =
  | "STOCKOUT_RISK"
  | "SUPPLIER_DELAY"
  | "EQUIPMENT_FAILURE"
  | "UNDERSTAFFED"
  | "TASK_OVERDUE"
  | "HYGIENE_RISK"
  | "SYSTEM_HEALTH";

export interface AlertCandidate {
  type: AlertCandidateType;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  message: string;
  module: "INVENTORY" | "OPERATIONS" | "HYGIENE" | "STAFFING" | "MAINTENANCE" | "SHIFT";
}

function severityFromRisk(level: RiskLevel, score: number): AlertCandidate["severity"] {
  if (level === "HIGH") return score >= 90 ? "CRITICAL" : "HIGH";
  if (level === "MEDIUM") return "MEDIUM";
  return "LOW";
}

type AlertEngineInput = OpsAiContext;

/**
 * Central predictive alert engine. Scans current operational state against
 * deterministic thresholds/heuristics and returns alert-worthy findings.
 * Only MEDIUM+ risk is surfaced — LOW risk is normal operating noise.
 */
export function generateAlertCandidates(input: AlertEngineInput): AlertCandidate[] {
  const alerts: AlertCandidate[] = [];

  for (const item of input.inventoryItems) {
    const stockout = predictStockoutRisk(item);
    if (stockout.level !== "LOW") {
      alerts.push({
        type: "STOCKOUT_RISK",
        severity: severityFromRisk(stockout.level, stockout.score),
        message: stockout.reason,
        module: "INVENTORY",
      });
    }
    const delay = assessSupplierDelayRisk(item);
    if (delay.level === "HIGH") {
      alerts.push({
        type: "SUPPLIER_DELAY",
        severity: severityFromRisk(delay.level, delay.score),
        message: delay.reason,
        module: "INVENTORY",
      });
    }
  }

  for (const ticket of input.maintenanceTickets) {
    const failure = assessFailureRisk(ticket, ticket.equipmentTicketCount);
    if (failure.level !== "LOW") {
      alerts.push({
        type: "EQUIPMENT_FAILURE",
        severity: severityFromRisk(failure.level, failure.score),
        message: failure.reason,
        module: "MAINTENANCE",
      });
    }
  }

  for (const shift of input.shifts) {
    const understaffed = assessUnderstaffedRisk(shift);
    if (understaffed.level !== "LOW") {
      alerts.push({
        type: "UNDERSTAFFED",
        severity: severityFromRisk(understaffed.level, understaffed.score),
        message: `${understaffed.reason} (shift starting ${shift.startTime.toLocaleString()})`,
        module: "STAFFING",
      });
    }
  }

  const now = Date.now();
  for (const task of input.overdueTasks) {
    const hoursOverdue = (now - new Date(task.dueDate).getTime()) / (1000 * 60 * 60);
    // "if task overdue > 24h -> alert severity increases"
    const severity: AlertCandidate["severity"] = hoursOverdue > 48 ? "CRITICAL" : hoursOverdue > 24 ? "HIGH" : "MEDIUM";
    alerts.push({
      type: "TASK_OVERDUE",
      severity,
      message: `Task "${task.title}" is overdue by ${Math.round(hoursOverdue)}h.`,
      module: (task.module as AlertCandidate["module"]) ?? "OPERATIONS",
    });
  }

  const readiness = computeAuditReadinessScore(input.tempLogs, input.complianceTasks);
  const auditRisk = assessAuditFailureRisk(readiness);
  if (auditRisk.level !== "LOW") {
    alerts.push({
      type: "HYGIENE_RISK",
      severity: severityFromRisk(auditRisk.level, auditRisk.score),
      message: auditRisk.reason,
      module: "HYGIENE",
    });
  }

  const overdueOpsTasks = input.overdueTasks.filter((t) => t.module === "OPERATIONS").length;
  const inefficiencies = detectInefficiencyPatterns(input.devices, overdueOpsTasks);
  const hasRealFinding = !inefficiencies[0]?.startsWith("No system inefficiency");
  if (hasRealFinding) {
    for (const finding of inefficiencies) {
      alerts.push({
        type: "SYSTEM_HEALTH",
        severity: finding.toLowerCase().includes("offline") ? "HIGH" : "MEDIUM",
        message: finding,
        module: "OPERATIONS",
      });
    }
  }

  return alerts;
}
