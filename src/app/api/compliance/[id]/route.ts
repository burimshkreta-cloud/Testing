import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession, requireWriteAccess } from "@/lib/api-auth";

const VALID_STATUSES = ["PENDING", "IN_PROGRESS", "COMPLETED", "OVERDUE"];

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireApiSession();
  if (error) return error;
  const writeError = requireWriteAccess(session);
  if (writeError) return writeError;

  const { id } = await params;
  const body = await req.json();
  if (!VALID_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const task = await prisma.complianceTask.findFirst({ where: { id, restaurantId: session.user.restaurantId } });
  if (!task) return NextResponse.json({ error: "Compliance task not found" }, { status: 404 });

  const updated = await prisma.complianceTask.update({
    where: { id },
    data: {
      status: body.status,
      completedAt: body.status === "COMPLETED" ? new Date() : null,
    },
  });

  return NextResponse.json(updated);
}
