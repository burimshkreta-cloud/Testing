import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiSession, requireWriteAccess } from "@/lib/api-auth";

const VALID_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];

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

  const ticket = await prisma.maintenanceTicket.findFirst({ where: { id, restaurantId: session.user.restaurantId } });
  if (!ticket) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });

  const updated = await prisma.maintenanceTicket.update({
    where: { id },
    data: {
      status: body.status,
      resolvedAt: body.status === "RESOLVED" || body.status === "CLOSED" ? new Date() : null,
    },
  });

  return NextResponse.json(updated);
}
