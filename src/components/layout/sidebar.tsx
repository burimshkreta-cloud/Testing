"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Server,
  ShieldCheck,
  Users,
  Wrench,
  CalendarClock,
  Bell,
  Sparkles,
  ChefHat,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inventory", label: "Inventory Intelligence", icon: Package },
  { href: "/operations", label: "Digital Operations", icon: Server },
  { href: "/hygiene", label: "Hygiene & Compliance", icon: ShieldCheck },
  { href: "/staffing", label: "Staffing Analytics", icon: Users },
  { href: "/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/shifts", label: "Shift Intelligence", icon: CalendarClock },
  { href: "/alerts", label: "Alerts Center", icon: Bell },
  { href: "/opsai", label: "OpsAI Assistant", icon: Sparkles },
];

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r bg-card transition-transform lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b px-4">
          <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
            <ChefHat className="size-5 text-primary" />
            <span>ROIS</span>
          </Link>
          <button className="lg:hidden" onClick={onClose} aria-label="Close sidebar">
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname?.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-3 text-xs text-muted-foreground">
          Restaurant Operations Intelligence System
        </div>
      </aside>
    </>
  );
}
