"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function RestaurantSwitcher({
  restaurants,
  activeId,
}: {
  restaurants: { id: string; name: string }[];
  activeId: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function onChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("restaurant", value);
    router.push(`${pathname}?${params.toString()}`);
  }

  if (restaurants.length <= 1) return null;

  return (
    <Select value={activeId} onValueChange={onChange}>
      <SelectTrigger className="w-56">
        <SelectValue placeholder="Select restaurant" />
      </SelectTrigger>
      <SelectContent>
        {restaurants.map((r) => (
          <SelectItem key={r.id} value={r.id}>
            {r.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
