import { Badge } from "@/components/ui/badge";
import type { RiskLevel } from "@/lib/ai";

const RISK_VARIANT = {
  LOW: "success",
  MEDIUM: "warning",
  HIGH: "destructive",
} as const;

export function RiskBadge({ level }: { level: RiskLevel }) {
  return <Badge variant={RISK_VARIANT[level]}>{level} RISK</Badge>;
}

const SEVERITY_VARIANT = {
  LOW: "secondary",
  MEDIUM: "warning",
  HIGH: "destructive",
  CRITICAL: "destructive",
} as const;

export function SeverityBadge({ severity }: { severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" }) {
  return <Badge variant={SEVERITY_VARIANT[severity]}>{severity}</Badge>;
}
