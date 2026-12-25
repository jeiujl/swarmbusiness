"use client";

import { ArrowDownUp } from "lucide-react";
import { cn, IconButton, Select } from "@/components/ui";
import { COLUMNS } from "./columns";
import { useLeaderboardStore } from "./leaderboard-store";

/** Takes the place of the column headings, which a list does not have. */
export function SortControl({ className }: { className?: string }) {
  const sort = useLeaderboardStore((state) => state.sort);
  const sortBy = useLeaderboardStore((state) => state.sortBy);
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Select
        label="Sort by"
        hideLabel
        value={sort.key}
        onChange={(event) => {
          const column = COLUMNS.find(({ key }) => key === event.target.value);
          if (column) sortBy(column.key);
        }}
        className="w-0 grow md:w-46"
      >
        {COLUMNS.map(({ key, heading }) => (
          <option key={key} value={key}>
            By {heading.toLowerCase()}
          </option>
        ))}
      </Select>
      <IconButton label="Reverse the order" onClick={() => sortBy(sort.key)}>
        <ArrowDownUp size={15} aria-hidden="true" />
      </IconButton>
    </div>
  );
}
