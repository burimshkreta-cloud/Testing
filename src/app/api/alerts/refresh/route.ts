import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession, requireWriteAccess } from "@/lib/api-auth";
import { generateAlertCandidates } from "@/lib/ai";
import { getOpsSnapshot } from "@/lib/ops-context";

export async function POST() {
  const { session, error } = await requireApiSession();
  if (error) return error;
  const writeError = requireWriteAccess(session);
  if (writeError) return writeError;

  const restaurantId = session.user.restaurantId;
  const snapshot = await getOpsSnapshot(restaurantId);
  const candidates = generateAlertCandidates(snapshot);

  const existing = await prisma.alert.findMany({ where: { restaurantId, resolved: false, aiGenerated: true } });
  const existingMessages = new Set(existing.map((a) => a.message));
  const fresh = candidates.filter((c) => !existingMessages.has(c.message));

  if (fresh.length > 0) {
    await prisma.alert.createMany({
      data: fresh.map((c) => ({
        type: c.type as never,
        severity: c.severity as never,
        message: c.message,
        module: c.module as never,
        aiGenerated: true,
        restaurantId,
      })),
    });
  }

  return NextResponse.json({ created: fresh.length, total: candidates.length });
}
