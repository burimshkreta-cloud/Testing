import { clampScore, riskLevelFromScore, type RiskAssessment } from "./types";

export interface TicketLike {
  equipmentName: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  downtimeMinutes: number;
}

const PRIORITY_BASE: Record<TicketLike["priority"], number> = {
  LOW: 10,
  MEDIUM: 30,
  HIGH: 55,
  CRITICAL: 75,
};

/** Prediction: "Machine failure risk" — priority + repeat-issue frequency + accumulated downtime. */
export function assessFailureRisk(ticket: TicketLike, recentTicketCountForEquipment: number): RiskAssessment {
  const base = PRIORITY_BASE[ticket.priority];
  const repeatBonus = Math.min(recentTicketCountForEquipment * 10, 25);
  const downtimeBonus = Math.min((ticket.downtimeMinutes / 60) * 5, 20);
  const score = clampScore(base + repeatBonus + downtimeBonus);
  const level = riskLevelFromScore(score);

  const reason =
    recentTicketCountForEquipment >= 2
      ? `${ticket.equipmentName} has ${recentTicketCountForEquipment} repeat issues recently — failure risk is elevated.`
      : `${ticket.equipmentName} failure risk based on current ticket priority (${ticket.priority.toLowerCase()}).`;

  return { level, score, reason };
}

/** "Preventive maintenance suggestion" — plain-language recommendation from the risk level. */
export function suggestPreventiveMaintenance(equipmentName: string, level: "LOW" | "MEDIUM" | "HIGH"): string {
  if (level === "HIGH") {
    return `Schedule immediate inspection for ${equipmentName} — recurring faults suggest imminent failure.`;
  }
  if (level === "MEDIUM") {
    return `Add ${equipmentName} to this week's preventive maintenance checklist.`;
  }
  return `${equipmentName} is operating normally — routine maintenance schedule is sufficient.`;
}
