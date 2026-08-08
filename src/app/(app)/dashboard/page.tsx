import Link from "next/link";
import { DollarSign, Users2, Trash2, Timer, ShieldCheck, Sparkles, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, getActiveRestaurant, listAllRestaurants } from "@/lib/session";
import { getOpsSnapshot } from "@/lib/ops-context";
import {
  computeAuditReadinessScore,
  computeSystemHealthScore,
  predictStockoutRisk,
  assessFailureRisk,
  generateDailySummary,
  identifyBottlenecks,
} from "@/lib/ai";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { SectionHeader } from "@/components/dashboard/section-header";
import { RestaurantSwitcher } from "@/components/dashboard/restaurant-switcher";
import { SeverityBadge } from "@/components/dashboard/risk-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

function latestByType<T extends { metricType: string; timestamp: Date }>(rows: T[], type: string) {
  return rows.filter((r) => r.metricType === type).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())[0];
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const session = await requireSession();
  const { restaurant: requestedId } = await searchParams;
  const restaurant = await getActiveRestaurant(session, requestedId);
  const restaurants = session.user.role === "AREA_MANAGER" ? await listAllRestaurants() : [];

  const [snapshot, alerts, analytics, insight, tasks] = await Promise.all([
    getOpsSnapshot(restaurant.id),
    prisma.alert.findMany({ where: { restaurantId: restaurant.id, resolved: false }, orderBy: { createdAt: "desc" }, take: 6 }),
    prisma.analytics.findMany({ where: { restaurantId: restaurant.id } }),
    prisma.opsAiInsight.findFirst({ where: { restaurantId: restaurant.id, type: "DAILY_SUMMARY" }, orderBy: { createdAt: "desc" } }),
    prisma.task.findMany({ where: { restaurantId: restaurant.id } }),
  ]);
  const { inventoryItems, maintenanceTickets: tickets, devices, tempLogs, complianceTasks } = snapshot;

  const healthScore = computeSystemHealthScore(devices);
  const hygieneScore = computeAuditReadinessScore(tempLogs, complianceTasks);
  const salesEfficiency = latestByType(analytics, "SALES_EFFICIENCY")?.value ?? 0;
  const laborEfficiency = latestByType(analytics, "LABOR_EFFICIENCY")?.value ?? 0;
  const wastePercent = latestByType(analytics, "WASTE_PERCENT")?.value ?? 0;
  const delayIndex = latestByType(analytics, "CUSTOMER_DELAY_INDEX")?.value ?? 0;

  const highRiskInventory = inventoryItems.filter((i) => predictStockoutRisk(i).level === "HIGH").length;
  const highRiskEquipment = tickets.filter((t) => assessFailureRisk(t, t.equipmentTicketCount).level === "HIGH").length;
  const overdueTasks = tasks.filter((t) => t.status === "OVERDUE").length;

  const bottlenecks = identifyBottlenecks(snapshot).slice(0, 4);
  const dailySummary = insight?.content ?? generateDailySummary(snapshot);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SectionHeader
          title={`Intelligence Dashboard — ${restaurant.name}`}
          description="Live KPIs, risk indicators and AI-generated insights across every operational pillar."
        />
        {restaurants.length > 1 && <RestaurantSwitcher restaurants={restaurants} activeId={restaurant.id} />}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Sales Efficiency" value={Math.round(salesEfficiency)} suffix="/100" icon={DollarSign} tone={salesEfficiency >= 70 ? "good" : "warn"} />
        <KpiCard label="Labor Efficiency" value={Math.round(laborEfficiency)} suffix="/100" icon={Users2} tone={laborEfficiency >= 70 ? "good" : "warn"} />
        <KpiCard label="Waste %" value={wastePercent.toFixed(1)} suffix="%" icon={Trash2} tone={wastePercent <= 5 ? "good" : "bad"} />
        <KpiCard label="Customer Delay Index" value={Math.round(delayIndex)} icon={Timer} tone={delayIndex <= 25 ? "good" : "warn"} />
        <KpiCard label="Hygiene Score" value={hygieneScore} suffix="/100" icon={ShieldCheck} tone={hygieneScore >= 80 ? "good" : hygieneScore >= 60 ? "warn" : "bad"} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="System Health" value={healthScore} suffix="/100" tone={healthScore >= 80 ? "good" : "warn"} />
        <KpiCard label="High-Risk Inventory Items" value={highRiskInventory} tone={highRiskInventory > 0 ? "bad" : "good"} />
        <KpiCard label="High-Risk Equipment" value={highRiskEquipment} tone={highRiskEquipment > 0 ? "bad" : "good"} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Sparkles className="size-4 text-primary" /> OpsAI Insights
            </CardTitle>
            <Link href="/opsai" className="flex items-center gap-1 text-xs text-primary hover:underline">
              Open OpsAI <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm leading-relaxed text-muted-foreground">{dailySummary}</p>
            {bottlenecks.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Bottlenecks detected</p>
                <ul className="space-y-1.5">
                  {bottlenecks.map((b, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base font-semibold text-foreground">Active Alerts</CardTitle>
            <Link href="/alerts" className="flex items-center gap-1 text-xs text-primary hover:underline">
              View all <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {alerts.length === 0 && <p className="text-sm text-muted-foreground">No active alerts.</p>}
            {alerts.map((a) => (
              <div key={a.id} className="flex items-start justify-between gap-2 border-b pb-3 last:border-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.message}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.module} · {formatDateTime(a.createdAt)}
                  </p>
                </div>
                <SeverityBadge severity={a.severity} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {overdueTasks > 0 && (
        <div className="mt-4">
          <Badge variant="destructive">{overdueTasks} overdue task{overdueTasks === 1 ? "" : "s"} need attention</Badge>
        </div>
      )}
    </div>
  );
}
