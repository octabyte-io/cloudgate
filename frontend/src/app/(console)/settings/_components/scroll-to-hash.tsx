"use client";

import { useEffect } from "react";

/** How long a section may take to draw before the anchor stops being waited for. */
const PATIENCE_MS = 5000;

/**
 * Brings the card a link's `#anchor` names into view once it exists.
 *
 * A settings section draws its cards only after its own read answers, so on
 * arrival from ⌘K (`/settings/account#two-factor`) the browser's own jump to
 * the anchor finds nothing yet and gives up. This waits for the element,
 * scrolls to it once, and stops; a reader who has already scrolled is left
 * where they are.
 */
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id === "") return;

    const tryScroll = () => {
      const target = document.getElementById(id);
      if (!target) return false;
      target.scrollIntoView({ block: "start" });
      return true;
    };
    if (tryScroll()) return;

    let moved = false;
    const onScroll = () => {
      moved = true;
    };
    const observer = new MutationObserver(() => {
      if (moved || tryScroll()) stop();
    });
    const timer = window.setTimeout(() => stop(), PATIENCE_MS);
    function stop() {
      observer.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener("wheel", onScroll);
      window.removeEventListener("touchmove", onScroll);
    }
    window.addEventListener("wheel", onScroll, { passive: true });
    window.addEventListener("touchmove", onScroll, { passive: true });
    observer.observe(document.body, { childList: true, subtree: true });
    return stop;
  }, []);

  return null;
}
