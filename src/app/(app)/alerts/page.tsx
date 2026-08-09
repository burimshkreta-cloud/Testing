import { Bell, BellOff, Sparkles } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, getActiveRestaurant } from "@/lib/session";
import { SectionHeader } from "@/components/dashboard/section-header";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { SeverityBadge } from "@/components/dashboard/risk-badge";
import { ResolveAlertButton } from "@/components/dashboard/resolve-alert-button";
import { RefreshAlertsButton } from "@/components/dashboard/refresh-alerts-button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { isReadOnly } from "@/lib/rbac";

export default async function AlertsPage({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const session = await requireSession();
  const { restaurant: requestedId } = await searchParams;
  const restaurant = await getActiveRestaurant(session, requestedId);
  const canWrite = !isReadOnly(session.user.role);

  const alerts = await prisma.alert.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: [{ resolved: "asc" }, { createdAt: "desc" }],
  });

  const active = alerts.filter((a) => !a.resolved);
  const critical = active.filter((a) => a.severity === "CRITICAL").length;
  const aiGenerated = active.filter((a) => a.aiGenerated).length;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SectionHeader title="Alerts Center" description="Predictive alerts from inventory, staffing, maintenance, hygiene and operations." />
        {canWrite && <RefreshAlertsButton />}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Active Alerts" value={active.length} icon={Bell} tone={active.length > 0 ? "warn" : "good"} />
        <KpiCard label="Critical" value={critical} tone={critical > 0 ? "bad" : "good"} />
        <KpiCard label="AI-Generated" value={aiGenerated} icon={Sparkles} />
      </div>

      <div className="mt-6 space-y-3">
        {alerts.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
              <BellOff className="size-6" />
              No alerts recorded yet.
            </CardContent>
          </Card>
        )}
        {alerts.map((a) => (
          <Card key={a.id} className={a.resolved ? "opacity-60" : ""}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={a.severity} />
                  <Badge variant="outline">{a.module}</Badge>
                  {a.aiGenerated && <Badge variant="info">AI-generated</Badge>}
                  {a.resolved && <Badge variant="success">Resolved</Badge>}
                </div>
                <p className="text-sm">{a.message}</p>
                <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(a.createdAt)}</p>
              </div>
              {!a.resolved && canWrite && <ResolveAlertButton alertId={a.id} />}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
