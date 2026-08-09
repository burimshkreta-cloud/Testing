export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";

export interface RiskAssessment {
  level: RiskLevel;
  score: number; // 0-100
  reason: string;
}

export function riskLevelFromScore(score: number): RiskLevel {
  if (score >= 70) return "HIGH";
  if (score >= 40) return "MEDIUM";
  return "LOW";
}

export function clampScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}
