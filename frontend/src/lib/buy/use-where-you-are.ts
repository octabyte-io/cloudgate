import { useState } from "react";

import {
  browserTimeZone,
  guessFromTimeZone,
  type Guess,
} from "./where-you-are";

/** Where the page thinks the customer is, and how it came to think so. */
export type WhereYouAre = {
  guess: Guess | null;
  /** `timezone` until *Show where I am* is pressed and answered. */
  how: "timezone" | "browser";
  /** Why the browser gave no position, once it was asked and did not. */
  refused: string | null;
};

/**
 * Where the buyer is: guessed from the time zone, worked out here and never
 * sent, and replaced only by the browser's own answer after *Show where I am*,
 * which is asked only when pressed. Its owner orders the locations by it, so
 * it lives with whoever renders {@link BuyOptions}, not in the Location card.
 */
export function useWhereYouAre(): {
  where: WhereYouAre;
  askBrowser: () => void;
} {
  const [where, setWhere] = useState<WhereYouAre>(() => ({
    guess: guessFromTimeZone(browserTimeZone()),
    how: "timezone",
    refused: null,
  }));

  function askBrowser() {
    if (!("geolocation" in navigator)) {
      setWhere((now) => ({ ...now, refused: "Your browser can't say." }));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        setWhere({
          guess: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            near: null,
          },
          how: "browser",
          refused: null,
        }),
      () =>
        setWhere((now) => ({
          ...now,
          refused: "Your browser didn't share a location.",
        })),
    );
  }

  return { where, askBrowser };
}
