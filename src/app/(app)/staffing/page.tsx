import { Users, TrendingUp, GraduationCap } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, getActiveRestaurant } from "@/lib/session";
import { computeReliabilityScore, computeOverallPerformance, assessUnderstaffedRisk } from "@/lib/ai";
import { SectionHeader } from "@/components/dashboard/section-header";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";

export default async function StaffingPage({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const session = await requireSession();
  const { restaurant: requestedId } = await searchParams;
  const restaurant = await getActiveRestaurant(session, requestedId);

  const [users, attendance, training, metrics, shifts] = await Promise.all([
    prisma.user.findMany({ where: { restaurantId: restaurant.id }, orderBy: { name: "asc" } }),
    prisma.attendance.findMany({ where: { restaurantId: restaurant.id } }),
    prisma.trainingProgress.findMany({ where: { restaurantId: restaurant.id } }),
    prisma.performanceMetric.findMany({ where: { restaurantId: restaurant.id } }),
    prisma.shift.findMany({ where: { restaurantId: restaurant.id }, orderBy: { startTime: "asc" } }),
  ]);

  const staffRows = users.map((u) => {
    const userAttendance = attendance.filter((a) => a.userId === u.id);
    const userTraining = training.filter((t) => t.userId === u.id);
    const metric = metrics.find((m) => m.userId === u.id);
    const reliability = metric?.reliabilityScore ?? computeReliabilityScore(userAttendance);
    const overall = metric ? computeOverallPerformance(metric) : u.performanceScore;
    const avgTraining = userTraining.length
      ? Math.round(userTraining.reduce((s, t) => s + t.progressPercent, 0) / userTraining.length)
      : 0;
    const lateCount = userAttendance.filter((a) => a.status === "LATE").length;
    const absentCount = userAttendance.filter((a) => a.status === "ABSENT").length;
    return { user: u, metric, reliability, overall, avgTraining, lateCount, absentCount };
  });

  const shiftRisks = shifts.map((s) => ({ shift: s, risk: assessUnderstaffedRisk(s) }));
  const understaffedCount = shiftRisks.filter((r) => r.risk.level !== "LOW").length;

  return (
    <div>
      <SectionHeader
        title="Staffing & Performance Analytics"
        description="Shift scheduling, employee performance scoring, absence tracking and understaffing risk."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Active Staff" value={users.length} icon={Users} />
        <KpiCard label="Avg. Performance" value={Math.round(staffRows.reduce((s, r) => s + r.overall, 0) / (staffRows.length || 1))} suffix="/100" icon={TrendingUp} />
        <KpiCard label="Understaffed Shifts" value={understaffedCount} icon={GraduationCap} tone={understaffedCount > 0 ? "bad" : "good"} />
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground">Employee Performance</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Speed</TableHead>
                <TableHead>Reliability</TableHead>
                <TableHead>Teamwork</TableHead>
                <TableHead>Overall</TableHead>
                <TableHead>Attendance</TableHead>
                <TableHead>Training</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staffRows.map((r) => (
                <TableRow key={r.user.id}>
                  <TableCell className="font-medium">{r.user.name}</TableCell>
                  <TableCell className="text-muted-foreground">{r.user.role.replace("_", " ")}</TableCell>
                  <TableCell>{r.metric?.speedEfficiency ?? "—"}</TableCell>
                  <TableCell>{r.reliability}</TableCell>
                  <TableCell>{r.metric?.teamworkScore ?? "—"}</TableCell>
                  <TableCell className="font-medium">{r.overall}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.lateCount} late · {r.absentCount} absent
                  </TableCell>
                  <TableCell className="w-32">
                    <div className="flex items-center gap-2">
                      <Progress value={r.avgTraining} className="h-1.5 w-16" />
                      <span className="text-xs text-muted-foreground">{r.avgTraining}%</span>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground">Shift Staffing Risk</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {shiftRisks.map(({ shift, risk }) => (
            <div key={shift.id} className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 last:border-0 last:pb-0">
              <div>
                <p className="text-sm font-medium">
                  {formatDateTime(shift.startTime)} – {formatDateTime(shift.endTime)}
                </p>
                <p className="text-xs text-muted-foreground">{risk.reason}</p>
              </div>
              <RiskBadge level={risk.level} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
