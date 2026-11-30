import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';

import {
  cloudAccountListSchema,
  createdEnvironmentSchema,
  createdProjectSchema,
  NEW_PROJECT_DEPLOY_CONFIG,
  projectConfigCopySchema,
  savedConfigPlansSchema,
  serverListSchema,
  serviceDomainListSchema,
  STARTER_PROJECT_CONFIG,
} from 'api-schemas';

import type { ApiClient } from './api-client.js';
import type { CommandContext } from './command.js';
import { CliError, usageError } from './errors.js';
import { EXIT } from './exit-codes.js';
import type { ExitCode } from './exit-codes.js';
import { findNearestLink } from './folder-link.js';
import { columns } from './format.js';
import { deployProjectFolder } from './project-deploy.js';
import type { DeployedApp } from './project-deploy.js';
import { resolveOrganization, targetInputs } from './target.js';
import { connectToInstance, instanceCatalog } from './target-session.js';
import type { Connection } from './target-session.js';
import {
  linkWholeProject,
  readWorkingCopy,
  workingCopyIn,
} from './working-copy.js';
import type { FoundProjectFolder } from './working-copy.js';

/**
 * Whether `cloudgate deploy --new-project` applies the plan of its new
 * Project without `--yes`, even with no terminal (`--no-input`, `CI`).
 *
 * It does (ADR-0080, amended 2026-11-30): every step of that plan is a
 * create in a Project the same run has just made, so there is nothing it can
 * destroy or upgrade, and an AI coding agent can ship a new app in one
 * command. Every other root deploy still needs a yes. Setting this to false
 * makes `--new-project` follow that rule too: refused with no terminal
 * unless given `--yes`.
 */
const NEW_PROJECT_APPLIES_ITS_OWN_PLAN = true;

/**
 * "Create a new Project", as a first `cloudgate deploy` in a folder with no
 * link offers it (spec #14, ADR-0080): a Project made from the CLI, in
 * `organization`, with one Environment, `production`, whose **Deploy
 * target** is asked once from the Organization's Servers and Cloud
 * accounts, and a Cloudgate-kept config holding the starter text
 * ({@link STARTER_PROJECT_CONFIG}). `folder` becomes its Project folder,
 * holding that text as its working copy, and the run ends there: the
 * starter has no app to build yet.
 *
 * Everything that can stop it before anything is made is settled first:
 * where its apps could run, a working copy already in the folder, the
 * name and the Deploy target. Then it is made over the console's own routes
 * (`POST /projects`, which makes the empty config, `POST /environments`, and
 * the whole-YAML edit). A failure after the Project exists says what was made
 * and how to finish or remove it.
 */
export async function createProjectHere(
  context: CommandContext,
  connection: Connection,
  organization: { id: string; name: string },
  folder: string,
): Promise<ExitCode> {
  const { out, prompter } = context;
  const client = connection.client.inOrganization(
    organization.id,
    organization.name,
  );

  const targets = await readTargets(context, client);
  if (targets.length === 0) {
    throw noTarget(organization, connection.instance.url);
  }
  const copy = readWorkingCopy(folder, out);
  if (
    copy.text !== undefined &&
    !(await prompter.confirm(
      `${copy.name} is already here. Replace it with a starter for the new Project?`,
    ))
  ) {
    out.note(`Kept ${copy.name}. No Project was created.`);
    return EXIT.failed;
  }

  const name = await askName(prompter, basename(folder));
  const picked =
    targets[
      await prompter.choose(
        'Where do its apps run?',
        targets.map(({ label, note }) => ({ label, note })),
      )
    ];
  const target =
    picked.kind === 'server'
      ? picked.target
      : picked.inRegion(await askRegion(prompter, picked));

  await makeProject(context, connection, organization, folder, {
    name,
    target,
    starter: { text: STARTER_PROJECT_CONFIG, stored: true },
    async nameTaken(taken) {
      out.note(
        `A Project named ${taken} is already in ${organization.name}. Choose another name.`,
      );
      return askName(prompter);
    },
  });
  out.note(`Add your apps to ${copy.name}, then run cloudgate deploy again.`);
  return EXIT.ok;
}

/**
 * The name `cloudgate deploy --new-project <name>` was given, or undefined
 * without the flag; refuses, as wrong use, what goes against it: an empty
 * name, a Project, Environment or Service named beside it, by flag or
 * variable, and `--server` or `--region` without it.
 */
