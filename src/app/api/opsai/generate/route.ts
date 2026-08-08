import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession, requireWriteAccess } from "@/lib/api-auth";
import { getOpsSnapshot } from "@/lib/ops-context";
import { generateDailySummary, generateShiftBriefing, generatePostShiftAnalysis, identifyBottlenecks } from "@/lib/ai";

const TITLES: Record<string, string> = {
  DAILY_SUMMARY: "Daily Operations Summary",
  SHIFT_BRIEFING: "Shift Briefing",
  POST_SHIFT_ANALYSIS: "Post-Shift Analysis",
  BOTTLENECK: "Bottleneck Detection",
};

export async function POST(req: NextRequest) {
  const { session, error } = await requireApiSession();
  if (error) return error;
  const writeError = requireWriteAccess(session);
  if (writeError) return writeError;

  const body = await req.json().catch(() => ({}));
  const type = body.type as string;
  const shiftId = body.shiftId as string | undefined;

  const restaurantId = session.user.restaurantId;
  const snapshot = await getOpsSnapshot(restaurantId);

  let content: string;
  if (type === "DAILY_SUMMARY") {
    content = generateDailySummary(snapshot);
  } else if (type === "SHIFT_BRIEFING" || type === "POST_SHIFT_ANALYSIS") {
    const shift = snapshot.shifts.find((s) => s.id === shiftId) ?? snapshot.shifts[0];
    if (!shift) return NextResponse.json({ error: "No shifts available" }, { status: 400 });
    content = type === "SHIFT_BRIEFING" ? generateShiftBriefing(snapshot, shift) : generatePostShiftAnalysis(snapshot, shift);
  } else if (type === "BOTTLENECK") {
    const bottlenecks = identifyBottlenecks(snapshot);
    content = bottlenecks.length > 0 ? bottlenecks.join(" ") : "No bottlenecks detected across current operations.";
  } else {
    return NextResponse.json({ error: "Unknown insight type" }, { status: 400 });
  }

  const insight = await prisma.opsAiInsight.create({
    data: {
      type: type as never,
      title: TITLES[type] ?? "OpsAI Insight",
      content,
      shiftId: type === "SHIFT_BRIEFING" || type === "POST_SHIFT_ANALYSIS" ? (shiftId ?? snapshot.shifts[0]?.id) : null,
      restaurantId,
    },
  });

  return NextResponse.json(insight);
}
