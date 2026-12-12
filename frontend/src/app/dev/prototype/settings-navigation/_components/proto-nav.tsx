import Link from "next/link";

import { Icon } from "@/lib/design/icons";
import { settingsGroups, settingsHref } from "@/lib/settings/sections";
import { cn } from "@/lib/utils";

/**
 * `SettingsNav` as drawn on /settings/instance. A copy only because the real
 * one marks the current section off the pathname, and this page's is
 * /dev/prototype/…; the markup and classes are the same.
 */
export function ProtoSettingsNav() {
  const groups = settingsGroups({ operator: false, platformHost: true });
  return (
    <>
      <nav aria-label="Settings sections" className="max-cols:hidden">
        <div className="grid gap-4.5">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="mb-1 px-2.5 text-meta font-medium text-tx-3">{group.label}</p>
              <ul className="grid gap-px">
                {group.sections.map((section) => {
                  const current = section.slug === "instance";
                  return (
                    <li key={section.slug}>
                      <Link
                        href={settingsHref(section.slug)}
                        aria-current={current ? "page" : undefined}
                        className={cn(
                          "flex h-8 items-center gap-2 rounded-md px-2.5 text-ui font-medium",
                          current ? "bg-raise text-tx" : "text-tx-2 hover:bg-raise hover:text-tx",
                        )}
                      >
                        <Icon
                          name={section.icon}
                          size={15}
                          className={current ? "text-brand-tx" : "text-tx-3"}
                        />
                        <span className="min-w-0 truncate">{section.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
      <span className="mb-4 inline-flex items-center gap-1.5 justify-self-start text-ui font-medium text-tx-2 cols:hidden">
        <Icon name="back" size={15} />
        Settings
      </span>
    </>
  );
}
