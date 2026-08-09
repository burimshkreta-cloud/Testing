import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession, requireWriteAccess } from "@/lib/api-auth";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { session, error } = await requireApiSession();
  if (error) return error;
  const writeError = requireWriteAccess(session);
  if (writeError) return writeError;

  const { id } = await params;
  const alert = await prisma.alert.findFirst({ where: { id, restaurantId: session.user.restaurantId } });
  if (!alert) return NextResponse.json({ error: "Alert not found" }, { status: 404 });

  const updated = await prisma.alert.update({
    where: { id },
    data: { resolved: true, resolvedAt: new Date() },
  });

  return NextResponse.json(updated);
}
