# The install warns on a newer non-LTS Ubuntu, and refuses older ones unless overridden

Status: accepted. Amends ADR-0085.

ADR-0085 accepted Ubuntu 24.04 and 26.04 on amd64 and refused every other release by name. An operator on Ubuntu 26.10, the interim release after 26.04, was refused, although the tarball built on 24.04 loads there for the reason ADR-0085 gives: node-pty links against glibc, which keeps old symbols, and every Ubuntu from 24.04 up carries the same or a newer glibc.

**Decision.** The install sorts the platform host's operating system three ways:

- **Ubuntu 24.04 and 26.04** install as before, silently. They are the releases the `smoke` job of `publish-version.yml` boots a version on, and the only ones Cloudgate supports.
- **Any other Ubuntu from 24.04 up** (24.10, 25.04, 26.10, a later LTS before the smoke job boots it) installs with a warning that it is not a tested release and that a production host belongs on an LTS release.
- **An older Ubuntu, or another distribution,** is refused by name, as before, unless `CLOUDGATE_SKIP_OS_CHECK=1` is set; then it installs with a warning that it is untested. The refusal names the override.

**Considered options.** Accepting every Ubuntu silently: rejected because an interim release has nine months of support, and a production host left on one stops getting security updates; the warning steers operators to LTS without stopping them. Keeping the strict check: rejected because the build loads on the newer releases and the refusal stopped an install that works. Adding the interim releases to the smoke job: rejected for now, since a new one every six months would keep the publish moving for releases few production hosts run.

**Consequences.** Nothing boots a version on a warned release before it is published, so the first install there is its proof, as the first 26.04 install was for 26.04's Postgres (ADR-0085). The CPU check is unchanged (ADR-0088): the override is for the operating system only.
