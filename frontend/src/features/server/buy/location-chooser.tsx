import type {
  BoughtServerCatalogue,
  CatalogueLocation,
} from "@/lib/api/endpoints/bought-servers";
import type { BuyForm } from "@/lib/buy/use-buy-form";
import type { WhereYouAre } from "@/lib/buy/use-where-you-are";

import { ChosenDistance, LocationCards, WhereLine } from "./location-cards";
import { LocationMap } from "./location-map";

/**
 * The 1. Location card's body, on both buy forms (#127): the map with a pin
 * per location, where the buyer is and the way to ask the browser, how far
 * the chosen city is, and the city cards. One component, so the Buy screen's
 * and Get started's Location cards cannot drift apart again.
 */
export function LocationChooser({
  catalogue,
  ordered,
  form,
  where,
  onAsk,
}: {
  catalogue: BoughtServerCatalogue;
  ordered: Array<{ location: CatalogueLocation; km: number | null }>;
  form: BuyForm;
  where: WhereYouAre;
  onAsk: () => void;
}) {
  const { location, size } = form;
  const chosenEntry = ordered.find(
    (entry) => entry.location.id === location?.id,
  );
  return (
    <>
      <LocationMap
        locations={catalogue.locations}
        me={where.guess}
        approximate={where.how === "timezone"}
        chosen={location?.id ?? null}
        size={size}
        onChoose={form.chooseLocation}
      />
      <WhereLine where={where} onAsk={onAsk} />
      {location && chosenEntry ? (
        <ChosenDistance
          location={location}
          distance={chosenEntry.km}
          closest={ordered[0]?.location.id === location.id}
        />
      ) : null}
      <LocationCards
        ordered={ordered}
        chosen={location?.id ?? null}
        onChoose={form.chooseLocation}
      />
    </>
  );
}
