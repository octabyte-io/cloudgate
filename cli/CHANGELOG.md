# Changelog

The Cloudgate CLI's own changes, published to npm as `@octabyte-io/cloudgate`. A server change a CLI feature needs gets its own entry in the root `CHANGELOG.md` as well.

## Unreleased

## 0.1.4

### `template pack` publishes format 3, with logos by hash beside the zip

`cloudgate template pack <folder> <out>` writes the format-3 catalogue (ADR-0099, #241): `catalogue.json` gives each template `logo: { sha256, size, type }` and the zip holds no `logo.svg` or `logo.png`. Beside `<out>` it writes `logos/`, each distinct logo once as `<sha256>.svg` or `<sha256>.png`, for `cg-templates` to publish on GitHub Pages. It still writes nothing unless every template passes. `template pack` and `template check <folder>` keep every logo rule: square, at most 100 KB, SVG or PNG, not both. `template check <zip>` reads a zip as this Cloudgate does, format 3 or a format-2 copy, and refuses a format-3 zip holding a `logo.svg` or `logo.png`; it cannot apply the logo rules to a format-3 zip, which holds no logo, so check the folder for those.

## 0.1.3

### `deploy --new-project <name>` makes a Project and deploys, asking nothing

In a folder with no link, `cloudgate deploy --new-project <name>` makes the Project, its Environment `production` and its Cloudgate-kept config, links the folder as its Project folder and deploys it, with no question, so an AI coding agent can ship a new app in one command (spec #205, #207). It works with `--no-input`, `CI` and `--detach --json`.

- **Where it deploys**: the Organization's only ready deploy Server or Cloud account, or the one `--server <name|id>` names. A Cloud account also takes `--region`. On a Self-hosted instance where the Organization has neither, it deploys onto the platform host, this machine, as the backend does when there is nowhere else; with any of them, the platform host is not offered. Several and no `--server` is refused, listing them (exit 2); none on the Hosted instance is refused, pointing to the console's Servers page (exit 1).
- **What it deploys**: the `cloudgate.yaml` it writes names one `web` built from the folder itself (`source: { folder: . }`). It applies that plan without `--yes`, since every step is a create in the Project it has just made (ADR-0080, amended); every other root deploy still needs `--yes` with no terminal.
- **What it prints**: once the build ends done, the web's address: its generated Domain on a Server, or its console page in a Cloud account, where no host is generated. With `--detach` it prints the Deployment, its status, the console URL and the address; with `--json`, as one object (`service`, `deploymentId`, `status`, `consoleUrl`, `address`).
- **Refused, with nothing made**: a name a Project of the Organization already has (exit 1), a `cloudgate.yaml` already in the folder (exit 1), a folder already linked, and `--project`, `--env` or `--service` (or their variables) beside it (exit 2). `--server` and `--region` without `--new-project` are refused too.

### A root deploy's `--detach --json` prints only JSON on stdout

In a Project folder, `deploy --detach --json` printed the plan on stdout before its JSON. With `--json` the plan now goes to stderr, so stdout is the one JSON value.

## 0.1.2

### `cloudgate.yml` is read beside `cloudgate.yaml`

A Project folder's working copy may be spelled `cloudgate.yml`, as a repository's config may on Cloudgate 0.3.13 (ADR-0089, #154). `link`, `config pull`, `config plan`, `deploy` and `new` read `cloudgate.yaml`, else `cloudgate.yml`, and write back to the name already there. A folder holding both uses `cloudgate.yaml` and warns once a run that the other is not read. `.gitignore` covers both names, and the commands' help names both.

### Template folders may spell their YAML files `.yml`

`template check`, `template pack` and `template try` find a template folder's YAML files spelled `.yaml` or `.yml`, as the catalogue reads them (ADR-0090, #155). A folder holding both spellings of one file, test values included, is refused, and a reason names a file as the folder spells it. `template try`'s hint for a missing value names the test values file the folder holds, or both spellings when it holds none. Its check is Cloudgate 0.3.14's, so it takes a template that names `cloudgate: "0.3.14"`.

### The Same-machine warning

`deploy` and `config plan` print `⚠` and the warning once per create on Cloudgate's own machine, as the console does from Cloudgate 0.3.13 (#150). It goes to stderr, so stdout stays the plan alone. An older Instance sends no such note, and nothing changes there.

## 0.1.1

### `template check` and `template pack` take `signIn`

A template's `template.yaml` may say how a person signs in to the app once it runs, in an optional `signIn` block, which Get started's done card shows (#131, #140). 0.1.0 refuses every template that has it (`signIn is not a field a template has`). The check now takes both forms:

- **An account made at setup**: `password`, the input holding it, and `username` when the app asks one (an input, or a fixed `{ value: admin }`). An app that asks only a password or a token writes only `password`. `path` is where its sign-in page is when it is not `/` (`path: /admin`).
- **An account made on the first visit**: `firstVisit: { path: /ghost, note: … }`.
- **On another Domain**: either form may write `domain: <service>`, beside `path`, naming one of `domains` by its service, when the app signs in on another Domain than its first.
- **A password held in a `value` input** is taken when its text is exactly one reference to a secret input, such as `ADMIN_PASSWORD: { value: "{{ADMIN_PASSWORD_RANDOM}}" }` with `ADMIN_PASSWORD_RANDOM: { generate: password }`. Fixed text, text around the reference, or a reference to an input that is not a secret is still refused.

Its check is Cloudgate 0.3.11's, so it takes a template that names `cloudgate: "0.3.11"`, as one carrying `signIn` does.

The check refuses a `signIn` that names an input the template has no rule for, or one its compose file does not read; a `domain` that `domains` does not list, or that several of its Domains share; both forms at once; a setup form with no `password`; and a `password` that is not a secret (asked with `secret: true`, or generated as a password, hex or base64).

## 0.1.0

The first stable release, published to npm's `latest` dist-tag, so `npm install -g @octabyte-io/cloudgate` installs it. It holds everything in the 0.0.2 betas below, plus these changes since 0.0.2-beta.3. Anyone on a beta is told about it by the update notice.

### Fixes

- **`config plan` exits 1 when its plan is declined.** A no, or a mistyped Config name, applies nothing and now exits 1, as a root `cloudgate deploy` does, so a script can tell a declined plan from an applied one. It used to exit 0 (#34).
- **A one-app `deploy` inside a Project folder uploads the Project folder.** In an app folder linked to one Service, when that folder sits in a Project folder of the same Project and the Service's config entry is a folder source (`source: { folder: apps/web }`), `deploy` now uploads the whole Project folder with the entry's subfolder as the build path, as a root deploy does for that app. It used to upload the app folder alone with `/` as its build path, losing the shared code beside it and turning the entry into `managed: console` (#33).
- **A root `deploy` no longer rebuilds each folder-source app's previous upload.** The plan's Apply used to queue a build of the previous upload under the new build settings, which failed whenever they named a file only the new upload has, just before the CLI uploaded and built it properly. A root deploy now tells the Apply its folder-source apps are deployed next, so the Apply saves their settings and queues nothing for them. `config plan` alone, and a deploy with `--service`, behave as before (#28).
- **The changed-files upload says what really changed.** The `.env` a build writes is no longer counted as a deleted file, so a deploy stops saying `1 deleted` every time. When nothing is missing or deleted and the build path is the same, `deploy` says `Nothing changed since the last upload` and skips the upload's apply; an older Instance that does not answer this still applies. A field a plan removes reads `<field> (removed)` rather than as a plain change (#31).

### `template check` and `template pack` take a `.js` config file

A config file under a template's `files/` may end in `.js`, for an application that reads its config as a JavaScript module. Every other rule for a config file is unchanged, and other scripts (`.sh`, `.py`, `.mjs`, `.cjs`, `.ts`) are still refused (ADR-0083).

## 0.0.2-beta.3

### `cloudgate link --whole-project`, `cloudgate config pull` and `cloudgate config plan`: a Project folder

A folder can be linked to a whole Project rather than one Service, making it a **Project folder**, usually a monorepo's root (ADR-0080).

- **`link --whole-project`** asks for the Organization, Project and Environment, never a Service, and saves the Project config as `cloudgate.yaml` there, a working copy Cloudgate never reads on its own. The link records the config's version and the SHA-256 of the text written, and `.gitignore` gains `/cloudgate.yaml` beside `.cloudgate/`, keeping lines already there. A `cloudgate.yaml` already there that is not the one downloaded is asked about, or refused without a terminal unless `--yes`. A Project whose config is kept in a repository is refused (exit 1), naming the repository and the console's Move into Cloudgate.
- **`config pull`** replaces the nearest Project folder's `cloudgate.yaml` with the Project config and records its version. A copy edited since its download is asked about first; without a terminal it is refused (exit 2) unless `--yes`. Outside a Project folder it is refused (exit 2).
- **`config plan`** sends the Project folder's `cloudgate.yaml` to Cloudgate as a plan, naming the version it was downloaded at, prints what each Environment's plan creates, changes and destroys, and applies it on a yes. A Service it destroys, or upgrades to a new major version, is applied only once its Config name is typed. Without a terminal it is refused (exit 2) unless `--yes`, and `--yes` still refuses a plan that destroys or makes a major upgrade, naming each (exit 2). A copy the Project config has moved on from is refused (exit 1), sending nothing, pointing to `config pull`. After applying, the link records the new version. A run that applies nothing, on a no, a mistyped name or a refusal, dismisses the plans it sent, so none is left open in the console; a role that cannot dismiss is told they are left open.
- **In a Project folder**, `status`, `logs` and `vars` ask for the Service, or take `--service`, and without a terminal refuse (exit 2) when it is missing. An app folder's own link still wins over the Project folder's.
- **`deploy` in a Project folder** first runs the same plan step as `config plan` (`--yes` as there). Then it uploads the whole folder, less what an upload always leaves out, to each app whose config entry names a subfolder of it (`source: { folder: apps/web }`), with that subfolder as the build path, builds each, waits for each app's own running build first, and follows every build to its end. Apps from a repository or an image, console-managed entries, databases and buckets are listed as skipped and sent nothing. A subfolder that is not there is refused before the plan is sent, so nothing is created or uploaded, naming its app (exit 1). It prints one line per app at the end and exits 0 only when every build is done; `--detach` stops once every build is queued, and `--service` deploys one app only. A `[folder]` there is refused (exit 2): a Project folder is deployed whole.
- **A first `deploy` in a folder with no link**, in a terminal and with no target flag or `CLOUDGATE_ORG`/`_PROJECT`/`_ENV`/`_SERVICE`, asks which Project, listing the one whose config this repository keeps first, plus "Create a new Project". For an existing Project it asks "One app or the whole Project?", one app by default: one app asks the Environment and Service and saves a one-Service link, as before; the whole Project makes the folder a Project folder as `link --whole-project` does, then deploys it whole. A Project whose config is kept in a repository is deployed as one app, saying why. Without a terminal, or with a target flag or variable, nothing new is asked.
- **"Create a new Project"** at that first `deploy` asks the Project's name (the folder's by default) and, once, where its apps run: one of the Organization's deploy Servers that is ready, or a Cloud account and a region. It makes the Project, one Environment named `production` with that Deploy target, and a Cloudgate-kept config holding a starter text: no app yet, and one commented example of an app built from a subfolder (`source: { folder: apps/web }`). The folder becomes its Project folder with that text as `cloudgate.yaml`, and `deploy` ends saying to add your apps there and run it again; run unchanged, it plans nothing and builds nothing. A name already used in the Organization is asked again. Without `project: create` it is refused, naming the statement (exit 1). With no Server or Cloud account to pick it is refused before anything is made, pointing to the console (exit 1). A `cloudgate.yaml` already in the folder is asked about before anything is made. A failure after the Project is made says what was made and how to finish it or delete it in the console (exit 1).

### `test-values.yaml`: a template folder's values for `template try`

A template folder may hold `test-values.yaml`, a map of an `ask` input's name to the text `template try` uses for it (ADR-0078).

- **Try uses it first.** `template try` gives an `ask` input its value from the file, before the ask's default and before a sample, and every value still passes the ask's own rule. Each value is read as text as written. A name in the file that is not an `ask` input fails `try`, naming it, before anything starts.
- **Check and pack skip it.** `template check` accepts a folder holding it by that exact name and skips it, as it does the website's `index.md` and `screenshots/`, and `template pack` leaves it out of `catalogue.zip`. A `catalogue.zip` that holds it is still refused whole.

### `cloudgate template try`: a Template's compose part started on the local Docker

`cloudgate template try <template folder>` starts a Template's compose part on this computer's Docker the way an Instance would, checks that each Domain answers, and removes everything. It needs no Instance and no login.

- **The check first.** A Template that `template check` would hide is refused with the check's own reason (exit 1). A Template with no compose part prints `<id>: no compose part, nothing to try` and exits 0.
- **Values as setup makes them**, by Cloudgate's own code: generated inputs are generated, a `{{domains.<name>.url}}` is `http://localhost:<port>` and `.host` is `localhost`, and an `ask` input takes its value in the folder's `test-values.yaml`, else its default, else a sample (`try@example.com`, `https://example.com` or `1` for a format, a string made from its pattern, otherwise `try`). An input with no value `try` can use fails the run, naming it, and an `ask` input among them as one to add to `test-values.yaml`.
- **An Instance's stack layout.** The compose file gets a Server's restart and log defaults and no Traefik; each Domain's container port is published on a free `127.0.0.1` port. It sits in a temporary `code/` folder beside its `.env` and `files/`, so `../files/…` mounts resolve as on a Server.
- **One line per Domain.** After `docker compose up --wait`, each Domain is asked every 2 seconds, without following redirects, until it answers anything but a 5xx: `✓ <service>:<port><path>`, or `✗ <service>:<port><path>: <the last status, or "no answer">`. Exit 0 when every Domain passes, 1 otherwise.
- **Says why on failure.** When `up --wait` fails, a Domain never passes or the time runs out, it prints `docker compose ps --all` and `docker compose logs --no-color` for the project before removing it.
- **A time limit.** The whole run, image pulls included, may take 10 minutes; `--timeout <minutes>` changes that. Past it, the run stops (a `docker compose up` still pulling is ended, and a probe never waits past it) and exits 1. The failure output gets 30 seconds per command and the removal 5 minutes, so a Docker that hangs cannot hold a runner; a removal cut short prints the command that finishes it. `--timeout 0`, or a value that is not a number, is wrong use (exit 2).
- **Always removed.** After a pass, a fail, the time limit or Ctrl-C, the project is removed with `docker compose down --volumes --remove-orphans` and its folder deleted. Ctrl-C exits 130 once it is gone; a second Ctrl-C ends the CLI at once.
- **Needs Docker with Compose 2.1.1 or newer**, the first with `up --wait`. Without Docker, or with an older Compose or one whose version does not read as a version, it exits 1 naming what to install.

### `cloudgate deploy` uploads only the files that changed

`deploy` now sends a list of the folder's files with the SHA-256 of each, asks the Instance which ones its build host lacks or holds different, and uploads only those. Files deleted locally are deleted on the Instance too, and the new tree replaces the old one only once every file matches. It says what it sent: `Uploading 3 changed files, 12.0 kB (211 unchanged, 1 deleted)…`, and the size it gives, there and in `--full`'s line, and the 100 MB warning are about the zip actually sent, not the files in it.

- **`--full`** sends every file through the full upload, as before.
- **An Instance older than 0.2.0** gets the full upload, with no error and no question. 0.1.0 is still the lowest Instance version this CLI works with.
- **If the apply is refused** because the build host's files changed during the upload, or the apply failed there, `deploy` prints the Instance's reason and compares once more; a second refusal fails with exit 1.
- `--detach --json` is unchanged.

## 0.0.2-beta.2

### `cloudgate template pack`: the release's catalogue.zip, built by Cloudgate's own builder

`cloudgate template pack <folder> <out> [--revision <sha>]` builds the `catalogue.zip` a `cg-templates` release publishes (ADR-0072) from a template folder or a folder of template folders, so CI publishes with the same builder Cloudgate's check reads.

- **Checked before it is written.** It runs `template check`'s check on the zip first. If the zip is refused as a whole, or any template would be hidden (each printed as `✗ <id>: <reason>`), it writes nothing and exits 1, saying `<out>` was not written. A folder holding no template is refused the same way, since an empty release would take every template away from every install.
- **What it writes.** One `catalogue.json` index and `templates/<id>/…` per template, leaving the website's `index.md` and `screenshots/` out. It prints `✓ <id>` for each template packed, then `✓ Packed <n> templates into <out>`.
- **One revision.** `--revision <sha>` is the revision every template is published at, usually the release's commit; without it, `unpublished`.

### `cloudgate template check`: a template checked as Cloudgate will read it

`cloudgate template check <path>` runs Cloudgate's own Template check on a `catalogue.zip`, one template folder, or a folder of template folders, and needs no Instance and no key. It prints `✓ <id>` for each template Cloudgate would offer and `✗ <id>: <reason>` for each it would hide, and exits 1 if any is hidden or the catalogue is refused as a whole. The check is the backend's own, bundled into the CLI, so it is the Cloudgate version the CLI was built with that judges; `cg-templates` CI runs it on every pull request.

- **A folder is checked as the catalogue.zip it would be packed into** (ADR-0072). The website's `index.md` and `screenshots/` beside a template's files are skipped; any other file a template does not have (a `notes.txt`, a second compose file, a script under `files/`, a config file its `template.yaml` does not list) refuses the whole catalogue, naming the file, and exits 1.
- **A `catalogue.json`**, the format before ADR-0072, is refused with a message naming `catalogue.zip`.

## 0.0.2-beta.1

### `cloudgate logout`: the key deleted on the Instance, and the login forgotten here

`cloudgate logout [--instance <url> | --all]` deletes this computer's key on the Instance, then forgets the login. Without a flag it logs out of the Instance the folder would use (the Folder link's, else the current one); `--instance` names another, and `--all` logs out of every saved Instance.

- **This computer is always left clean.** When the Instance can't be reached (or refuses the delete), the login is still forgotten, and the run says `Error: its key was not deleted on <instance>: …` with a hint to delete it in the console, and exits 1. With `--all` the other Instances are still logged out of.
- **A key that had already ended** (it ran out, or was deleted in the console) is a clean logout: forgotten, exit 0.
- **Older Instances too.** `logout` is the one command that works against an Instance older than this CLI supports.
- **Not with `CLOUDGATE_KEY`.** That key is never saved, so there is nothing to log out of; `logout` refuses with exit 2 rather than delete a key a CI job may share. Delete it in the console, or unset the variable to log out of a saved login.
- **Not logged in** to the Instance is exit 0, "nothing to do".
- Needs an Instance that lets a key delete itself (this release's server change); an older one refuses the delete, which is reported as above.

### `cloudgate logs`: a Service's Runtime log, or a Deployment log

`cloudgate logs` prints the last 100 lines of the Service's Runtime log, what it writes while it runs; `-n/--lines <1–10000>` changes how many, and `-f/--follow` keeps printing new lines until Ctrl-C (exit 130). The Service is found the shared way: flags, `CLOUDGATE_*`, then the nearest link. Text only, no `--json`: log lines go to stdout and nothing else does, so it pipes into `grep`.

- **On a Server and in a Cloud account alike.** A Service on a Server (or on the Instance's own host) is read from its Swarm service's log, `-n` lines in all even when it runs several tasks. One in a Cloud account is read from its log group, from the last few minutes, and from the last hour when those hold fewer than `-n` lines (an hour is as far back as the Instance reads one, so a Service quiet for longer prints fewer; on Google Cloud, what the Instance has read since it first watched the Service); with `-f` it is read again every two seconds, each line printed once.
- **`--deployment [id]`** prints a Deployment log instead: the tail of the one `[id]` names, or of the Service's latest Deployment, and exits 1 when there is none. With `-f` it follows that Deployment from its first line and ends by itself when the Instance says it finished, though the log stream never closes; it then says how it ended (`Deployment <id> done`, or `failed`) and exits 0, since it reports and does not judge. This is the command `deploy` names after a Ctrl-C.
- An Application's Runtime log only: another kind of Service is refused with exit 1, pointing at the console (a Compose stack's Deployment logs can still be read with `--deployment`).
- `-n` outside 1–10000, or an id without `--deployment`, is wrong use: exit 2.

### `cloudgate deploy` refuses or asks before an upload that would surprise someone

- **Applications only.** A Compose stack or a Database is refused, naming its kind (`Error: shop-stack is a Compose stack; cloudgate deploy uploads to Applications only`), exit 1.
- **A git or image source is switched only on a yes.** In a terminal it asks once, showing the current source: `api builds from github octabyte-io/shop. Deploying this folder switches it to uploaded files. Continue?`; no uploads nothing and exits 1. With no terminal it refuses with exit 2 naming `--switch-source`, which is the yes in CI. A Service already on uploaded files, or a new one with no source chosen yet, asks nothing.
- **A source the Project config's file owns is refused every time**, `--switch-source` or not: when the Project config is kept in a repository and names a repository as the Service's source, its next plan would put that back, so the entry must become `managed: console` first. A repository-kept config that could not be read is refused the same way (`… could not be read, so whether it names api's source is not known`), rather than uploaded past unseen. A config Cloudgate keeps is rewritten by the upload itself, as by any console change, so that Service is asked about like any git source.
- **It never uploads during a build.** When the Service has a Deployment pending or running, it prints `waiting for Deployment <id> to finish` and waits, then uploads; if a build starts between the check and the upload, the Instance's refusal is waited out the same way. It goes ahead without waiting, with a warning naming it, past a Deployment held by a plan or pending or running for more than 60 minutes. Ctrl-C while waiting exits 130 with nothing uploaded.
- **An unlinked folder in a terminal** is asked the `link` questions, linked (`✓ Linked ./ to …`), then deployed. With no terminal it still refuses naming the first missing flag, and it never creates a Service.

### `cloudgate deploy`: upload a folder, start a Deployment, follow it to its end

`cloudgate deploy [folder]` in a linked folder uploads the folder as it is on disk, starts a Deployment of its Service, prints the Deployment log as it is written, and exits 0 only if the Deployment ends done.

- **Where it goes.** The same target lookup as `link` (flags, `CLOUDGATE_*`, the nearest link); `--env <name|id>` deploys the same Config name in another Environment. No confirmation for any Environment, production included. One line says where, before anything is uploaded: `Deploying ./ to api in staging of Project shop on cloudgate.octabyte.app`.
- **Which folder.** The one holding the nearest `.cloudgate/`, never the subfolder you stand in; `[folder]` names another (and its own link, if it has one, picks the Service); with no link, the current folder. It lands at the build root.
- **Files left out.** `.git/` and `.cloudgate/` always; anything any `.gitignore` in the folder lists, whether or not it is a repository; anything a `.cloudgateignore` lists (same syntax, applied on top, so its `!` brings back what a `.gitignore` left out); and `.env` and `.env.*` except `.env.example`, with one line naming them and pointing at `cloudgate vars set` (`!.env` in a `.cloudgateignore` brings one back). Uncommitted and untracked files nothing ignores are included, `node_modules` has no rule of its own, and `cloudgate.yaml` is uploaded like any file and never read. Symlinks are left out with a warning naming them; file modes are not kept.
- **Size.** It always says how many files and how big; above 100 MB it warns, names the five biggest folders, and goes on.
- **Upload, then deploy.** Two calls. If the second fails, it says the files are uploaded and to run `cloudgate deploy` again, and exits 1.
- **The wait.** It follows the Deployment log on stdout and asks the Instance for the Deployment's status alongside, so it ends when the Deployment is done, failed or cancelled even though the log stream itself never closes. Done exits 0 (`✓ Deployment <id> done in 1m 42s`); failed or cancelled exits 1.
- **`--detach`** prints the Deployment, its status and its page in the console, and exits 0 once it is queued; `--detach --json` prints the same as one JSON object for scripts.
- **Ctrl-C** stops watching only (exit 130): the build goes on, and it prints `cloudgate logs --deployment <id> -f` and where in the console to cancel it.
- A role that may not deploy gets the Instance's 403 and the "ask an owner" hint, exit 1.

### `cloudgate status`: one Service's whole picture

`cloudgate status [--json]` prints the Service and its kind, its Environment, Project and Instance, its state (`running`, `stopped`, … as the console shows it), where its source comes from (uploaded files, a git repository, an image), its Domains and its latest Deployment (id, status, how long ago). It finds the Service the shared way: flags, `CLOUDGATE_*`, then the nearest link.

- **It reports and does not judge.** It exits 0 whenever it could read the facts, also for a stopped Service or one whose last Deployment failed. A refused read gets the usual error and hint, and exit 1.
- **`--json`** prints the same facts as one object (`instance`, `organization`, `project`, `environment`, `service`, `state`, `source`, `domains`, `latestDeployment`), with nothing else on stdout.
- **Every kind.** An Application or a Compose stack shows its Domains and its latest Deployment; a database shows the image it runs, and has no Domains or Deployment of its own to show. A plain git URL is never printed, since it may hold a credential.
- **No value is printed.** The reads keep only the fields `status` shows, so a Service's variables and a database's password never reach the terminal.

### `cloudgate vars`: a Service's own variables, set by name and never shown

`cloudgate vars list`, `vars set KEY=VALUE […]`, `vars set KEY` and `vars unset KEY […]` reach the Service's own runtime variables in the Environment `--env` or the Folder link picks. No value is ever printed, not even back in a refusal of a misused `KEY=VALUE`, which quotes it as `KEY=…`.

- **`vars list`** prints each name with `linked to <service>.<output>` for a name wired to an Output, or `set`. `--json` prints entries with `name` and `linkedTo` (`"db.url"` or `null`), and nothing else on stdout.
- **`vars set KEY=VALUE`** splits each pair at its first `=`, so a value may hold `=`. It changes only the keys it names, so two people setting different keys never overwrite each other.
- **`vars set KEY`** asks for the value with hidden typing in a terminal, and otherwise reads it from stdin (`printf %s "$STRIPE_KEY" | cloudgate vars set STRIPE_KEY`), dropping one last line break. An empty stdin, or a terminal with `--no-input` or `CI`, is refused with exit 2, so a secret never needs to be in your shell history.
- **A name wired to an Output is refused** with exit 1, naming its Output (`Error: DATABASE_URL is linked to db.url …`). Change the link in the Project config.
- **Nothing redeploys.** Each change ends with "Run cloudgate deploy to pick it up."
- **Applications only.** Any other kind of Service is refused, naming its kind. The Environment's and Project's shared variables, build arguments and build secrets stay in the console. There is no `vars get` or `pull`.

### `cloudgate login`, saved Instances, `instance list` and `instance use`

`cloudgate login [--instance <url>]` logs in through the browser: it prints `Open <instance>/device and enter the code  WDJB-MJHT`, you check the code in the console on any device (so it works over SSH) and approve, and this computer gets a Personal key that ends 90 days after login. It needs a server with the device login (see the root `CHANGELOG.md`).

- **Which Instance.** `--instance`, then `CLOUDGATE_INSTANCE`, then `https://cloudgate.octabyte.app`. The Instance is checked before anything is asked or saved, as every command does. A login made becomes the current Instance.
- **Where the key goes.** The system keychain (`@napi-rs/keyring`, the package's one dependency, optional and native). Where there is none (a server over SSH, a container), a `credentials.json` at mode 0600 in the settings folder, with a one-line notice saying so. The rest (which Instances, the current one, each login's email and key end) is in `instances.json` beside it, never a key.
- **Logging in again** on the same Instance replaces that login, and the key it replaces is deleted on the Instance once the new one is minted.
- **A denied or expired code** exits 3 and saves nothing. The CLI never starts a login by itself.
- **Several Instances.** One login per Instance, saved by address. `cloudgate instance list [--json]` shows them and marks the current one with `*`; it asks no Instance. `cloudgate instance use <url>` makes one current, and refuses with exit 3, naming the login to run, an Instance you are not logged in to.
- **Which Instance a command uses** is now `--instance`, `CLOUDGATE_INSTANCE`, the nearest Folder link, the current Instance, then the hosted one. With `CLOUDGATE_KEY` set the current Instance and saved logins are ignored, and the key is never saved.
- **`whoami`** reads a saved login; `--json` reports `keyFrom: "login"` for it (`"env"` for `CLOUDGATE_KEY`).
- **An ended login.** A saved key the Instance no longer accepts (it ran out, or was deleted in the console) is forgotten, and the command exits 3 with `Error: your login to <instance> has ended` and `Run: cloudgate login --instance <instance>`.

### `cloudgate link` and `cloudgate unlink`: a folder tied to one Service

`cloudgate link` saves a Folder link in `.cloudgate/link.json` and adds `.cloudgate/` to `.gitignore`, so the commands to come (`deploy`, `status`, `logs`, `vars`) need no flags in that folder. `cloudgate unlink` deletes it.

- **What a link holds.** The Instance address, the Organization, Project and default Environment ids, and the Service's Config name rather than its id, so `--env production` reaches the same Service in another Environment. Display names are kept for printing only. The Project config is never changed.
- **In a terminal**, `link` asks for the Organization (skipped when you are in only one), the Project, the Environment and the Service, skipping any a flag answers. The Project whose config is kept in this folder's git repository, at or above the folder, is listed first. It asks before replacing a link.
- **With no terminal, or with `--yes`**, it asks nothing: a missing value is refused with exit 2, naming its flag and variable (`Error: no Project. Pass --project or set CLOUDGATE_PROJECT.`). Replacing an existing link needs `--yes`.
- **It never creates a Service.** An Environment with none, or a name that matches none, is refused and points to the console.
- **Picking the Service.** `--org`, `--project`, `--env` and `--service` (or `CLOUDGATE_ORG`, `_PROJECT`, `_ENV`, `_SERVICE`), then the nearest link at or above the current folder. A flag wins over its variable, and both win over the link. Each value is tried as an id, then as a name ignoring case; a Service by its Config name. A name two share is refused, naming their ids. In a monorepo each folder's own link wins. These flags are accepted only on `link` (and, as they land, `deploy`, `status`, `logs` and `vars`).
- **Which Instance, with a link.** The nearest link's Instance comes after `--instance` and `CLOUDGATE_INSTANCE`. A flag or variable naming a different Instance from the link is refused with exit 2, naming both. With no `CLOUDGATE_KEY`, a linked folder's commands refuse with exit 3 and name the `cloudgate login --instance …` to run.
- **`unlink` makes no request.** It removes the link this folder uses, its own or the nearest above, needs no key, and says nothing changed on the Instance. Unlinking an unlinked folder exits 0.
- **Another Organization than your default.** Every request about a target names its Organization (`x-organization-id`). A refusal because you are not a member of it says to check `--org`, `CLOUDGATE_ORG` or the link.

### The CLI checks an Instance before it sends your key

Before any request that carries a key, every command asks the address the public "this is a Cloudgate" question, without the key. Anything else at the address is refused with exit 1 (`Error: <url> is not a Cloudgate`), and it never sees the key.

- **Addresses.** An address without a scheme gets `https://`, and only the origin is kept, so `cloud.acme.dev` and a console URL pasted from the address bar both work. `Using instance` prints the address as kept.
- **Plain `http://` is refused** with exit 2 before anything is sent, except for `localhost` and `127.0.0.1`. `--allow-http` allows it for any host, on any command.
- **Version compatibility.** The CLI carries the lowest server version it works with (0.1.0, the first with the routes its commands call). An older Instance is refused with exit 1, naming its version and the one the CLI needs. A newer Instance is fine.
- **Redirects are not followed**, so a key is never carried to another address.

### `cloudgate whoami` with a Personal key from `CLOUDGATE_KEY`

`CLOUDGATE_KEY=… npx @octabyte-io/cloudgate whoami` prints the Instance, your email, the Organization in use and when your key ends. `--json` prints the same as one JSON object, adding `keyFrom` (`"env"` for `CLOUDGATE_KEY`).

- **Which Instance.** `--instance`, then `CLOUDGATE_INSTANCE`, then `https://cloudgate.octabyte.app`. Every run names it on stderr as `Using instance <url>`. The key is never saved.
- **Output you can pipe.** Data goes to stdout; everything else goes to stderr. Colour only in a terminal, and never with `NO_COLOR` or `--no-color`. No spinner outside a terminal or with `CI` set.
- **Errors.** An Instance's refusal prints `Error: <message>` on stderr, plus one hint line when the CLI knows a fix. With `--json`, stdout stays empty on error.
- **Exit codes.** 0 it worked, 1 it failed or was refused, 2 wrong use or input missing with no one to ask, 3 not logged in or the key was refused, 130 Ctrl-C.
- **Node 22 or newer.** An older Node is refused with a message naming both versions.

### A notice when a newer CLI is on npm

In a terminal, when npm has a newer `@octabyte-io/cloudgate` than the one running, the CLI says so on stderr after the command's own output, with the command to update:

```
A new version is out: 0.4.0 (you have 0.3.2).
Update: npm install -g @octabyte-io/cloudgate@latest
```

- **At most once a day.** npm is asked at most once every 24 hours and the notice is shown at most once every 24 hours. Both times are kept in `update-check.json` in the CLI's settings folder: `CLOUDGATE_CONFIG_DIR`, else `$XDG_CONFIG_HOME/cloudgate/` (default `~/.config/cloudgate/`) on Linux and macOS and `%APPDATA%\cloudgate\` on Windows.
- **Never in CI or a pipe.** Silent, and npm is not asked, when `CI` is set, when stdout or stderr is not a terminal, or when `CLOUDGATE_NO_UPDATE_NOTIFIER` is set.
- **npm's version only.** The comparison is with npm's `latest`, or with `next` as well when you already run a prerelease (the command then says `@next`); never with the Instance's version.
- **Never in the way.** npm is asked while the command runs; when the command finishes first the question is dropped and asked again next time. A failed check is silent and never changes the exit code. There is no self-update and no `upgrade` command.
