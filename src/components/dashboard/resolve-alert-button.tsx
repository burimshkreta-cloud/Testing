"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ResolveAlertButton({ alertId }: { alertId: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function resolve() {
    setLoading(true);
    await fetch(`/api/alerts/${alertId}`, { method: "PATCH" });
    setLoading(false);
    router.refresh();
  }

  return (
    <Button size="sm" variant="outline" onClick={resolve} disabled={loading}>
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
      Resolve
    </Button>
  );
}
