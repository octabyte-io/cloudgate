import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { TodayView } from "@/lib/api/endpoints/bought-servers";
import { starterPlanNote } from "@/lib/buy/buy-charges";
import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

/**
 * The plan a Buy with no plan starts, behind the words that name it ("Starter
 * plan"): hovering or pressing them opens what Starter is, when its Free
 * trial ends and what it costs after, and that the Server is a separate
 * purchase a server from anywhere could stand in for. A popover rather than a
 * note in the flow, so the summary stays a list of prices; it opens on press
 * too, so a touch screen reaches it. Plain text once the Organization holds a
 * plan. Shared by the Buy summary and the Getting started Server step.
 */
export function StarterPlanInfo({
  today,
  className,
  children,
}: {
  today: TodayView;
  className?: string;
  children: React.ReactNode;
}) {
  const note = starterPlanNote(today);
  if (!note) return <>{children}</>;
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        className={cn(
          "inline-flex cursor-pointer items-center gap-1 rounded-sm underline decoration-tx-3 decoration-dotted underline-offset-3 transition-colors duration-100 hover:text-tx",
          className,
        )}
      >
        {children}
        <Icon name="info" size={12} className="flex-none text-tx-3" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        className="w-80 max-w-[calc(100vw-2rem)] gap-2 border border-line bg-panel p-3 text-ui text-tx shadow-pop ring-0"
      >
        <PopoverTitle className="text-ui font-semibold text-tx">
          {note.title}
        </PopoverTitle>
        <PopoverDescription className="grid gap-2 text-meta text-tx-2">
          {note.lines.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}
