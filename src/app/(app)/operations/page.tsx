import { Server, Activity, ListChecks } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, getActiveRestaurant } from "@/lib/session";
import { computeSystemHealthScore, detectInefficiencyPatterns } from "@/lib/ai";
import { SectionHeader } from "@/components/dashboard/section-header";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { StatusSelect } from "@/components/dashboard/status-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

const DEVICE_TONE: Record<string, "success" | "warning" | "destructive"> = {
  ONLINE: "success",
  DEGRADED: "warning",
  OFFLINE: "destructive",
};

export default async function OperationsPage({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const session = await requireSession();
  const { restaurant: requestedId } = await searchParams;
  const restaurant = await getActiveRestaurant(session, requestedId);

  const [devices, tasks] = await Promise.all([
    prisma.device.findMany({ where: { restaurantId: restaurant.id }, orderBy: { name: "asc" } }),
    prisma.task.findMany({ where: { restaurantId: restaurant.id, module: "OPERATIONS" }, orderBy: { dueDate: "asc" } }),
  ]);

  const healthScore = computeSystemHealthScore(devices);
  const overdueOps = tasks.filter((t) => t.status === "OVERDUE").length;
  const patterns = detectInefficiencyPatterns(devices, overdueOps);

  return (
    <div>
      <SectionHeader
        title="Digital Operations System"
        description="POS + kiosk status monitoring, system health, and the digital task calendar."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="System Health" value={healthScore} suffix="/100" icon={Activity} tone={healthScore >= 80 ? "good" : "warn"} />
        <KpiCard label="Devices Online" value={devices.filter((d) => d.status === "ONLINE").length} suffix={`/ ${devices.length}`} icon={Server} />
        <KpiCard label="Operations Tasks" value={tasks.length} icon={ListChecks} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold text-foreground">Device Health</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {devices.map((d) => (
              <div key={d.id} className="flex items-center justify-between border-b pb-3 last:border-0 last:pb-0">
                <div>
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-muted-foreground">{d.type.replace("_", " ")} · updated {formatDateTime(d.lastPingAt)}</p>
                </div>
                <Badge variant={DEVICE_TONE[d.status]}>{d.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold text-foreground">AI: System Inefficiency Patterns</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {patterns.map((p, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  {p}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground">Digital Task Calendar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {tasks.length === 0 && <p className="text-sm text-muted-foreground">No operations tasks scheduled.</p>}
          {tasks.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 last:border-0 last:pb-0">
              <div>
                <p className="text-sm font-medium">{t.title}</p>
                <p className="text-xs text-muted-foreground">
                  {t.priority} priority · due {t.dueDate ? formatDateTime(t.dueDate) : "—"}
                </p>
                {t.aiSuggestion && <p className="mt-1 text-xs text-primary">AI: {t.aiSuggestion}</p>}
              </div>
              <StatusSelect endpoint="/api/tasks" id={t.id} value={t.status} options={["PENDING", "IN_PROGRESS", "COMPLETED", "OVERDUE"]} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
