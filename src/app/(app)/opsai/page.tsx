import { Sparkles, Bot } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, getActiveRestaurant } from "@/lib/session";
import { getOpsSnapshot } from "@/lib/ops-context";
import { identifyBottlenecks, suggestStaffingChanges, suggestInventoryAdjustments } from "@/lib/ai";
import { SectionHeader } from "@/components/dashboard/section-header";
import { GenerateInsightButton } from "@/components/dashboard/generate-insight-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { isReadOnly } from "@/lib/rbac";

const TYPE_LABEL: Record<string, string> = {
  DAILY_SUMMARY: "Daily Summary",
  SHIFT_BRIEFING: "Shift Briefing",
  POST_SHIFT_ANALYSIS: "Post-Shift Analysis",
  BOTTLENECK: "Bottleneck Detection",
  STAFFING_SUGGESTION: "Staffing Suggestion",
  INVENTORY_SUGGESTION: "Inventory Suggestion",
};

export default async function OpsAiPage({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const session = await requireSession();
  const { restaurant: requestedId } = await searchParams;
  const restaurant = await getActiveRestaurant(session, requestedId);
  const canWrite = !isReadOnly(session.user.role);

  const [snapshot, insights, nextShift] = await Promise.all([
    getOpsSnapshot(restaurant.id),
    prisma.opsAiInsight.findMany({ where: { restaurantId: restaurant.id }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.shift.findFirst({ where: { restaurantId: restaurant.id }, orderBy: { startTime: "asc" } }),
  ]);

  const bottlenecks = identifyBottlenecks(snapshot);
  const staffingSuggestions = suggestStaffingChanges(snapshot);
  const inventorySuggestions = suggestInventoryAdjustments(snapshot);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <SectionHeader
          title="OpsAI — Internal Operations Assistant"
          description="Daily summaries, shift briefings, post-shift analysis and plain-language risk callouts."
        />
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <GenerateInsightButton type="DAILY_SUMMARY" label="Daily summary" />
            <GenerateInsightButton type="SHIFT_BRIEFING" shiftId={nextShift?.id} label="Shift briefing" />
            <GenerateInsightButton type="POST_SHIFT_ANALYSIS" shiftId={nextShift?.id} label="Post-shift analysis" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Bot className="size-4 text-primary" /> Bottlenecks
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {bottlenecks.length === 0 && <li className="text-muted-foreground">No bottlenecks identified.</li>}
              {bottlenecks.map((b, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500" />
                  {b}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold text-foreground">Staffing Suggestions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {staffingSuggestions.length === 0 && <li className="text-muted-foreground">No staffing changes suggested.</li>}
              {staffingSuggestions.map((s, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-blue-500" />
                  {s}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold text-foreground">Inventory Suggestions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {inventorySuggestions.length === 0 && <li className="text-muted-foreground">No inventory adjustments suggested.</li>}
              {inventorySuggestions.map((s, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500" />
                  {s}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base font-semibold text-foreground">Insight History</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {insights.length === 0 && <p className="text-sm text-muted-foreground">No insights generated yet.</p>}
          {insights.map((insight) => (
            <div key={insight.id} className="border-b pb-4 last:border-0 last:pb-0">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <Badge variant="info">
                  <Sparkles className="size-3" /> {TYPE_LABEL[insight.type] ?? insight.type}
                </Badge>
                <span className="text-xs text-muted-foreground">{formatDateTime(insight.createdAt)}</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{insight.content}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
