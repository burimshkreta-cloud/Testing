import { CalendarClock, Users, Activity } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, getActiveRestaurant } from "@/lib/session";
import { assessUnderstaffedRisk } from "@/lib/ai";
import { SectionHeader } from "@/components/dashboard/section-header";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { GenerateInsightButton } from "@/components/dashboard/generate-insight-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { formatDateTime } from "@/lib/utils";

const BUSY_TONE: Record<string, "secondary" | "info" | "warning" | "destructive"> = {
  QUIET: "secondary",
  NORMAL: "info",
  BUSY: "warning",
  PEAK: "destructive",
};

export default async function ShiftsPage({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const session = await requireSession();
  const { restaurant: requestedId } = await searchParams;
  const restaurant = await getActiveRestaurant(session, requestedId);

  const shifts = await prisma.shift.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: { startTime: "asc" },
    include: {
      shiftLeader: true,
      assignments: { include: { user: true } },
    },
  });

  return (
    <div>
      <SectionHeader
        title="Shift Intelligence View"
        description="Predicted busy hours, recommended staffing, critical risk points and live performance per shift."
      />

      <div className="space-y-4">
        {shifts.map((shift) => {
          const risk = assessUnderstaffedRisk(shift);
          const coverage = shift.recommendedStaffCount > 0 ? Math.round((shift.actualStaffCount / shift.recommendedStaffCount) * 100) : 100;
          return (
            <Card key={shift.id}>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base font-semibold text-foreground">
                    <CalendarClock className="size-4 text-primary" />
                    {formatDateTime(shift.startTime)} – {formatDateTime(shift.endTime)}
                  </CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">Led by {shift.shiftLeader?.name ?? "Unassigned"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={BUSY_TONE[shift.predictedBusyLevel]}>{shift.predictedBusyLevel} demand</Badge>
                  <RiskBadge level={risk.level} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="flex items-center gap-2">
                    <Users className="size-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">
                        {shift.actualStaffCount} / {shift.recommendedStaffCount} staff
                      </p>
                      <p className="text-xs text-muted-foreground">recommended headcount</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Activity className="size-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{coverage}% coverage</p>
                      <p className="text-xs text-muted-foreground">live staffing ratio</p>
                    </div>
                  </div>
                  <div>
                    <GenerateInsightButton type="SHIFT_BRIEFING" shiftId={shift.id} label="Generate briefing" />
                  </div>
                </div>

                {risk.level !== "LOW" && (
                  <p className="mt-3 rounded-md bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
                    Critical risk point: {risk.reason}
                  </p>
                )}

                {shift.assignments.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {shift.assignments.map((a) => (
                      <div key={a.id} className="flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs">
                        <Avatar className="size-5">
                          <AvatarFallback className="text-[10px]">
                            {a.user.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                          </AvatarFallback>
                        </Avatar>
                        {a.user.name} · {a.station ?? "Unassigned"}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
