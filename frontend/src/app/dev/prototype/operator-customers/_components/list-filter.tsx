import { useMemo, useState } from "react";

import { SearchInput } from "@/components/console/search-input";
import { Segmented } from "@/components/console/segmented";

import { needsAttention } from "./bits";
import { lastSignInOf, type ProtoOrganization } from "./fixtures";

export type Filter = "all" | "trial" | "paying" | "attention";

/** The search and the one filter both list variants share. */
export function useListFilter(organizations: ProtoOrganization[]) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      organizations.filter((org) => {
        const matches =
          !needle ||
          org.name.toLowerCase().includes(needle) ||
          org.people.some(
            (p) =>
              p.email.toLowerCase().includes(needle) ||
              p.name.toLowerCase().includes(needle),
          );
        if (!matches) return false;
        switch (filter) {
          case "all":
            return true;
          case "trial":
            return org.state.kind === "trial";
          case "paying":
            return org.state.kind === "paid";
          case "attention":
            return needsAttention(org);
        }
      }),
    [organizations, needle, filter],
  );

  const bar = (
    <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
      <SearchInput
        label="Search Organizations"
        placeholder="Search name, person or email"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        wrapperClassName="max-w-100"
      />
      <Segmented<Filter>
        label="Show"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "trial", label: "Trial" },
          { value: "paying", label: "Paid" },
          {
            value: "attention",
            label: `Needs attention (${organizations.filter(needsAttention).length})`,
          },
        ]}
      />
      <p className="ml-auto text-meta text-tx-3 num">
        {shown.length === organizations.length
          ? `${organizations.length} Organizations`
          : `${shown.length} of ${organizations.length}`}
      </p>
    </div>
  );
  return { shown, bar };
}

export const byLastSignIn = (a: ProtoOrganization, b: ProtoOrganization) =>
  (lastSignInOf(a) ?? "").localeCompare(lastSignInOf(b) ?? "");
