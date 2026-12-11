# A saved console domain carries the live screens and is trusted for sign-in, on any plan

Status: accepted. Supersedes the reasoning `deploy/install.sh` and `docs/deploy.md` §3 give for leaving a console domain untrusted.

Settings → Instance → Console domain routed the hostname to the console only. Sign-in there was refused `403 INVALID_ORIGIN` until the origin was trusted, which took either Trusted origins on the SSO page (an enterprise licence) or `TRUSTED_ORIGINS` and a backend restart. Even then the live screens stayed blank: the six WebSocket gateways authenticate by the host-only session cookie, so they must be dialled on the page's own hostname, and nothing routed them there. Cloudgate refused to trust the domain on save for exactly that reason: trust without the socket routing gives "a console that signs you in and then shows no logs". A Self-hosted operator without a licence had no way through the console at all.

**Decision.** Saving a console domain makes it a complete address, on every plan:

- **The routers carry the sockets.** `dynamic/cloudgate.yml` sends the six gateway paths (`REALTIME_GATEWAY_PATHS`) on the console domain to the backend, beside the Gateway's `/ai/` routers, as the Hosted instance's `dynamic/hosted.yml` already does.
- **A page dials the address it was opened on.** A page served on the saved console domain is handed that domain's origin as the API's; a page served anywhere else is handed `CLOUDGATE_API_URL`, as before. `GET /settings/about` answers the CLI's `apiUrl` by the same rule. Both addresses keep working, and nothing is restarted.
- **The saved domain's origin is trusted for sign-in**, derived from the settings row on every request: changing the domain trusts the new origin and drops the old, and clearing it drops it. It is not written to any owner's Trusted origins list, and it needs no licence.

Trusted origins on the SSO page stays licensed and unchanged; it is still how any other origin is trusted.

**Considered options.** Rewriting `CLOUDGATE_API_URL` on save: rejected, because the console reads it at start, so a save would need a restart, and it would move pages opened on the old address to a domain whose DNS may not resolve yet. A "trust this domain" switch on the card: rejected, because a saved domain nobody can sign in on is never useful. Lifting the licence from Trusted origins: left for its own decision; the console domain no longer needs it.

**Consequences.** The backend trusts one origin it did not before, chosen by whoever holds instance authority (ADR-0013), the same people who can already route the hostname to the console. The warning and remedy on the Console domain card and the Console routing card's "not trusted yet" state go, along with the installer's comment and `docs/deploy.md` §3's two-step recipe. An operator's own reverse proxy in front of the console still needs `TRUSTED_ORIGINS` or Trusted origins.
