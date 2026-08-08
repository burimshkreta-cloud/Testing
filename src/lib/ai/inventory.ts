import { clampScore, riskLevelFromScore, type RiskAssessment } from "./types";

export interface InventoryLike {
  name: string;
  quantity: number;
  reorderLevel: number;
  dailyUsageRate: number;
  supplierDelayRiskScore: number;
  expiryDate?: Date | string | null;
}

export interface StockoutPrediction extends RiskAssessment {
  hoursUntilStockout: number | null;
  predictedStockoutDate: Date | null;
}

/** Heuristic: stock < reorder_level -> HIGH. Otherwise project runway from daily usage rate. */
export function predictStockoutRisk(item: InventoryLike): StockoutPrediction {
  const belowReorder = item.quantity <= item.reorderLevel;

  if (item.dailyUsageRate <= 0) {
    const score = belowReorder ? 65 : 10;
    return {
      level: riskLevelFromScore(score),
      score,
      hoursUntilStockout: null,
      predictedStockoutDate: null,
      reason: belowReorder
        ? `${item.name} is below reorder level with no recent usage trend — verify stock manually.`
        : `${item.name} stock is stable with no measurable usage trend.`,
    };
  }

  const hoursUntilStockout = Math.max(0, (item.quantity / item.dailyUsageRate) * 24);
  const predictedStockoutDate = new Date(Date.now() + hoursUntilStockout * 60 * 60 * 1000);

  // 0h → 100, 72h → 0, linear falloff for the 24-72h predictive window.
  const runwayScore = clampScore(100 - (hoursUntilStockout / 72) * 100);
  const score = belowReorder ? Math.max(runwayScore, 65) : runwayScore;
  const level = riskLevelFromScore(score);

  const reason =
    level === "HIGH"
      ? `Stockout risk in the next ${Math.round(hoursUntilStockout)}h${belowReorder ? " — already below reorder level" : ""}.`
      : level === "MEDIUM"
        ? `${item.name} projected to run low within ${Math.round(hoursUntilStockout / 24)} days at current usage.`
        : `${item.name} stock levels are healthy (~${Math.round(hoursUntilStockout / 24)} days of runway).`;

  return { level, score, hoursUntilStockout, predictedStockoutDate, reason };
}

/** Supplier delay risk flagging: uses the stored delay-history score directly. */
export function assessSupplierDelayRisk(item: InventoryLike): RiskAssessment {
  const score = clampScore(item.supplierDelayRiskScore);
  const level = riskLevelFromScore(score);
  const reason =
    level === "HIGH"
      ? `Supplier for ${item.name} has a history of late deliveries — consider an alternate source.`
      : level === "MEDIUM"
        ? `Supplier for ${item.name} has shown occasional delays.`
        : `Supplier for ${item.name} is reliable.`;
  return { level, score, reason };
}

/** Expiry prediction: flags items expiring within the next 48 hours. */
export function assessExpiryRisk(item: InventoryLike): RiskAssessment | null {
  if (!item.expiryDate) return null;
  const expiry = new Date(item.expiryDate);
  const hoursToExpiry = (expiry.getTime() - Date.now()) / (1000 * 60 * 60);
  if (hoursToExpiry > 72) return null;

  const score = clampScore(100 - (hoursToExpiry / 48) * 100);
  const level = riskLevelFromScore(score);
  const reason =
    hoursToExpiry <= 0
      ? `${item.name} has expired — remove from stock immediately.`
      : `${item.name} expires in ${Math.round(hoursToExpiry)}h.`;
  return { level, score, reason };
}
