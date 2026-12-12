"use client";

import { SectionTabs } from "@/components/console/section-tabs";
import { ACCOUNT_TABS } from "@/lib/settings/tabs";
import { useArrival } from "@/components/console/use-arrival";

import { SectionFailed, SectionPending } from "../section-states";

import { ApiKeysCard } from "./api-keys-card";
import { PasswordCard } from "./password-card";
import { ProfileCard } from "./profile-card";
import { SessionsCard } from "./sessions-card";
import { TwoFactorCard } from "./two-factor-card";
import { useProfile } from "./use-account";

/**
 * The signed-in person, in five cards.
 *
 * **The profile query gates three of them and not the other two**, which is the
 * only structural decision on this screen. `ProfileCard` needs the row to fill
 * its fields and `TwoFactorCard` needs `twoFactorEnabled` to know which of its
 * two states it is in, so both wait. `PasswordCard`, `SessionsCard` and
 * `ApiKeysCard` do not read the profile at all — they would render perfectly
 * well while it was in flight — but they are inside the gate anyway, because a
 * screen that pours itself in three stages while somebody is deciding what to
 * change is worse than one that arrives.
 *
 * A failed profile read is an `Outcome` and not an empty screen: `GET /users/me`
 * failing means the session is not answering, and offering a password form under
 * that is offering something that cannot work.
 */
export function AccountSection() {
  const profile = useProfile();

  const arrival = useArrival(profile.isPending);
  if (profile.isPending) {
    return <SectionPending title="Profile" rows={4} />;
  }

  if (profile.error || !profile.data) {
    return (
      <SectionFailed title="Profile" error={profile.error}>
        Reloading is the thing to try. If it keeps happening, your session has
        probably ended — signing in again will fix it.
      </SectionFailed>
    );
  }

  return (
    <div className={arrival}>
      <SectionTabs
        label="Account settings"
        tabs={[
          {
            id: ACCOUNT_TABS.profile,
            label: "Profile",
            icon: "user",
            // Keyed on the stored address so a saved email remounts the form
            // with what the backend stored — lower-cased — rather than what
            // was typed, and clears the password it was saved with.
            content: <ProfileCard key={profile.data.email} profile={profile.data} />,
          },
          {
            id: ACCOUNT_TABS.security,
            label: "Security",
            icon: "lock",
            // The cards ⌘K's settings rows may name (`lib/settings/search.ts`).
            anchors: ["password", "two-factor", "sessions"],
            lede: "Your password, a second factor, and where you are signed in.",
            content: (
              <>
                {/* Each card's id is the anchor its ⌘K row lands on. */}
                <div id="password" className="scroll-mt-5.5">
                  <PasswordCard />
                </div>
                <div id="two-factor" className="scroll-mt-5.5">
                  <TwoFactorCard profile={profile.data} />
                </div>
                <div id="sessions" className="scroll-mt-5.5">
                  <SessionsCard />
                </div>
              </>
            ),
          },
          {
            id: ACCOUNT_TABS.personalKeys,
            label: "Personal keys",
            icon: "key",
            content: <ApiKeysCard />,
          },
        ]}
      />
    </div>
  );
}
