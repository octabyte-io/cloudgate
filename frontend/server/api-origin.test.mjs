import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  apiOriginFrom,
  consoleOriginReader,
  pageApiOrigin,
} from "./api-origin.mjs";

const SERVER = fileURLToPath(new URL("../server.mjs", import.meta.url));

/**
 * `node server.mjs` — what the `cloudgate-console` unit runs — with this
 * environment and nothing inherited about the API. A refusal happens before
 * Next is prepared, so no build is needed to see one.
 */
function boot(apiUrl) {
  const env = { ...process.env, PORT: "3999", NODE_ENV: "production" };
  delete env.CLOUDGATE_API_URL;
  if (apiUrl !== undefined) env.CLOUDGATE_API_URL = apiUrl;
  return spawnSync(process.execPath, [SERVER], {
    env,
    encoding: "utf8",
    timeout: 20_000,
  });
}

/**
 * The console used to fall back to `http://localhost:4000` when its address
 * was missing, and the result was a console that signs in and serves REST
 * while every live feed dials the operator's own machine. It now stops at
 * boot and says which variable to set (ADR-0082).
 */
describe("server.mjs at boot", () => {
  it("stops with a sentence naming CLOUDGATE_API_URL when it is missing", () => {
    const run = boot(undefined);

    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain("CLOUDGATE_API_URL is not set.");
  });

  it("stops with a sentence naming CLOUDGATE_API_URL when it is not http or https", () => {
    const run = boot("ftp://203.0.113.10:4000");

    expect(run.status).not.toBe(0);
    expect(run.stderr).toContain(
      'CLOUDGATE_API_URL must be an http:// or https:// address, such as http://203.0.113.10:4000, not "ftp://203.0.113.10:4000".',
    );
  });
});

describe("apiOriginFrom", () => {
  it("answers the origin of an http or https address", () => {
    expect(apiOriginFrom("http://203.0.113.10:4000")).toBe(
      "http://203.0.113.10:4000",
    );
    expect(apiOriginFrom("https://console.example.com/")).toBe(
      "https://console.example.com",
    );
  });

  it("refuses an empty value as missing", () => {
    expect(() => apiOriginFrom("  ")).toThrow("CLOUDGATE_API_URL is not set.");
  });

  it("refuses a value that is not an address at all", () => {
    expect(() => apiOriginFrom("203.0.113.10:4000")).toThrow(
      "CLOUDGATE_API_URL must be an http:// or https:// address",
    );
  });
});

/**
 * A page on the saved console domain dials the live screens on that domain,
 * where Traefik sends the socket paths to the API; a page anywhere else keeps
 * dialling `CLOUDGATE_API_URL`. Chosen per request, so saving the domain is
 * the whole job and nothing restarts.
 */
describe("pageApiOrigin", () => {
  const started = "http://203.0.113.10:4000";

  it("answers the console origin for a request on the console host", () => {
    expect(
      pageApiOrigin(started, "console.example.com", "https://console.example.com"),
    ).toBe("https://console.example.com");
  });

  it("compares the host case-blind, as a browser does", () => {
    expect(
      pageApiOrigin(started, "Console.Example.COM", "https://console.example.com"),
    ).toBe("https://console.example.com");
  });

  it("matches a Host carrying the scheme's default port, as a URL reads it", () => {
    expect(
      pageApiOrigin(started, "console.example.com:443", "https://console.example.com"),
    ).toBe("https://console.example.com");
  });

  it("answers CLOUDGATE_API_URL for a request on the install address", () => {
    expect(
      pageApiOrigin(started, "203.0.113.10:3000", "https://console.example.com"),
    ).toBe(started);
  });

  it("answers CLOUDGATE_API_URL when no console domain is saved or the host is unknown", () => {
    expect(pageApiOrigin(started, "console.example.com", null)).toBe(started);
    expect(
      pageApiOrigin(started, null, "https://console.example.com"),
    ).toBe(started);
  });
});

describe("consoleOriginReader", () => {
  const URL_ = "http://localhost:4000/settings/about";

  /** A `fetch` that answers each call with the next of `answers`. */
  function fetchAnswering(...answers) {
    const calls = [];
    const fetch = async (url) => {
      calls.push(url);
      const answer = answers[Math.min(calls.length - 1, answers.length - 1)];
      if (answer instanceof Error) throw answer;
      return new Response(JSON.stringify(answer.body), {
        status: answer.status ?? 200,
      });
    };
    return { fetch, calls };
  }

  it("reads consoleOrigin off GET /settings/about over loopback", async () => {
    const { fetch, calls } = fetchAnswering({
      body: { product: "cloudgate", consoleOrigin: "https://console.example.com" },
    });
    const read = consoleOriginReader({ url: URL_, fetch, now: () => 0 });

    expect(await read()).toBe("https://console.example.com");
    expect(calls).toEqual([URL_]);
  });

  it("asks once for every page rendered within five seconds, and again after", async () => {
    let clock = 0;
    const { fetch, calls } = fetchAnswering(
      { body: { consoleOrigin: "https://console.example.com" } },
      { body: { consoleOrigin: "https://other.example.com" } },
    );
    const read = consoleOriginReader({ url: URL_, fetch, now: () => clock });

    expect(await read()).toBe("https://console.example.com");
    clock = 4_999;
    expect(await read()).toBe("https://console.example.com");
    expect(calls).toHaveLength(1);

    clock = 5_000;
    expect(await read()).toBe("https://other.example.com");
    expect(calls).toHaveLength(2);
  });

  it("answers null when the backend cannot be reached", async () => {
    const { fetch } = fetchAnswering(new TypeError("fetch failed"));
    const read = consoleOriginReader({ url: URL_, fetch, now: () => 0 });

    expect(await read()).toBeNull();
  });

  it("answers null when the backend answers an error", async () => {
    const { fetch } = fetchAnswering({ status: 502, body: { message: "down" } });
    const read = consoleOriginReader({ url: URL_, fetch, now: () => 0 });

    expect(await read()).toBeNull();
  });

  it("answers null from a backend too old to send consoleOrigin", async () => {
    const { fetch } = fetchAnswering({
      body: { product: "cloudgate", apiUrl: "http://203.0.113.10:4000" },
    });
    const read = consoleOriginReader({ url: URL_, fetch, now: () => 0 });

    expect(await read()).toBeNull();
  });
});
