// Summarises a Playwright JSON report: always as Markdown on the workflow page, and in Slack when
// SLACK_WEBHOOK_URL is set. REPORT_NOTE adds a line of its own.
//
// Usage: node scripts/report.mjs <results.json>
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const env = process.env;

function summarise(file) {
  // No report means Playwright never got to run, for example because the install failed.
  if (!file || !existsSync(file)) return null;

  const { stats, suites, errors = [] } = JSON.parse(readFileSync(file, 'utf-8'));
  const { expected: passed, unexpected: failed, skipped, flaky } = stats;
  return {
    passed,
    failed,
    skipped,
    flaky,
    total: passed + failed + skipped + flaky,
    // Errors outside a test, such as a spec that does not load.
    errors: errors.length,
    specs: [...new Set(suites.map((suite) => suite.file.split('/').pop()))].sort(),
  };
}

function render(summary) {
  const title = env.REPORT_TITLE || 'UI tests';
  const note = env.REPORT_NOTE ? [env.REPORT_NOTE] : [];
  if (!summary) return { title: `❌ ${title}: the tests did not run`, lines: note, specs: [] };

  const { total, passed, failed, skipped, flaky, errors, specs } = summary;
  const green = failed === 0 && errors === 0 && total > 0;
  const lines = [
    `Total: ${total} | Passed: ${passed} | Failed: ${failed} | Skipped: ${skipped}`,
    `Flaky: ${flaky === 0 ? 'no' : `yes, ${flaky} passed only on a retry`}`,
  ];
  if (errors > 0) lines.push(`Errors outside a test: ${errors}`);
  lines.push(...note);
  return { title: `${green ? '✅' : '❌'} ${title}: ${green ? 'passed' : 'failed'}`, lines, specs };
}

const escapeSlack = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// Slack cuts long messages, so a big run names only the first specs.
const MAX_SPECS = 20;

function slackText({ title, lines, specs }) {
  const shown = specs.slice(0, MAX_SPECS).map((spec) => `• ${spec}`);
  if (specs.length > MAX_SPECS) shown.push(`• and ${specs.length - MAX_SPECS} more`);
  const links = [
    env.PR_URL && `<${env.PR_URL}|Pull request>`,
    env.RUN_URL && `<${env.RUN_URL}|Run and report>`,
  ].filter(Boolean);
  return [
    `*${escapeSlack(title)}*`,
    ...lines.map(escapeSlack),
    ...shown.map(escapeSlack),
    links.join(' | '),
  ]
    .filter(Boolean)
    .join('\n');
}

function markdown({ title, lines, specs }) {
  return [`## ${title}`, ...lines, specs.map((spec) => `- ${spec}`).join('\n')].join('\n\n') + '\n';
}

const report = render(summarise(process.argv[2]));

console.log(markdown(report));
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, markdown(report));

if (!env.SLACK_WEBHOOK_URL) {
  console.log('SLACK_WEBHOOK_URL is not set: nothing sent to Slack.');
} else {
  const response = await fetch(env.SLACK_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: slackText(report) }),
  });
  if (!response.ok) {
    console.error(`Slack answered ${response.status}: ${await response.text()}`);
    process.exit(1);
  }
  console.log('Sent to Slack.');
}
