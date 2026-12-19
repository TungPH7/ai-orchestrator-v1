import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readRoster } from '../../lib/agents/roster.mjs';
import { readContract } from '../../lib/contract.mjs';
import { readGates } from '../../lib/quality/gates.mjs';
import { readMapping } from '../../lib/tracker/mapping.mjs';
import { findingId } from '../../lib/quality/pull-request.mjs';
import { agentValues } from '../../lib/tracker/facts.mjs';
import { agentNames, gatherFacts, reviewReports, workLabels } from '../../lib/workflow/facts.mjs';
import { fakeJira, recordedClient } from '../helpers/jira.mjs';
import { CONTRACT_DIR, ROOT } from '../helpers/kit.mjs';

const contract = readContract(CONTRACT_DIR);
const mapping = readMapping(join(ROOT, 'tracker'));
const roster = readRoster(join(ROOT, 'agents'));
const gates = readGates(join(ROOT, 'quality'));
const ctx = { contract, mapping, roster, gates, apps: { dev: 'tungph7-ao-dev', review: 'tungph7-ao-review' }, approvers: ['TungPH7'], space: 'DEMO' };
// Answers of DEMO and ao-pilot on 2026-11-01, read with the CI token and your gh login, trimmed and scrubbed: Epic
// DEMO-11 with its docs branch, Story DEMO-12 with two Sub-tasks and its merged PR #11, Task DEMO-15 with no PR.
const recording = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/workflow/api/demo.json'), 'utf8'));
const noLocal = { ledger: () => false, runState: () => null, runStates: () => [] };
const gather = (command, arg, { change = () => {}, local = noLocal } = {}) => {
  const copy = structuredClone(recording);
  change(copy);
  return gatherFacts({ command, arg, jira: recordedClient(copy.jira), github: recordedClient(copy.github), local, ...ctx });
};

test('/ao-review compares a kit copy only on an open PR with green CI, while a report is missing on the head', async () => {
  const asked = [];
  const kitCopy = async (pr) => {
    asked.push(pr.number);
    return { ok: false, reason: 'src/a.mjs differs' };
  };
  const read = (command, change = () => {}) => {
    const copy = structuredClone(recording);
    // PR #11 of the recording is merged: open it again for the compare.
    Object.assign(copy.github['/pulls/11'], { state: 'open', merged_at: null });
    change(copy);
    return gatherFacts({ command, arg: '11', jira: recordedClient(copy.jira), github: recordedClient(copy.github), local: noLocal, ...ctx, kitCopy });
  };
  const closed = await read('review', (copy) => { copy.github['/pulls/11/reviews'] = []; copy.github['/pulls/11'].state = 'closed'; });
  assert.deepEqual([asked, closed.kitCopy], [[], undefined], 'a closed PR is not compared');
  const missing = await read('review', (copy) => { copy.github['/pulls/11/reviews'] = []; });
  assert.deepEqual([asked, missing.kitCopy], [[11], { ok: false, reason: 'src/a.mjs differs' }]);
  asked.length = 0;
  const onHead = await read('review');
  assert.deepEqual(Object.values(onHead.pr.reports).map((report) => report?.onHead), [true, true], 'the recording has both reports on its head');
  assert.deepEqual([asked, onHead.kitCopy], [[], undefined]);
  await read('fix', (copy) => { copy.github['/pulls/11/reviews'] = []; });
  assert.deepEqual(asked, [], 'only /ao-review compares');
  const none = await gatherFacts({ command: 'review', arg: '11', jira: recordedClient(structuredClone(recording).jira), github: recordedClient(structuredClone(recording).github), local: noLocal, ...ctx, kitCopy: async () => null });
  assert.equal('kitCopy' in none, false, 'no claim, no fact');
});

test('the Agent field value of every role, in the names Jira uses', () => {
  const names = agentNames(contract, mapping);
  assert.equal(names.ba, 'Business Analyst');
  assert.equal(names['fe-dev'], 'Frontend Developer');
  assert.deepEqual(Object.keys(names).sort(), Object.keys(roster.roles).sort());
  // One rule for role → Agent value (review of shop PR #90, reviewer, Low): the signature of a comment, the QA report
  // readers and the requests read it from the same function.
  assert.equal(agentNames, agentValues);
});

