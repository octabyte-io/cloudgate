import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useServerTerminal } from "@/lib/realtime/terminals";

import { apiOriginScript } from "./config";

/**
 * Every socket the page constructs, by the URL it was given. The socket never
 * opens: what is under test is where the browser was sent, not what answered.
 */
let dialled: string[] = [];

beforeEach(() => {
  dialled = [];
  vi.stubGlobal(
    "WebSocket",
    class {
      static readonly OPEN = 1;
      readyState = 0;
      constructor(url: string) {
        dialled.push(url);
      }
      addEventListener() {}
      removeEventListener() {}
      close() {}
      send() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (window as { __CLOUDGATE_API_URL__?: string }).__CLOUDGATE_API_URL__;
});

/**
 * What one start of the console does for a page: the server reads
 * `CLOUDGATE_API_URL` from its environment, and the root layout writes it into
 * the page ahead of every script, which the browser runs.
 */
function startWith(
  env: Record<string, string | undefined>,
  request?: { host: string | null; consoleOrigin: string | null },
) {
  new Function(apiOriginScript(env, request))();
}

function Terminal() {
  useServerTerminal({ serverId: "srv-1" });
  return null;
}

/**
 * ADR-0082: the address used to be inlined into the client bundle when it was
 * built, which tied a build to one box and made changing it a rebuild. The
 * same module graph here is one build; each start is only a different
 * environment.
 */
describe("apiOriginScript", () => {
  it("one build dials the WebSocket origin of whichever CLOUDGATE_API_URL it was started with", () => {
    startWith({ CLOUDGATE_API_URL: "http://203.0.113.10:4000" });
    render(<Terminal />);
    expect(dialled).toHaveLength(1);
    expect(dialled[0]).toMatch(/^ws:\/\/203\.0\.113\.10:4000\/terminal\?/);

    cleanup();
    startWith({ CLOUDGATE_API_URL: "https://console.example.com" });
    render(<Terminal />);
    expect(dialled).toHaveLength(2);
    expect(dialled[1]).toMatch(/^wss:\/\/console\.example\.com\/terminal\?/);
  });
});

/**
 * A page on the saved console domain dials the live screens there, where
 * Traefik sends the socket paths to the API; a page on the install address
 * keeps dialling `CLOUDGATE_API_URL`. One start serves both, request by
 * request, so saving the domain needs no restart.
 */
describe("apiOriginScript per request", () => {
  const env = { CLOUDGATE_API_URL: "http://203.0.113.10:4000" };
  const consoleOrigin = "https://console.example.com";

  it("hands a page opened on the console host its own origin", () => {
    startWith(env, { host: "console.example.com", consoleOrigin });
    render(<Terminal />);

    expect(dialled[0]).toMatch(/^wss:\/\/console\.example\.com\/terminal\?/);
  });

  it("hands a page opened on the install address CLOUDGATE_API_URL", () => {
    startWith(env, { host: "203.0.113.10:3000", consoleOrigin });
    render(<Terminal />);

    expect(dialled[0]).toMatch(/^ws:\/\/203\.0\.113\.10:4000\/terminal\?/);
  });

  it("hands every page CLOUDGATE_API_URL when the console domain could not be read", () => {
    startWith(env, { host: "console.example.com", consoleOrigin: null });
    render(<Terminal />);

    expect(dialled[0]).toMatch(/^ws:\/\/203\.0\.113\.10:4000\/terminal\?/);
  });
});
