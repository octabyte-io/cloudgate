import { Card } from "@/components/console/card";
import { RowTime } from "@/components/console/rows/cells";
import { useArrivedRows } from "@/components/console/use-arrived-rows";
import { formatMoney } from "@/lib/api/endpoints/billing";
import type {
  OperatorHistoryEntry,
  OperatorOrganizationDetail,
} from "@/lib/api/endpoints/operator";
import { counted } from "@/lib/format/plural";
import { cn } from "@/lib/utils";

/** One Operator write in words: what was done, and its reason or detail. */
type HistoryLine = { act: string; detail: string | null };

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value : null;

const percent = (value: unknown): string => `${Number(value)}%`;

const joined = (...parts: Array<string | null>): string | null =>
  parts.filter((part) => part !== null).join(" · ") || null;

/**
 * The write as an Operator reads it. The types and the detail each carries
 * are every `OperatorService.recordWrite` caller's: suspend, lift,
 * Enterprise, abuse report, power off and on, reprice, and the Instance
 * organization's own (Server markup, margin floor, deleting a machine
 * nothing owns). A type added later without words here still reads as its
 * type, so it shows up rather than vanishing.
 */
export function historyLine({
  type,
  detail,
}: Pick<OperatorHistoryEntry, "type" | "detail">): HistoryLine {
  switch (type) {
    case "suspendOrganization":
      return { act: "Suspended", detail: text(detail.reason) };
    case "liftSuspension":
      return { act: "Lifted the suspension", detail: null };
    case "setEnterprise":
      return detail.enterprise
        ? {
            act: "Set Enterprise",
            detail: `${counted(Number(detail.servers), "Server", "Servers")} · ${counted(
              Number(detail.cloudEnvironments),
              "Cloud Environment",
              "Cloud Environments",
            )}`,
          }
        : { act: "Turned Enterprise off", detail: null };
    case "forwardAbuseReport":
      return { act: "Forwarded an abuse report", detail: text(detail.report) };
    case "closeAbuseReport":
      return { act: "Closed an abuse report", detail: null };
    case "powerOffBoughtServer":
      return {
        act: "Powered off a Bought Server",
        detail: joined(text(detail.serverName), text(detail.reason)),
      };
    case "powerOnBoughtServer":
      return {
        act: "Powered on a Bought Server",
        detail: text(detail.serverName),
      };
    case "repriceBoughtServers":
      return {
        act: "Repriced Bought Servers",
        detail: joined(
          ...(Array.isArray(detail.servers) ? detail.servers : []).map(
            (server: Record<string, unknown>) =>
              `${text(server.name) ?? "A Bought Server"} ${formatMoney(Number(server.fromMonthlyCents), "usd")} → ${formatMoney(Number(server.toMonthlyCents), "usd")}/mo`,
          ),
        ),
      };
    case "setServerMarkup":
      return {
        act: "Changed the Server markup",
        detail: `${percent(detail.from)} → ${percent(detail.to)}`,
      };
    case "setMarginFloor":
      return {
        act: "Changed the margin floor",
        detail: `${percent(detail.from)} → ${percent(detail.to)}`,
      };
    case "deleteOrphanMachine":
      return {
        act: "Deleted a machine nothing owns",
        detail: joined(text(detail.name), text(detail.location)),
      };
    default:
      return { act: type, detail: null };
  }
}

/**
 * Every Operator write on this Organization, newest first (ADR-0100), read
 * from its own audit log: what was done, by which Operator, when, and the
 * reason or detail. A customer's own audit rows are never part of it.
 */
export function HistoryCard({
  organization,
}: {
  organization: OperatorOrganizationDetail;
}) {
  const { history } = organization;
  // A write made from this page (Suspend, Enterprise, an abuse report) comes
  // back as a new first entry: it rises in, so the Operator sees their act
  // land. The entries there when the page drew never move.
  const fresh = useArrivedRows(history.map((entry) => entry.id));
  return (
    <Card aria-label="Operator history">
      <Card.Header
        title="Operator history"
        sub="Every Operator act on this Organization, newest first."
        headingLevel={2}
      />
      <Card.Body flush>
        {history.length === 0 ? (
          <p className="px-4 py-5 text-ui text-tx-3">
            No Operator has acted on this Organization.
          </p>
        ) : (
          <ol className="divide-y divide-line">
            {history.map((entry) => {
              const line = historyLine(entry);
              return (
                <li
                  key={entry.id}
                  className={cn("px-4 py-3", fresh.has(entry.id) && "animate-rise")}
                >
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-ui font-medium text-tx">
                      {line.act}
                    </span>
                    <span className="text-meta text-tx-3">
                      {entry.operatorEmail} · <RowTime iso={entry.at} />
                    </span>
                  </div>
                  {line.detail ? (
                    <p className="mt-0.5 text-ui text-tx-2 wrap-anywhere">
                      {line.detail}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </Card.Body>
    </Card>
  );
}