test('labels name the dev role and the effort (tracker/jira.yaml work_labels); others are left out', () => {
  assert.deepEqual(mapping.work_labels, { role_prefix: 'ao-', effort_prefix: 'ao-effort-', level_prefix: 'ao-level-', findings: 'ao-findings', ops: 'ao-ops', env_auth: 'ao-env-auth', seo: 'ao-seo', review_on: 'ao-review-on', review_skip: 'ao-review-skip' });
  // The labels of review per item are no roles (SPEC-review-per-item.md section 2).
  assert.deepEqual(workLabels(['ao-review-on', 'ao-review-skip', 'ao-be-dev'], mapping, roster).roles, ['be-dev']);
  // The labels of an ops Task are not roles (kit followups, batch 4 item 14).
  assert.deepEqual(workLabels(['ao-ops', 'ao-env-auth', 'ao-devops'], mapping, roster).roles, ['devops']);
  assert.deepEqual(workLabels(['ao-fe-dev', 'ao-effort-xhigh', 'needs-you'], mapping, roster), { role: 'fe-dev', roles: ['fe-dev'], effort: 'xhigh', level: null, seo: false });
  assert.deepEqual(workLabels(['ao-qa-lead', 'ao-effort-huge', 'frontend'], mapping, roster), { role: null, roles: [], effort: null, level: null, seo: false });
  // The level of C1 spec section 2: the higher label wins; a label of another level is left out; neither is a role.
  assert.deepEqual(workLabels(['ao-be-dev', 'ao-level-light', 'ao-level-heavy', 'ao-level-huge', 'ao-findings'], mapping, roster), { role: 'be-dev', roles: ['be-dev'], effort: null, level: 'heavy', seo: false });
  assert.equal(workLabels(['ao-effort-xhigh', 'ao-effort-max'], mapping, roster).effort, 'max', 'the higher effort wins');
  assert.deepEqual(workLabels(['ao-be-dev', 'ao-fe-dev'], mapping, roster).roles, ['be-dev', 'fe-dev'], 'two roles are both kept, for build to refuse');
  // ao-seo marks an item with an SEO part (C1 spec 6.6): seo is a role of the roster, but its label never names the dev role.
  assert.deepEqual(workLabels(['ao-seo', 'ao-fe-dev'], mapping, roster), { role: 'fe-dev', roles: ['fe-dev'], effort: null, level: null, seo: true });
  assert.deepEqual(workLabels(['ao-seo'], mapping, roster), { role: null, roles: [], effort: null, level: null, seo: true });
});

