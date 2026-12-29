# Changelog

## Unreleased

## 0.3.19 (2026-12-29)

### The Operator page's Organizations list is a table again on a laptop

The list needed more width than the settings screen gives it, so every Organization stacked into a phone's label and value rows on a desktop. Plan and State now share a column, long names and addresses are cut with the whole value on hover, and the list stays a table at every width that shows the settings list beside it. Created, then Servers, give way first in a narrow window; both are on the Organization's detail page.

**What to do on upgrade**: nothing.

## 0.3.18 (2026-12-29)

### A saved console domain works for sign-in and live screens, on any plan

Saving a **Console domain** used to serve the console on it while every sign-in there was refused, until a license or a `TRUSTED_ORIGINS` edit and a restart, and even then the live screens stayed blank. Saving the domain is now the whole job (spec #232, ADR-0098). Once its DNS resolves and its certificate is issued:

- **Sign-in works there**, on any plan. The saved domain's origin is trusted for as long as it is saved, and changing or clearing it stops trusting the old one (#234).
- **Live screens stream there**: logs, terminals and stats dial the domain the page was opened on, and Traefik routes them to the backend (#233, #235). The CLI streams on whichever address it logged in to.
- **The install address keeps working** as it did, so a DNS mistake never locks you out.

**What to do on upgrade**: nothing. A console domain saved before the upgrade gets its live-screen routes when the backend starts.

### Template logos are fetched by the backend, not shipped in the catalogue

Logos were most of the Template catalogue's size, and a catalogue over 10 MB is refused. Cloudgate now also reads a catalogue that names each logo by its hash and holds none, and the backend fetches each logo once from its **Logo address**, checks it, keeps it in the database and serves it itself, so users' browsers never contact another host (spec #239, ADR-0099, #242). A new catalogue's logos are fetched in the background, and one that cannot be fetched shows a generic icon and is tried again after ten minutes (#243). The catalogue is checked for a newer release at most once a day, not once an hour (#240). The catalogue an install holds today keeps working.

The Logo address is `https://cgt.octabyte.io/logos/` for the official catalogue. `CLOUDGATE_TEMPLATES_LOGOS_URL` in `/etc/default/cloudgate-backend` names another; it must end in `/`.

**What to do on upgrade**: nothing. If your platform host limits outbound traffic, allow `cgt.octabyte.io`; if you mirror the catalogue, mirror its `logos/` folder too and set `CLOUDGATE_TEMPLATES_LOGOS_URL`. Without either, Templates still work, with generic icons once the catalogue names its logos by hash.

### Long settings screens are split into tabs

Settings → Instance, Traefik and Account were one long scroll of cards each. Each is now split into tabs under its header: Instance has Overview, Address and domain, Builds and previews, GPU, and Danger zone. Tabs that do not fit sit under a **More** menu, the open tab is in the page's address, and an unsaved edit survives a look at another tab. Links from elsewhere in the console open the right tab (#247, #258).

**What to do on upgrade**: nothing.

### The Operator page shows each Organization in full

On the Hosted instance, the Operator page's Organizations list is now a table sorted by **Last sign-in**, with a search that matches any person in an Organization and an All, Trial, Paid and Needs attention filter. Each Organization opens a detail page with its billing, usage counts, people (role, sign-in method, 2FA, Last sign-in) and **Operator history**, every Operator write on it, newest first. Suspend, Lift, Enterprise and Forward abuse report move to that page (spec #249, ADR-0100, #256, #257). Last sign-in is recorded from this version on, so it reads "Not recorded yet" until a person next signs in.

**What to do on upgrade**: nothing.

### A new backdrop on the sign-in screens

Sign in, sign up and the password screens stand in front of a new line drawing, racks on floating islands above a planet, in light and dark (#230).

**What to do on upgrade**: nothing.

### The home search finds Services, Templates and settings

The search bar on the Organization home, and ⌘K from any page, found only Projects, Environments, Servers and the main pages. It now also finds every Service you can see (Applications, databases and Compose stacks, each named with its Project and Environment), the Templates in the catalogue, and the settings: every section you are shown, by its name or by what is on it ("2fa", "domain", "invite"), with Account's cards opening right at the card. Results sit under a heading per kind, five each, and `svc:`, `tpl:` and `set:` list one kind in full.

**What to do on upgrade**: nothing.

### The install runs on newer Ubuntu releases, with a warning

The one-command install refused every Ubuntu but 24.04 and 26.04, so a platform host on 26.10 could not install at all. Any Ubuntu from 24.04 up now installs: 24.04 and 26.04 as before, and the others (24.10, 25.04, 26.10 and so on) with a warning that they are not tested and that a production host belongs on an LTS release. An older Ubuntu or another distribution is still refused, and `CLOUDGATE_SKIP_OS_CHECK=1` now installs there anyway, at the operator's own risk (ADR-0097).

**What to do on upgrade**: nothing.

## 0.3.17 (2026-12-04)

### Buy says what the Starter plan is

A Buy with no plan also starts the Starter plan, in its Free trial when one is available, and first-time buyers thought they were buying a Server only. The Buy summary (on Buy a Server and in the get-started wizard) and the Getting started Server step now name the Starter plan, and a popover on the words "Starter plan", opening on hover or press, explains it: that Buy starts it, when the trial ends and what it costs after, the one-trial-per-card rule, and that the Server is a separate, optional purchase, since a server from any provider connects and works the same. With the trial used, it says the Starter plan is paid from today. The Server step's button reads **Buy and start Free trial**, like the summary's, and its trial length comes from the trial dates instead of a fixed "30 days" (#227, #228).

**What to do on upgrade**: nothing.

### What deleting a Server takes sits beside Backups

The red deletion box beside Buy read as an error, and its "backups" as Cloudgate's own volume and database backups. It becomes a quiet line under Buy, and what a Server's own backups lose when it is deleted moves into the Backups note, shown while backups are on, and into the turn-on-backups dialog on a Bought Server (#228).

**What to do on upgrade**: nothing.

### The support address where new customers get stuck

"Need help? Email support@octabyte.io." now sits at the foot of the Getting started checklist, under the get-started wizard's steps, under the Bought Servers list and in a Bought Server's aside (#228).

**What to do on upgrade**: nothing.

## 0.3.16 (2026-12-04)

### A design pass across the console

Every page of the console was checked against the design system and tidied inside it (#218, #219, #220, #221, #222, #224):

- **Organization home and Getting started**: the checklist card sits apart from the cards under it, its progress bar beside the count it pictures, and the next step is the page's one primary button. On a phone its rows wrap their button under the sentence, and the auth backdrop steps back to half strength so it no longer runs through the heading.
- **Projects, Environments, Services and Deployments**: shorter ledes and banners, one status dot per Deployment row, `<1s` for a sub-second Deployment, three of the six Services header actions folded into a **More** menu, only **Deploy** on a never-deployed Compose stack, and an Application with no source offers **Choose a source** in its empty Deployments list. Unsaved Compose file edits are guarded, and Template logos get a light tile in dark mode.
- **Servers, Bought Servers, Buy a Server and Agents**: prices with cents are written to the cent, each Server being bought has its own row and a named Cancel, the Reachable tile says out of how many, and the Agents actions no longer strand Delete on a phone.
- **Settings and the Operator page**: Members and Organizations move row actions into the row menu; the audit log marks refused and failed entries with a pill; Notifications no longer doubles a channel's leading `#`. The Operator's Organizations become a searchable list, and its Bought Servers table fits its card.
- **Accessibility**: inline links are underlined at rest, headings no longer skip a level, and every enabled button, menu row and checkable control shows the pointer.

**What to do on upgrade**: nothing.

### Motion where content changes

Stepper bodies, a card's Edit view, an opened details body, a backup or purchase that arrives while a page is open, and Buy's monthly total now fade or rise in instead of snapping. Stepper marks change colour over 200ms, and a Meter's fill moves without resizing (#220, #223).

**What to do on upgrade**: nothing.

### The Request logging message points to the right place

"Request logging is off" always said to turn it on with the Request logging card above, even where that card shows no switch or there is no card. It now says the card above explains why, or links an Owner or Admin to the Requests page (#225).

**What to do on upgrade**: nothing.

## 0.3.15 (2026-11-30)

### A Getting started checklist takes a new Organization to its first live app

An Owner or Admin sees a **Getting started checklist** on top of the Organization home, its next step highlighted, until every step is done or they dismiss it (spec #205, #208). Each step is ticked from the Organization's own data, never stored, and its button opens the screen that does it; nothing else in the console waits on it. Dismiss is per person and per Organization, and **Show Getting started** on Help & support brings it back.

- **Get a Server**: on the Hosted instance the step opens on **Closest and Cheapest** with Cheapest picked and buys it in place, Checkout returning to the home; a Bought Server being made shows its stage there, and the step ticks once it is Ready (#209). **Use my own machine** is the smaller choice, or the primary one when no Server can be bought. On a Self-hosted instance the platform host counts as the Server from the first sign-in, with the Same-machine warning under it (#211).
- **Deploy your first app**: opens into three tabs, **With your AI agent**, **From a Template** and **From your terminal**. The commands and the agent prompt name the console's own address, and the agent deploys with `cloudgate deploy --new-project <name> --no-input` (CLI 0.1.3). The step ticks within seconds of a Deployment succeeding anywhere (#210).
- **Then**: add your own domain, invite a teammate and get alerts when something breaks. A Self-hosted instance also asks for the console domain with HTTPS and email (naming `MAIL_PROVIDER` when it is not set), and offers an optional second Server that is never counted (#211).

**What to do on upgrade**: nothing.

### Every Buy form opens on Cheapest

The Buy screen, the Get started wizard's buy step and the checklist's Server step open with Cheapest picked, its place and size set, beside Closest; every other place and size stays one click away (#206).

**What to do on upgrade**: nothing.

## 0.3.14 (2026-11-28)

### Bought Servers get their own page, and each Bought Server its own tab

An Organization where buying a Server is offered has a **Bought Servers** page in its rail, listing every Bought Server with its stage, size and price, and a one-sentence total (#196, #197, #199). A Deleting one is left out of the count and total. When **Buy a Server** is off, the page says why. Each Bought Server has its own **Bought Server** tab, naming its Location, Server image and size, with its backups, size and price; Settings points to it, and the change and Restore emails link to it (#198). Three Bought Server messages that said the wrong thing are fixed (#195).

**What to do on upgrade**: nothing.

### Agents read a Service's Runtime log and container metrics

An Agent has a **Can read runtime logs** switch, off by default, set in the create dialog or on the Agent's row (ADR-0095, #190). With it on, `read_runtime_log` reads a granted Service's Runtime log. `get_service_metrics` gives a summary of a granted Service's container metrics, summed over every container it runs, never a Server's (ADR-0096, #191, #192).

**What to do on upgrade**: nothing.

### A Bought Server's backups can be listed, taken now and restored

A Bought Server's settings list its **Server backups** while its backups are on, newest first, with **Being made** for one still being made (#178). **Back up now** takes one more at once, in the same 7 slots: its confirmation names the backup it pushes out once 7 are kept, and it is refused while the Organization is frozen, the Server is not Ready or its backups are off (#179). **Restore** on a backup row asks for the Server's name and says the date, the downtime and what is lost. It takes a safety copy first, puts the disk back as it was at that backup, runs Server setup again, and redeploys every Service on the Server whose current Deployment finished after the backup, naming them in its email (ADR-0093, #180, #181). A Restore is never charged, and is refused while the Server is in maintenance.

**What to do on upgrade**: nothing.

### Release candidates, to check a version on a box before it ships

A version can be released as a candidate first, `v0.3.14-rc.1` (ADR-0094). It is tested, built and signed like a version and published as a GitHub pre-release, but it is not deployed to the Hosted instance and no install or update notice offers it. `CLOUDGATE_VERSION=v0.3.14-rc.1` installs it on a test box. **Promote release candidate** in GitHub Actions then publishes `v0.3.14` from the same commit without running the tests again, and deploys it to the Hosted instance. The install now takes a release candidate in `CLOUDGATE_VERSION` and orders it before the version it becomes. docs/deploy.md §11 has the steps.

**What to do on upgrade**: nothing.

### The file editor scrolls sideways again, with a Wrap lines switch

An editable file (a Compose file, the project config, a Traefik file) no longer wraps long lines by default: it scrolls sideways inside its own box, so YAML indentation and a parser's column numbers read as written. A **Wrap lines** switch under the editor turns wrapping on, and this browser remembers it for every editor. Read-only views (diffs, converted files, plan copies) still always wrap.

**What to do on upgrade**: nothing.

### Nothing in the console scrolls sideways

A table wider than its card no longer scrolls sideways: each row stacks into its name and actions on one line, with the other columns as labelled values under it, and the table comes back once there is room. The Servers, Backup destinations, Registries, Services, Domains and Audit log tables were reshaped so they stay tables at laptop width (the SSH address moves under the Server's name, region under the endpoint, username under the registry, Created under the type). Compose files, project config, converted files, diffs and other code views wrap long lines at their indentation instead of scrolling. The Create an Agent dialog, option details in pickers, the resource switcher on a phone and a long search in ⌘K no longer run past their box.

**What to do on upgrade**: nothing.

### Console copy says what the console does

Six messages were corrected (#187). Server setup names its eight steps, not six. The **Docker cleanup ran** notification hint says the nightly prune removes stopped containers, unused images and build cache, never volumes. A Compose stack's Source form calls it a Compose stack. The forward-auth note under a running proxy on a lapsed plan says removing the proxy makes its gated Domains fail every request, as the remove dialog does, rather than opening them to anyone. The Console domain warning and the password-reset screen no longer name a file in Cloudgate's repository.

**What to do on upgrade**: nothing.

## 0.3.13 (2026-11-26)

### A Compose stack on a Server has a Volume backups tab

A stack on a Server gets a **Volume backups** tab (#161, #162). **Add a backup** offers **The whole stack**, the default, or **One volume**. The whole stack is a **Stack backup** (ADR-0092): one schedule and one run that stops the stack, tars every named volume under one moment folder, and starts it again, even when a tar failed. **Stop the stack while it runs** starts on when a service runs a `postgres`, `mysql`, `mariadb` or `mongo` image. One volume is picked by its service, then one of the named volumes it mounts, or typed as **Other volume**. **Restore** on a Stack backup lists the moments its destination holds and restores one whole, as one run: Remove containers (Stop on a swarm stack), each volume, then Start, with each step shown. **Remove containers** answers 409 while a Stack backup holds a stack's volumes. On a swarm stack the tab says only the copy on the stack's Server is backed up; a stack in a Cloud account has no tab.

**What to do on upgrade**: redeploy a stack once before backing it up. A deploy records each service's named volumes, and the tab says a stack last deployed on an older version hasn’t deployed successfully yet until then.

### The Same-machine warning

A Server, a Service or a Deploy target on Cloudgate's own machine says so wherever it is shown or picked, and a plan's create there carries the warning in its Notes (#146–#150). A Service on that machine goes with Cloudgate's records. Create forms and a new Environment open on the first Ready Server instead.

**What to do on upgrade**: nothing.

### `cloudgate.yml` and `.yml` template files are read

A repository's config may be `cloudgate.yml`; one holding both names uses `cloudgate.yaml` and says the other is not read (#152–#155). A template folder may spell its YAML files `.yaml` or `.yml`.

**What to do on upgrade**: nothing.

### A Compose Service may leave its file unnamed

A Compose Service with no file named finds `compose.yaml`, `compose.yml`, `docker-compose.yaml` or `docker-compose.yml` at each deploy (#156, #157).

**What to do on upgrade**: nothing.

## 0.3.12 (2026-11-21)

### The console has a Help & support page

A **Help & support** row at the foot of the Organization rail opens `/help`: the guides published on cloudgate.octabyte.io (Quickstart, User guide, how Cloudgate fits together, the CLI, MCP and agents, the API reference), the common answers (Troubleshooting, FAQ, Limits, Changelog), and the support address, support@octabyte.io, with **Email support** and a copy button. Every docs link opens in a new tab.

**What to do on upgrade**: nothing.

### A Template's page opens on cgt.octabyte.io, and a shown password is whole

A Template's name and logo open its page on the template directory's own domain, `https://cgt.octabyte.io/templates/<id>/`, rather than its GitHub Pages project address. On Get started's done card, **Show** widens the How to sign in rows to the card and wraps a long password onto more lines, where it used to end in "…".

**What to do on upgrade**: nothing.

### Smaller fixes

- The gate behind the sign-in and sign-up screens is drawn whole, its crown and keystone in view on a wide monitor, with only its sides falling off a narrow screen (#144).

**What to do on upgrade**: nothing.

## 0.3.11 (2026-11-20)

### Get started's done card says how to sign in to the app

A template may say how a person signs in once the app runs, in an optional `signIn` block in `template.yaml` (#131): the inputs holding an account made at setup, or the path where the first visit makes one. The done card shows a **How to sign in** block from it: the username and a masked password with **Show** and **Copy**, read from the stack's own variables under the stack's read, so a member that read refuses sees no password; or where to open the app to make the first account. With no `signIn`, no block. The What next list links straight to the stack's Variables tab. The template check refuses both forms at once, an input the template has no rule for or its compose file does not read, and a password that is not a secret.

**What to do on upgrade**: nothing. Templates that carry `signIn` name `cloudgate: "0.3.11"`, so an older Instance hides them for their version.

### A template's `signIn` takes the forms the catalogue needs

The template check, which an Instance and `cloudgate template check` share, takes more of `template.yaml`'s `signIn` (#140), so the templates in cg-templates can say how each app signs in. An account made at setup may name only a `password`, for an app that asks no username, and a `path` where its sign-in page is (`path: /admin`). Either form may name the Domain its path is on, `domain: <service>`, one of `domains` by its service, for an app that signs in on an admin or Keycloak Domain. A password held in a `value` input is taken when its text is exactly one reference to a secret input, `{ value: "{{ADMIN_PASSWORD_RANDOM}}" }`; any other value is still refused as not a secret, as is a `domain` that `domains` does not list or that several of its Domains share. Get started's done card follows: no Username row when the template names none, **Open /admin** under an account made at setup with a path or a Domain, shown even to a member who cannot read the stack's variables, and either form's Open link on the named Domain.

**What to do on upgrade**: nothing.

### A stack's Config files tab edits the files its Template shipped

A Template's config files were kept as the stack's file mounts but never shown on the stack's page, so changing one meant SSH and an edit Cloudgate's copy would later overwrite (#134, #135). A **Config files** tab, after Shell, lists them by path and opens one in the editor; Save writes only the new content where the stack runs, and **Restart to apply** restarts the stack. The tab is absent for a stack with no file mount or a role that cannot read its mounts.

**What to do on upgrade**: nothing.

### A Domain says when its HTTPS certificate is still being issued

Until Let's Encrypt answers, Traefik serves its self-signed default certificate, so Get started's Open landed on a browser warning and the Domains tab said "Let's Encrypt" whatever was served (#130). `GET /domains/:id/served-certificate` reads what the Domain's host serves; Get started adds a "Getting its HTTPS certificate" stage and shows Open once it is issued, and the Domains tab and the Overview's Domain card say issuing, valid until a date, or not issued yet.

**What to do on upgrade**: nothing.

### The Templates list no longer carries every logo inline

`GET /templates` carried each logo base64-encoded, so the official catalogue's list was about 10 MB and the Templates screen sat on skeletons (#123, #125). The list now carries an address, and `GET /templates/:templateId/logo` serves the bytes, cached, with an SVG sandboxed so it runs no script. A Template from the official catalogue also opens its page in the cg-templates directory from its name and logo (#124).

**What to do on upgrade**: nothing.

### Smaller fixes

- The This host card, a shell on the platform host, was offered to every Organization on Hosted; it is now shown only to the instance's operators (#126).
- Get started's Location card shows the map, as Buy a server does (#127).
- Template setup for a new Project with nowhere to deploy opens Get started instead of a form with no Deploy target (#128).
- The masthead's Organization cell is exactly the rail's width, so their borders meet (#129).

**What to do on upgrade**: nothing.

## 0.3.10 (2026-11-18)

### Expand a file editor to fill the window

Every file editor in the console has an **Expand** button (#118). It opens the same file filling the browser window: a top bar with the file's name, where it belongs, an "Unsaved changes" mark and the editor's own Discard and Save; the file edge to edge; and a status line with how many lines it has and, for a compose file or a Project config, whether the YAML is valid. **Back to page** or Esc returns with the edit kept in the card; nothing is asked and nothing is thrown away. It is on the Compose file card, the Project config panel, the Traefik config and dynamic files cards, the Variables editor, Traefik's environment block, the patch editor, every text box that holds a whole file (mount content, certificates and keys, custom CSS, schedule commands, runtime arguments, preview variables and build arguments, the Server's setup command), and, read-only, an Environment's copy of a repository-kept Project config and the move-out dialog's preview. Saving from the top bar follows the same rules as the card: a compose file that is not valid YAML cannot be saved there either.

**What to do on upgrade**: nothing.

### The Get started wizard shows real progress

The wizard's single spinners are gone (#117). Setting up a server says which of the server setup's eight steps is running and the machine's newest line; the launch shows each of its parts and its deploy's output; a Stripe confirmation says how long it has taken.

**What to do on upgrade**: nothing.

### Buy a server picks the Server image, and the wizard buys with every option

Buy a server has an **Operating system** select, filtered to the chosen size's architecture and named in the summary; it opens on Ubuntu 24.04, what every Bought Server was made from before, and Buy refuses an image the size cannot run (#107). The Server families are named Standard, Performance, Arm and Dedicated, and the screen opens on two suggestions, Closest and Cheapest. The summary stays in view as the options scroll (#109). The Get started wizard's step 1 now offers every option the Buy screen has, the image, backups and extra storage among them, where before it always bought Ubuntu 24.04 with none (#110). After Buy, step 2 is open at once with the server's progress in a strip above it (#111), and it asks the web address, Project and setup name as Template setup does, so your own domain and its DNS check work there too (#112).

**What to do on upgrade**: nothing.

### A powered-off Bought Server is refused as a deploy target

A Bought Server powered off by an operator was still offered and taken as a deploy target, and a rollback, a Start or restart, a Run now, an upload or a preview went on to the machine and failed with a 500 (#115). Each is now refused with a 409 naming the Server, a template setup waits for it to be powered on instead of applying, and the build-server and probe pickers leave it out. The powered-off notice says "Powered off by an operator", gives the reason, and links support.

**What to do on upgrade**: nothing.

### A new Bought Server's first setup waits for SSH

A Bought Server's first Setup run started as soon as the provider reported its address, before its SSH daemon answered, so it timed out, the Server was left with Setup failed, and a Get started launch waiting on it stalled. The first run now waits up to ten minutes for the machine to accept SSH before it runs setup.

**What to do on upgrade**: nothing.

### A Server's Terminal tab is its Shell tab

Every interactive session in the console is called a shell (#116); `/servers/<id>/terminal` forwards to `/shell`.

**What to do on upgrade**: nothing.

## 0.3.9 (2026-11-18)

### Traefik and the Compose stacks on cloudgate-network come back after a reboot

After a reboot of the platform host or a Server, `cloudgate-traefik` and every Compose container on `cloudgate-network` stayed down (`Exited (128)` or `Created`), so nothing answered on ports 80 and 443 until someone ran `docker start` (#105). Docker starts them before the swarm has brought the network up, the start fails with `network cloudgate-network not found`, and Docker never tries again. A new unit, `cloudgate-boot-recover`, runs after every start of Docker, waits up to 3 minutes for the network, and starts exactly the containers whose start failed on it. A Compose stack you stopped stays stopped. `journalctl -u cloudgate-boot-recover -b` says what it started (docs/deploy.md §10).

**What to do on upgrade**: the install installs and enables the unit, so upgrading the platform host is enough there. On each Server, press **Run setup again** once, on the Server's Infrastructure tab: it adds the unit as its step 8 and changes nothing already set up. A Server that has not run setup again keeps the old behaviour on its next reboot; `docker start cloudgate-traefik` and the stack's **Start** bring it back by hand.

### The console says when MongoDB 8 will not start on a host's kernel

MongoDB 8 (`mongo:8`, `mongo:8.0.x`, `mongo:latest`) exits at start on a Linux kernel from 6.19.0 to 7.0.13, which includes Ubuntu 26.04's first 7.0 kernels, and Swarm restarted it forever while the deploy read done: a MongoDB database, or a Template such as Ackee whose compose file runs one, never came up and nothing said why (#104). Cloudgate now reads each host's real kernel version (off `/proc/version_signature` on Ubuntu, whose `uname -r` reads 7.0.0 for every 7.0 kernel) and says so before anything is deployed: a **Kernel** row with the warning and the fix under a Server's **What is installed** and the platform host's **What this host is running**, and the same warning in the database create form when a MongoDB 8 image is picked, on a MongoDB's Overview, and in a Template's setup when it runs a MongoDB 8. Nothing is refused. `GET /settings/runtime-info` now answers the kernel as its upstream version (`7.0.12`, with the host's own answer in `raw`) and a new `mongoRefusesKernel`; the setup form answers the template's `images` and each Environment's `machine`.

**What to do on upgrade**: on a host whose kernel is in the range, update the kernel and reboot: on Ubuntu, `sudo apt update && sudo apt full-upgrade`, then `sudo reboot` (`Ubuntu 7.0.0-43.43-generic 7.0.14` starts MongoDB 8). Until then `mongo:7` starts on it. A script reading `kernel.observed` from `GET /settings/runtime-info` gets `7.0.12` where it got `Linux 7.0.0-30-generic`.

### A Template setup shows the DNS record for your own domain, and checks it

In a Template's setup, typing your own domain in place of the generated sslip.io host on a Server or this Cloudgate host gave no record to make and no way to check it: the hint said only to point its DNS at the Server. The field now shows the record the Add a domain dialog shows, an A record with its Name (`@` for a bare domain) and the address it points at, with **Check DNS** beside it. A failed check says so and does not hold Set up back, since the record can be fixed after the Plan is applied. With no public address recorded for this Cloudgate host, the panel says to set it under **Settings → Instance**. The hint names the address too: "add an A record for it pointing at 203.0.113.10". An sslip.io host still needs no record and shows none. In a Cloud Environment the records are shown as before, with a line saying the stack's Domains tab checks them once Apply has made the Stack VM.

**What to do on upgrade**: nothing.

### A running Compose stack offers Restart where Start was

On a Compose stack whose containers were all up, **Start** stayed on and did nothing when pressed. While every container of a stack is running, that button is now **Restart**, which restarts the containers without a clone or a build; with any container stopped or removed, it is Start again. Restart was offered only on a stack on its own Stack VM before, as a fifth button beside Start. A Swarm stack has neither, as before: Deploy restarts it. Once a stack is deployed, hovering **Deploy** says what it does again: deploys the compose file as it is now, building again what has a build, and pulling an image already there only if its `pull_policy` says so.

**What to do on upgrade**: nothing.

### A stack's actions stay on the page, and a Template's name opens its website

- While a Compose stack has nothing on its deploy target yet, the sentence saying why Start and Stop are off sat inside the row of buttons and pushed **Remove containers** off the page. It is now a line under the row, which the off buttons point at for screen readers. The same goes for a database that was never deployed and for Deploy with no source chosen.
- On the Template catalogue and a Template's setup page, its logo and name open its website in a new tab (its docs, or its source, when it has no website).

**What to do on upgrade**: nothing.

### Remove containers shows that it ran

On a Compose stack, **Remove containers** removed the containers and left the page looking as it had: Stop and Remove containers stayed on, the Containers tab still listed every service, and the button went back to idle on any tab other than the one it was pressed on, so a second press sent a second removal. While it runs, the button shows it is working on every tab and cannot be pressed again. Once it has run, a toast says the containers are removed, the status reads **stopped**, Stop and Remove containers are off with a line saying why (Start recreates the containers), and the Containers tab shows its empty state. Remove containers is also off on a stack that was never deployed. The empty Containers and Logs tabs of a stopped stack offer **Start**, the way back their sentence names, where they offered Deploy.

**What to do on upgrade**: nothing.

### A generated Domain added by hand is served over HTTPS on a public address

**Generate one for me** in the Add a domain dialog filled in an sslip.io host but left **Serve over HTTPS** off and the certificate at None, so the Domain was plain HTTP even on a public address. A Template's setup serves the same host over HTTPS with Let's Encrypt. Generate now does the same when this server's address is public, and leaves HTTPS off for a private one; anything changed after Generate is kept (#103).

**What to do on upgrade**: nothing in the console. `POST /domains/generate` now answers JSON, `{ "host": "…", "https": true }`, instead of the host as plain text; a script calling it directly reads `host` from the body.

## 0.3.8 (2026-11-17)

### A generated ed25519 SSH key is always well-formed

About one ed25519 key in 256 that Cloudgate generated (an SSH key's **Generate** path) came out with a 31-byte key in both halves: a public line no Server's `authorized_keys` accepts, and a private key Cloudgate could not read back. The SSH library dropped the key's leading zero byte. Cloudgate now makes the key with Node's crypto and writes both halves itself. RSA keys were not affected.

**What to do on upgrade**: nothing. A key generated before this that a Server refuses can be deleted and generated again.

### A failed builds-concurrency read no longer ends the backend

When a build ended, the build queue read the licence's builds concurrency from the database before starting the next one, and a failed read (Postgres away) rejected unhandled, which ends the process. A failed read now runs one build at a time, and the queue starts nothing once the backend is shutting down.

**What to do on upgrade**: nothing.

## 0.3.7 (2026-11-17, not published)

0.3.7 was tagged but never published: its Moto lane went red on a test that left a CloudFront id moto names all in letters unnumbered. Everything below ships in 0.3.8.

### A Template's setup opens on the Template

- Setting up a Template opens on it: its logo, name, version, description, links and every tag, with a way back to all templates, instead of the catalogue's header.
- The Project is chosen from cards (New Project and each Project with its description) rather than one picker on an empty page; past five Projects it is a picker again. The form follows in the same card once a Project is chosen, beside the three steps from Set up to a running app.
- A Project with no Environment says so in the form and offers Add an Environment or Use a New Project instead, without asking for values it cannot use.
- A yes-or-no value is a switch.
- Catalogue cards show Website, Docs and Source under the name and whole tags below, as many as fit, and say where a Template runs only when it cannot run everywhere.

**What to do on upgrade**: nothing.

### The install fills in the public address sslip.io Domains need

On a fresh install, Settings, Instance's public address was empty, so generating a free sslip.io Domain for something on the platform host only said to set it, and a Domain made anyway did not resolve. The install now finds this host's public IP (the public host it was given when that is a public IP, otherwise the address `api.ipify.org`, `checkip.amazonaws.com` or `ipv4.icanhazip.com` sees, with a 5-second limit each) and the backend writes it into that setting at boot, only while the setting has never been set. An address you saved, or cleared, is kept. `CLOUDGATE_PUBLIC_IP=<ip>` names the address instead, and `CLOUDGATE_PUBLIC_IP=none` turns this off (`docs/deploy.md` §2).

The field now takes only an IP address; a hostname is refused with a pointer to Console domain. An IP this server does not know as its own (on none of its network interfaces and not the one the install found) is refused with a **Save it anyway** switch, for an address that reaches it through NAT or a load balancer.

**What to do on upgrade**: nothing. An instance whose public address was never set gets it on this upgrade. One that saved a hostname there keeps it until the field is next saved, and should save the server's IP instead to get sslip.io Domains.

### Pending setups and Domains fit their card

- An Environment's Pending setups are rows instead of a table that scrolled sideways and hid when each one expires. Review the plan is the card's button; Cancel setup is a quiet button on each row.
- A Domains table no longer cuts the host short. The service, path, port and scheme are a line under the host, leaving Host, Certificate and the actions as columns, on every Domains tab.

**What to do on upgrade**: nothing.

### Template setup reads better end to end

A walk of the template flow on a fresh instance (Uptime Kuma, Ackee, gonic, Memos and Apache Answer, into a new and an existing Project) turned up these, now fixed:

- A generated sslip.io host names a service called as its Template once: `ackee-<hash>-…`, not `ackee-ackee-<hash>-…`. Other services keep `<template>-<service>-<hash>-…`.
- An applied Template stack's result on the Config tab lists every Domain it was made with; gonic's second host was missing.
- A catalogue search puts the templates whose name holds the words first, so "uptime" starts with the Uptime ones.
- The setup screen starts on New Project when the Organization has no Project yet.
- Where the platform host has no public IP recorded, a Domain's hint links to Settings, Instance, where setting one makes the free sslip.io address; that field's hint says so too.
- An asked value that misses its template's pattern says so in words before the pattern.
- A Compose stack's Deployment pulls its images quietly, so its log is no longer hundreds of download progress lines.
- `pnpm dev` starts the backend as well as the console, as the README says.

**What to do on upgrade**: nothing.

### The install ends with the Cloudgate mark

A successful run of the install now ends with the Cloudgate mark, what to open next beside it (on a Self-hosted install, the console's sign-up address while the instance is unclaimed and its sign-in address with the version now running after that; on the Hosted instance, its sign-in address and the owner) and the `cloudgate` logotype under it, after the note about backing up the secrets. On a terminal the mark and the logotype are in the console's brand colour; `NO_COLOR`, `TERM=dumb` or output that is not a terminal draws them plain. The `==> Done.` line it replaces is gone (`docs/deploy.md` §2).

**What to do on upgrade**: nothing.

## 0.3.6 (2026-11-16)

### A next version for 0.3.5's upgrade checks

No change to what the install or the console does. 0.3.6 exists so that a Self-hosted re-run, a Hosted `cloudgate-update` and an arm64 Hosted box can each be seen upgrading from 0.3.5.

**What to do on upgrade**: nothing.

## 0.3.5 (2026-11-16)

### The first signed version, published for amd64 and arm64

0.3.5 is the first Cloudgate version published with a signature on each checksum and with an arm64 tarball beside the amd64 one. It carries everything listed under 0.3.4 and 0.3.3, neither of which was published. Their release run failed on a Moto-lane test whose certificate turned "issued" on a 60-second moto timer, so the test counted it as drift (#77); the lane now waits for the certificate to be issued before it attaches it. Nothing in the install or the console differs from what 0.3.3 lists.

**What to do on upgrade**: nothing.

## 0.3.4 (2026-11-16, not published)

### The upgrade checks have a version to move to

No change to what the install or the console does. 0.3.4 carries a test fix to the install's own spec, so that it passes on GitHub's runners as well as locally, and it gives the live checks of 0.3.3 a next version: a Self-hosted re-run, a Hosted `cloudgate-update` and an arm64 Hosted box each upgrading from 0.3.3.

**What to do on upgrade**: nothing.

## 0.3.3 (2026-11-16, not published)

### Every Cloudgate version is signed, and the install refuses one whose signature does not verify

Publishing a version now signs each tarball's `.sha256` with Cloudgate's key, the `VERSION_SIGNING_KEY` Actions secret (`ssh-keygen -Y sign`, namespace `cloudgate-version`), and attaches `cloudgate-X.Y.Z-linux-amd64.tar.gz.sha256.sig` and `…-linux-arm64.tar.gz.sha256.sig` beside the tarballs and checksums: a release is published with all six files or none, and a key that is not the one the install trusts publishes nothing. The one-command install carries the public key and checks the signature on the `.sha256` for the platform host's CPU with `ssh-keygen -Y verify` before it downloads the tarball; a missing signature, one that does not verify, or a signed `.sha256` that names another file than that tarball stops the run naming the version, with nothing changed. With no `CLOUDGATE_VERSION`, a release counts as the latest only once its signature is attached too, and the console's update notice, `cloudgate-update` (before its backup) and a by-hand **Deploy the Hosted instance** run count a version the same way. A platform host without `ssh-keygen` gets `openssh-client` from apt first. So a stolen release token can no longer put code on a box: the checksum beside a tarball now has to be one we signed (ADR-0087, `docs/deploy.md` §2 and §7). The Hosted instance gets the same check, because its updater runs the tag's own `install.sh`.

**What to do on upgrade**: nothing.

### A green tag upgrades an arm64 Hosted box

`cloudgate-update` now asks whether the `.sha256` of the tarball for the box's own CPU is published before it takes the backup, so a green version tag upgrades an arm64 Hosted box through **Deploy the Hosted instance** exactly as it does an amd64 one. A by-hand run of that workflow, with no tested commit, now needs both tarballs on the tag's release. The console's update notice counts a release as a Cloudgate version only once it carries the tarball for the host's own CPU (ADR-0088, `docs/deploy.md` §11).

**What to do on upgrade**: nothing.

### The Hosted instance installs on an arm64 box

The one command with `HOSTED_MODE=true` now installs on an arm64 Ubuntu 24.04 or 26.04 box: it downloads the version's `linux-arm64` tarball (and, with no `CLOUDGATE_VERSION`, picks the latest release that carries one), and `deploy/install.sh` installs Node, OpenTofu, the AWS and Google providers, the Session Manager plugin and nixpacks for arm64, each checked against an arm64 pin kept beside its amd64 one. The OpenTofu provider mirror is laid out under the host's own platform, `linux_amd64` or `linux_arm64`, and the backend looks for its providers there. Without `HOSTED_MODE=true`, root `install.sh` and `deploy/install.sh` refuse an arm64 box before anything changes, naming its CPU and saying Arm is supported for the Hosted instance only; any CPU other than amd64 and arm64 is refused the same way (ADR-0088, `docs/deploy.md` §1, §11).

**What to do on upgrade**: nothing.

### Every Cloudgate version is published for arm64 too

A version tag now publishes two tarballs, `cloudgate-X.Y.Z-linux-amd64.tar.gz` and `cloudgate-X.Y.Z-linux-arm64.tar.gz`, each with its `.sha256`. Each is built natively, on an Ubuntu 24.04 amd64 runner and an Ubuntu 24.04 Arm runner, because node-pty's `pty.node` runs only on the CPU it was compiled for. Each tarball is unpacked, migrated and booted on Ubuntu 24.04 and 26.04 (the arm64 26.04 boot in an `ubuntu:26.04` container on the Arm runner), and the release is published only when all four boots pass, with all four files attached together: a published version always has both tarballs. The amd64 `E2E (release)` run still gates both (ADR-0088).

**What to do on upgrade**: nothing.

### The platform host's Docker is the Servers' version, and nixpacks is pinned

The install now installs the platform host's Docker with `get.docker.com --version 29.9.3`, the version the Server setup gives every Server, which moves from 28.5.0 to 29.9.3 because Docker builds no 28.5.0 for Ubuntu 26.04. A fresh platform host therefore runs the Docker version its Servers get, and two installs a week apart get the same Docker and nixpacks. nixpacks comes from its GitHub release, version 1.41.0, checked against a pinned sha256 before it is installed to `/usr/local/bin/nixpacks`; a tarball that does not match stops the run. The install no longer runs `https://nixpacks.com/install.sh`, and the preflight no longer probes `nixpacks.com` (`docs/deploy.md` §7, "Docker and nixpacks").

The builder image every Hosted cloud build starts from moves to `1.2.1`, which carries the same nixpacks 1.41.0, so a Nixpacks build is built the same way in the cloud as on the platform host.

**What to do on upgrade**: nothing. A re-run replaces a nixpacks at any other version with 1.41.0. A Docker already on the platform host or on a Server is left at its version; only a new install, or a new Server's setup, gets 29.9.3.

## 0.3.2 (2026-11-15)

### The Moto lane's stored plans no longer change from run to run

The Moto lane's check that its stored plan files are current failed on every run, because moto makes up an instance profile's lower-case `unique_id` and an EBS volume attachment's `vai-` id anew each time and the plan files kept them as printed. Both are now renumbered like moto's other ids, so the six Stack VM plans a run re-saves match the committed ones.

**What to do on upgrade**: nothing.

### Cloudgate can be uninstalled, keeping the instance unless purged

`deploy/uninstall.sh`, in every version from this one, takes Cloudgate off the platform host as root: it stops, disables and removes `cloudgate-backend` and `cloudgate-console` (and the Hosted backup timers and a running `cloudgate-update`), the `cloudgate-traefik` container, `/opt/cloudgate` with its `.previous` and `.next`, and `/usr/local/share/cloudgate`. On the Hosted instance it also removes the remote updater, `/usr/local/sbin/cloudgate-update`, `/etc/sudoers.d/cloudgate-deploy` and the `cloudgate-deploy` user with its home, so the next version tag's deploy cannot install Cloudgate again. It keeps the instance, naming each path: the `cloudgate` database and its roles, `/etc/default/cloudgate-*`, `/etc/cloudgate` and `/var/backups/cloudgate`, so a later install, or a restore on another platform host, is the same instance; it keeps the install logs in `/var/log/cloudgate` too. `--purge` removes those as well, and `/root/cloudgate-live-test/env.migrated` when an earlier install left it, only after you type the instance's public host; any other answer changes nothing. Docker, Postgres, the swarm, `cloudgate-network`, ufw, the `cloudgate` user and a git checkout at `/opt/cloudgate.checkout-<date>` are left in place, and the run says so (`docs/deploy.md` §10, "Uninstalling").

**What to do on upgrade**: nothing.

### A re-run of the install brings Traefik to its version

A run of the one command, or of `deploy/install.sh`, now recreates `cloudgate-traefik` when the container runs any image but `traefik:v<TRAEFIK_VERSION>`, so the Traefik drift the console reports clears with the upgrade that caused it. The run pulls the new image first, then removes the container and starts it again with the same name, network, binds, ports and log cap, and prints that ports 80 and 443 drop for a few seconds. A failed pull leaves the old container serving, and a container already at its version is left running. Before, an existing container was always skipped, so a version that moved `TRAEFIK_VERSION` never reached a running host (ADR-0086, `docs/deploy.md` §6 and §7).

**What to do on upgrade**: nothing. Expect ports 80 and 443 to drop for a few seconds during the run when the version moves Traefik.

### An upgrade dumps the database first and keeps the old version until the new one is healthy

A Self-hosted run of the install that changes the version, from another version or from a git checkout, now dumps the database with `pg_dump -Fc` to `/var/backups/cloudgate/pre-<version>-<time>.dump` (mode 0600, root's) before it puts the new version in place, and keeps the newest 3 dumps, so `/var/backups` holds up to three copies of the database. A dump that fails stops the run with nothing moved. `CLOUDGATE_SKIP_BACKUP=1` skips the dump and the run says so; a reinstall after `deploy/uninstall.sh`, which kept the database, takes one too; a run on the version already installed takes none, and neither does the Hosted instance, whose updater backs up to B2 first. The old version stays at `/opt/cloudgate.previous` until the backend answers `/settings/health`, not only until both units restart. When it never answers, the run exits non-zero, keeps `.previous`, and prints the dump, the old version's path, `journalctl -u cloudgate-backend` and the steps to go back by hand, which are never run for you: drop and create the `cloudgate` database again, restore the dump into it, then put the old version and its two units back (`docs/deploy.md` §7, ADR-0084).

**What to do on upgrade**: nothing.

### Cloudgate runs Node from its own folder

The install unpacks Node into `/usr/local/share/cloudgate/node` instead of over `/usr/local`, and both units, the migrations and the Hosted commands run it from there. Node writes and removes nothing in `/usr/local/bin`, `/usr/local/lib` or `/usr/local/include`, on a first install or an upgrade, so a Node of your own in `/usr/local` is left alone (`docs/deploy.md` §2). nixpacks' installer still writes `/usr/local/bin/nixpacks` until nixpacks is pinned (#56).

**What to do on upgrade**: nothing. The Node an older install unpacked into `/usr/local` (`node`, `npm`, `npx` and `corepack` in `/usr/local/bin`, `lib/node_modules`, `include/node`) is no longer used and is left in place; remove it by hand if nothing else on the platform host uses it. To run a command from `/opt/cloudgate/backend/dist/commands/` by hand, use `/usr/local/share/cloudgate/node/bin/node`.

### The install accepts Ubuntu 26.04

The one-command install now runs on Ubuntu 26.04 as well as 24.04, on amd64, with the same Cloudgate version tarball, which is built on 24.04 (ADR-0085). Any other release, 22.04 or Debian among them, is refused before anything is downloaded, by a message naming both supported releases. A version is published only once its tarball has unpacked, migrated and booted on a 24.04 runner and on a 26.04 one (`docs/deploy.md` §1, §2).

**What to do on upgrade**: nothing.

### The install warns before it downloads, retries its downloads, and logs every run

Before downloading anything, the one-command install warns about what is likely to fail later: a process that is not Cloudgate's on port 80, 443, 3000 or 4000 (named, with its pid), less than 15 GB free where `/opt` or `/usr/local` live, less than 4 GB of memory, and each host `docs/deploy.md` §1 lists that does not answer within 5 seconds. No warning stops the run, and `CLOUDGATE_SKIP_PREFLIGHT=1` skips the checks. Every download in `install.sh` and `deploy/install.sh` tries again up to 3 times when its connection drops or is refused, and the Cloudgate tarball shows a progress bar on a terminal. `deploy/install.sh` copies everything it prints to `/var/log/cloudgate/install-<YYYYmmdd-HHMMSS>.log` (root only), keeps the newest 10, and a failed run ends by naming its log and `journalctl -u cloudgate-backend -n 50` (`docs/deploy.md` §2).

**What to do on upgrade**: nothing.

### The install keeps SSH open on any port, waits for apt, and runs one at a time

The firewall step allowed only OpenSSH's port 22 before it enabled ufw, so a host whose sshd listens on another port lost SSH at the end of the install. It now also allows every port `sshd -T` and `ssh.socket` name, and the port the install's own SSH session came in on. Every `apt-get` in `install.sh` and `deploy/install.sh` waits, for up to 10 minutes, while another apt holds its lock, instead of failing at once with "Could not get lock" on a fresh VPS where cloud-init or unattended-upgrades is still running. A second run of the one command started while one is under way stops before it changes anything. A run stopped mid-download by Ctrl-C, a kill or a dropped SSH session removes its download directory, and the next run sweeps away one a killed run left. `CLOUDGATE_PUBLIC_HOST` must be the host alone: a value with a scheme, port or path is refused before anything changes, and an IPv6 address, with or without brackets, is written into the console and API origins in the brackets a URL needs. A re-run of the one command on the Hosted instance reuses the public host its backend was given instead of looking one up (`docs/deploy.md` §2, §7).

**What to do on upgrade**: nothing.

## 0.3.1 (2026-11-14)

### A release's E2E run passes when every suite it failed passes alone

`E2E (release)`, which **Publish Cloudgate version** waits on, failed v0.3.0 on two things that say nothing about the version. Its full single-runner run counted the known teardown flake ("Cannot use a pool after calling end") as a failure even when every failed suite passed when re-run alone; it is now red only when a suite is red alone too, when the run leaves no report, or when more than 20 suites fail, the rule `e2e-shards.yml` already uses. And the Google validate lane held the release because three stored Google plans (`network-create-cloud-nat`, `stack-vm-create`, `stack-vm-domains`) are still marked "not yet from a real project"; that is a warning until the walk in `docs/gcp-walk-by-hand.md` re-records them, then a hold again. v0.3.0 has no tarball, so v0.3.1 is the first Cloudgate version.

**What to do on upgrade**: nothing.

## 0.3.0 (2026-11-14)

### A template may ship a `.js` config file

A config file under a template's `files/` may now end in `.js`, for an application that reads its config as a JavaScript module, such as Formbricks. The backend's catalogue check, `cloudgate template check` and `cloudgate template pack` all take it. Every other rule for a config file is unchanged, and other scripts (`.sh`, `.py`, `.mjs`, `.cjs`, `.ts`) are still refused. A template ships its JavaScript config as `.js`, never as `.js.txt` renamed by its mount (ADR-0083).

**What to do on upgrade**: nothing. An install on an older Cloudgate refuses a catalogue that holds a `.js` and keeps its last good copy, so `cg-templates` publishes a template with a `.js` only after this version is out.

### The install installs a Cloudgate version instead of building one

The one-command install no longer clones or builds anything. It installs a **Cloudgate version**: the latest one published, or the one `CLOUDGATE_VERSION=vX.Y.Z` names (`X.Y.Z` works too). A release counts as published only once its tarball is attached, and a `CLOUDGATE_VERSION` older than the installed one is refused, naming both, with nothing changed: migrations only go forward. It downloads the version's tarball from the GitHub Release for its tag, refuses it, changing nothing, when it does not match the `.sha256` published beside it or when the version has no release, and unpacks it into `/opt/cloudgate.next`. That version's `deploy/install.sh` runs every other step as before (Docker, OpenTofu, the Session Manager plugin, Postgres, Traefik, the env files, the hosted inputs and backups), puts the version in place at `/opt/cloudgate` just before the migrations, migrates with the version's own `drizzle-kit` and restarts both units. A run on the version already installed downloads nothing, moves nothing and only restarts. Gone from the install: `CLOUDGATE_REF` and `CLOUDGATE_REPOSITORY`, the clone and fast-forward, `pnpm install` and its node-pty check, both builds, the swap file, `build-essential`, `python3` and pnpm. `docs/deploy.md` §2 and §7 describe it, and building from source is a by-hand developer section in §2 (ADR-0082).

**What to do on upgrade**: on a host installed before this, whose `/opt/cloudgate` is a git checkout, the next run of the one command switches it over by itself: just before the migrations it moves the checkout to `/opt/cloudgate.checkout-<date>` and puts the version in its place, keeping `/etc/default/cloudgate-*` and the database, so it is the same instance with its sessions and encrypted values. The run prints where the checkout went; nothing runs from it any more, so once you have kept anything of yours from it (changes nobody pushed, say), delete it with `rm -rf`. A `/opt/cloudgate` that is neither a checkout nor a Cloudgate version is still refused, with nothing changed. The Hosted instance's first upgrade to this version is by hand (below). Name a version with `CLOUDGATE_VERSION` instead of `CLOUDGATE_REF`. An install with `API_PORT` set to anything but 4000 is refused, because a version's console reaches its API on 4000. The `/swapfile`, `build-essential` and `python3` an older install made are left in place; remove them by hand if nothing else on the host uses them.

### The Hosted instance upgrades to the published Cloudgate version

`cloudgate-update vX.Y.Z` installs the tag's published Cloudgate version instead of fetching git and fast-forwarding a checkout. It refuses a tag with no published release before it takes the backup, then runs the tag's own `install.sh` with `HOSTED_MODE=true` and `CLOUDGATE_VERSION`, and checks `/opt/cloudgate/VERSION` is the tag afterwards. `.github/workflows/deploy-hosted.yml` is now started by **Publish Cloudgate version** once it has published the version, rather than when `E2E (release)` ends: its last job dispatches the deploy with the tag and the commit E2E tested. The deploy checks on the runner that the tag is on `main`, which the box's checkout used to; publishing a Cloudgate version checks it too, so a tag off `main` is never published. A by-hand run takes the tag alone and checks that its release has its tarball. The release gate, `manual_steps_done`, the `cloudgate-deploy` key and `cloudgate-update.service` are unchanged (ADR-0081, ADR-0082, `docs/deploy.md` §11).

**What to do on upgrade**: on the Hosted instance, upgrade to this version by hand, once, as `docs/deploy.md` §11 "Upgrading by hand" says. The `cloudgate-update` on the box is still the one that fetches git and passes `CLOUDGATE_REF`, so the automatic update stops at the release gate on this line rather than run it; the by-hand install writes the new one, and the versions after it arrive by themselves.

### The console reads its API address when it starts

The console takes the API's public address from `CLOUDGATE_API_URL` in `/etc/default/cloudgate-console` when it starts, and the root layout hands it to every page, so the live screens dial whatever the running console was given. One console build now serves any address, and changing it is `systemctl restart cloudgate-console`, not a rebuild. A missing value, or one that does not start with `http://` or `https://`, stops the console at boot with a sentence naming the variable. `NEXT_PUBLIC_API_URL` is no longer read, and `deploy/install.sh` no longer checks the built bundle for `localhost:4000`. The Console domain and Console routing cards, and `docs/deploy.md` §3, say "restart" (ADR-0082).

**What to do on upgrade**: nothing. Re-running the install writes `CLOUDGATE_API_URL` into `/etc/default/cloudgate-console` with the address the old `NEXT_PUBLIC_API_URL` line held. A console updated by hand without the install needs that line renamed before it will start.

## 0.2.0 (2026-11-13)

### The Hosted instance upgrades itself to each green version

A pushed `v*` tag whose `E2E (release)` run ends green now reaches the Hosted instance by itself. `.github/workflows/deploy-hosted.yml` checks the version first: the tag must be `backend/package.json`'s version, and a version whose `CHANGELOG.md` section asks for anything under "What to do on upgrade" stops and waits for a person, who then runs the workflow by hand with `manual_steps_done`. It SSHes to the box as `cloudgate-deploy`, whose key can run only `/usr/local/sbin/cloudgate-update`. That takes a B2 backup, then re-runs the install at the tag in its own systemd unit, so a dropped connection cannot cut it off, and the workflow waits until `/backend/settings/about` reports the new version (ADR-0081, `docs/deploy.md` §11).

**What to do on upgrade**: nothing. A Hosted install now also writes `/usr/local/sbin/cloudgate-update`; automatic updates start only once `deploy/hosted-update-access.sh` has been run on the box and the `hosted` GitHub environment has its secrets, as `docs/deploy.md` §11 says.

### Self-hosting is one command

```bash
curl -fsSL https://raw.githubusercontent.com/octabyte-io/cloudgate/main/install.sh | sudo sh
```

The repository's new root `install.sh` checks the host is Ubuntu 24.04 on amd64, clones the public repository over HTTPS into `/opt/cloudgate` (or fast-forwards the checkout already there), and runs `deploy/install.sh`. `CLOUDGATE_PUBLIC_HOST` is optional now: a re-run reuses the one the last install was given, and a first install uses the host's public IPv4 address. `docs/deploy.md` no longer says the repository is private or that the install needs a deploy key.

**What to do on upgrade**: nothing. To upgrade with the one command, an install whose `origin` is the SSH address and has no key for it points `origin` at `https://github.com/octabyte-io/cloudgate.git` first.

### The Project config has a version, and a whole-YAML edit naming an older one is refused

- **`GET /projects/:projectId/config`** answers the config's `version` beside where it is kept, wherever it is kept, and its `updatedAt` is when the version last moved. Every Apply, a console Save included, and every stored change of the text moves the version; storing the text it already holds moves nothing, so a `cloudgate config plan` or root `cloudgate deploy` with no edits leaves every teammate's working copy current (ADR-0080).
- **`POST /projects/:projectId/config/plans`** (the whole-YAML edit) takes an optional `version`, the one the edit started from. When the config has moved on since, it is refused with 409 **`CONFIG_VERSION_STALE`**, saying when the config last changed and who changed it, and stores nothing. An edit naming no version plans as before.

**What to do on upgrade**: nothing. Migration `0226_project-config-version` adds `project_config_location.version` (1 for every existing config) and `changed_by`.

### A root `cloudgate deploy` reads which apps a Project folder builds, and an app built from a folder is never built before its first upload

- **`GET /environments/:environmentId/config/sources`** lists every entry of the Project config, as that Environment reads it, with where its code comes from (`folder` and its subfolder, `repository`, `image`, `console` or `none`). `cloudgate deploy` in a Project folder builds the `folder` ones (ADR-0080). It needs `environment: ['read']` and never returns the text.
- **No build without uploaded files.** Applying a plan that creates an app with `source: { folder }` queues no Deployment, and a Deployment of an uploaded-files app is refused with 409 ("no files have been uploaded") until an upload has reached it. A plan writes such an app's build path before any upload, so the build path alone no longer counts as an upload; before, that first Deployment ran with no files and failed. An app whose source moves to a repository or an image forgets its upload, so going back to a folder source waits for the next one instead of building the old files.

**What to do on upgrade**: nothing. Migration `0227_drop-uploaded` adds `application.drop_uploaded` and marks every row that already has an upload's build path as uploaded.

### The Instance reports version 0.2.0, the first that takes an upload of only the changed files

`backend/package.json`, and so `GET /settings/about`, `GET /settings/version` and the update check, now say `0.2.0`. It is the first version with `POST /applications/:id/drop/compare` and `POST /applications/:id/drop/apply` (spec #10): compare takes the folder's file list with the SHA-256 of each file and answers which files the build host lacks or holds different, plus how many are unchanged and how many it will delete. Apply takes the list and a zip of only those files, builds the new tree beside the current one, and swaps it in only once every file matches. A tree that changed since the comparison is refused with 409 `UPLOAD_CONFLICT` and the previous tree is left as it was. Both routes refuse during a build as `/drop` does. `cloudgate deploy` uses them from `0.2.0` on and sends the full `/drop` upload to an older Instance, so it still works against `0.1.0`. `POST /applications/:id/drop` is unchanged.

**What to do on upgrade**: nothing.

### Deploy an app straight from the templates website, with no server and no account yet

The public templates website's "Deploy <app>" buttons now land on the console's **Get started** page, `/get-started?template=<id>`, a three-step wizard for someone who has never used a deployment tool (ADR-0073, amending ADR-0065 for the wizard only). Every step lives in the address (`template`, `path=buy|own`, `server`, `step`, `env`), so it survives Stripe Checkout, a bank's 3D Secure page and a reload.

- **Signing up on the way.** A visitor with no session is sent to sign in; *Create an account* keeps where they were going. On the Hosted instance following the confirmation link now signs the person in (better-auth's `autoSignInAfterVerification`) and lands them back on the wizard. Only the first, unconfirmed follow signs anyone in, and a confirmation link that would land on another site is refused at sign-up and at resend with 403 `INVALID_CALLBACK_URL`, in every mode.
- **Choosing a server.** A Ready Server the Organization already has is offered first. Otherwise: **Get a server from Cloudgate** (recommended; a Bought Server with a suggested size and the nearest place, on the Hosted instance where buying is offered) or **Use my own server** (the address, a key made on the spot, the one command that puts it on the server, then *Connect my server*, which is the confirmed press that starts the Setup run, ADR-0058). Members without `server: ['create']` are told to ask an owner or admin. With no plan, the own-server path starts the Starter Free trial in Checkout first; buying a Server starts it itself (ADR-0071).
- **Deploying.** The app's asked values, then Deploy, which makes a new Project named after the app with a `production` Environment on that Server and sets the template up with `autoApply`. Cloudgate applies its Plan by itself, as the person who set it up, once the Server is Ready and set up, and only when the Plan holds nothing but that setup's creates; anything else is left for a person to review. The wizard follows it to a success screen with **Open <app>**, the address, and the next step: add your own domain for https, since the free sslip.io address is plain http. A refused Apply says why rather than waiting for ever.
- **API.** `POST /templates/setup` takes `autoApply: true` (refused for a repository-kept config). `GET /environments/:environmentId/pending-setups` lists each setup's `autoApply` (`waiting` and what for, `applying`, `applied`, `refused` and why). `POST /billing/checkout`, `POST /bought-servers` and `POST /bought-servers/:id/finish-paying` take an optional `returnTo`, a path on the console's own origin that Stripe returns to with `checkout=success` or `checkout=cancelled`. An auto-Apply is recorded in the audit trail as `POST /environments/:environmentId/plan/apply` with `metadata.autoApply`.
- A template setup whose Environment has no Server now links to the wizard.
- Every "Contact us" an Enterprise or billed-by-agreement Organization meets now names `support@octabyte.io`, and the Hosted Enterprise card links to it.

**What to do on upgrade**: nothing. Migration `0222_pending-setup-auto-apply` adds three nullable columns to `pending_setup`.

### The Template catalogue is one catalogue.zip, checked whole, and a mirrored catalogue.json is refused

Each `cg-templates` release now publishes one `catalogue.zip`, a folder per template beside a small index, in place of the `catalogue.json` that held every template's files and logo in one document and would have outgrown its 10 MB cap (ADR-0072, amending ADR-0062; #1403). Nothing else about reading it changes: one fixed release, checked at most once an hour, the last good copy kept and served while the address cannot be reached.

- **The default address is new.** `CLOUDGATE_TEMPLATES_URL` defaults to `https://github.com/octabyte-io/cg-templates/releases/latest/download/catalogue.zip`. The hosts it needs are the same, `github.com` and `release-assets.githubusercontent.com`.
- **A mirror must serve `catalogue.zip`.** A `CLOUDGATE_TEMPLATES_URL` that still serves a release's `catalogue.json` is refused with "The catalogue is a catalogue.json, the format before ADR-0072; this Cloudgate reads a catalogue.zip". Copy the release's zip as it is published.
- **The zip is checked whole before anything in it is read**, in memory and never written to disk. One that holds anything a template does not (a website's `index.md` or `screenshots/`, a stray file, a config file of a kind the ADR does not list or that its `template.yaml` does not name), an unsafe path, a symlink, an encrypted entry, more than 20,000 entries or more than 50 MB unpacked is refused as a whole, and the screen keeps the last good copy and names the reason. A template inside a sound zip that this instance cannot read is still hidden alone.
- **Saved copies are dropped once on upgrade.** They held the old format, which this Cloudgate cannot read; migration `0221_drop-format-1-catalogue-copies` deletes them, and the next time someone opens the Templates screen the catalogue is fetched again, as on a fresh install. Until that fetch succeeds there is no copy to fall back on, so an unreachable catalogue answers 502 or 504 rather than an old list.

**What to do on upgrade**: nothing, if `CLOUDGATE_TEMPLATES_URL` is unset or `off`. If it names a mirror, mirror the release's `catalogue.zip` and point the setting at it in `/etc/default/cloudgate-backend`, then restart `cloudgate-backend` (`docs/deploy.md`, "The Template catalogue").

### The Hosted instance sells Bought Servers, paid monthly in advance and deleted when unpaid

On the Hosted instance an Organization can buy a Server from Cloudgate (ADR-0071, #1387). Servers gains **Buy a Server**, a page with a world map of every Location, the Locations sorted by distance from a position worked out in the browser from its time zone and never sent, the sizes for the chosen Location (any size not sold there greyed out), optional backups and extra storage (10 GB to 10 TB), and a summary with the monthly price, the exact amount charged today and the dates it covers, the terms checkbox and **Buy**. Each price is the provider's USD list price (plus IPv4 for a Server) times one plus the **Server markup**, rounded up to a whole dollar, or to a multiple of $5 above $100.

- **Paying first.** Buy charges in advance on the Organization's Hosted plan invoice (an Attached Organization's go on its Paying Organization's), with 3D Secure on the first Server and prepaid cards refused. In the Free trial the Server is charged on its own invoice up to the trial's end; with no plan and no Free trial left it is charged in the same Checkout as Starter; a full Server count adds one Add-on to the same charge. Only once the payment succeeds is the machine made, and Cloudgate then runs the first Setup run by itself (ADR-0058, amended). The Server shows **Waiting for payment**, **Creating**, **Setting up**, then **Ready**; deploys to it are refused, and the Deploy target and run Server pickers grey it out, until it is Ready.
- **Never paying for nothing.** A machine or Volume the provider refuses twice is refunded in full and the owner emailed. Every stage resumes after a restart from what is stored, and a new hourly job resumes anything left mid-stage and settles a charge a restart cut off.
- **Changes** on the Server's settings: backups on or off, extra storage grown (never shrunk; the filesystem is grown for you), and size up or down (the machine is powered off while it changes; the disk is never grown). A costlier change is charged at once; a cheaper one credits the next invoice. A change the provider refuses twice is refunded and the Server left as it was.
- **Delete** deletes the machine, its backups, its storage and its addresses, and credits the unused part of the month. The record stays as **Deleted**.
- **Unpaid, suspended or lapsed.** A failed invoice for Bought Servers sets a deletion date 7 days later; a suspension, 7 days after it; a lapse deletes them at once; a cancel is warned 7 days before. Each comes with emails and a red "Due for deletion on <date>" bar, costlier changes are refused while it shows, and paying the invoice or lifting the suspension cancels it. The deletion credits nothing.
- **Operators** get a Bought Servers section: each Bought Server's real margin at the day's ECB rate, the Server markup (default 20%) and margin floor (default 10%), a reprice action (a rise starts 30 days later, a fall at once, with an email to each owner), power off and on with a required reason, *Forward abuse report* with a 24-hour deadline, and the machines no Bought Server owns, found hourly and never deleted automatically. ADR-0050 is amended to name these writes; none gives anyone access to a machine.

**New optional settings** (hosted mode only; without both tokens *Buy a Server* is not offered and its routes answer 404): `HETZNER_EUR_API_TOKEN` (the account that makes machines), `HETZNER_USD_API_TOKEN` (a read-only token on the empty USD account that supplies prices) and `BOUGHT_SERVER_REVERSE_DNS_DOMAIN` (each machine's reverse DNS is set to `<server id>.<domain>`; unset, the Operator page warns). The backend now reaches `api.hetzner.cloud` and, for the Operator page's exchange rate, `www.ecb.europa.eu`.

**What to do on upgrade**: nothing on a Self-hosted instance. On the Hosted instance, subscribe the Stripe webhook endpoint to `customer.subscription.pending_update_expired` and `charge.dispute.created` as well (the full list is in `docs/deploy.md` §11, and on every start the Hosted instance now reads its endpoints from Stripe and logs a warning naming any event one is missing or has extra), and set the settings above in `/etc/default/cloudgate-backend` when you are ready to sell.

### Templates come from the official Template catalogue and are set up as a Plan; the `template.toml` system is gone

Templates now work on a fresh install with nothing set. The Templates screen reads the official **Template catalogue**, [`octabyte-io/cg-templates`](https://github.com/octabyte-io/cg-templates), whose first release holds 20 starter apps: Activepieces, Automatisch, Baserow, Cal.com, Chatwoot, Ghost, Gitea, Immich, listmonk, Matomo, Mattermost, Metabase, n8n, Nextcloud, Outline, Plausible Analytics, Umami, Uptime Kuma, Vaultwarden and WordPress. A Template is an ordinary Project config (`cloudgate.yaml`) with a `template.yaml` beside it, so setting one up is an ordinary **Plan** you review and Apply (ADR-0062 to ADR-0066).

- **The catalogue.** `CLOUDGATE_TEMPLATES_URL` names the catalogue file and defaults to `https://github.com/octabyte-io/cg-templates/releases/latest/download/catalogue.zip` (ADR-0072), so the backend now reaches `github.com` and GitHub's release-download host (`release-assets.githubusercontent.com`) by default. Point it at your own mirror's `catalogue.zip` (http or https), or set it to `off`, which turns templates off with the coded 503 `TEMPLATES_CATALOGUE_NOT_CONFIGURED` and says so on the screen. The last good copy is kept in the database and checked for a newer release at most once an hour, only when someone opens the Templates screen. While GitHub cannot be reached the screen keeps that copy and says how old it is; with no copy yet, `GET /templates` answers 502 or 504, never an empty list. A file over 10 MB, or one that is not a valid catalogue, is refused and the old copy kept. A template this instance cannot read, or that needs a newer Cloudgate, is hidden and the rest still listed.
- **`GET /templates` answers `{ templates, copy }`** instead of a bare list: each Template with its logo, tags, links (website, docs, source), the app's version, its catalogue revision and where it can run (`runsOn`: a Server, and each cloud that can make every entry), and `copy` with when it was fetched and checked and why the last check kept it. `GET /templates/tags` is unchanged. The catalogue cards show all of it, with a mark such as "Runs on a Server or in a cloud".
- **Setting one up.** `GET /templates/:templateId/setup?projectId=` is the form: the template's asked values, and each Environment with whether it can take the template and why not (greyed out in the console). `POST /templates/setup` (`service: ['create']`) takes the template, an existing Project and Environment or a new Project with its Deploy target, a setup name, the asked values and each compose Domain's host. It asks every statement its Apply will ask first (`domain: ['create']` with Domains, `volume: ['create']` with files, `deployment: ['create']`, and `project`/`environment: ['create']` for a new Project), makes each generated value once from a cryptographically secure source, and keeps them encrypted on the Environment as a **Pending setup**, with a **Setup record** on the Project naming the template, its revision and the Config names it made. Parts are named `<setup name>-<part>` (`ghost-app`, `ghost-db`), and a clash renames the setup as a whole (`ghost-2`). No Agent can set a template up.
- **The Plan.** On a Cloudgate-kept config, setup adds the renamed entries and opens the Environment's Plan, which says how each value is made (`generated (base64, 32 bytes)`, `asked`) and never shows one, and creates the compose part as a console-managed stack: `create compose stack ghost-app, from the Ghost template`. Apply writes each value into its Service's own `env`, and makes the compose stack, its `.env`, its encrypted file mounts and its Domains in one step that leaves nothing behind if it fails. In a Cloud Environment that step makes the stack, its `.env` and its file mounts, and the Domains are added after it, once the Cloud run has made the Stack VM their load balancer rule reaches. A host taken since setup refuses the Plan, and again before Apply writes anything. Dismissing the Plan drops the Pending setup; a newer plan carries its entries forward.
- **Where it runs.** On a Server each compose Domain starts on a generated sslip.io host you may replace. In a Cloud Environment the compose part runs on its own Stack VM (ADR-0070), at the template's minimum size or `medium`, priced on the plan line; you type each Domain's host and the form shows the DNS record it needs. A template whose values need an own `web`'s URL is not offered where that `web` gets no generated host.
- **Repository-kept configs.** Setup shows the renamed YAML to paste into `cloudgate.yaml`, touches nothing in the repository, and the next push's Plan creates the parts from the Pending setup by Config name and kind. A part renamed in the paste gets nothing, and the plan notes the values left unused.
- **New Project from a template** makes a Project with a Cloudgate-kept config and a `production` Environment on the Deploy target picked, then sets up into it. Dismissing its Plan leaves an empty Project, as the form says.
- **Other Environments.** A plan holds a setup's parts back together, with a note, in an Environment where the template was not set up; setting it up there reuses the Config names and makes only that Environment's values, hosts and stack.
- **Pending setups on the Environment.** `GET /environments/:environmentId/pending-setups` (`environment: ['read']`) lists them, every secret as present only, and the Services tab shows them with Cancel, `DELETE /environments/:environmentId/pending-setups/:pendingSetupId` (`environment: ['update']`). One unused for 30 days is dropped, leaving a note on the Environment for 30 days more.
- **Checking a template**: `cloudgate template check` in the CLI runs this same Template check, and `cg-templates` CI runs it on every pull request (see `cli/CHANGELOG.md`).

**Removed, with no converter.** The Dokploy-style `template.toml` format, its `meta.json`/`blueprints/` reader, and paste-your-own templates are gone. So are `POST /templates/preview`, `POST /templates/process` and `POST /templates/deploy`, which now answer 404, and the console's review step. A template written in the old format has to be written again as a `cg-templates` folder; how is in that repository's README.

**`CLOUDGATE_TEMPLATES_BASE_URL` is no longer read.** An install that still sets it, and does not set `CLOUDGATE_TEMPLATES_URL`, starts normally with templates off, so a mirror you chose is never silently swapped for GitHub. The startup log and the Templates screen say: "`CLOUDGATE_TEMPLATES_BASE_URL` is no longer read. Set `CLOUDGATE_TEMPLATES_URL`, or remove the old setting to use the official catalogue."

**Stacks already set up from old templates keep running, untouched.** They are ordinary Compose stacks with no link to the reader.

**What to do on upgrade**: nothing, if you never set `CLOUDGATE_TEMPLATES_BASE_URL` and the backend may reach GitHub. Otherwise remove the old setting, or set `CLOUDGATE_TEMPLATES_URL` to a mirror of `catalogue.zip` or to `off`, in `/etc/default/cloudgate-backend`, and restart `cloudgate-backend` (`docs/deploy.md`, "The Template catalogue").

### A Stack VM resizes, grows its data disk and is replaced only on a plan line

A Compose stack's Stack VM (ADR-0070) now changes only through its Environment's plan, on AWS and Google Cloud alike (#1368):

- **Resize.** A new `size`, or a machine type its `native.aws`/`native.gcp` sets (a console-managed stack: its size on the stack page), is a change line that says it restarts the Stack VM, with the old and new monthly price: "analytics Stack VM: t3.small (2 vCPU, 2 GB) → t3.medium (2 vCPU, 4 GB), restarts the Stack VM" and "analytics Stack VM cost: about $19.40 → about $36.05 a month". An entry with no `size` keeps the machine it was made on.
- **Data disk.** A disk grown on the stack page is a change line, grown in place with no restart and priced; the Apply's Cloud run grows its filesystem through the tunnel. A smaller size is refused, naming the stack. A plan that would shrink a disk grown by hand in the cloud, or delete the data disk in a change, fails its read with the size it is and the fix.
- **Replace VM.** Each cloud's Ubuntu 24.04 image is now one pinned build (`deploy/opentofu/stack-vm.json`: `ubuntu_aws`, `ubuntu_gcp`), beside the Docker Engine and compose plugin pins. A made Stack VM keeps the image and pins it was made with, and its first boot's user data is never changed in place. Once Cloudgate's pins move, the plan offers a "replace VM" line naming each pin's old and new value; applied, it is planned with `-replace`, keeps the data disk and its volumes in the same zone, records the new image and pins, and deploys the stack onto the new Stack VM.

### Stop, Start and Restart of a Compose stack on its Stack VM, and whether the VM runs

On a stack that runs on its own Stack VM (ADR-0070), **Stop** (`POST /compose/:id/stop`) runs `docker compose stop` through the cloud's tunnel and then stops the VM through the cloud's API (EC2 `StopInstances`, Compute Engine `instances.stop`), so a stopped stack pays only for its disk. **Start** starts the VM, waits until its tunnel answers, then runs `docker compose start` on the containers its Stop stopped, as they were. **Restart** (`POST /compose/:id/restart`, new, `deployment: ['create']`) runs `docker compose restart` and never touches the VM; the console offers it beside Stop for a stack on a Stack VM. `GET /compose/:id/stack-vm` reads whether the VM runs from its cloud (`running`, `starting`, `stopping`, `stopped`, `gone`, `not-made`, or `unknown` with the cloud's words), and the stack page's facts card shows it. A Deployment of a stack whose Stack VM is stopped is refused with **409** "…'s Stack VM is stopped: start it first, then deploy". A Deployment, Stop, Start or Restart of a stack whose Stack VM no Apply has made yet (a console-made stack before its Environment's next plan) is refused up front with **409** "…'s Stack VM is not made yet: the Environment's next plan makes it once applied, and nothing runs on it until then". The Containers tab offers no per-container control on a Stack VM, whose containers the stack's Restart restarts. A frozen Organization's Stack VMs keep running: nothing stops them, and Stop is refused like any other write (ADR-0052). The permissions are the ones Cloud accounts already gained for Stack VMs.

### Cloud accounts gain the permissions a Stack VM needs: AWS policy versions 4 and 5, Google role versions 7 and 8

A Compose stack in a Cloud account runs on its own Stack VM, reached through the cloud's tunnel (ADR-0070), so Cloudgate's role needs more. Accounts connected from now on get it from their setup; accounts connected before are told exactly what to add. Neither instance is asked for a build service it does not use (ADR-0047): the versions fork by instance mode.

- **AWS**: a Self-hosted instance generates and checks **policy version 4** (version 2 and the Stack VM statements), the Hosted instance **version 5** (version 3 and the same). They are a second managed policy on the deploy role, `cloudgate-deploy-stack-vm-<cloud account id>`, held to Cloudgate's mark like the rest:
  - Session Manager: `ssm:StartSession` only to instances carrying the Cloud account's `cloudgate:cloud-account` tag, with the `AWS-StartSSHSession` or `AWS-StartPortForwardingSession` document; `TerminateSession`/`ResumeSession` only on the deploy role's own sessions (`session/cloudgate-*`); `DescribeInstanceInformation`, `GetConnectionStatus`.
  - EC2: `RunInstances` and `CreateVolume` only with the tag (the launch's root volume, network interface and public image, and the network's tagged subnet and security group, as part of it); start, stop, reboot, terminate, modify, attach, detach, delete, grow and the final snapshot only on what carries it; `CreateTags` only inside those creates.
  - Data Lifecycle Manager: the daily snapshot policy, made with the tag and changed or deleted only where it carries it.
  - IAM: the Stack VM's role and its snapshots' role, and its instance profile, under a path of their own, `/cloudgate/stack-vm/`, made with the tag, holding only `AmazonSSMManagedInstanceCore` and `AWSDataLifecycleManagerServiceRole` (no inline policy), passed only to EC2 and DLM. The task roles' permissions boundary is unchanged.
  - SSM: Canonical's public Ubuntu image parameter (`/aws/service/canonical/ubuntu/*`).
- **Google Cloud**: a Self-hosted instance's **role version 7** (version 5 and the Stack VM group), the Hosted instance's **version 8** (version 6 and the same): `compute.instances.*` for the Stack VM, `compute.disks.*` for its data disk, `compute.resourcePolicies.*` and `compute.snapshots.*` for its daily snapshots and final snapshot, `compute.zoneOperations.get`, `compute.machineTypes.get`, `compute.routers.*` for the network's Cloud NAT, `iap.tunnelInstances.accessViaIAP`, and the IAP API (`iap.googleapis.com`) turned on. Its own service account and firewall rule are the role's existing `iam.serviceAccounts` and `compute.firewalls` permissions. Scoped as the rest of the role: to the project, which is Cloudgate's own (ADR-0041).
- **"Check now" on an existing account names the gap**: "… They are the Stack VM permissions (…), which version 4 adds. Update the role from the Cloud account's new setup template, which adds them as the managed policy cloudgate-deploy-stack-vm-<id>, then Check now", and on Google Cloud the same with "Run the Cloud account's new setup script in Cloud Shell, which updates the role and turns on IAP's API, then Check now". The Cloud accounts list shows the account's permissions as out of date, with the actions missing.
- **A plan refuses a Stack VM in an account with the gap**, on both clouds, naming the entry, the account, the version it was checked at, every missing action (or permission and API) and the fix. Nothing else in such an account is refused.

**What to do for an existing Cloud account**: on AWS, download the new CloudFormation template from Settings > Cloud accounts and update the account's stack with it (or add the `cloudgate-deploy-stack-vm-<id>` managed policy from the plain JSON to the deploy role); on Google Cloud, run the new setup script in Cloud Shell. Then Check now.

### Changing an Application's port moves its Domains on the old port

Changing an Application's port (`PATCH /applications/:id`, or an Apply that changes a `web`'s `port`) on a Server or the platform host now moves every one of its Domains that was on the old port to the new one and rewrites their routing in the same request, so they no longer answer 502 until each is edited (ADR-0068). A Domain on any other port is left where it is. The answer carries `domainPortMove` (`from`, `to`, the Domains `moved` and those `left`, each by host), and the console says it: "2 Domains moved to port 3900; api.example.com stays on 8080." on the new Container port card (Advanced > Routing) and on the Apply's change line. A routing write that fails refuses the whole change, leaving the port and its Domains as they were. Unaffected: Applications in a Cloud account, bucket and Compose Domains, previews, and Uptime checks.

### Hosted: one Organization that pays for itself per person

On the Hosted instance, "New organization" (`POST /organizations`, paid for by itself) refuses someone who already owns an Organization that pays for itself, **403 `ORGANIZATION_LIMIT`**, with "You already own Northwind, and a person can own one Organization that pays for itself" (ADR-0059). The open Organization's owners and admins also get "On Business, Northwind can pay for more Organizations" Attached Organizations they own and the Instance organization do not count, invites and membership are not limited, and "Add an Organization to this plan" is unaffected. `GET /organizations/creation` says the same before anyone clicks, with how many they own and, for owners and admins, where to go: Settings > Organizations reads "You own 1 of 1 you can own yourself. Attached ones you own do not count.", and the greyed-out "New organization" there and in the switcher points at "Add an Organization to <Organization>'s plan" when the open Organization is on Business or Enterprise, otherwise "See plans".

### Hosted: every member of an Attached Organization sees its Billing page

`GET /billing/attached-plan`, which any member may read, answers who pays for an Attached Organization, the room left on that plan and the Organization's own use, and nothing about Stripe, invoices, the plan's size or the other Organizations on it. The Billing page draws the "Paid by" card from it, so a plain member sees it too, with no plan or Add-ons buttons; the Billing page of an Organization that pays for itself stays an owner's or admin's. A detached Organization's own Checkout is refused with **403 `ORGANIZATION_LIMIT`** while its owner owns another Organization that pays for itself, and "Stop paying for it" works while the Paying Organization is frozen.

### Self-hosted: one Organization unless the Instance organization has a valid license

Without a valid Enterprise license on the Instance organization, `POST /organizations` refuses a new Organization once one exists, **403 `ORGANIZATION_LIMIT`**, with "Without an Enterprise license this instance allows one Organization. Add a license under Settings > License" to the Instance organization's owners and admins and "…The instance's administrators can add a license" to everyone else (ADR-0059). No other Organization's license counts, and the owner-or-admin check still comes first. An instance that already has more than one keeps them all and keeps working; only a new one is refused, and Settings > Organizations says once that the instance is over the free version's limit. "More than one Organization" is the seventh licensed feature on Settings > License, and "Creating more Organizations" joins what stops when a license lapses. `GET /organizations/creation` answers whether a create would be accepted and why not, which the console uses to grey out "New organization" in Settings > Organizations and the switcher.

### `install.sh` has a hosted path, and the Hosted instance's session cookie is Secure

`HOSTED_MODE=true bash deploy/install.sh` installs the Hosted instance. It refuses to start, naming every one missing, until the hostname (`CLOUDGATE_HOSTNAME`), `SITE_URL`, the Stripe keys and price ids, the Resend sender and key, the Turnstile keys and the first staff account's details are given; the first run keeps them in `/etc/default/cloudgate-hosted`, so a re-run needs only `HOSTED_MODE=true`, and a run without it on a hosted box refuses.

- **One hostname on HTTPS.** Traefik serves it with a Let's Encrypt certificate (`dynamic/hosted.yml`, from the backend's `hosted-traefik-config` command): the six WebSocket gateway paths and the Gateway's `/ai/` to the API, everything else to the console, plain HTTP redirected.
- **3000 and 4000 are closed**, open only on `docker_gwbridge` for Traefik.
- **The Instance organization is made by `create-instance-organization`** after the backend starts, instead of the first sign-up owning the instance; a re-run skips it once an owner exists.
- **The session cookie is `Secure`** (`__Secure-better-auth.session_token`) in hosted mode; Self-hosted is unchanged, as is the Self-hosted install.

### On the Hosted instance sign-up asks for a Cloudflare Turnstile check, and a confirmation email goes to an address at most once every 5 minutes

In hosted mode the public sign-up form shows Cloudflare's Turnstile widget, and `POST /api/auth/sign-up/email` without its token is refused **400 `MISSING_RESPONSE`**, with one Cloudflare does not accept **403 `VERIFICATION_FAILED`**, before any account is made or email sent (better-auth's captcha plugin). An invited sign-up is not asked: its invitation authorises it. A confirmation email — on sign-up, from "Send the link again" and to the new address on a change of email — goes to the same address at most once every 5 minutes; a resend within that window answers **429 `CONFIRMATION_EMAIL_LIMITED`** and sends nothing, on top of the existing 3-per-10-seconds limit per IP.

- **Settings**: a hosted boot now also refuses to start without `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`. `GET /auth/sign-up-open` carries `turnstileSiteKey` in hosted mode.
- **Self-hosted**: unchanged; no widget, no token asked for, no site key sent.

### The database remembers the instance mode, and a start that disagrees refuses

The first start records the Instance's mode (`hosted` or `self-hosted`) in a single row (`recorded_instance_mode`, migration `0190`); an existing Self-hosted instance records `self-hosted` on its first start after the upgrade, and nothing else changes for it. Any later start whose `HOSTED_MODE` disagrees with the record refuses to start, naming both — "This Instance's recorded mode is hosted, but its setting says self-hosted (HOSTED_MODE unset)…" — so an `install.sh` re-run that drops the setting cannot turn the Hosted instance into a Self-hosted one with an open platform host (ADR-0049).

- **Changing mode on purpose** is a hand-run command on the platform host: `node dist/commands/set-instance-mode.js --mode <hosted|self-hosted>` (or `pnpm --filter backend set-instance-mode -- --mode …`), needing only `DATABASE_URL`. Then set `HOSTED_MODE` to match and restart. Exit 0 changed (or already that mode), 1 refused with nothing written, 2 usage.
- **Turning hosted on refuses while any Service has the platform host as its place** (no Server and no Cloud account), listing each by kind, name, id, Organization, Project and Environment (ADR-0053). Turning self-hosted on has no such check.

### On the Hosted instance an Operator page lists every Organization's account facts

In hosted mode an owner or admin of the Instance organization — a person, never an Agent — finds **Settings > Operator**, listing each Organization's name, creation date, owner email, member count (people only), plan and Stripe status, Servers and Cloud Environments used against its counts, and whether it is Enterprise. Nothing from inside a Project is shown: no Services, env values, logs, Server addresses or shells. There is no impersonation, `/admin/*` stays locked, and viewing is not audited.

- **API**: `GET /operator/organizations` (Operators only; anybody else 403 "Only an owner or admin of the Instance organization can use the Operator page", an Agent key 403 `AGENT_NOT_ALLOWED_HERE`) and `GET /operator/access` → `{ operator }` for any signed-in person, which the console asks before offering the page.
- **Self-hosted**: both routes answer 404 and the console has no Operator section.

### On the Hosted instance the paid features come with Enterprise, not a license key

In hosted mode SSO, SCIM, custom roles and forward auth ask whether the Organization is **Enterprise** — the marker an Operator sets on its billing row (`subscription.enterprise`, formerly `is_enterprise_cloud`) — and a stored license key unlocks nothing. A Self-hosted instance is unchanged: its license key decides, and the marker is ignored.

- **Refusal**: 403 **`ENTERPRISE_REQUIRED`**, "SSO, SCIM, custom roles and forward auth come with Enterprise. Contact us…", where self-hosted still answers "Valid enterprise license required". `GET /license/status` answers `licensed` from the marker, and `GET /sso/show-sign-in` is on once any Organization is Enterprise.
- **No license key on the Hosted instance**: `GET`/`PATCH /license/settings`, `POST /license/activate`, `/validate` and `/deactivate` answer 404 **`NO_LICENSE_KEY_ON_HOSTED`**. The console's License screen shows Enterprise with "Contact us" (a link to the branding's support URL when one is set) instead of the key, and every locked paid feature says the same.
- **Install-wide features are on**: white-labelling, parallel builds and parallel cloud runs need no license in hosted mode; instance authority still decides who changes them.
- **An Enterprise Organization's allowance is its hand-set counts** (`enterprise_servers`, `enterprise_cloud_environments`, migration `0187`), whatever its Stripe status; `allowance.plan` reads `enterprise`, a full count refuses with `ALLOWANCE_FULL` "Contact us to raise its counts", and checkout answers `PLAN_ALREADY_HELD`.

### On the Hosted instance an AWS cloud Service builds in CodeBuild in its Cloud account

With hosted mode on, a cloud Service on AWS (a `web`, Worker, Private web service or Cron service with a git, git provider or `drop` source) is no longer built on the platform host. The platform host checks the source out as before; the Deployment's Cloud run zips the checkout without its `.git` (so no git token leaves Cloudgate), uploads it to the Environment's source bucket, and builds and pushes in the Environment's CodeBuild project from the pinned Cloudgate builder image, as the Cloud account's build identity.

- **The log is live**: the build's lines are copied into the Deployment log as CodeBuild writes them.
- **Cancel and Stop the run stop the CodeBuild build**, and the zip is removed from the bucket however the build ends.
- **Time queued in CodeBuild does not count against the Cloud run time limit**, so a second deploy in an account that runs one build at a time is not failed while it waits.
- **A Cloud account set up before permissions version 3** is refused before anything is checked out: "Re-run the Cloud account's setup, then deploy again".
- **A network made before cloud builds** has no CodeBuild project yet: the deploy says so, and the network's next plan makes it.
- The builder image is `1.2.0`: `1.1.0` added `docker-credential-ecr-login`, and `1.2.0` is built on Debian (glibc) rather than Alpine, so a Railpack build can run the `mise` it downloads.
- **A Heroku or Paketo build pulls its builder's run image first**, on a Server too, so a daemon with the containerd image store (docker 29.4) keeps every layer of it and pack can export the app, where it failed with "image with reference heroku/heroku:24 was found but does not provide the specified platform".

A Self-hosted instance still builds on the platform host.

### On the Hosted instance a ready-made image is copied by a build in its Cloud account

With hosted mode on, a cloud Service on AWS or Google Cloud deployed from a ready-made image (`source: { image: … }`) is no longer pulled, inspected or pushed on the platform host. The build slot pulls nothing; the Deployment's Cloud run starts one short CodeBuild or Cloud Build build, as the Cloud account's build identity, from the same pinned builder image, that pulls the image (for `linux/amd64` on Cloud Run), pushes it to the Service's own repository and says what it is. Its log lines, Cancel, Stop, the time limit and the queue wait behave as for a built image.

- **A private registry's password goes only through the cloud's secret store**: it is written for that one Deployment as an SSM Parameter Store SecureString (`/cloudgate/build/<Cloud account>/<Deployment>/registry-password`, read by CodeBuild as a `PARAMETER_STORE` build variable) or a Secret Manager secret (`cloudgate-build-<Cloud account key>-<Deployment>`, which only the build identity may read, named in the build's `availableSecrets`). The start call names where it is, never the value; it is in no zip and no plain-text variable, and it is deleted once the build has ended, whether it succeeded or failed.
- **On AWS the build identity may read its own Cloud account's build parameters** (`ssm:GetParameters` on `parameter/cloudgate/build/<Cloud account>/*`), added to the version 3 setup template's build identity. On Google Cloud nothing changes in setup: Cloudgate grants the reader on each secret with role version 1's `secretmanager.secrets.setIamPolicy`.

A Self-hosted instance keeps pulling and pushing a ready-made image on its platform host, as before.

### On the Hosted instance a Google Cloud Service builds in Cloud Build in its project

The same, on Google Cloud: with hosted mode on, the Deployment's Cloud run zips the checkout without its `.git`, uploads it to the Environment's source bucket, and starts one Cloud Build build in the Service's region from the pinned Cloudgate builder image, as the Cloud account's build identity, which signs in to Artifact Registry with its own token to push.

- **The log is live**: the build logs to Cloud Logging only (`CLOUD_LOGGING_ONLY`, the one option a build run as its own service account can both use and read while it runs), and its lines are copied into the Deployment log as they come, and for a few seconds after the build ends, since Cloud Logging shows an entry late.
- **Cancel and Stop the run cancel the Cloud Build build**, the zip is removed however the build ends, and time queued in Cloud Build does not count against the Cloud run time limit.
- **An image of another CPU than x86 fails the build before anything is pushed.**
- **A Cloud account set up before role version 6** is refused before anything is checked out: "Re-run the Cloud account's setup, then deploy again".

### Hosted billing sells one plan and Add-ons, and never switches a Server off

The Hosted instance's catalogue is the monthly Hosted plan (`HOSTED_PLAN_PRICE_ID`: 3 Servers and 3 Cloud Environments) and the monthly Add-on (`ADD_ON_PRICE_ID`: one more of each). The legacy, hobby and startup tiers, annual prices and their `BASE_PRICE_*`, `LEGACY_PRODUCT_*`, `HOBBY_*` and `STARTUP_*` settings are gone.

- **`POST /billing/checkout` takes `{ addOns }`** and answers `{ sessionId, addOns }`, the quantity raised to cover the Servers already held beyond 3. It refuses with **503 `CHECKOUT_NOT_CONFIGURED`** naming an unset price, and **409 `PLAN_ALREADY_HELD`** when the Organization has the plan. **`POST /billing/add-ons`** (`{ addOns }`, same floor) replaces `POST /billing/upgrade`. `GET /billing/products` answers `{ includes, plan, addOn }` with each price.
- **The allowance** is `3 + addOns` while the plan is granted (`active`, `trialing` or `past_due`) and 0 without it. `GET /billing/subscription` answers `addOns`, `allowance`, `usage` and `minimumAddOns` in place of `serversQuantity`. Server create refuses with **403 `PLAN_REQUIRED`** ("Choose a plan…") or **403 `ALLOWANCE_FULL`** pointing at the Add-on, and `GET /billing/can-create-server` carries the same `code` and `message`.
- **No webhook event changes a Server's status any more**, and deleting a Server reapplies nothing: a lowered count or an ended subscription refuses only the next addition.
- Stripe's return links go to the console's `/settings/billing`.

### The server reports version 0.1.0, the one the Cloudgate CLI needs

`backend/package.json`, and so `GET /settings/about`, `GET /settings/version` and the update check, now say `0.1.0`, where every server so far said `0.0.1`. The Cloudgate CLI refuses an Instance older than `0.1.0`, which has none of the routes below that its commands call.

### A Personal key may delete itself, and no other key

`DELETE /users/me/api-keys/:id` now accepts a Personal key when `:id` is that key's own id, so `cloudgate logout` can delete the key it holds. It is the one exception to the interactive-session rule for key management.

- **Only itself.** A key naming any other key, its owner's included, is refused with 403 as before, and creating or listing keys still needs the console session, so a key still cannot rotate itself out of a revocation.
- **Once deleted it is an unknown key**: the next request with it answers a bare 401, and neither that answer nor the server's log lines for it carry the key's value. The delete is in the audit trail as any other.

### The container-logs socket can read a tail and end: `follow=false`

`/docker-container-logs` takes `follow=false`, which leaves `--follow` off its `docker logs`: the socket sends the tail and then closes with `4014` (the output ended), as it does when a followed container stops. The Cloudgate CLI's `logs` without `-f` reads a Server's Runtime log this way. Without the parameter, or with `follow=true`, the socket follows as before, and the console is unchanged; any other value is refused with `4000`.

### No upload during a build: `POST /applications/:id/drop` answers 409 while one is in progress

An upload starts by deleting the Application's code folder on the build host, the very tree a build reads, so the console or a second terminal could pull it from under a running build. The upload route now refuses with **409 `DEPLOYMENT_IN_PROGRESS`**, naming the Deployment, while a build of that Application is pending or running, and changes nothing: neither the files nor the source.

- **Only the Application's own builds count.** A preview's builds and a Cron service's runs read no uploaded tree and do not block it.
- **A held build does not block it**, and neither does one pending or running for more than 60 minutes, which is taken as stuck; `cloudgate deploy` goes ahead past those with a warning, and draws its line at the same minute.

### Which Services the Project config gives a repository: `GET /environments/:id/config/repository-sources`

Answers `{ keptIn, readable, services: [{ configName, provider, repository }] }` for the Project config as that Environment reads it (a Cloudgate-kept text, or a repository-kept file on the Environment's Config branch): `keptIn` is `cloudgate`, `repository` or `null` for no config, and each listed Service is one whose entry names a repository (`github`, `gitlab`, `bitbucket`, `gitea`, or `git` with its URL) as its source. A `managed: console` entry, an image source or no `source` lists nothing. A file that cannot be read now, or does not parse, answers `readable: false` and lists nothing. Never the config's text. Gated by `environment: read`, like the config copy. `cloudgate deploy` reads it to refuse an upload a repository-kept file would undo.

### One Deployment's status and times: `GET /deployments/:id`

`GET /deployments/:deploymentId` answers `{ deploymentId, status, createdAt, startedAt, finishedAt }`: the status is `pending`, `running`, `done`, `error` (failed), `cancelled` or `held`, and the times are ISO 8601, `startedAt` and `finishedAt` null until they happen. The Cloudgate CLI asks it while it follows a Deployment log, whose stream never closes when the Deployment finishes, to know when to stop.

- **Visible to whoever may read the Deployment's log**, through the same gate, and answered 404 `Deployment not found` for an unknown id and for another Organization's Deployment alike.
- **Only those fields.** The row's log path on the build host and its other columns are not in the answer.
- The schemas of this answer, of the deploy body and of the upload's fields now live in `api-schemas`, which the CLI shares; the routes' requests and answers are unchanged.

### An Application's own variables are set and unset by name, and listed without values: `/applications/:id/variables`

`PATCH /applications/:id/variables` takes `{ set: { KEY: value }, unset: [KEY] }` and changes those keys alone in the Application's own runtime variables. `GET` on the same path lists every name, each with the Output it is wired to (`linkedTo: { source, output }`) or `null`. Neither ever answers with a value, not even a masked one; both answer `{ variables: [{ name, linkedTo }] }`. The Cloudgate CLI's `vars` uses these and never `GET /applications/:id` or `PATCH :id/environment`.

- **Every other key stays as it was**, with its comments, quoting and order. Two changes to different keys at the same moment both land: the row is locked while it is read and written, where a whole-text write would put back what the other replaced.
- **A wired name still takes no typed value.** Setting one is refused with 409 `VARIABLE_IS_LINKED`, naming its Output, as `PATCH :id/environment` refuses it. Unsetting one is refused the same way, since its value is the link's.
- **Unsetting a name that is not set** is refused with 404 `VARIABLE_NOT_SET`, so a typo is not reported as removed. Nothing changes.
- **It is a console Save.** A new name joins the Service's entry in a Cloudgate-kept Project config, and a repository-kept one refuses it with a pointer to the file, as for any other variable write. Nothing is deployed.
- **Names are what dotenv reads as a key** (letters, digits, `_`, `.`, `-`). A value the stored text cannot hold exactly is refused rather than stored changed.

### `cloudgate login`: a code approved in the console gives the CLI a Personal key

The Cloudgate CLI logs in through the browser (the device flow): it asks for a code, the person opens `<console>/device`, checks the code and approves it, and the polling CLI is handed a Personal key that ends 90 days after login. It shows in the person's Personal keys, named for the computer (`cloudgate on <host>`), and is deleted there like any other.

- **A key, never a session.** No session token is handed out and no new kind of credential exists, so a CLI login never counts as an interactive session: what needs one (managing keys, two-step verification, changing the email) still refuses the CLI's key.
- **The new `/device` screen** asks for the code (filled in from the link), shows it back, and approves or denies it. Signed out, it sends you to sign in first and back.
- **Only a signed-in person binds a code.** better-auth 1.6.33's own code request took a user id from an unauthenticated body and stored it, so a code could be bound to someone before they saw it. That route and better-auth's own token route are closed; the CLI's are `POST /auth/device/code` (which takes no fields) and `POST /auth/device/token` (which answers `AUTHORIZATION_PENDING`, `SLOW_DOWN`, `EXPIRED_TOKEN`, `ACCESS_DENIED` or `INVALID_GRANT` as a 400's `code`, then the key once). A code is bound to whoever first looks it up signed in, and only they can approve or deny it.
- **A Personal key cannot approve a login**, so a key cannot mint its successor: the lookup, approve and deny answer 403 `INTERACTIVE_SESSION_REQUIRED` to `x-api-key`.
- **Logging in again replaces the old key.** The poll may name the key a previous login on that computer holds; it is deleted once the new one is minted, and only when it is the approving person's own. Both are in the audit trail.
- **A new table**, `device_code` (migration `0185_device-code`), holds the codes waiting to be approved; one nobody finished is removed when it ends.

### A Personal key may name the Organization it acts in: `x-organization-id`

A request made with a Personal key may name its Organization in an `x-organization-id` header. The key acts there when its owner is a member, with their role in it. Without the header it acts in the owner's default Organization, as before. The Cloudgate CLI sends it for a Folder link's Organization, so a folder linked in a non-default Organization keeps working.

- **A non-member is refused.** Naming an Organization the key's owner is not a member of answers 403 with `code: "NOT_ORGANIZATION_MEMBER"`, and the same for an id that names no Organization at all.
- **Log streams stay open.** A WebSocket opened with the header keeps its Organization at every lease renewal, where it used to be cut as "acting in a different organization" outside the default one.
- **Console sessions are unchanged.** A cookie still acts in the Organization chosen in the console; the header is read only with a Personal key.

### Any address can be asked whether it is a Cloudgate: `GET /settings/about`

`GET /settings/about` answers with no credential: `{ product: "cloudgate", version, apiUrl }`. The Cloudgate CLI asks it before it sends a key anywhere, and refuses an address that does not answer it, or an Instance older than it supports.

- **The server version is public here.** It is the one number the CLI needs to refuse an Instance it cannot work with, before it fails halfway through a command. `GET /settings/version` and the runtime inventory still need a session.
- **`apiUrl` is the API's own origin**, where WebSockets are dialled, since the console proxies none. It comes from the new `CLOUDGATE_API_URL` in `/etc/default/cloudgate-backend`, which `deploy/install.sh` now writes with the same value as the console's `NEXT_PUBLIC_API_URL`; re-running the install script sets it on an existing install. It is null when unset, and the CLI's log streams will need it.
- **It reads neither the database nor Docker**, so it answers while either is down.

### An uploaded source of several MB builds

Uploading a zip to an Application with the file-upload source used to fail once its files came to more than about 96 KiB, on a single-box install and on every Cloud-account Service as well as on a Server. A real project folder now lands on the build host whole, and its Deployment builds as before. File modes and symlinks are still not kept.

### A Personal key can read who it is and when it ends: `GET /users/me/whoami`

`GET /users/me/whoami` answers the caller's email, the Organization the request acts in, and the Personal key the request was made with: its id, name, first characters and end (`expiresAt`, or null for a key that never ends). A console session gets `key: null`. The Cloudgate CLI's `whoami` reads it.

- **Only the calling key.** Listing keys stays refused to a key. This route names the one key the request carries, and never another of the person's keys.

### Exact sizes on Google Cloud: a native Cloud SQL tier, Memorystore node type or Cloud Run limit wins over `size`

On a Google Cloud Environment you can now name a machine that no `size` reaches. Set `settings.tier` on `"google_sql_database_instance.database"`, `node_type` on `"google_memorystore_instance.cache"`, or a `web`'s `template.containers.resources.limits` `cpu` or `memory` on `"google_cloud_run_v2_service.service"`. The native value wins on Google Cloud, and the entry's `size` still counts on every other Deploy target, so the same file gives a Server `size`'s caps. The rules are the same as on AWS.

- **The size line names both.** It reads `pg-1 medium → db-perf-optimized-N-4 (4 vCPU, 32 GB), set by native`. The CPU and memory are shown for a custom shape (`db-custom-4-16384`), a shared-core machine, and the `db-n1-standard`, `db-n1-highmem` and `db-perf-optimized-N` tiers. Any other tier is named alone, and Google judges it at the Cloud run. If native sets only one Cloud Run limit, the line marks that half: `medium → 2 CPU (native) / 2 GB`.
- **The usual move warning applies.** A native tier move still warns that the instance restarts, and a native node-type move still warns that connections may drop.
- **Taking it out never shrinks the machine to the smallest.** With a `size`, the machine falls back to the size's tier, and the line reads `→ size (db-g1-small)`. With no `size`, it stays where it is and is the console's again. A `web` with no `size` keeps the limits native gave it.
- **The Database page refuses a tier or node type that the config sets natively**, and names the path that sets it.

### Exact sizes on AWS: a native class, node type or Fargate CPU and memory wins over `size`

On an AWS Environment you can now name a machine that no `size` reaches. Set `instance_class` on `"aws_db_instance.database"`, `node_type` on `"aws_elasticache_replication_group.cache"`, or the task's `cpu` or `memory` on `"aws_ecs_task_definition.service"`. The native value wins on AWS, and the entry's `size` still counts on every other Deploy target, so the same file gives a Server `size`'s caps.

- **The size line names both.** It reads `pg-1 medium → db.r7g.xlarge (4 vCPU, 32 GB), set by native`. The CPU and memory are shown when Cloudgate's committed class table knows the class. A class not in the table is named alone, and AWS judges it at the Cloud run. If native sets only one half of a Fargate pair, the line marks that half: `medium → 2 vCPU (native) / 2 GB`.
- **The usual move warning applies.** A native class move still warns that the instance restarts, and a native node-type move still warns that connections may drop.
- **Taking it out never shrinks the machine to the smallest.** With a `size`, the machine falls back to the size's class, and the line reads `→ size (db.t4g.small)`. With no `size`, it stays where it is and is the console's again.
- **The Database page refuses a class or node type that the config sets natively**, and names the path that sets it.

### `native.gcp` applied on Cloud SQL and Memorystore: a `postgres` and a `redis`

On a Google Cloud Environment, the `native.gcp` block of a `postgres` on Cloud SQL and of a `redis` on Memorystore is now laid over what Cloudgate writes, planned, applied and run, by the same rules as a `web`'s. Cloud SQL's `settings` is merged one field at a time, so `settings.maintenance_window` or `settings.insights_config` keeps Cloudgate's machine, network and backups. Its `settings.database_flags` list replaces Cloudgate's whole list. Memorystore's `engine_configs` is merged one key at a time, so `"google_memorystore_instance.cache".engine_configs.maxmemory-policy: allkeys-lru` replaces Cloudgate's `noeviction` and keeps any other key. All of `settings.ip_configuration` stays locked.

- **Point-in-time recovery.** `settings.backup_configuration.point_in_time_recovery_enabled: false` turns it off on Cloud SQL. The plan marks the change with the two restarts Google makes. Taking the key out turns it back on.
- **Settings the console owned.** Cloud SQL's backup count on the Backups tab (`settings.backup_configuration.backup_retention_settings.retained_backups`), and Memorystore's high availability (`replica_count`) and backup days (`automated_backup_config.retention`) on the Database page, can now be set natively, and the native value wins. While the config sets one, the page refuses to change it and names the path that sets it. Applying the plan writes the value to the page too. If you take the key out, the value stays where it is and is the page's again, as on AWS.
- **A replace that would lose data is refused.** A native change that OpenTofu would carry out by replacing the Cloud SQL or Memorystore instance is refused, naming each native path, by the same rule as on AWS.
- **Stored with the Service.** As on a `web`: the plan compares the file against the block its last Apply saved, and every Cloud run applies the saved block. A stored block holding a value that has since been locked fails the run and names the value. A value only Google can judge fails the run and names the native path Google refused.

### `native.aws` applied on RDS and ElastiCache: a `postgres`, a `mysql` and a `redis`

On an AWS Environment, the `native.aws` block of a `postgres` or `mysql` on RDS and of a `redis` on ElastiCache is now laid over what Cloudgate writes, planned, applied and run, by the same rules as a `web`'s. For example, `"aws_elasticache_parameter_group.valkey8".parameter` sets the cache's `maxmemory-policy`. The parameter group is named by the family your `version` runs. Its `parameter` list replaces Cloudgate's whole list, which is `noeviction`.

- **Settings the console owned.** These were edited only on the cloud Database page: storage (`allocated_storage`), its ceiling (`max_allocated_storage`), Multi-AZ (`multi_az`) and backup days (`backup_retention_period`) on RDS, and the replica (`num_cache_clusters`, `automatic_failover_enabled`, `multi_az_enabled`) and snapshot days (`snapshot_retention_limit`) on ElastiCache. Each can now be set natively, and the native value wins. While the config sets one, the Database page refuses to change it and names the path that sets it. Applying the plan writes the value to the page too. If you take the key out, the value stays where it is and is the page's again. The plan line reads `50 → console (50)` and nothing is reset.
- **A replace that would lose data is refused.** A native change that OpenTofu would carry out by replacing the RDS instance or the replication group is refused, naming each native path. Cloudgate reads this from the cloud plan's own actions, so no setting needs to be listed in advance.
- **Stored with the Service.** As on a `web`: the plan compares the file against the block its last Apply saved. Every Cloud run, including a Delete's, applies the saved block. A stored block holding a value that has since been locked fails the run and names the value. A value only AWS can judge fails the run and names the native path AWS refused.

### `native.gcp` applied on Cloud Run: a `web`, including closing its `run.app` address

On a Google Cloud Environment, the `native.gcp` block of a `web` entry is now laid over what Cloudgate writes for the Service, planned, applied and deployed. For example, you can set the Cloud Run service's `template.max_instance_request_concurrency` and `template.timeout`, the container's `resources.cpu_idle: false`, `resources.startup_cpu_boost` and its probes, and the backend service's `security_policy`, `iap`, `log_config` and `timeout_sec`.

- **How values combine with Cloudgate's.** As on AWS: `template` is merged one field at a time, `annotations` one key at a time, and a real list such as `template.volumes` or the repository's `cleanup_policies` replaces Cloudgate's whole list. Cloudgate's own `lifecycle` settings stay, and every string is written exactly as you typed it.
- **The container.** `"google_cloud_run_v2_service.service".template.containers` is one object, merged into the Service's one container, which keeps its image, port and variables. A `liveness_probe` you add sits beside them.
- **Closing `run.app`.** `ingress: INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER` closes the Service's `run.app` address. The plan says `run.app address closes: only Domains and this Environment reach it`, and warns when the Service has no Domain, since nothing outside the Environment would then reach it. Once deployed, the Deployment log no longer says the Service answers at its `run.app` address, and the address is no longer shown as its generated Domain. Taking the line out opens the address again on the next deploy.
- **The plan, the stored block and Drift** work as on AWS: each value is its own native line in the file's spelling; applying saves the block with the Service, which every deploy and Drift check lays, so a hand change to an open setting reads as Drift against the merged definition; and a stored block holding a value since locked fails that Service's Deployment, naming it, with nothing changed in Google Cloud.

### `native.aws` applied on S3 and CloudFront: a `bucket` and a `static` site

On an AWS Environment, the `native.aws` block of a `bucket` or `static` entry is now laid over what Cloudgate writes, planned, applied and checked for Drift, the same way as a `web`'s. Each value is its own native line in the step, the block is saved with the bucket or site when the plan is applied, and every Cloud run and Drift check applies it.

- **A bucket.** Its encryption (`"aws_s3_bucket_server_side_encryption_configuration.bucket".rule`) is open. So is its CORS (`"aws_s3_bucket_cors_configuration.bucket".cors_rule`), while its page trusts a browser origin. The origins stay the page's: each rule you write gets them, and a rule that sets `allowed_origins` is refused. The bucket's name, `bucket_namespace` and `force_destroy` are locked. Block Public Access and the ownership controls are locked whole. So are the provider's inline twins of those settings on `aws_s3_bucket`: `policy`, `acl`, `grant` and `cors_rule`. `replication_configuration` is locked too, because it runs as an IAM role and copies every file to another bucket.
- **A static site.** On `"aws_cloudfront_distribution.site"`, `price_class`, `http_version` and the cache behavior are open, except the behavior's origin and function. The origin, `aliases`, `viewer_certificate` and `enabled` are locked. `custom_error_response` is locked while the config's `spa` is set, and is yours to write when `spa` is off. The Origin Access Control, the CloudFront function and the bucket policy are locked whole. The site's own bucket takes the same settings as a bucket's, apart from CORS.
- **A replace that would lose files is refused.** If OpenTofu would carry out a native change as a replace of the bucket, the plan's AWS read fails and names the path, such as `uploads.native.aws."aws_s3_bucket.bucket".<setting>: refused - OpenTofu would replace the bucket for it, losing every file in it`. Every setting the current provider replaces a bucket for (`object_lock_enabled`, the name) is already locked, so this guards against a provider release that adds one. Apply waits until the read succeeds. The same holds for a static site's own bucket.

### Every native setting is classed: more Google addresses, and settings locked by the existing rules

Every address Cloudgate generates and every provider argument a `native.aws` or `native.gcp` block may set is now classed as locked, with a reason, or open. A provider upgrade can no longer open a new argument by accident. What that turned up:

- **More addresses on Google Cloud.** A Worker may name its `google_cloud_run_v2_worker_pool.service`, with its container written as one object under `template.containers` as a `web`'s is, and its repository and account. A `bucket` may name `google_storage_bucket.bucket`, and a `static` site `google_storage_bucket.site` and `google_compute_backend_bucket.site`. Their grants, the bucket's own account and its key slots are locked whole. An Existing database's endpoint addresses are refused whole too. As on every kind but a `web`, nothing of their `native.gcp` is applied yet.
- **The Environment network's addresses** (`aws_lb.network`, `google_compute_url_map.network`, …) are refused with the reason: the Environment network has no native block.
- **Newly locked, by the rules the lock lists already follow:**
  - `tags` on every Google address, since IAM conditions and organization policies read them;
  - Cloud SQL's `settings.data_api_access`, which reaches the database from outside the Environment network, and its connector, replication and final-backup settings;
  - a worker pool's `scaling`, which Stop and Start own, and a Cloud Run service's `template.sandboxes`;
  - deletion protection and "what a destroy does" wherever AWS has them (the log group, task definition, ECS service, distribution and RDS automated backups);
  - an S3 bucket's inline encryption (`server_side_encryption_configuration`, the twin of its own resource), and its website, object lock, versioning and requester-pays settings, as on a Cloud Storage bucket (its other inline twins and its replication are under the S3 entry above);
  - RDS's directory and IAM logins, ElastiCache's other login, TLS, cluster-mode and network settings;
  - the ECS container's `privileged`, `repositoryCredentials`, `firelensConfiguration`, `environmentFiles`, `credentialSpecs` and the fields naming other containers.

`aws_service_discovery_service.service` stays locked whole. Everything else that was open stays open.

### A renamed cloud resource never breaks a `native.aws` or `native.gcp` block

The addresses that `native.aws` and `native.gcp` name, such as `"aws_ecs_service.service"`, are now a promise. Every address the cloud definitions generate, for each kind on each cloud, is in a committed list. If a later Cloudgate renames one, it also records the old name with its new one. A file that still uses the old address plans exactly as it would with the new one. The plan warns, naming both addresses, so you can update the file when you choose. A block that names both the old and the new address is refused, because they are the same resource. No address has been renamed so far.

### Swarm settings in the console on a described Service

On a Service the Project config describes, the console's Swarm settings page now treats the seven `native.docker` settings (`Labels`, `HealthCheck`, `RestartPolicy`, `UpdateConfig`, `RollbackConfig`, `StopGracePeriod` and `Ulimits`) as owned by the config:

- **Config kept by Cloudgate:** saving one of them rewrites the entry's `native.docker` in the stored config, only the settings you changed, and records the Save as an applied plan. A value set back to the kind's default is taken out of the file rather than written, so the file holds only what you chose. The next plan finds nothing to change.
- **Config kept in a repository:** saving one of them is refused, with a pointer to the file and branch where it is changed, as for every other setting the config owns. On the page those seven cards are turned off with the same pointer and are left out of the Save.
- Placement, networks, published ports, the service mode and the replica count stay editable in the console on every Service, and are never written to the file. A `managed: console` Service's Swarm settings save as before.

The locked values are still refused on every Save.

### `native.aws` applied on ECS: a `web`, a Worker, a Private web service and a Cron service

On an AWS Environment, the `native.aws` block of a `web`, `worker`, `web-private` or `cron` entry is now laid over what Cloudgate writes for the Service, planned, applied and deployed. For example, you can set the ECS service's `health_check_grace_period_seconds`, `enable_execute_command`, `deployment_maximum_percent`, `deployment_minimum_healthy_percent` and `deployment_circuit_breaker`.

- **How values combine with Cloudgate's.** A plain value replaces Cloudgate's. A block the provider allows once is merged one field at a time, so `"aws_lb_target_group.service".health_check.path` keeps Cloudgate's `matcher`. A map is merged one key at a time. A real list replaces Cloudgate's whole list. Cloudgate's own `lifecycle` settings stay. Every string is written exactly as you typed it, and a `${…}` in it is never read as a reference.
- **The container.** `"aws_ecs_task_definition.service".container_definitions` is one object in ECS's spelling, such as `healthCheck` and `stopTimeout`. It is merged into the Service's one container, which keeps its image, ports, secrets and log configuration.
- **The plan.** Each value is its own line in the Service's change, marked native, in the file's spelling: `native.aws."aws_ecs_service.service".health_check_grace_period_seconds: default (none) → 60`. If you take a key out, the line shows the Cloudgate default it returns to. The AWS lines read AWS with the native values in place, so Drift is a hand change measured against the merged definition.
- **Stored with the Service.** Applying a plan saves the block with the Service's settings. The next plan compares the file against that saved block, and every deploy, Domain change and Drift check applies it. A stored block holding a value that has since been locked fails that Service's Deployment and names the value, and nothing in AWS is changed. A value only AWS can judge, such as a grace period AWS rejects, fails the Deployment and names the native path AWS refused.

### Google Cloud settings in the Project config: `native.gcp`, checked on every plan

A described entry can now carry a `native.gcp` block beside `native.docker` and `native.aws`. It is keyed by the full OpenTofu address the plan's cloud lines show and holds that resource's provider arguments in the provider's own spelling. A `web` may name `google_artifact_registry_repository.service`, `google_service_account.service`, `google_cloud_run_v2_service.service`, `google_compute_region_network_endpoint_group.service` and `google_compute_backend_service.service`. A `web-private` may name the first three. A `postgres` may name `google_sql_database_instance.database`, `google_sql_database.database` and `google_sql_user.user`, and a `redis` may name `google_memorystore_instance.cache`. The Cloud Run container is `"google_cloud_run_v2_service.service".template.containers`, written as one object. `version` stays `1`.

Every plan checks the block, on every Deploy target, with the same check `native.aws` uses. So a typo shows on a Docker or AWS plan rather than on the first deploy to Google Cloud. Each address is checked against the committed schema of the pinned `hashicorp/google` provider. You never write the provider. A refusal names the full path and a reason. These are refused:

- an address the entry's kind does not make, and every address of an Existing database;
- the per-variable secret addresses and the per-Domain certificate addresses, whole;
- every OpenTofu meta-argument;
- an argument the pinned provider does not have, naming the provider version Cloudgate runs, and a value of the wrong type;
- a locked setting. The location, region, project, `labels` (and Cloud SQL's `user_labels`), and the `description` that carries Cloudgate's mark are locked on every address. So are all deletion protection, everything Cloudgate keeps in its own `ignore_changes` or sets outside the plan, `invoker_iam_disabled`, `default_uri_disabled`, and the backend service's `enable_cdn` and `cdn_policy`. The service account, the serverless NEG, the Cloud SQL database and the Cloud SQL user are locked whole.
- a Cloud Run `ingress` that widens reach. A `web` may keep `INGRESS_TRAFFIC_ALL` or set `INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER`, which closes its `run.app` address while its Domains still answer. A `web-private` stays `INGRESS_TRAFFIC_INTERNAL_ONLY`.

Every other argument is open, including Cloud SQL's `settings.tier`, `database_flags` and `backup_configuration`, Memorystore's `node_type`, `replica_count` and `engine_configs`, and the Cloud Run container's `resources` and probes. On a Server or AWS the block is only checked. What Google Cloud does with a `web`'s block is under "`native.gcp` applied on Cloud Run" above; on every other kind a valid block still plans no change.

### AWS settings in the Project config: `native.aws`, checked on every plan

A described entry can now carry a `native.aws` block beside `native.docker`. It is keyed by the full OpenTofu address the plan's cloud lines show, such as `"aws_ecs_service.service"` or `"aws_db_instance.database"`, and holds that resource's `hashicorp/aws` arguments in the provider's own spelling. The ECS container is `"aws_ecs_task_definition.service".container_definitions`, written as one object in ECS's camelCase. `version` stays `1`.

Every plan checks the block, on every Deploy target, so a typo shows on a Docker staging plan rather than on the first deploy to AWS. The check uses the provider schema and ECS container fields committed with Cloudgate, so it needs no network. A refusal names the full path and a reason, for example `api.native.aws."aws_db_instance.database".publicly_accessible: refused - locked: …`. These are refused:

- an address the entry's kind does not make, or does not make right now (`aws_iam_role_policy.buckets` with no bucket linked);
- the per-Domain and per-variable addresses, whole;
- every OpenTofu meta-argument (`lifecycle`, `depends_on`, `count`, `for_each`, `provider`, `provisioner`, `connection`);
- an argument the pinned provider does not have, naming the provider version Cloudgate runs, and a value of the wrong type;
- a key in the container object that ECS does not have, which the provider would otherwise drop without a word;
- a locked setting. `tags` and `region` are locked on every address, and the rest follow one AWS lock list. `aws_service_discovery_service.service` (a `web-private`'s) is locked whole for now.

A deprecated argument is planned with a warning that names its path. On a Server or Google Cloud the block is only checked; what AWS does with it is in the next section.

### Swarm settings in the Project config: `native.docker`

A described entry in the Project config can now carry a `native.docker` block that holds its Swarm settings on a Server: `Labels`, `HealthCheck`, `RestartPolicy`, `UpdateConfig`, `RollbackConfig`, `StopGracePeriod` and `Ulimits`. Keys and values are written exactly as the Docker Engine API takes them, with durations in nanoseconds, so you can paste a value from `docker service inspect` without changing it. Each value is laid over Cloudgate's defaults for the kind one field at a time. For example, setting only `UpdateConfig.Delay` keeps `FailureAction: rollback` on an Application and `stop-first` on a database. The block works on `web`, `web-private`, `worker`, `static`, `postgres`, `mysql` and `redis` entries. A `cron` and a `bucket` take only some of the seven, as the next section says. `version` stays `1`.

Every plan checks the block on every Deploy target. A key outside the seven, a key that is never allowed (`Privileged`, `CapAdd`, `Mounts`, `Networks`, `EndpointSpec`, `Mode`, `Placement`, `Resources`), any CPU or memory setting (use `size` for those) and any locked value are refused. The refusal names the full path and gives a reason, for example `api.native.docker.Labels."traefik.http.routers.x": refused - …`. Each change shows as its own line under the Service's change, marked native. Applying it writes the Service's Swarm settings, and the next Deployment runs them.

**Before you upgrade, check described Services that have custom Swarm settings.** The config now owns these seven settings whether or not the block is written. A key that is left out means Cloudgate's default for the kind, not the value that was saved. So if a described Service has non-default Swarm settings saved and its entry has no `native.docker` block, its next plan shows each setting going back to its default (`→ default (none)`), and applying that plan resets them. Before you apply that first plan, run the Generator to write your current values into `native.docker`. If you can't, copy them from the Service's Swarm settings into the block by hand. Placement, networks, published ports, the service mode and the replica count are still managed only in the console.

### The Generator writes Swarm settings into `native.docker`

A generated Project config now carries each Service's Swarm settings, so its first plan still changes nothing. When every Environment saves the same value for one of the seven settings, the Generator writes it under `native.docker`, in Docker's spelling. It writes only what differs from Cloudgate's default for the kind, so a Service with only default Swarm settings gets no `native` block. When the Environments save different values for one of the seven, the Service is listed `managed: console`, with a comment naming the setting, for example `RestartPolicy`. The Generator never picks one Environment's value. A saved value that the plan would refuse, such as a database saved `start-first`, also keeps the Service `managed: console`, with the refusal in the comment. Placement, networks, published ports, the service mode and the replica count are never written.

### `native.docker` on a Cron service and a bucket

A `cron` entry's `native.docker` takes `Labels`, `StopGracePeriod` and `Ulimits`. Applying a plan writes them to the Cron service, and each run that starts after that gets them. A run already going keeps the settings it started with. `StopGracePeriod` is how long a run has to clean up when Cancel, Stop, its `timeout` or a Delete stops it. A `bucket` entry's `native.docker` takes `Labels` only. Applying a change to them redeploys the bucket's Garage on its Server with the new labels. Labels on both follow the same locked namespaces as every other Service (`traefik.*`, `com.docker.*`, `io.cloudgate.*`).

Every other key is refused by its full path, with the reason:

- **On a `cron`:** `HealthCheck`, because a run is judged by its exit code; `RestartPolicy`, because a run is never retried; `UpdateConfig` and `RollbackConfig`, because a run is a one-off job with no copies to update or roll back.
- **On a `bucket`:** `HealthCheck`, `RestartPolicy`, `UpdateConfig`, `RollbackConfig`, `StopGracePeriod` and `Ulimits`. Garage is Cloudgate's pinned image, and Cloudgate keeps how it starts, stops, updates and restarts, so that every Service linking the bucket can reach it and its files stay intact.

The console's Swarm settings save refuses the same four keys for a Cron service, and a run fails before it starts if the Cron service's saved Swarm settings still hold one of them. The error names the setting and its value. Cloudgate does not strip it. **Before you upgrade, check your Cron services' Swarm settings.** If one has a health check, a restart policy, an update config or a rollback config saved, clear it, or that Cron service's runs will fail.

Only the keys a kind takes are the config's. On a Cron service a repository-kept config describes, the console's Swarm settings page turns off `Labels`, the stop grace period and `Ulimits` with the pointer to the file, and leaves the other four editable. On a Cloudgate-kept config, saving one of those three rewrites the entry's `native.docker`. The Generator writes a Cron service's three and a Server bucket's `Labels`, and never a key the kind refuses.

### Swarm settings: the locked values

A Service's Swarm settings now follow one list of locked values, which the console's save and the deploy both read:

- **Labels** in `traefik.*` and `com.docker.*` are still refused. Labels in `io.cloudgate.*` are now refused too, because that namespace is kept for marks Cloudgate writes itself.
- **A database** (Postgres, MySQL, MariaDB, MongoDB, Redis, libSQL) must update and roll back `stop-first`.
- **Restart condition** must be `none`, `on-failure` or `any`. **Update and rollback order** must be `stop-first` or `start-first`. **Failure action** must be `pause`, `continue` or `rollback`.

Cloudgate does not strip or rewrite a value that breaks this list. A Service that already has one saved will fail its next Deployment, and the error names the setting and the value. Change it in the Service's Swarm settings and deploy again.

### Agents and the MCP endpoint

An Organization can now have **Agents**: members an AI tool acts as, each with a role (Reader or Operator), grants to the Projects, Environments and Services it may reach, and its own **agent keys**. An Agent connects to the MCP endpoint at your console's address followed by `/mcp`, with `Authorization: Bearer <agent key>`, and every call it makes is a row in the audit log, allowed or refused. Create one in the Agents section of Settings; its Connect panel has the configuration for each supported client.

The endpoint's limits — the rate budgets, coalescing, the build queue, what the mask cannot hide, the protocol revisions, the deadline, the log window and the `Origin` refusal — are in `docs/connecting-an-agent.md`.

### I have a script that uses an API key today. What do I do?

**Nothing, if the script calls Cloudgate's API.** Your key is now called a *personal key*. It keeps working exactly as before: same authority, same expiry, no rate limit. Two things changed around it:

- **A key can no longer manage keys.** Creating, listing or deleting keys now needs a signed-in session in the console. If your script minted or rotated keys using a key, do that step in the console instead. This is what makes deleting a key actually revoke it.
- **New keys expire in 90 days by default.** Choose *Never* explicitly if a job needs it. Existing keys are unchanged.

**If the "script" is an AI agent**, don't give it a personal key: it would act as you with everything you can do. Create an **Agent** in the Organization, give it a role, and point the agent at the MCP endpoint with an agent key. A personal key is refused there.