export function newProjectName(
  context: Pick<CommandContext, 'values' | 'env'>,
): string | undefined {
  const { values, env } = context;
  const name = values['new-project'];
  if (typeof name !== 'string') {
    for (const flag of ['server', 'region']) {
      if (values[flag] !== undefined) {
        throw usageError(
          `--${flag} goes with --new-project`,
          'It picks where a new Project deploys to; an existing Project already has its Deploy target.',
        );
      }
    }
    return undefined;
  }
  if (name.trim() === '') {
    throw usageError(
      '--new-project needs a name',
      'Run cloudgate deploy --new-project <name>.',
    );
  }
  const beside = [
    ['--project', values.project],
    ['--env', values.env],
    ['--service', values.service],
    ['CLOUDGATE_PROJECT', env.CLOUDGATE_PROJECT],
    ['CLOUDGATE_ENV', env.CLOUDGATE_ENV],
    ['CLOUDGATE_SERVICE', env.CLOUDGATE_SERVICE],
  ].find(([, value]) => typeof value === 'string' && value !== '');
  if (beside) {
    throw usageError(
      `--new-project makes its own Project, so it goes without ${beside[0]}`,
      'Run it with --new-project alone, or deploy to an existing Project without --new-project.',
    );
  }
  return name.trim();
}

/**
 * `cloudgate deploy --new-project <name>` (spec #205): "Create a new
 * Project" with no question, then the first deploy of `folder` as its
 * Project folder. The Deploy target is the only ready deploy Server or
 * Cloud account the Organization has, or the one `--server` names (a Cloud
 * account also needs `--region`); with neither, on a Self-hosted instance,
 * the platform host. The starter it saves
 * ({@link NEW_PROJECT_DEPLOY_CONFIG}) has one `web` built from the folder
 * itself, and the run applies that plan itself
 * ({@link NEW_PROJECT_APPLIES_ITS_OWN_PLAN}), builds it, and prints its
 * address.
 *
 * Refused before anything is made: a folder already linked, a Server or
 * Cloud account list the role may not read (naming the statement), several
 * places to deploy and no `--server` (listing them, exit 2), a `--server`
 * that names none of them (exit 2, also with only this machine to deploy
 * to), none at all on the Hosted instance (pointing to the console), a
 * working copy already here, and a name already used.
 */
export async function deployNewProject(
  context: CommandContext,
  folder: string,
  name: string,
): Promise<ExitCode> {
  const { out, values, env } = context;
  const found = findNearestLink(folder);
  if (found) {
    throw usageError(
      `this folder is already linked to Project ${found.link.names.project}; nothing was created`,
      'Run cloudgate deploy here without --new-project, or cloudgate unlink first.',
    );
  }
  const connection = await connectToInstance(context);
  const organization = await resolveOrganization(
    targetInputs({ values: { org: values.org }, env }),
    instanceCatalog(connection.client),
  );
  const client = connection.client.inOrganization(
    organization.id,
    organization.name,
  );

  // Nothing to choose from must mean nothing there, never a list the role
  // may not read, or the run would fall back to this machine below.
  const targets = await readTargets(context, client, organization);
  const server = typeof values.server === 'string' ? values.server : undefined;
  const region = typeof values.region === 'string' ? values.region : undefined;
  const selfHosted = connection.checked.mode === 'self-hosted';
  let target: PickedTarget;
  if (targets.length > 0 || (selfHosted && server !== undefined)) {
    target = pickTarget(targets, organization, server, region);
  } else if (selfHosted) {
    // Nowhere else to deploy on a Self-hosted instance: this machine, as
    // the backend itself takes it then and the Getting started checklist
    // counts it as the first Server (spec #205, story 9).
    target = {
      deployTarget: { kind: 'platform-host' },
      shown: 'this machine (the platform host)',
    };
  } else {
    throw noTarget(organization, connection.instance.url);
  }
  const copy = readWorkingCopy(folder, out);
  if (copy.text !== undefined) {
    throw new CliError(
      `${copy.name} is already here, and --new-project writes its own; nothing was created`,
      EXIT.failed,
      `Move ${copy.name} away and run it again, or link this folder to its Project with cloudgate link --whole-project.`,
    );
  }

  const made = await makeProject(context, connection, organization, folder, {
    name,
    target,
    starter: { text: NEW_PROJECT_DEPLOY_CONFIG, stored: false },
    nameTaken(taken) {
      throw new CliError(
        `a Project named ${taken} is already in ${organization.name}; nothing was created`,
        EXIT.failed,
        'Run it again with another name.',
      );
    },
  });
  return deployProjectFolder(context, made, connection, {
    applyWithoutAsking: NEW_PROJECT_APPLIES_ITS_OWN_PLAN,
    report: (apps) => reportAddress(context, client, connection, apps),
  });
}

