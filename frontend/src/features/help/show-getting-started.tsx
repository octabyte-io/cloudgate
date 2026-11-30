import { useRouter } from "next/navigation";

import { Card } from "@/components/console/card";
import { toast } from "@/components/console/toast";
import { Button } from "@/components/ui/button";
import {
  useGettingStarted,
  useShowGettingStarted,
} from "@/lib/api/use-getting-started";

/**
 * Show Getting started: the way back to a Getting started checklist the
 * caller dismissed (spec #205). Shown only while it is dismissed, since
 * otherwise there is nothing to bring back, and so only to an Owner or Admin,
 * the only people the checklist is read for. Lands on the Organization home,
 * where the checklist now is.
 */
export function ShowGettingStarted() {
  const read = useGettingStarted();
  const show = useShowGettingStarted();
  const router = useRouter();
  if (!read.data?.dismissed) return null;

  return (
    <Card>
      <Card.Header title="Getting started" headingLevel={2} />
      <Card.Body className="flex flex-col gap-3">
        <p className="text-meta text-tx-2">
          Put the first steps back on the Organization home.
        </p>
        <Button
          disabled={show.isPending}
          onClick={() =>
            show.mutate(undefined, {
              onSuccess: () => router.push("/"),
              onError: (error) => toast.error(error),
            })
          }
        >
          Show Getting started
        </Button>
      </Card.Body>
    </Card>
  );
}
