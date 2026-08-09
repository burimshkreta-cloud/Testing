import { Wrench, AlertOctagon, Timer } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, getActiveRestaurant } from "@/lib/session";
import { assessFailureRisk, suggestPreventiveMaintenance } from "@/lib/ai";
import { SectionHeader } from "@/components/dashboard/section-header";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { StatusSelect } from "@/components/dashboard/status-select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const PRIORITY_TONE: Record<string, "secondary" | "warning" | "destructive"> = {
  LOW: "secondary",
  MEDIUM: "secondary",
  HIGH: "warning",
  CRITICAL: "destructive",
};

export default async function MaintenancePage({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const session = await requireSession();
  const { restaurant: requestedId } = await searchParams;
  const restaurant = await getActiveRestaurant(session, requestedId);

  const tickets = await prisma.maintenanceTicket.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: { createdAt: "desc" },
  });

  const counts = tickets.reduce<Record<string, number>>((acc, t) => {
    acc[t.equipmentName] = (acc[t.equipmentName] ?? 0) + 1;
    return acc;
  }, {});

  const rows = tickets.map((t) => ({ ticket: t, risk: assessFailureRisk(t, counts[t.equipmentName] ?? 1) }));
  const highRisk = rows.filter((r) => r.risk.level === "HIGH").length;
  const openCount = tickets.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS").length;
  const totalDowntime = tickets.reduce((s, t) => s + t.downtimeMinutes, 0);

  return (
    <div>
      <SectionHeader
        title="Maintenance & Predictive Repairs"
        description="Equipment issue logging, ticket priority, downtime tracking and machine failure risk prediction."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Open Tickets" value={openCount} icon={Wrench} />
        <KpiCard label="High Failure Risk" value={highRisk} icon={AlertOctagon} tone={highRisk > 0 ? "bad" : "good"} />
        <KpiCard label="Total Downtime" value={totalDowntime} suffix="min" icon={Timer} tone={totalDowntime > 120 ? "warn" : "good"} />
      </div>

      <Card className="mt-6">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Equipment</TableHead>
                <TableHead>Issue</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Failure Risk</TableHead>
                <TableHead>Downtime</TableHead>
                <TableHead>AI Suggestion</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ ticket, risk }) => (
                <TableRow key={ticket.id}>
                  <TableCell className="font-medium">{ticket.equipmentName}</TableCell>
                  <TableCell className="max-w-56 truncate text-muted-foreground" title={ticket.issue}>
                    {ticket.issue}
                  </TableCell>
                  <TableCell>
                    <Badge variant={PRIORITY_TONE[ticket.priority]}>{ticket.priority}</Badge>
                  </TableCell>
                  <TableCell>
                    <StatusSelect endpoint="/api/maintenance" id={ticket.id} value={ticket.status} options={["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]} />
                  </TableCell>
                  <TableCell>
                    <RiskBadge level={risk.level} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">{ticket.downtimeMinutes}m</TableCell>
                  <TableCell className="w-64 max-w-64 whitespace-normal text-xs text-primary">
                    {suggestPreventiveMaintenance(ticket.equipmentName, risk.level)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
