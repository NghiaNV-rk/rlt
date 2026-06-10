#!/usr/bin/env node
/**
 * redmine-logtime — CLI to log time on Redmine issues for multiple users.
 *
 * Usage:
 *   node index.js --url <baseUrl> --user <name|index> --issue <id> --hours <h> [options]
 *
 * Options:
 *   --url      Redmine base URL (or set REDMINE_URL env var)
 *   --user     User name or 1-based index from users.json (required)
 *   --issue    Redmine issue ID (required)
 *   --hours    Hours to log, decimal OK (required)
 *   --date     Date YYYY-MM-DD (default: today)
 *   --comment  Work comment (optional)
 *   --activity Activity ID (optional)
 *   --cf       Custom field in <id>:<value> format (repeatable)
 *   --list-users  List configured users and exit
 *   --activities  List available activities and exit (needs --url + --user)
 */

import { loadUsers, findUser } from './config.js';
import { logTime, getActivities } from './redmine.js';

// Keys that can appear multiple times — collected as arrays
const ARRAY_ARGS = new Set(['cf']);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      const value = (!next || next.startsWith('--')) ? true : (i++, next);
      if (ARRAY_ARGS.has(key)) {
        if (!args[key]) args[key] = [];
        if (value !== true) args[key].push(value);
      } else {
        args[key] = value;
      }
    }
  }
  return args;
}

/**
 * Parse repeated --cf id:value flags into Redmine custom_fields array.
 * Accepts both "id:value" and "id=value" separators.
 */
function parseCustomFields(cfArgs = []) {
  return cfArgs.map((raw) => {
    const sep = raw.indexOf(':') !== -1 ? ':' : '=';
    const idx = raw.indexOf(sep);
    if (idx === -1) throw new Error(`Invalid --cf format "${raw}". Expected <id>:<value>`);
    const id = parseInt(raw.slice(0, idx), 10);
    if (isNaN(id)) throw new Error(`Invalid custom field id in "--cf ${raw}"`);
    return { id, value: raw.slice(idx + 1) };
  });
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function printHelp() {
  console.log(`
redmine-logtime — log time on Redmine for multiple users

Usage:
  node index.js --url <baseUrl> --user <name|index> --issue <id> --hours <h> [--date YYYY-MM-DD] [--comment "..."] [--activity <id>] [--cf <id>:<value> ...]

Options:
  --url          Redmine base URL  (or REDMINE_URL env var)
  --user         User name or 1-based index from users.json
  --issue        Issue ID
  --hours        Hours (decimal OK, e.g. 1.5)
  --date         Date YYYY-MM-DD (default: today)
  --comment      Work description (optional)
  --activity     Activity ID (optional)
  --cf           Custom field value as <id>:<value> (repeatable, e.g. --cf 3:design --cf 7:review)
  --list-users   Print configured users
  --activities   List time-entry activities from Redmine (needs --url --user)
  --help         Show this help

Examples:
  node index.js --url https://rm.example.com --user 1 --issue 1234 --hours 2
  node index.js --url https://rm.example.com --user 1 --issue 1234 --hours 1.5 --cf 3:development --cf 7:backend
`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    printHelp();
    process.exit(0);
  }

  const users = loadUsers();

  if (args['list-users']) {
    console.log('Configured users:');
    users.forEach((u, i) => console.log(`  ${i + 1}. ${u.name}  (${u.displayName})`));
    process.exit(0);
  }

  const baseUrl = args.url || process.env.REDMINE_URL;
  if (!baseUrl) {
    console.error('Error: --url or REDMINE_URL env var is required.');
    process.exit(1);
  }

  if (!args.user) {
    console.error('Error: --user is required. Use --list-users to see options.');
    process.exit(1);
  }

  let user;
  try {
    user = findUser(users, args.user);
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exit(1);
  }

  if (args.activities) {
    const list = await getActivities({ baseUrl, apiKey: user.apiKey });
    console.log('Time entry activities:');
    list.forEach((a) => console.log(`  ${a.id}. ${a.name}${a.is_default ? ' (default)' : ''}`));
    process.exit(0);
  }

  // Validate required fields
  if (!args.issue) { console.error('Error: --issue is required.'); process.exit(1); }
  if (!args.hours) { console.error('Error: --hours is required.'); process.exit(1); }

  const issueId = parseInt(args.issue, 10);
  const hours = parseFloat(args.hours);
  const date = args.date || todayISO();
  const comment = args.comment || '';
  const activityId = args.activity ? parseInt(args.activity, 10) : undefined;

  let customFields;
  try {
    customFields = parseCustomFields(args.cf);
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exit(1);
  }

  if (isNaN(issueId) || issueId <= 0) {
    console.error('Error: --issue must be a positive integer.');
    process.exit(1);
  }
  if (isNaN(hours) || hours <= 0) {
    console.error('Error: --hours must be a positive number.');
    process.exit(1);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    console.error('Error: --date must be YYYY-MM-DD.');
    process.exit(1);
  }

  console.log(`Logging time...`);
  console.log(`  User    : ${user.displayName} (${user.name})`);
  console.log(`  Issue   : #${issueId}`);
  console.log(`  Hours   : ${hours}`);
  console.log(`  Date    : ${date}`);
  if (comment) console.log(`  Comment : ${comment}`);
  if (activityId) console.log(`  Activity: ${activityId}`);
  if (customFields.length) {
    customFields.forEach((cf) => console.log(`  CF #${cf.id}  : ${cf.value}`));
  }

  try {
    const entry = await logTime({ baseUrl, apiKey: user.apiKey, issueId, hours, date, comment, activityId, customFields });
    console.log(`\nSuccess! Time entry created:`);
    console.log(`  ID      : ${entry.id}`);
    console.log(`  Issue   : #${entry.issue.id}`);
    console.log(`  Hours   : ${entry.hours}`);
    console.log(`  Date    : ${entry.spent_on}`);
    console.log(`  Activity: ${entry.activity?.name ?? '—'}`);
    if (entry.custom_fields?.length) {
      entry.custom_fields.forEach((cf) => console.log(`  CF #${cf.id} (${cf.name}): ${cf.value}`));
    }
  } catch (err) {
    const msg = err.response?.data ?? err.message;
    console.error('\nFailed to log time:');
    console.error(typeof msg === 'object' ? JSON.stringify(msg, null, 2) : msg);
    process.exit(1);
  }
}

main();
