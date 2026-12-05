"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { AuthBackdrop } from "@/app/(auth)/_components/auth-backdrop";
import { BrandMark } from "@/components/console/brand-mark";
import { cn } from "@/lib/utils";

import { AboveScene, LandingOrbitScene, RidingScene, UplinkScene } from "./_components/combos";
import { ArchipelagoScene, ConstellationScene, FallsScene, LandingScene, RingedScene, StationScene } from "./_components/variations";
import { AisleScene, IslandsScene, OrbitScene, PortScene } from "./_components/scenes";
import { FleetBackdrop } from "./_components/fleet-backdrop";
import { LeavesBackdrop } from "./_components/leaves-backdrop";
import { Panel, type Screen } from "./_components/panels";
import { SurveyBackdrop, SurveyFrame } from "./_components/survey-backdrop";
import { TrailPane } from "./_components/trail-pane";

/**
 * Prototype: what stands behind the auth screens.
 *
 * `?v=` picks the backdrop (`current`, `leaves`, `survey`, `fleet`, `trail`),
 * `?screen=` the door (`sign-in`, `sign-up`, `forgot`). The chrome is the auth
 * layout's own: `--ground`, the mark, a 400px column. Delete this folder once a
 * direction is chosen and built.
 */
const VARIANTS = ["current", "leaves", "survey", "fleet", "trail", "aisle", "islands", "port", "orbit", "archipelago", "landing", "falls", "ringed", "constellation", "station", "above", "riding", "landorbit", "uplink"] as const;
type Variant = (typeof VARIANTS)[number];

function Prototype() {
  const params = useSearchParams();
  const v = (VARIANTS as readonly string[]).includes(params.get("v") ?? "")
    ? (params.get("v") as Variant)
    : "current";
  const screen = (["sign-in", "sign-up", "forgot"].includes(
    params.get("screen") ?? "",
  )
    ? params.get("screen")
    : "sign-in") as Screen;

  const column = (
    <div
      className={cn(
        "relative isolate flex flex-1 flex-col items-center justify-center px-pad py-12",
        v !== "trail" && "bg-ground",
      )}
    >
      {v === "current" ? <AuthBackdrop /> : null}
      {v === "leaves" ? <LeavesBackdrop /> : null}
      {v === "survey" ? <SurveyBackdrop /> : null}
      {v === "fleet" ? <FleetBackdrop /> : null}
      {v === "aisle" ? <AisleScene /> : null}
      {v === "islands" ? <IslandsScene /> : null}
      {v === "port" ? <PortScene /> : null}
      {v === "orbit" ? <OrbitScene /> : null}
      {v === "archipelago" ? <ArchipelagoScene /> : null}
      {v === "landing" ? <LandingScene /> : null}
      {v === "falls" ? <FallsScene /> : null}
      {v === "ringed" ? <RingedScene /> : null}
      {v === "constellation" ? <ConstellationScene /> : null}
      {v === "station" ? <StationScene /> : null}
      {v === "above" ? <AboveScene /> : null}
      {v === "riding" ? <RidingScene /> : null}
      {v === "landorbit" ? <LandingOrbitScene /> : null}
      {v === "uplink" ? <UplinkScene /> : null}
      <Link href="#" aria-label="Cloudgate" className="mb-7 flex items-center gap-2 rounded-sm">
        <BrandMark />
      </Link>
      {v === "survey" ? (
        <SurveyFrame>
          <main>
            <Panel screen={screen} />
          </main>
        </SurveyFrame>
      ) : (
        <main className="w-full max-w-auth">
          <Panel screen={screen} />
        </main>
      )}
    </div>
  );

  if (v === "trail") {
    return (
      <div className="flex flex-1 flex-col bg-ground cols:grid cols:grid-cols-2">
        <TrailPane />
        {column}
      </div>
    );
  }
  return column;
}

export default function AuthBackdropPrototype() {
  return (
    <Suspense>
      <Prototype />
    </Suspense>
  );
}
