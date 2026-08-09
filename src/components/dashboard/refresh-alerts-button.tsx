"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RefreshCcw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshAlertsButton() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function refresh() {
    setLoading(true);
    await fetch("/api/alerts/refresh", { method: "POST" });
    setLoading(false);
    router.refresh();
  }

  return (
    <Button size="sm" variant="outline" onClick={refresh} disabled={loading}>
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCcw className="size-3.5" />}
      Rescan risks
    </Button>
  );
}
