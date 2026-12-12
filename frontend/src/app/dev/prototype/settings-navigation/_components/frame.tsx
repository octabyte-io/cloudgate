import { Page } from "@/components/console/page";
import { PageHeader } from "@/components/console/page-header";
import { settingsSection } from "@/lib/settings/sections";
import { cn } from "@/lib/utils";

import { ProtoSettingsNav } from "./proto-nav";

/** `SettingsPage` for slug "instance", with room for a third column. */
export function Frame({
  aside,
  children,
  className,
}: {
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const section = settingsSection("instance");
  return (
    <Page
      className={cn(
        "grid w-full gap-x-8 cols:grid-cols-[var(--spacing-subnav)_minmax(0,1fr)]",
        aside && "cols:grid-cols-[var(--spacing-subnav)_minmax(0,1fr)_var(--spacing-subnav)]",
        className,
      )}
    >
      <ProtoSettingsNav />
      <div className="min-w-0">
        <PageHeader title={section?.label ?? "Instance"} icon={section?.icon} lede={section?.lede} />
        {children}
      </div>
      {aside}
    </Page>
  );
}
