import { Package, AlertTriangle, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession, getActiveRestaurant } from "@/lib/session";
import { predictStockoutRisk, assessSupplierDelayRisk, assessExpiryRisk } from "@/lib/ai";
import { SectionHeader } from "@/components/dashboard/section-header";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RiskBadge } from "@/components/dashboard/risk-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ restaurant?: string }> }) {
  const session = await requireSession();
  const { restaurant: requestedId } = await searchParams;
  const restaurant = await getActiveRestaurant(session, requestedId);

  const items = await prisma.inventoryItem.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: { name: "asc" },
  });

  const rows = items.map((item) => ({
    item,
    stockout: predictStockoutRisk(item),
    delay: assessSupplierDelayRisk(item),
    expiry: assessExpiryRisk(item),
  }));

  const highStockoutCount = rows.filter((r) => r.stockout.level === "HIGH").length;
  const highDelayCount = rows.filter((r) => r.delay.level === "HIGH").length;

  return (
    <div>
      <SectionHeader
        title="Inventory Intelligence"
        description="Stock levels, waste tracking, expiry prediction and AI-driven stockout/supplier risk."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard label="Tracked Items" value={items.length} icon={Package} />
        <KpiCard label="Stockout Risk (24–72h)" value={highStockoutCount} icon={AlertTriangle} tone={highStockoutCount > 0 ? "bad" : "good"} />
        <KpiCard label="Supplier Delay Risk" value={highDelayCount} icon={Truck} tone={highDelayCount > 0 ? "warn" : "good"} />
      </div>

      <Card className="mt-6">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Reorder Level</TableHead>
                <TableHead>Stockout Risk</TableHead>
                <TableHead>Predicted Stockout</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Supplier Risk</TableHead>
                <TableHead>Expiry</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ item, stockout, delay, expiry }) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-muted-foreground">{item.category}</TableCell>
                  <TableCell>
                    {item.quantity} {item.unit}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.reorderLevel} {item.unit}
                  </TableCell>
                  <TableCell>
                    <RiskBadge level={stockout.level} />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {stockout.predictedStockoutDate ? formatDate(stockout.predictedStockoutDate, { hour: "2-digit", minute: "2-digit" }) : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{item.supplierName ?? "—"}</TableCell>
                  <TableCell>
                    <RiskBadge level={delay.level} />
                  </TableCell>
                  <TableCell>
                    {expiry ? <RiskBadge level={expiry.level} /> : <span className="text-muted-foreground">—</span>}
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
