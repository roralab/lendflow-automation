import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const env = process.env;

// The statuses Playwright gives a test, in the order the sections are shown.
const SECTIONS = [
  { status: 'expected', icon: '✅', name: 'Passed' },
  { status: 'unexpected', icon: '❌', name: 'Failed' },
  { status: 'skipped', icon: '⏭️', name: 'Skipped' },
  { status: 'flaky', icon: '⚠️', name: 'Flaky' },
] as const;

type Status = (typeof SECTIONS)[number]['status'];
type Kind = 'API' | 'UI';
type TestCase = { title: string; status: Status; kind: Kind };

// The parts of Playwright's JSON report that are used here.
type Suite = {
  specs?: { title: string; tests: { status: Status; projectName: string }[] }[];
  suites?: Suite[];
};

type Results = { errors: number; testCases: TestCase[] };
type Section = { heading: string; titles: string[] };
type Report = { green: boolean; title: string; lines: string[]; sections: Section[] };

// '@TC-01 @SMOKE Verify that ...' becomes 'TC-01 Verify that ...'.
const readableTitle = (title: string) =>
  title.replace(/@(SMOKE|REGRESSION)\s*/g, '').replace(/@(TC-\d+)/g, '$1');

function testCasesOf({ specs = [], suites = [] }: Suite): TestCase[] {
  return [
    ...specs.flatMap(({ title, tests }) =>
      tests.map(({ status, projectName }) => ({
        title: readableTitle(title),
        status,
        // The projects of playwright.config.ts: "api", and one for each web app.
        kind: projectName === 'api' ? ('API' as const) : ('UI' as const),
      })),
    ),
    ...suites.flatMap(testCasesOf),
  ];
}

function readResults(file: string | undefined): Results | null {
  // No report means Playwright never got to run, for example because the install failed.
  if (!file || !existsSync(file)) return null;

  const { suites, errors = [] } = JSON.parse(readFileSync(file, 'utf-8'));
  return {
    // Errors outside a test, such as a spec that does not load.
    errors: errors.length,
    testCases: testCasesOf({ suites }).sort((a, b) =>
      a.title.localeCompare(b.title, 'en', { numeric: true }),
    ),
  };
}

// API and UI tests get a report each. Without any test there is one report, which says so.
function reportsOf(results: Results | null): Report[] {
  const name = env.REPORT_TITLE || 'tests';
  const kinds = [...new Set(results?.testCases.map(({ kind }) => kind))].sort();
  if (!results || kinds.length === 0) {
    return [render(results, name.charAt(0).toUpperCase() + name.slice(1))];
  }
  return kinds.map((kind) => {
    const testCases = results.testCases.filter((test) => test.kind === kind);
    return render({ ...results, testCases }, `${kind} ${name}`);
  });
}

function render(results: Results | null, title: string): Report {
  const note = env.REPORT_NOTE ? [env.REPORT_NOTE] : [];
  if (!results) {
    return { green: false, title: `❌ ${title}: the tests did not run`, lines: note, sections: [] };
  }

  const { errors, testCases } = results;
  const failed = testCases.some(({ status }) => status === 'unexpected');
  const green = !failed && errors === 0 && testCases.length > 0;
  const lines = [`Total: ${testCases.length}`];
  if (errors > 0) lines.push(`Errors outside a test: ${errors}`);
  lines.push(...note);
  return {
    green,
    title: `${green ? '✅' : '❌'} ${title}: ${green ? 'passed' : 'failed'}`,
    lines,
    sections: SECTIONS.map(({ status, icon, name }) => {
      const titles = testCases.filter((test) => test.status === status).map((test) => test.title);
      return { heading: `${icon} ${name} (${titles.length})`, titles };
    }),
  };
}

const escapeSlack = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// Slack cuts long messages, so a section names only its first test cases.
const MAX_TITLES = 30;

function slackSection({ heading, titles }: Section): string {
  const shown = titles.slice(0, MAX_TITLES).map((title) => `• ${escapeSlack(title)}`);
  if (titles.length > MAX_TITLES) shown.push(`• and ${titles.length - MAX_TITLES} more`);
  return [`*${heading}*`, ...shown].join('\n');
}

function slackText({ green, title, lines, sections }: Report): string {
  const links = [
    env.PR_URL && `<${env.PR_URL}|Pull request>`,
    env.RUN_URL && `<${env.RUN_URL}|Run and report>`,
  ].filter(Boolean);
  // <!channel> is how Slack writes @channel: it notifies everyone in the channel.
  const heading = `${green ? '' : '<!channel> '}*${escapeSlack(title)}*`;
  return [
    [heading, ...lines.map(escapeSlack)].join('\n'),
    ...sections.map(slackSection),
    links.join(' | '),
  ]
    .filter(Boolean)
    .join('\n\n');
}

function markdown({ title, lines, sections }: Report): string {
  const blocks = sections.flatMap(({ heading, titles }) => [
    `### ${heading}`,
    titles.map((name) => `- ${name}`).join('\n'),
  ]);
  return [`## ${title}`, ...lines, ...blocks].filter(Boolean).join('\n\n') + '\n';
}

async function sendToSlack(webhook: string, report: Report): Promise<void> {
  const response = await fetch(webhook, {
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

const reports = reportsOf(readResults(process.argv[2]));

for (const report of reports) {
  console.log(markdown(report));
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, markdown(report));
}

if (env.SLACK_WEBHOOK_URL) {
  for (const report of reports) await sendToSlack(env.SLACK_WEBHOOK_URL, report);
} else {
  console.log('SLACK_WEBHOOK_URL is not set: nothing sent to Slack.');
}
