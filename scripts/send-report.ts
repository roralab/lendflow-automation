// Sends a Playwright JSON report to Test Management, which writes the results into the test cycle
// that receives CI results.
//
// Usage: node --experimental-strip-types scripts/send-report.ts <results.json> [run name]
import { existsSync, readFileSync } from 'node:fs';

const env = process.env;
const [file, name = 'Local run'] = process.argv.slice(2);

type Answer = { message: string; without_case: number; not_in_cycle: number };

function fail(message: string): never {
  // GitHub shows a line that starts like this on the page of the run.
  console.error(env.GITHUB_ACTIONS ? `::warning::${message}` : message);
  process.exit(1);
}

function formOf(report: string): FormData {
  const form = new FormData();
  form.set('report', new Blob([readFileSync(report)], { type: 'application/json' }), 'results.json');
  form.set('name', name);
  form.set('environment', env.ENV || 'dev');
  if (env.GITHUB_ACTIONS) {
    const run = `${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`;
    form.set('run_url', `${env.GITHUB_SERVER_URL}/${run}`);
    // Sending the same report again changes nothing.
    form.set('external_id', `${run}/${env.GITHUB_RUN_ATTEMPT}/${name}`.slice(-200));
    form.set('branch', env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME || '');
    form.set('commit_sha', env.COMMIT_SHA || env.GITHUB_SHA || '');
  }
  return form;
}

const { TEST_MANAGEMENT_URL: url, TEST_MANAGEMENT_TOKEN: token } = env;
if (!url || !token) fail('TEST_MANAGEMENT_URL or TEST_MANAGEMENT_TOKEN is not set.');
if (!file || !existsSync(file)) fail('There is no report to send.');

// The address is a secret in CI, so no message below repeats it.
const response = await fetch(`${url.replace(/\/+$/, '')}/api/automation/runs`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: formOf(file),
  redirect: 'error',
  signal: AbortSignal.timeout(60_000),
}).catch(() => fail('Test Management cannot be reached.'));

const answer = await response.json().catch(() => null);
if (!response.ok) {
  const reason = typeof answer?.detail === 'string' ? answer.detail : 'no reason given';
  fail(`Test Management refused the report (${response.status}): ${reason}`);
}

const { message, without_case, not_in_cycle } = answer as Answer;
console.log(message);
if (without_case) console.log(`${without_case} test(s) have no test case yet.`);
if (not_in_cycle) console.log(`${not_in_cycle} test case(s) are not in the cycle.`);
