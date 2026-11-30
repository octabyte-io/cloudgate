import { Card } from "@/components/console/card";
import { Segmented } from "@/components/console/segmented";
import type {
  BoughtServerCatalogue,
  CatalogueLocation,
} from "@/lib/api/endpoints/bought-servers";
import { FAMILIES } from "@/lib/buy/buy-model";
import type { BuyForm } from "@/lib/buy/use-buy-form";
import type { WhereYouAre } from "@/lib/buy/use-where-you-are";

import { ExtrasCard } from "./extras-card";
import { ImageCard } from "./image-card";
import { LocationChooser } from "./location-chooser";
import { SizeTable } from "./size-table";
import { Suggested } from "./suggested";

/**
 * Every option of one Buy, in the order both buy forms show them:
 * Suggested, then 1. Location, 2. Size, 3. Server image and 4. Extras.
 * The Location card is the same on both, map and all (#127); only where the
 * buyer is belongs to the caller, which orders the locations by it
 * (`useWhereYouAre`).
 */
export function BuyOptions({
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
  const { location, size, offer } = form;
  return (
    <>
      <Suggested
        ordered={ordered}
        sizes={catalogue.sizes}
        chosen={{ locationId: location?.id ?? null, sizeId: size?.id ?? null }}
        onChoose={form.chooseSuggestion}
      />

      <Card>
        <Card.Header
          title="1. Location"
          sub="Pick a pin or a city."
          headingLevel={2}
        />
        <Card.Body className="grid gap-3">
          <LocationChooser
            catalogue={catalogue}
            ordered={ordered}
            form={form}
            where={where}
            onAsk={onAsk}
          />
        </Card.Body>
      </Card>

      <Card>
        <Card.Header
          title={location ? `2. Size in ${location.city}` : "2. Size"}
          headingLevel={2}
          actions={
            <Segmented
              label="Kind of Server"
              options={FAMILIES.map(({ value, label }) => ({ value, label }))}
              value={form.family}
              onChange={form.setFamily}
            />
          }
        />
        <Card.Body flush>
          <SizeTable
            sizes={catalogue.sizes}
            family={form.family}
            location={location}
            chosen={size?.id ?? null}
            onChoose={form.setSizeId}
          />
        </Card.Body>
      </Card>

      <ImageCard
        images={form.images}
        chosen={form.image}
        onChoose={form.setImageId}
      />

      <ExtrasCard
        backups={form.backups}
        onBackups={form.setBackups}
        backupsMonthly={offer?.backupsMonthly ?? null}
        storageGb={form.storageGb}
        onStorageGb={form.setStorageGb}
        storage={catalogue.storage}
      />
    </>
  );
}