/** What making a new Project needs once everything has been settled. */
interface Making {
  name: string;
  target: PickedTarget;
  /**
   * The config text it starts with: stored in Cloudgate at once when it
   * names no app, so the plan of it changes nothing; or, when it names one,
   * written only to the working copy, for the run's own plan to send.
   */
  starter: { text: string; stored: boolean };
  /** Answers another name for one already used, or throws. */
  nameTaken(name: string): Promise<string>;
}

/**
 * Makes the Project, its Environment `production` on `making.target`, and
 * its config (`making.starter`), then links `folder` to it as its Project
 * folder holding that text. A failure after the Project exists says what was
 * made and how to finish or remove it.
 */
async function makeProject(
  context: CommandContext,
  connection: Connection,
  organization: { id: string; name: string },
  folder: string,
  making: Making,
): Promise<FoundProjectFolder> {
  const { out } = context;
  const client = connection.client.inOrganization(
    organization.id,
    organization.name,
  );
  const consoleUrl = connection.instance.url;
  const { target } = making;
  let { name } = making;

  let project: { projectId: string; name: string };
  for (;;) {
    try {
      project = await out.withSpinner(`Creating Project ${name}…`, () =>
        client.post('/projects', { name }, createdProjectSchema),
      );
      break;
    } catch (error) {
      if (!(error instanceof CliError)) throw error;
      if (error.status === 409) {
        name = await making.nameTaken(name);
        continue;
      }
      if (error.status === 403 && error.code === undefined) {
        throw new CliError(
          `creating a Project needs the project: create statement, which your role in ${organization.name} does not have; nothing was created`,
          EXIT.failed,
          `Ask an owner of ${organization.name} for a role that has it.`,
        );
      }
      throw error;
    }
  }
  const projectPage = `${consoleUrl}/projects/${encodeURIComponent(project.projectId)}`;

  let environment: { environmentId: string; name: string };
  try {
    environment = await out.withSpinner(
      'Creating Environment production…',
      () =>
        client.post(
          '/environments',
          {
            name: 'production',
            projectId: project.projectId,
            deployTarget: target.deployTarget,
          },
          createdEnvironmentSchema,
        ),
    );
  } catch (error) {
    throw new CliError(
      `Project ${project.name} was created, but not its Environment production: ${messageOf(error)}`,
      EXIT.failed,
      `Add an Environment to it at ${projectPage} and run cloudgate link --whole-project here, or delete it at ${projectPage}/settings.`,
    );
  }
  out.note(
    `✓ Created Project ${project.name}, its Environment ${environment.name} deploying to ${target.shown}`,
  );

  try {
    if (making.starter.stored) {
      await out.withSpinner('Saving the starter config…', () =>
        storeStarter(client, project.projectId, making.starter.text),
      );
    }
    const linked = await linkWholeProject(
      context,
      connection,
      folder,
      {
        organization,
        project: { id: project.projectId, name: project.name },
        environment: { id: environment.environmentId, name: environment.name },
      },
      // A copy already here was asked about before anything was made.
      true,
    );
    // With `yes`, a copy already here is replaced, never kept.
    if (!linked) throw new Error('the working copy was kept');
    if (!making.starter.stored) {
      // An edit of the copy just downloaded, at its version, as a person
      // makes one before a root deploy.
      const copy = workingCopyIn(folder, out);
      writeFileSync(copy.file, making.starter.text);
      out.note(`✓ Wrote ${copy.name}: one web app, built from this folder`);
    }
    return linked;
  } catch (error) {
    throw new CliError(
      `Project ${project.name} and its Environment ${environment.name} were created, but this folder was not linked to them: ${messageOf(error)}`,
      EXIT.failed,
      `Run cloudgate link --whole-project --project ${project.name} here to finish, or delete the Project at ${projectPage}/settings.`,
    );
  }
}

/** The Project's name, asked until it is not empty. */
async function askName(
  prompter: CommandContext['prompter'],
  byDefault?: string,
): Promise<string> {
  const options = byDefault ? { default: byDefault } : {};
  for (;;) {
    const name = await prompter.text('Project name', options);
    if (name !== '') return name;
  }
}

/** A Cloud account's region, asked until it is not empty. */
async function askRegion(
  prompter: CommandContext['prompter'],
  account: CloudChoice,
): Promise<string> {
  let region = '';
  while (region === '') {
    region = await prompter.text(
      `Region in ${account.label}${account.example ? ` (such as ${account.example})` : ''}`,
    );
  }
  return region;
}

