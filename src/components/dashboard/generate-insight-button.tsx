"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function GenerateInsightButton({
  type,
  shiftId,
  label = "Generate",
}: {
  type: "DAILY_SUMMARY" | "SHIFT_BRIEFING" | "POST_SHIFT_ANALYSIS" | "BOTTLENECK";
  shiftId?: string;
  label?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function generate() {
    setLoading(true);
    await fetch("/api/opsai/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, shiftId }),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <Button size="sm" onClick={generate} disabled={loading}>
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
      {label}
    </Button>
  );
}
