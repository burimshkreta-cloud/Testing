import { clampScore } from "./types";

export interface DeviceLike {
  name: string;
  type: string;
  status: "ONLINE" | "DEGRADED" | "OFFLINE";
}

const STATUS_WEIGHT: Record<DeviceLike["status"], number> = {
  ONLINE: 100,
  DEGRADED: 50,
  OFFLINE: 0,
};

/** System health dashboard score: average device availability, 0-100. */
export function computeSystemHealthScore(devices: DeviceLike[]): number {
  if (devices.length === 0) return 100;
  const total = devices.reduce((sum, d) => sum + STATUS_WEIGHT[d.status], 0);
  return clampScore(total / devices.length);
}

/** AI detection: "system inefficiency patterns" — surfaces devices and workflow issues worth attention. */
export function detectInefficiencyPatterns(devices: DeviceLike[], overdueTaskCount: number): string[] {
  const findings: string[] = [];

  const offline = devices.filter((d) => d.status === "OFFLINE");
  if (offline.length > 0) {
    findings.push(
      `${offline.length} device${offline.length === 1 ? "" : "s"} offline: ${offline.map((d) => d.name).join(", ")}.`
    );
  }

  const degraded = devices.filter((d) => d.status === "DEGRADED");
  if (degraded.length >= 2) {
    findings.push(`${degraded.length} devices reporting degraded performance — possible network or POS bottleneck.`);
  }

  if (overdueTaskCount >= 3) {
    findings.push(`${overdueTaskCount} operational tasks overdue — task completion workflow may be bottlenecked.`);
  }

  if (findings.length === 0) {
    findings.push("No system inefficiency patterns detected — operations running smoothly.");
  }

  return findings;
}
