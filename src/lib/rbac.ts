import type { Role } from "@prisma/client";

/** Manager: full access. Shift Leader: assigned-shift scope. Area Manager: read-only, cross-restaurant. */
export const ROLE_LABELS: Record<Role, string> = {
  MANAGER: "Restaurant Manager",
  SHIFT_LEADER: "Shift Leader",
  AREA_MANAGER: "Area Manager",
};

export function canEdit(role: Role): boolean {
  return role === "MANAGER" || role === "SHIFT_LEADER";
}

export function canApprove(role: Role): boolean {
  return role === "MANAGER";
}

export function isReadOnly(role: Role): boolean {
  return role === "AREA_MANAGER";
}
