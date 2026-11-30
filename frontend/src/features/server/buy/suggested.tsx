import { SuggestionCards } from "@/components/console/buy/suggestion-cards";
import { Card } from "@/components/console/card";
import type {
  CatalogueLocation,
  CatalogueSize,
} from "@/lib/api/endpoints/bought-servers";
import { SUGGESTED_MEMORY_GB } from "@/lib/buy/buy-model";
import { closestAndCheapest, type Suggestion } from "@/lib/buy/suggestions";

/**
 * The Buy screen's first card: Closest and Cheapest for a size with
 * {@link SUGGESTED_MEMORY_GB}, worked out from the places nearest first.
 * Absent when nothing fits anywhere.
 */
export function Suggested({
  ordered,
  sizes,
  chosen,
  onChoose,
}: {
  ordered: ReadonlyArray<{ location: CatalogueLocation }>;
  sizes: readonly CatalogueSize[];
  chosen: { locationId: string | null; sizeId: string | null };
  onChoose: (suggestion: Suggestion) => void;
}) {
  const { closest, cheapest } = closestAndCheapest(
    ordered,
    sizes,
    SUGGESTED_MEMORY_GB,
  );
  if (!closest && !cheapest) return null;
  return (
    <Card>
      <Card.Header
        title="Suggested"
        sub="Near you, or the least it can cost. Or pick a place and a size yourself below."
        headingLevel={2}
      />
      <Card.Body>
        <SuggestionCards
          closest={closest}
          cheapest={cheapest}
          chosen={chosen}
          onChoose={onChoose}
        />
      </Card.Body>
    </Card>
  );
}