/** A Deploy target as `POST /environments` takes it. */
type DeployTarget =
  | { kind: 'server'; serverId: string }
  | { kind: 'platform-host' }
  | { kind: 'cloud'; cloudAccountId: string; region: string };

/** A Deploy target picked, and how the run's line names it. */
interface PickedTarget {
  deployTarget: DeployTarget;
  shown: string;
}

/** A Cloud account offered as where a new Project's apps run. */
interface CloudChoice {
  kind: 'cloud';
  id: string;
  label: string;
  note: string;
  /** A region of its cloud a person would recognise, or empty. */
  example: string;
  inRegion(region: string): PickedTarget;
}

/** One answer to "Where do its apps run?". */
type TargetChoice =
  | {
      kind: 'server';
      id: string;
      label: string;
      note: string;
      target: PickedTarget;
    }
  | CloudChoice;

/** Each cloud's name, and a region of it a person would recognise. */
const CLOUDS: Record<string, { name: string; example: string }> = {
  aws: { name: 'AWS', example: 'us-east-1' },
  gcp: { name: 'Google Cloud', example: 'europe-west1' },
};

/**
 * {@link deployTargets}, behind the spinner that says so. Given the
 * Organization, a list its role may not read is refused naming the
 * statement (`--new-project`, which picks with nobody to ask); without it,
 * that list is none to pick from.
 */
function readTargets(
  context: Pick<CommandContext, 'out'>,
  client: ApiClient,
  refuseUnreadableIn?: { name: string },
): Promise<TargetChoice[]> {
  return context.out.withSpinner('Reading where apps can run…', () =>
    deployTargets(client, refuseUnreadableIn),
  );
}

/**
 * Where a new Project's apps can run: the Organization's deploy Servers that
 * are ready (a build Server runs no Service, and a Bought Server takes none
 * until it is), then its Cloud accounts, each with a region asked. A list
 * the caller's role may not read is none to pick from in a terminal, where
 * the person sees the choices; with `refuseUnreadableIn` it is refused.
 */
async function deployTargets(
  client: ApiClient,
  refuseUnreadableIn?: { name: string },
): Promise<TargetChoice[]> {
  const list = <T>(read: Promise<T[]>, statement: string) =>
    refuseUnreadableIn
      ? listedOrRefused(read, statement, refuseUnreadableIn)
      : readable(read);
  const [servers, accounts] = await Promise.all([
    list(client.get('/servers', serverListSchema), 'server: read'),
    list(
      client.get('/cloud-accounts', cloudAccountListSchema),
      'cloudAccount: read',
    ),
  ]);
  return [
    ...servers
      .filter(
        (server) =>
          server.serverType === 'deploy' &&
          (!server.boughtServer || server.boughtServer.stage === 'ready'),
      )
      .map((server): TargetChoice => ({
        kind: 'server',
        id: server.serverId,
        label: server.name,
        note: server.ipAddress,
        target: {
          deployTarget: { kind: 'server', serverId: server.serverId },
          shown: server.name,
        },
      })),
    ...accounts.map((account): TargetChoice => {
      const cloud = CLOUDS[account.cloud] ?? {
        name: account.cloud,
        example: '',
      };
      return {
        kind: 'cloud',
        id: account.cloudAccountId,
        label: account.name,
        note: [cloud.name, account.cloudId].filter(Boolean).join(' '),
        example: cloud.example,
        inRegion: (region) => ({
          deployTarget: {
            kind: 'cloud',
            cloudAccountId: account.cloudAccountId,
            region,
          },
          shown: `${account.name} in ${region}`,
        }),
      };
    }),
  ];
}

/** The refusal of a new Project in an Organization with nowhere to deploy. */
function noTarget(
  organization: { name: string },
  consoleUrl: string,
): CliError {
  return new CliError(
    `${organization.name} has no Server or Cloud account a new Project can deploy to; nothing was created`,
    EXIT.failed,
    `Add a Server at ${consoleUrl}/servers or connect a Cloud account at ${consoleUrl}/settings/cloud-accounts, then run cloudgate deploy here again.`,
  );
}

/**
 * The Deploy target `--new-project` uses, asking nothing: the one `wanted`
 * (`--server`) names by id, else by name ignoring case, or the only one.
 * Several and none named, a name that matches none, or a Cloud account
 * without `region` (`--region`) is refused as missing input, listing them.
 */
