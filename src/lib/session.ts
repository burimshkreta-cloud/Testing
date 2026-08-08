import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function requireSession() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session;
}

/**
 * Resolves which restaurant's data to display. Manager/Shift Leader are locked
 * to their own restaurant. Area Manager is read-only but may switch between
 * restaurants via ?restaurant=<id> for cross-restaurant analytics.
 */
export async function getActiveRestaurant(session: Awaited<ReturnType<typeof requireSession>>, requestedId?: string) {
  if (session.user.role !== "AREA_MANAGER") {
    return prisma.restaurant.findUniqueOrThrow({ where: { id: session.user.restaurantId } });
  }
  if (requestedId) {
    const found = await prisma.restaurant.findUnique({ where: { id: requestedId } });
    if (found) return found;
  }
  return prisma.restaurant.findUniqueOrThrow({ where: { id: session.user.restaurantId } });
}

export async function listAllRestaurants() {
  return prisma.restaurant.findMany({ orderBy: { name: "asc" } });
}
