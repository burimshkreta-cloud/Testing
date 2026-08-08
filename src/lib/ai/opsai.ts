import { predictStockoutRisk, type InventoryLike } from "./inventory";
import { assessFailureRisk, type TicketLike } from "./maintenance";
import { assessUnderstaffedRisk, type ShiftLike } from "./staffing";
import { computeAuditReadinessScore, type TempLogLike, type ComplianceTaskLike } from "./hygiene";
import { detectInefficiencyPatterns, computeSystemHealthScore, type DeviceLike } from "./operations";

export interface OpsAiContext {
  restaurantName: string;
  inventoryItems: InventoryLike[];
  maintenanceTickets: (TicketLike & { equipmentTicketCount: number })[];
  shifts: (ShiftLike & { id: string; startTime: Date; endTime: Date })[];
  overdueTasks: { title: string; dueDate: Date; module: string }[];
  devices: DeviceLike[];
  tempLogs: TempLogLike[];
  complianceTasks: ComplianceTaskLike[];
}

/** "Identifies bottlenecks automatically" — plain-language findings across all pillars. */
export function identifyBottlenecks(ctx: OpsAiContext): string[] {
  const bottlenecks: string[] = [];

  for (const shift of ctx.shifts) {
    const risk = assessUnderstaffedRisk(shift);
    if (risk.level === "HIGH") {
      const window = `${shift.startTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}–${shift.endTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
      bottlenecks.push(`Delays likely between ${window} — understaffed relative to predicted ${shift.predictedBusyLevel.toLowerCase()} demand.`);
    }
  }

  const repeatIssues = ctx.maintenanceTickets.filter((t) => t.equipmentTicketCount >= 2);
  const seen = new Set<string>();
  for (const t of repeatIssues) {
    if (seen.has(t.equipmentName)) continue;
    seen.add(t.equipmentName);
    bottlenecks.push(`${t.equipmentName} shows repeated slowdown/failure patterns — schedule preventive maintenance.`);
  }

  for (const item of ctx.inventoryItems) {
    const stockout = predictStockoutRisk(item);
    if (stockout.level === "HIGH" && stockout.hoursUntilStockout !== null) {
      bottlenecks.push(`Inventory risk: ${item.name} stock will run out in ~${Math.round(stockout.hoursUntilStockout)} hours.`);
    }
  }

  const overdueOps = ctx.overdueTasks.filter((t) => t.module === "OPERATIONS").length;
  bottlenecks.push(...detectInefficiencyPatterns(ctx.devices, overdueOps).filter((f) => !f.startsWith("No system")));

  return bottlenecks;
}

/** "Suggests staffing changes" from shift-level understaffing risk. */
export function suggestStaffingChanges(ctx: OpsAiContext): string[] {
  return ctx.shifts
    .map((shift) => ({ shift, risk: assessUnderstaffedRisk(shift) }))
    .filter(({ risk }) => risk.level !== "LOW")
    .map(({ shift, risk }) => {
      const deficit = shift.recommendedStaffCount - shift.actualStaffCount;
      const window = shift.startTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return deficit > 0
        ? `Add ${deficit} staff member${deficit === 1 ? "" : "s"} to the ${window} shift (${risk.level.toLowerCase()} risk).`
        : risk.reason;
    });
}

/** "Suggests inventory adjustments" from stockout/supplier risk. */
export function suggestInventoryAdjustments(ctx: OpsAiContext): string[] {
  return ctx.inventoryItems
    .map((item) => ({ item, risk: predictStockoutRisk(item) }))
    .filter(({ risk }) => risk.level !== "LOW")
    .map(({ item, risk }) =>
      risk.level === "HIGH"
        ? `Reorder ${item.name} today — ${risk.reason}`
        : `Plan a reorder of ${item.name} within the next few days.`
    );
}

/** "Daily summary generation" */
export function generateDailySummary(ctx: OpsAiContext): string {
  const healthScore = computeSystemHealthScore(ctx.devices);
  const readiness = computeAuditReadinessScore(ctx.tempLogs, ctx.complianceTasks);
  const bottlenecks = identifyBottlenecks(ctx);
  const highRiskInventory = ctx.inventoryItems.filter((i) => predictStockoutRisk(i).level === "HIGH").length;
  const highRiskEquipment = ctx.maintenanceTickets.filter(
    (t) => assessFailureRisk(t, t.equipmentTicketCount).level === "HIGH"
  ).length;

  const lines = [
    `Daily Ops Summary — ${ctx.restaurantName}`,
    `System health ${healthScore}/100. Hygiene audit readiness ${readiness}/100.`,
    highRiskInventory > 0
      ? `${highRiskInventory} inventory item${highRiskInventory === 1 ? "" : "s"} at high stockout risk.`
      : `Inventory levels are within safe operating range.`,
    highRiskEquipment > 0
      ? `${highRiskEquipment} piece${highRiskEquipment === 1 ? "" : "s"} of equipment flagged for high failure risk.`
      : `No equipment currently flagged for high failure risk.`,
    bottlenecks.length > 0 ? `Top issues: ${bottlenecks.slice(0, 3).join(" ")}` : `No operational bottlenecks detected today.`,
  ];

  return lines.join(" ");
}

/** "Shift briefing (before shift starts)" */
export function generateShiftBriefing(ctx: OpsAiContext, shift: OpsAiContext["shifts"][number]): string {
  const staffingRisk = assessUnderstaffedRisk(shift);
  const relevantInventory = suggestInventoryAdjustments(ctx).slice(0, 2);

  const lines = [
    `Shift Briefing — ${shift.startTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} to ${shift.endTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
    `Predicted demand: ${shift.predictedBusyLevel.toLowerCase()}. Recommended staff: ${shift.recommendedStaffCount}, scheduled: ${shift.actualStaffCount}.`,
    staffingRisk.level !== "LOW" ? `Staffing risk: ${staffingRisk.reason}` : `Staffing looks adequate for expected demand.`,
    relevantInventory.length > 0 ? `Watch: ${relevantInventory.join(" ")}` : `No urgent inventory concerns for this shift.`,
  ];

  return lines.join(" ");
}

/** "Post-shift analysis" */
export function generatePostShiftAnalysis(ctx: OpsAiContext, shift: OpsAiContext["shifts"][number]): string {
  const staffingRisk = assessUnderstaffedRisk(shift);
  const bottlenecks = identifyBottlenecks(ctx);

  const lines = [
    `Post-Shift Analysis — ${shift.startTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} to ${shift.endTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
    staffingRisk.level !== "LOW"
      ? `Staffing gap likely contributed to service delays: ${staffingRisk.reason}`
      : `Staffing levels matched demand for this shift.`,
    bottlenecks.length > 0 ? `Bottlenecks observed: ${bottlenecks.slice(0, 2).join(" ")}` : `No significant bottlenecks observed.`,
    `Recommendation: ${suggestStaffingChanges(ctx)[0] ?? "maintain current staffing plan for similar future shifts."}`,
  ];

  return lines.join(" ");
}