function pickTarget(
  targets: readonly TargetChoice[],
  organization: { name: string },
  wanted: string | undefined,
  region: string | undefined,
): PickedTarget {
  const listed = targets
    .map((one) => `${one.label} (${one.note || one.kind})`)
    .join(', ');
  let picked: TargetChoice | undefined;
  if (wanted === undefined) {
    if (targets.length > 1) {
      throw usageError(
        `${organization.name} has ${targets.length} places a new Project can deploy to: ${listed}; nothing was created`,
        'Pass --server <name|id> to pick one.',
      );
    }
    picked = targets[0];
  } else {
    picked =
      targets.find((one) => one.id === wanted) ??
      only(
        targets.filter(
          (one) => one.label.toLowerCase() === wanted.toLowerCase(),
        ),
      );
    if (!picked) {
      throw usageError(
        `no Server or Cloud account "${wanted}" a new Project can deploy to in ${organization.name}; nothing was created`,
        targets.length > 0
          ? `Pass --server with one of: ${listed}.`
          : 'Run it again without --server to deploy to this machine, the platform host.',
      );
    }
  }
  if (picked.kind === 'server') return picked.target;
  if (region === undefined || region.trim() === '') {
    throw usageError(
      `${picked.label} is a Cloud account, so a new Project there needs a region; nothing was created`,
      `Pass --region${picked.example ? `, such as --region ${picked.example}` : ' <region>'}.`,
    );
  }
  return picked.inRegion(region.trim());
}

/** The one item of `items`, or undefined for none or several. */
function only<T>(items: readonly T[]): T | undefined {
  return items.length === 1 ? items[0] : undefined;
}

/**
 * A list read, with a role's refusal to read it refused in turn, naming the
 * `statement` it lacks: an empty list there would pick another Deploy
 * target than the person has.
 */
async function listedOrRefused<T>(
  read: Promise<T[]>,
  statement: string,
  organization: { name: string },
): Promise<T[]> {
  try {
    return await read;
  } catch (error) {
    if (error instanceof CliError && error.status === 403) {
      throw new CliError(
        `deploying a new Project needs the ${statement} statement to see where it can deploy, which your role in ${organization.name} does not have; nothing was created`,
        EXIT.failed,
        `Ask an owner of ${organization.name} for a role that has it.`,
      );
    }
    throw error;
  }
}

/** A list read, with a role's refusal to read it taken as an empty list. */
async function readable<T>(read: Promise<T[]>): Promise<T[]> {
  try {
    return await read;
  } catch (error) {
    if (error instanceof CliError && error.status === 403) return [];
    throw error;
  }
}

/**
 * Makes the new Project's config `text`, as a whole-YAML edit from the
 * version `POST /projects` made. Its one Environment is empty and the
 * starter names no app, so the plan has no step and the text is stored at
 * once.
 */
async function storeStarter(
  client: ApiClient,
  projectId: string,
  text: string,
): Promise<void> {
  const path = `/projects/${encodeURIComponent(projectId)}/config`;
  const { location } = await client.get(path, projectConfigCopySchema);
  await client.post(
    `${path}/plans`,
    {
      text,
      ...(location?.kind === 'cloudgate' ? { version: location.version } : {}),
    },
    savedConfigPlansSchema,
  );
}

/**
 * Says where the new Project's `web` is, once its Deployment was queued
 * (`--detach`) or ended done: its generated Domain on a Server, or, in a
 * Cloud account, where no host is generated, the Service's console page.
 * `--detach --json` prints it as one object with the Deployment.
 */
async function reportAddress(
  context: CommandContext,
  client: ApiClient,
  connection: Connection,
  apps: readonly DeployedApp[],
): Promise<void> {
  const { out, values } = context;
  const web = apps.find((app) => app.configName === 'web') ?? apps[0];
  if (!web) return;
  const domains = await client.get(
    `/applications/${encodeURIComponent(web.applicationId)}/domains`,
    serviceDomainListSchema,
  );
  const [domain] = domains;
  const servicePage = `${connection.instance.url}/applications/${encodeURIComponent(web.applicationId)}`;
  const address = domain
    ? `${domain.https === false ? 'http' : 'https'}://${domain.host}${domain.path && domain.path !== '/' ? domain.path : ''}`
    : servicePage;
  if (values.json) {
    out.json({
      service: web.configName,
      deploymentId: web.deployment.deploymentId,
      status: web.deployment.status,
      consoleUrl: web.consoleUrl,
      address,
    });
    return;
  }
  if (!domain) {
    out.note(
      `${web.configName} has no generated address in a Cloud account; give it a Domain on its console page.`,
    );
  }
  out.data(
    columns(
      values.detach
        ? [
            ['Deployment', web.deployment.deploymentId],
            ['Status', web.deployment.status],
            ['Console', web.consoleUrl],
            ['Address', address],
          ]
        : [['Address', address]],
    ),
  );
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