test('a Story with Sub-tasks: its state, Agent, parent Epic, each Sub-task, its newest PR and the Epic\'s docs', async () => {
  const facts = await gather('build', 'DEMO-12');
  const { item, epic, docs, pr } = facts;
  assert.deepEqual([item.key, item.workType, item.state, item.agent, item.rework, item.flagged], ['DEMO-12', 'story', 'done', 'qa', 0, false]);
  assert.deepEqual(item.parent, { key: 'DEMO-11', type: 'Epic', status: 'In Progress' });
  assert.deepEqual(item.subtasks.map(({ key, workType, state }) => [key, workType, state]), [['DEMO-13', 'sub-task', 'done'], ['DEMO-14', 'sub-task', 'done']]);
  assert.match(item.subtasks[0].summary, /^BE:/);
  assert.deepEqual(item.requests, []);

  assert.deepEqual([epic.key, epic.state], ['DEMO-11', 'in-progress']);
  assert.ok(epic.gates['spec-approval'] < epic.gates['plan-approval'], 'both gates passed, the spec first');
  assert.deepEqual(epic.children.map(({ key, workType, state }) => [key, workType, state]), [['DEMO-12', 'story', 'done']], 'the items ba created in stage plan');

  assert.deepEqual([docs.branch, docs.exists, docs.pr], ['feature/DEMO-11-spec', true, null]);
  assert.match(docs.spec, /^# Spec: /);
  assert.match(docs.design, /^# Design: |^# /);
  assert.match(docs.plan, /^# /);

  assert.deepEqual([pr.number, pr.state, pr.merged, pr.headRef, pr.base, pr.docsEpic], [11, 'closed', true, 'feature/DEMO-12-coupon-code', 'develop', null]);
  assert.deepEqual(pr.ci, { green: true, failed: false, pending: false, started: true });
  assert.deepEqual(pr.reports.reviewer, { sha: pr.headSha, at: '2026-10-30T19:46:40Z', ok: true, blocking: 0, open: [], ids: [], state: 'COMMENTED', onHead: true, counts: { Critical: 0, High: 0, Medium: 0, Low: 3, downgraded: 1 } });
  // The recorded reviewer report has one Medium with no repro line, written before C1 spec 4.2: it counts as Low.
  assert.equal(pr.reports.security.onHead, true);
  assert.deepEqual([pr.changesRequested, pr.approved, pr.protectedPaths], [false, true, []]);
  assert.deepEqual([facts.dependenciesMerged, facts.ledger, facts.run], [true, false, null]);
  assert.deepEqual(facts.wip, { epicShaping: { used: 0, limit: 1 }, devAgent: {}, holders: {} });
});

test('a PR command reads the PR first, then the item of its branch', async () => {
  const facts = await gather('review', '11');
  assert.deepEqual([facts.pr.number, facts.item.key, facts.epic.key], [11, 'DEMO-12', 'DEMO-11']);
});

test('an item with no PR and no Epic, and an empty .ai/runs/', async () => {
  // A New item to build is read for DoR too (SHOP-39 of shop): a Task in no Epic does not meet it.
  const forDor = (a) => {
    const [, read] = Object.entries(a.jira).find(([path]) => path.startsWith('/rest/api/3/issue/DEMO-15?fields=summary'));
    a.jira['/rest/api/3/issue/DEMO-15?fields=issuetype,status,labels,description,parent,subtasks,issuelinks'] = { key: 'DEMO-15', fields: { ...read.fields, description: null, issuelinks: [] } };
  };
  const facts = await gather('build', 'DEMO-15', { change: forDor });
  assert.deepEqual([facts.item.workType, facts.item.state, facts.pr, facts.epic, facts.docs, facts.run, facts.refinable], ['task', 'new', null, null, null, null, false]);
  const status = await gather('status');
  assert.deepEqual(status.runs, []);
});

// Review of shop PR #79: only you lower a level; one the agents' account wrote after the item was made does not count.
test('the level of an item leaves out a level label the agents account changed', async () => {
  const agents = mapping.identities.find(({ id }) => id === 'agents').account_id;
  const lowered = (by) => (a) => {
    const [path, read] = Object.entries(a.jira).find(([p]) => p.startsWith('/rest/api/3/issue/DEMO-15?fields=summary'));
    a.jira[path] = { ...read, fields: { ...read.fields, labels: ['ao-level-light', 'needs-you'] } };
    a.jira['/rest/api/3/issue/DEMO-15?fields=issuetype,status,labels,description,parent,subtasks,issuelinks'] = { key: 'DEMO-15', fields: { ...read.fields, description: null, issuelinks: [] } };
    a.jira['/rest/api/3/issue/DEMO-15/changelog'] = { isLast: true, values: [{ author: { accountId: by }, created: '2026-11-20T09:00:00.000+0700', items: [{ field: 'labels', fromString: 'ao-level-heavy', toString: 'ao-level-light needs-you' }] }] };
  };
  assert.equal((await gather('build', 'DEMO-15', { change: lowered(agents) })).item.level, 'heavy');
  assert.equal((await gather('build', 'DEMO-15', { change: lowered('557058:you') })).item.level, 'light', 'you lowered it');
});

// Second review of shop PR #79: /ao-build shows you the comment of seo, and what a check finds in it, before an item with
// ao-seo outside an Epic starts.
test('an item comes with the newest comment of SEO Specialist, signed by its Agent value', async () => {
  const commented = (a) => {
    const [, read] = Object.entries(a.jira).find(([p]) => p.startsWith('/rest/api/3/issue/DEMO-15?fields=summary'));
    a.jira['/rest/api/3/issue/DEMO-15?fields=issuetype,status,labels,description,parent,subtasks,issuelinks'] = { key: 'DEMO-15', fields: { ...read.fields, description: null, issuelinks: [] } };
    a.jira['/rest/api/3/issue/DEMO-15/comment'] = { isLast: true, comments: [
      { created: '2026-11-20T09:00:00.000+0700', body: 'SEO Specialist: bản cũ' },
      { created: '2026-11-20T10:00:00.000+0700', body: 'SEO Specialist: title "Giày", canonical https://shop.example.test/giay' },
      { created: '2026-11-20T11:00:00.000+0700', body: 'Frontend Developer: SEO Specialist: not seo' },
    ] };
  };
  assert.equal((await gather('build', 'DEMO-15', { change: commented })).item.seoComment, 'SEO Specialist: title "Giày", canonical https://shop.example.test/giay');
  const plain = (x) => {
    commented(x);
    x.jira['/rest/api/3/issue/DEMO-15/comment'] = { isLast: true, comments: [] };
  };
  assert.equal((await gather('build', 'DEMO-15', { change: plain })).item.seoComment, null);
});

// private-car-v1, plan of PCAR-52: ba stopped before it commented the keys of the items on the Epic, which its prompt
// makes a condition of stage plan being done; ao-step checks it before gate ② (plan-items.mjs).
test('an Epic comes with the keys that the comments of ba on it name', async () => {
  const commented = (comments) => (a) => {
    a.jira['/rest/api/3/issue/DEMO-11/comment'] = { isLast: true, comments };
  };
  const keys = (await gather('plan', 'DEMO-11', { change: commented([
    { created: '2026-11-20T09:00:00.000+0700', body: 'Business Analyst: đã tạo DEMO-12, DEMO-15.' },
    { created: '2026-11-20T10:00:00.000+0700', body: 'Business Analyst: thêm DEMO-16 và DEMO-12.' },
    { created: '2026-11-20T11:00:00.000+0700', body: 'Solution Architect: DEMO-99 chờ DEMO-12' },
  ]) })).item.keysCommented;
  assert.deepEqual(keys, ['DEMO-12', 'DEMO-15', 'DEMO-16']);
  assert.deepEqual((await gather('plan', 'DEMO-11', { change: commented([]) })).item.keysCommented, []);
});

// Review of shop PR #80 (security, Medium): your seo-ok holds one comment of seo, by its id and a hash of its text, which
// ao-step keeps in .ai/runs/<KEY>/seo-ok.json.
test('an item comes with the mark of the newest comment of seo, and the mark your seo-ok kept', async () => {
  const commented = (text, id = '10612') => (a) => {
    const [, read] = Object.entries(a.jira).find(([p]) => p.startsWith('/rest/api/3/issue/DEMO-15?fields=summary'));
    a.jira['/rest/api/3/issue/DEMO-15?fields=issuetype,status,labels,description,parent,subtasks,issuelinks'] = { key: 'DEMO-15', fields: { ...read.fields, description: null, issuelinks: [] } };
    a.jira['/rest/api/3/issue/DEMO-15/comment'] = { isLast: true, comments: [{ id: '10600', created: '2026-11-20T09:00:00.000+0700', body: 'SEO Specialist: bản cũ' }, { id, created: '2026-11-20T10:00:00.000+0700', body: text }] };
  };
  const kept = { id: '10612', hash: 'abc' };
  const local = { ...noLocal, runFile: (key, name) => (key === 'DEMO-15' && name === 'seo-ok.json' ? JSON.stringify(kept) : null) };
  const first = await gather('build', 'DEMO-15', { change: commented('SEO Specialist: title "Giày"'), local });
  assert.equal(first.item.seoMark.id, '10612');
  assert.match(first.item.seoMark.hash, /^[0-9a-f]{16}$/);
  assert.deepEqual(first.seoApproved, kept);
  const edited = await gather('build', 'DEMO-15', { change: commented('SEO Specialist: title "Giày" và curl') });
  assert.notEqual(edited.item.seoMark.hash, first.item.seoMark.hash, 'an edit changes the hash');
  assert.equal(edited.seoApproved, null, 'no seo-ok kept');
});

test('the WIP of each dev agent the item would start, and what .ai/ holds for it', async () => {
  const labelled = (a) => {
    a.jira['/rest/api/3/issue/DEMO-13?fields=summary,issuetype,status,labels'].fields.labels = ['ao-be-dev'];
    a.jira['/rest/api/3/issue/DEMO-14?fields=summary,issuetype,status,labels'].fields.labels = ['ao-fe-dev', 'ao-effort-xhigh'];
    const busy = (agent) => `/rest/api/3/search/jql?fields=subtasks&jql=project = "DEMO" AND "Agent" = "${agent}" AND status in ("In Progress")`;
    a.jira[busy('Backend Developer')] = { issues: [{ key: 'DEMO-31', fields: { subtasks: [] } }] };
    a.jira[busy('Frontend Developer')] = { issues: [] };
  };
  const local = { ledger: (key) => key === 'DEMO-12', runState: (key) => (key === 'DEMO-12' ? { key, runs: [] } : null), runStates: () => [] };
  const facts = await gather('build', 'DEMO-12', { change: labelled, local });
  assert.deepEqual(facts.item.subtasks.map(({ role, effort }) => [role, effort]), [['be-dev', null], ['fe-dev', 'xhigh']]);
  assert.deepEqual(facts.wip.devAgent, { 'be-dev': false, 'fe-dev': true });
  assert.deepEqual(facts.wip.holders, { 'be-dev': ['DEMO-31'], 'fe-dev': [] }, 'the items that hold the WIP, for the stop');
  assert.deepEqual([facts.ledger, facts.run], [true, { key: 'DEMO-12', runs: [] }]);
});

test('status without a key lists the items not done, with their flags and requests, and the open PRs', async () => {
  const facts = await gather('status');
  const byKey = Object.fromEntries(facts.items.map((item) => [item.key, item]));
  assert.equal(byKey['DEMO-11'].state, 'in-progress');
  assert.equal(byKey['DEMO-16'].state, 'ready-for-qa');
  assert.equal(byKey['DEMO-5'].flag, 'audit', 'the flag of a failed audit');
  assert.ok(!('DEMO-12' in byKey), 'a Done item is left out');
  assert.deepEqual(facts.pulls, []);
});

test('the read-only App token cannot read the older commit statuses: CI is read from the check runs then (T12)', async () => {
  const statusless = (a) => (a.github['/commits/2e3689d23cc9ab587355836551a4fa3f5231d4bc/status'] = { $status: 403 });
  const facts = await gather('review', '11', { change: statusless });
  assert.deepEqual(facts.pr.ci, { green: true, failed: false, pending: false, started: true });
  const otherError = (a) => (a.github['/commits/2e3689d23cc9ab587355836551a4fa3f5231d4bc/check-runs'] = { $status: 403 });
  await assert.rejects(gather('review', '11', { change: otherError }), /returned 403/, 'only the statuses are read around');
});

test('ba labels items with the prefixes the facts read (tracker/jira.yaml work_labels)', () => {
  const ba = readFileSync(join(ROOT, 'agents', 'prompts', 'ba.md'), 'utf8');
  const { role_prefix: role, effort_prefix: effort } = mapping.work_labels;
  for (const label of [`${role}be-dev`, `${role}fe-dev`, `${role}devops`, `${effort}xhigh`, `${effort}max`]) assert.ok(ba.includes(`\`${label}\``), label);
});

test('the newest report of each role, and the newest full security report the new part counts from (spec 2.6)', () => {
  const body = (role, scope = '') => `# Review: fix(cart): x (DEMO-12)\n\nRole: ${role}\n${scope}\n## Findings\n\nKhông có finding.\n\n## Verdict\n- [x] **Approve**\n`;
  const bot = 'tungph7-ao-review[bot]';
  const [X, Y, Z] = ['a'.repeat(40), 'b'.repeat(40), 'c'.repeat(40)];
  const review = (role, sha, at, scope) => ({ user: { login: bot }, commit_id: sha, submitted_at: at, state: 'COMMENTED', body: body(role, scope) });
  const reviews = [
    review('security', X, '2026-11-04T08:00:00Z'),
    review('reviewer', Y, '2026-11-05T08:00:00Z'),
    review('security', Y, '2026-11-05T09:00:00Z', `Scope: changes since ${X.slice(0, 7)}\n`),
    { ...review('security', Z, '2026-11-05T10:00:00Z'), user: { login: 'someone' } },
  ];
  const { reports, securityFull } = reviewReports(reviews, { roles: ['reviewer', 'security'], bot, head: Z });
  assert.deepEqual([reports.reviewer.sha, reports.security.sha, reports.security.onHead], [Y, Y, false], 'a report of another login does not count');
  assert.deepEqual(securityFull, { sha: X, at: '2026-11-04T08:00:00Z', ok: true, blocking: 0, open: [], ids: [], state: 'COMMENTED', onHead: false, counts: { Critical: 0, High: 0, Medium: 0, Low: 0, downgraded: 0 } });
  assert.equal(reviewReports(reviews.slice(2, 3), { roles: ['reviewer', 'security'], bot, head: Z }).securityFull, null, 'only a report of the new part');
});

// Pilot 1, second review of ao-sample PR #13: the High of a full report stays open through a report of the new part
// that leaves it out, and the next review of the new part is given the findings to check.
test('a report of the new part counts the earlier findings it does not list as Fixed', () => {
  const bot = 'tungph7-ao-review[bot]';
  const [X, Y] = ['a'.repeat(40), 'b'.repeat(40)];
  const HIGH = '| Severity | Axis | Where | Finding | Suggested fix |\n|---|---|---|---|---|\n| High | Security | review-tree.mjs:7 | AGENTS.md reaches the review | remove it |\n| Low | Security | a.ts:1 | x | y |\n';
  const body = (findings, more = '') => `# Review: fix(kit): x (SMP-15)\n\nRole: security\n${more}\n## Findings\n${findings}\n## Verdict\n- [x] **Request changes**\n`;
  const review = (sha, at, text) => ({ user: { login: bot }, commit_id: sha, submitted_at: at, state: 'COMMENTED', body: text });
  const full = review(X, '2026-11-04T08:00:00Z', body(HIGH));
  const leftOut = review(Y, '2026-11-04T09:00:00Z', body('Không có finding.\n', `Scope: changes since ${X.slice(0, 7)}\n`));
  const { reports, securityFull } = reviewReports([full, leftOut], { roles: ['security'], bot, head: Y });
  assert.equal(reports.security.blocking, 1, 'the High of the full report is still open');
  assert.deepEqual(securityFull.open, [{ severity: 'High', where: 'review-tree.mjs:7', finding: 'AGENTS.md reaches the review' }]);
  assert.deepEqual(reports.security.open, securityFull.open, 'the report that left it out keeps its name, for the next review to check');
  const listed = review(Y, '2026-11-04T09:00:00Z', `${body('Không có finding.\n', `Scope: changes since ${X.slice(0, 7)}\n`)}\n## Earlier findings\n| Severity | Where | Finding | Status |\n|---|---|---|---|\n| High | review-tree.mjs:7 | AGENTS.md reaches the review | Fixed |\n`);
  assert.equal(reviewReports([full, listed], { roles: ['security'], bot, head: Y }).reports.security.blocking, 0);
});

test('/ao-status of the space reads the items of an Epic In Progress, with their Fix Versions', async () => {
  const issue = (key, type, status, more = {}) => ({ key, fields: { summary: key, issuetype: { name: type }, status: { name: status }, labels: [], ...more } });
  const open = `project = "DEMO" AND statusCategory != Done ORDER BY Rank ASC`;
  const jira = fakeJira({
    search: {
      [open]: [issue('DEMO-11', 'Epic', 'In Progress'), issue('DEMO-30', 'Epic', 'Specifying'), issue('DEMO-15', 'Task', 'New')],
      'project = "DEMO" AND parent = "DEMO-11"': [issue('DEMO-12', 'Story', 'Done', { fixVersions: [{ name: 'v0.2.0', released: true }] })],
    },
  });
  const { items } = await gatherFacts({ command: 'status', jira, github: { getAll: async () => [], get: async () => [] }, local: noLocal, ...ctx });
  assert.deepEqual(items[0].children.map(({ key, state, fixVersions }) => [key, state, fixVersions]), [['DEMO-12', 'done', [{ name: 'v0.2.0', released: true }]]]);
  assert.deepEqual(items.slice(1).map(({ children }) => children), [undefined, undefined], 'only an Epic In Progress can be completed');
});

// private-car-v1, /ao-run PCAR-52: qa and ba opened PCAR-98 to PCAR-100 while working on the Epic, each with the line
// "Related: PCAR-52" of templates/bug.md, and /ao-run of the Epic builds a Bug that relates to it.
test('/ao-status of the space gives each item the keys it relates to: a Relates link, or the Related line of a Bug', async () => {
  const issue = (key, type, status, more = {}) => ({ key, fields: { summary: key, issuetype: { name: type }, status: { name: status }, labels: [], ...more } });
  const relates = { name: 'Relates', inward: 'relates to', outward: 'relates to' };
  const quote = (...content) => ({ type: 'doc', version: 1, content: [{ type: 'blockquote', content: [{ type: 'paragraph', content }] }, { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Steps to Reproduce' }] }] });
  const open = `project = "DEMO" AND statusCategory != Done ORDER BY Rank ASC`;
  const bugs = `project = "DEMO" AND issuetype = "Bug" AND statusCategory != Done`;
  const jira = fakeJira({
    search: {
      [open]: [
        issue('DEMO-98', 'Bug', 'Ready', { issuelinks: [{ type: relates, outwardIssue: { key: 'DEMO-11' } }, { type: { name: 'Blocks', inward: 'is blocked by', outward: 'blocks' }, inwardIssue: { key: 'DEMO-9' } }] }),
        issue('DEMO-99', 'Bug', 'Ready', { issuelinks: [{ type: relates, inwardIssue: { key: 'DEMO-11' } }] }),
        issue('DEMO-100', 'Bug', 'Ready'),
        issue('DEMO-101', 'Bug', 'Ready'),
        issue('DEMO-15', 'Task', 'New'),
      ],
      [bugs]: [
        { key: 'DEMO-100', fields: { description: quote({ type: 'text', text: 'Related:', marks: [{ type: 'strong' }] }, { type: 'text', text: ' DEMO-12, DEMO-11' }) } },
        { key: 'DEMO-101', fields: { description: quote({ type: 'text', text: 'Related: <key of the Story or Epic this Bug belongs to>' }) } },
        { key: 'DEMO-98', fields: { description: '> **Related:** DEMO-11\n\nSee DEMO-7.' } },
      ],
    },
  });
  const { items } = await gatherFacts({ command: 'status', jira, github: { getAll: async () => [], get: async () => [] }, local: noLocal, ...ctx });
  assert.deepEqual(items.map(({ key, relates: keys }) => [key, keys]), [['DEMO-98', ['DEMO-11']], ['DEMO-99', ['DEMO-11']], ['DEMO-100', ['DEMO-12', 'DEMO-11']], ['DEMO-101', []], ['DEMO-15', []]]);
  assert.deepEqual(jira.searches.filter((jql) => jql === bugs), [bugs], 'the descriptions of the open Bugs, read once');
  const none = fakeJira({ search: { [open]: [issue('DEMO-15', 'Task', 'New')] } });
  await gatherFacts({ command: 'status', jira: none, github: { getAll: async () => [], get: async () => [] }, local: noLocal, ...ctx });
  assert.deepEqual(none.searches, [open], 'a board with no Bug reads no description');
});

// Stage spec commits on the docs branch of this checkout and pushes only with the docs PR (spec 2.4): ba's SPEC is not
// on GitHub yet when ux and sa come next (T17 of dev-workflow, Epic DEMO-20).
test('the docs of an Epic are read from the docs branch of this checkout when it is here, before GitHub has it', async () => {
  const notPushed = (a) => {
    a.github['/branches/feature%2FDEMO-11-spec'] = { $status: 404 };
    for (const name of ['spec', 'design', 'plan']) a.github[`/contents/docs/specs/DEMO-11/${name}.md?ref=feature/DEMO-11-spec`] = { $status: 404 };
  };
  const here = { 'docs/specs/DEMO-11/spec.md': '# Spec: committed here\n' };
  const local = { ...noLocal, branch: (name) => name === 'feature/DEMO-11-spec', file: (branch, path) => (branch === 'feature/DEMO-11-spec' ? (here[path] ?? null) : null) };
  const { docs } = await gather('build', 'DEMO-11', { change: notPushed, local });
  assert.deepEqual([docs.exists, docs.spec, docs.design, docs.plan], [true, '# Spec: committed here\n', null, null]);
  const remote = await gather('build', 'DEMO-11', { change: notPushed });
  assert.deepEqual([remote.docs.exists, remote.docs.spec], [false, null], 'without the branch here, GitHub is read as before');
});

// private-car-v1, PCAR-52: /ao-status PCAR-52 said "no AC in the SPEC yet" once docs PR #55 was merged and its branch
// deleted, though develop had 44 AC. The SPEC of the base of the merged PR counts them; the documents of the stages
// stay those of the docs branch, which /ao-spec and /ao-plan read.
test('the docs of an Epic whose docs PR is merged and whose branch is deleted keep the SPEC of the base of that PR apart', async () => {
  const merged = (isMerged) => (a) => {
    a.github['/branches/feature%2FDEMO-11-spec'] = { $status: 404 };
    const pr = structuredClone(a.github['/pulls/11']);
    a.github['/pulls?direction=desc&sort=created&state=all'] = [{ ...pr, number: 11, head: { ...pr.head, ref: 'feature/DEMO-11-spec' }, base: { ref: 'develop' }, merged_at: isMerged ? '2026-12-12T09:00:00Z' : null }];
    a.github['/contents/docs/specs/DEMO-11/spec.md?ref=develop'] = { name: 'spec.md', content: Buffer.from('# Spec\n\n- AC1: a\n- AC2: b\n').toString('base64') };
  };
  const { docs } = await gather('build', 'DEMO-11', { change: merged(true) });
  assert.deepEqual([docs.exists, docs.spec, docs.design, docs.plan], [false, null, null, null], 'the documents of the stages are not read from develop');
  assert.equal(docs.mergedSpec, '# Spec\n\n- AC1: a\n- AC2: b\n');
  const open = await gather('build', 'DEMO-11', { change: merged(false) });
  assert.equal(open.docs.mergedSpec, null, 'a docs PR not merged gives none');
  const { docs: branch } = await gather('build', 'DEMO-11');
  assert.equal(branch.mergedSpec, null, 'with its branch there, the SPEC is that of the branch, as before');
});

test('the children of an Epic come with their Sub-tasks, each with its role and effort labels (T17)', async () => {
  const labelled = (a) => {
    a.jira['/rest/api/3/search/jql?fields=summary,issuetype,status,labels,parent&jql=project = "DEMO" AND parent in ("DEMO-12")'].issues[1].fields.labels = ['ao-fe-dev', 'ao-effort-xhigh'];
  };
  const { epic } = await gather('build', 'DEMO-11', { change: labelled });
  assert.deepEqual(epic.children[0].subtasks.map(({ key, role, effort }) => [key, role, effort]), [['DEMO-13', null, null], ['DEMO-14', 'fe-dev', 'xhigh']]);
});

// Pilot 1, T9: the next build after gate ② has to know which child blocks which, so each child comes with its blockers.
test('the children of an Epic come with the items that block them (the inward side of "is blocked by")', async () => {
  const linked = (a) => {
    a.jira['/rest/api/3/search/jql?fields=summary,issuetype,status,labels,issuelinks,fixVersions&jql=project = "DEMO" AND parent = "DEMO-11"'].issues[0].fields.issuelinks = [
      { type: { inward: 'is blocked by', outward: 'blocks' }, inwardIssue: { key: 'DEMO-9' } },
      { type: { inward: 'is blocked by', outward: 'blocks' }, outwardIssue: { key: 'DEMO-30' } },
      { type: { inward: 'is cloned by', outward: 'clones' }, inwardIssue: { key: 'DEMO-31' } },
    ];
  };
  const { epic } = await gather('build', 'DEMO-11', { change: linked });
  assert.deepEqual(epic.children[0].blockedBy, ['DEMO-9']);
  const { epic: plain } = await gather('build', 'DEMO-11');
  assert.deepEqual(plain.children[0].blockedBy, [], 'a child with no link has none');
});

test('a PR on the branch of an item outside the space reads no item, and the children of an Epic are read in the space only (T15a)', async () => {
  const foreign = (a) => (a.github['/pulls/11'].head.ref = 'feature/SHOP-5-coupon-code');
  const facts = await gather('review', '11', { change: foreign });
  assert.deepEqual([facts.item, facts.outside], [null, 'SHOP-5']);
  assert.ok(Object.keys(recording.jira).some((key) => key.includes('jql=project = "DEMO" AND parent = "DEMO-11"')), 'the recorded JQL names the space');
});

// Pilot 1, review of ao-sample PR #6: a file renamed out of a path of security_review counted only by its new name, so a
// full security review fell to high.
test('the files of a PR name a renamed file by its old name and its new one', async () => {
  const renamed = { filename: 'src/common/jwt.ts', previous_filename: 'src/auth/jwt.guard.ts', status: 'renamed', additions: 3, deletions: 1 };
  const facts = await gather('review', '11', { change: (copy) => copy.github['/pulls/11/files'].push(renamed) });
  assert.deepEqual(facts.pr.files.slice(-2), ['src/auth/jwt.guard.ts', 'src/common/jwt.ts']);
});

// GitHub lists at most 3000 files of a PR: /ao-preview compares how many it read with how many the PR changes
// (live-run-fixes spec 2.7). A renamed file is one of each, though files names it twice.
test('a PR says how many files it changes and how many GitHub listed', async () => {
  const renamed = { filename: 'src/common/jwt.ts', previous_filename: 'src/auth/jwt.guard.ts', status: 'renamed', additions: 3, deletions: 1 };
  const facts = await gather('review', '11', { change: (copy) => {
    copy.github['/pulls/11/files'].push(renamed);
    copy.github['/pulls/11'].changed_files = copy.github['/pulls/11/files'].length + 2;
  } });
  assert.equal(facts.pr.filesRead, facts.pr.changedFiles - 2);
  assert.equal(facts.pr.files.length, facts.pr.filesRead + 1);
});

// /ao-preview runs only a branch of this repository (review of ao-sample PR #21). GitHub gives head.repo null once the
// fork of a PR is deleted: that PR is not shown to be from here, so it counts as one from a fork (live-run-fixes 2.8).
test('a PR is from a fork unless its head and base are both this repository; a deleted fork counts as a fork', async () => {
  const repoOf = (head, base) => (copy) => Object.assign(copy.github['/pulls/11'], { head: { ...copy.github['/pulls/11'].head, repo: head }, base: { ...copy.github['/pulls/11'].base, repo: base } });
  const here = { full_name: 'TungPH7/ao-pilot' };
  assert.equal((await gather('review', '11', { change: repoOf(here, here) })).pr.fromFork, false);
  assert.equal((await gather('review', '11', { change: repoOf({ full_name: 'someone/ao-pilot' }, here) })).pr.fromFork, true);
  assert.equal((await gather('review', '11', { change: repoOf(null, here) })).pr.fromFork, true);
});

// Pilot 3, spec 2.9 part 5: on the head, a High you accept in your approval no longer counts as blocking, and each
// finding that still blocks comes with the id you would accept it by.
test('the reports on the head count a High you accept as no longer blocking, and give the ids of those that still block', () => {
  const bot = 'tungph7-ao-review[bot]';
  const Y = 'b'.repeat(40);
  const ROWS = '| Severity | Axis | Where | Finding | Suggested fix |\n|---|---|---|---|---|\n| High | Security | ruleset.mjs:22 | agents reach your login | ao-agent |\n| High | Security | merge-gate.mjs:56 | the base can change | read again |\n';
  const report = { user: { login: bot }, commit_id: Y, submitted_at: '2026-11-14T09:00:00Z', state: 'CHANGES_REQUESTED', body: `# Review: chore(kit): copy (SHOP-6)\n\nRole: security\n\n## Findings\n${ROWS}\n## Verdict\n- [x] **Request changes**\n` };
  const [login, base] = [{ severity: 'High', where: 'ruleset.mjs:22', finding: 'agents reach your login' }, { severity: 'High', where: 'merge-gate.mjs:56', finding: 'the base can change' }];
  const yours = { user: { login: 'you' }, commit_id: Y, submitted_at: '2026-11-14T10:00:00Z', state: 'APPROVED', body: `Accept risk: ${findingId(login)} until 2026-12-31: until ao-agent` };
  const read = (reviews, on) => reviewReports(reviews, { roles: ['security'], bot, head: Y, approvers: ['you'], on }).reports.security;
  const before = read([report], '2026-11-14');
  assert.deepEqual([before.blocking, before.ids], [2, [findingId(login), findingId(base)]]);
  const after = read([report, yours], '2026-11-14');
  assert.deepEqual([after.blocking, after.ids, after.open.length], [1, [findingId(base)], 2], 'the accepted High stays open, for the next review to check');
  assert.equal(read([report, yours], '2027-01-01').blocking, 2, 'past its last day it blocks again');
  assert.equal(read([report, yours]).blocking, 2, 'with no day to hold on, no acceptance counts');
});

test('the ids /ao-review gives are those of the Highs, since a Critical cannot be accepted', () => {
  const bot = 'tungph7-ao-review[bot]';
  const Y = 'b'.repeat(40);
  const ROWS = '| Severity | Axis | Where | Finding | Suggested fix |\n|---|---|---|---|---|\n| Critical | Security | a.ts:1 | secrets leak | remove |\n| High | Security | b.ts:2 | login reachable | ao-agent |\n';
  const report = { user: { login: bot }, commit_id: Y, submitted_at: '2026-11-14T09:00:00Z', state: 'CHANGES_REQUESTED', body: `# Review: chore(kit): copy (SHOP-6)\n\nRole: security\n\n## Findings\n${ROWS}\n## Verdict\n- [x] **Request changes**\n` };
  const security = reviewReports([report], { roles: ['security'], bot, head: Y, approvers: ['you'], on: '2026-11-14' }).reports.security;
  assert.deepEqual([security.blocking, security.ids], [2, [findingId({ severity: 'High', where: 'b.ts:2', finding: 'login reachable' })]]);
});

test('an item says whether it is an ops Task, and whether you gave devops the basic auth for it', async () => {
  const labelled = (labels) => (a) => {
    const [, read] = Object.entries(a.jira).find(([path]) => path.startsWith('/rest/api/3/issue/DEMO-15?fields=summary'));
    read.fields.labels = labels;
    a.jira['/rest/api/3/issue/DEMO-15?fields=issuetype,status,labels,description,parent,subtasks,issuelinks'] = { key: 'DEMO-15', fields: { ...read.fields, description: null, issuelinks: [] } };
    a.jira['/rest/api/3/search/jql?fields=subtasks&jql=project = "DEMO" AND "Agent" = "DevOps Engineer" AND status in ("In Progress")'] = { issues: [] };
  };
  const ops = await gather('build', 'DEMO-15', { change: labelled(['ao-ops', 'ao-devops', 'ao-env-auth']) });
  assert.deepEqual([ops.item.ops, ops.item.envAuth, ops.item.role], [true, true, 'devops']);
  const plain = await gather('build', 'DEMO-15', { change: labelled([]) });
  assert.deepEqual([plain.item.ops, plain.item.envAuth], [false, false]);
});

// Review of shop PR #80 (security, Medium): a PR from a fork is never the item's, whatever its branch is called, so
// /ao-status, the board of /ao-run and /ao-build leave it out, as the guards of Jira do.
test('a PR from a fork is no PR of the item: the board and /ao-build leave it out', async () => {
  const here = { full_name: 'TungPH7/demo' };
  const pull = (number, repo) => ({ number, title: `feat: x (DEMO-15)`, state: 'open', draft: false, merged_at: null, user: { login: 'someone' }, head: { ref: `feature/DEMO-15-x${number}`, sha: 'f'.repeat(40), repo }, base: { ref: 'develop', repo: here } });
  const withPulls = (a) => {
    a.github['/pulls?direction=asc&sort=created&state=open'] = [pull(20, here), pull(21, { full_name: 'outsider/demo' }), pull(22, null)];
    a.github['/pulls?direction=desc&sort=created&state=all'] = [pull(22, null), pull(21, { full_name: 'outsider/demo' }), ...a.github['/pulls?direction=desc&sort=created&state=all']];
  };
  const status = await gather('status', undefined, { change: withPulls });
  assert.deepEqual(status.pulls.map(({ number, key }) => `${number} ${key}`), ['20 DEMO-15']);
  const forDor = (a) => {
    withPulls(a);
    const [, read] = Object.entries(a.jira).find(([path]) => path.startsWith('/rest/api/3/issue/DEMO-15?fields=summary'));
    a.jira['/rest/api/3/issue/DEMO-15?fields=issuetype,status,labels,description,parent,subtasks,issuelinks'] = { key: 'DEMO-15', fields: { ...read.fields, description: null, issuelinks: [] } };
  };
  assert.equal((await gather('build', 'DEMO-15', { change: forDor })).pr, null, 'the newest PRs of DEMO-15 come from forks');
});

// T14 of C2, finding 7: the board names the PRs merged lately, so the dispatcher tells an item In Review whose PR is
// merged, and waits for its deploy, from one whose PR closed unmerged.
test('the board of the space names the PRs merged lately, from this repository only', async () => {
  const facts = await gather('status');
  assert.deepEqual(facts.merged.slice(0, 3), [{ number: 12, key: 'DEMO-16' }, { number: 11, key: 'DEMO-12' }, { number: 9, key: 'DEMO-10' }]);
  assert.ok(!facts.merged.some(({ number }) => number === 13), 'PR #13 closed unmerged');
  const forked = await gather('status', undefined, {
    change: (a) => {
      const pr = a.github['/pulls?direction=desc&per_page=50&sort=updated&state=closed'][1];
      pr.head = { ...pr.head, repo: { full_name: 'someone/fork' } };
      pr.base = { ...pr.base, repo: { full_name: 'TungPH7/ao-pilot' } };
    },
  });
  assert.ok(!forked.merged.some(({ number }) => number === 12), 'a merged PR from a fork is no item\'s');
});
