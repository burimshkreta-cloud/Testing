import { prisma } from "@/lib/prisma";
import type { OpsAiContext } from "@/lib/ai";

/** Gathers the full operational snapshot for a restaurant, shared by dashboard, alert engine and OpsAI. */
export async function getOpsSnapshot(restaurantId: string): Promise<OpsAiContext> {
  const restaurant = await prisma.restaurant.findUniqueOrThrow({ where: { id: restaurantId } });

  const [inventoryItems, tickets, shifts, tasks, devices, tempLogs, complianceTasks] = await Promise.all([
    prisma.inventoryItem.findMany({ where: { restaurantId } }),
    prisma.maintenanceTicket.findMany({ where: { restaurantId } }),
    prisma.shift.findMany({ where: { restaurantId }, orderBy: { startTime: "asc" } }),
    prisma.task.findMany({ where: { restaurantId } }),
    prisma.device.findMany({ where: { restaurantId } }),
    prisma.temperatureLog.findMany({ where: { restaurantId }, orderBy: { recordedAt: "desc" }, take: 100 }),
    prisma.complianceTask.findMany({ where: { restaurantId } }),
  ]);

  const ticketCounts = tickets.reduce<Record<string, number>>((acc, t) => {
    acc[t.equipmentName] = (acc[t.equipmentName] ?? 0) + 1;
    return acc;
  }, {});

  return {
    restaurantName: restaurant.name,
    inventoryItems,
    maintenanceTickets: tickets.map((t) => ({ ...t, equipmentTicketCount: ticketCounts[t.equipmentName] ?? 1 })),
    shifts,
    overdueTasks: tasks.filter((t) => t.dueDate).map((t) => ({ title: t.title, dueDate: t.dueDate!, module: t.module })),
    devices,
    tempLogs,
    complianceTasks,
  };
}
