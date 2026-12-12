import { Card, CardBody, CardHeader } from "@/components/console/card";
import { HomeRow, homeListClass } from "@/app/(console)/_components/home/home-row";

/** The home page's own cards under the search, drawn from fixtures. */
export function HomeBelow() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(var(--spacing-tile),1fr))] gap-4.5">
      <Card>
        <CardHeader title="Servers" sub="2 total · 2 reachable" />
        <CardBody>
          <div className={homeListClass}>
            <HomeRow href="#" icon="hdd" label="edge-fra-1" />
            <HomeRow href="#" icon="hdd" label="build-01" />
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Projects" sub="3 total · 3 Environments" />
        <CardBody>
          <div className={homeListClass}>
            <HomeRow href="#" icon="folder" label="storefront" />
            <HomeRow href="#" icon="folder" label="billing-api" />
            <HomeRow href="#" icon="folder" label="internal-tools" />
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Recents" sub="This browser" />
        <CardBody>
          <div className={homeListClass}>
            <HomeRow href="#" icon="list" path="storefront / " label="production" />
            <HomeRow href="#" icon="hdd" label="edge-fra-1" />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

export function Hero({ children }: { children: React.ReactNode }) {
  return (
    <div className="pt-3.5 pb-6.5 text-center">
      <h1 className="mb-4.5 text-disp text-tx">Time to deploy something.</h1>
      {children}
    </div>
  );
}
