import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readRoster } from '../../lib/agents/roster.mjs';
import { readContract } from '../../lib/contract.mjs';
import { readGates } from '../../lib/quality/gates.mjs';
import { readMapping } from '../../lib/tracker/mapping.mjs';
import { decideStep, nextFor } from '../../lib/workflow/steps.mjs';
import { CONTRACT_DIR, ROOT } from '../helpers/kit.mjs';

// release-workflow spec 2.2, 2.5: /ao-qa <KEY>.
const contract = readContract(CONTRACT_DIR);
const roster = readRoster(join(ROOT, 'agents'));
const options = { roster, contract, gates: readGates(join(ROOT, 'quality')), mapping: readMapping(join(ROOT, 'tracker')) };
const MERGE = 'b'.repeat(40);
const RUNNING = 'c'.repeat(40);
const URL = 'https://pilot-dev.ao.t2g.io.vn';

// Story DEMO-21 in Ready for QA: its PR #15 was merged as MERGE, and Development runs RUNNING, which holds it.
function qaFacts({ item = {}, pr = {}, qa = {}, ...rest } = {}) {
  return {
    command: 'qa',
    arg: 'DEMO-21',
    space: 'DEMO',
    item: { key: 'DEMO-21', type: 'Story', workType: 'story', state: 'ready-for-qa', status: 'Ready for QA', summary: 'Xóa sản phẩm khỏi giỏ hàng', labels: [], role: null, roles: [], effort: null, agent: null, rework: 0, flagged: false, flag: null, parent: { key: 'DEMO-20', type: 'Epic', status: 'In Progress' }, subtasks: [], blockedBy: [], requests: [], ...item },
    epic: null,
    docs: null,
    pr: { number: 15, title: 'feat(cart): remove a line from the cart (DEMO-21)', state: 'closed', merged: true, mergeCommit: MERGE, base: 'develop', headRef: 'feature/DEMO-21-remove-line', ci: { green: true, failed: false, pending: false }, ...pr },
    qa: { environment: 'development', running: { sha: RUNNING, deployment: 7, url: URL }, contains: true, ...qa },
    ledger: false,
    run: null,
    ...rest,
  };
}
const decide = (facts, more = {}) => decideStep('qa', facts, { ...options, ...more });

test('/ao-qa runs qa on the release of the QA environment, in a worktree at the commit that runs there, with the URL to test', () => {
  const decision = decide(qaFacts());
  assert.equal(decision.go, true);
  const [run] = decision.runs;
  assert.deepEqual({ role: run.role, key: run.key, effort: run.effort, purpose: run.purpose }, { role: 'qa', key: 'DEMO-21', effort: roster.roles.qa.effort, purpose: 'qa' });
  assert.deepEqual(run.worktree, { kind: 'qa', name: 'DEMO-21-qa', sha: RUNNING, install: true });
  assert.deepEqual(run.env, { E2E_BASE_URL: URL });
  assert.deepEqual(run.qa, { environment: 'development', sha: RUNNING, auth: true });
  assert.equal(
    run.prompt,
    `QA Story DEMO-21 on Development. Development runs cccccccc at ${URL}, which holds the merge of PR #15. Check DEMO-21 against its acceptance criteria there, and run the E2E of the repo with E2E_BASE_URL, E2E_HTTP_USER and E2E_HTTP_PASSWORD, which are set. Save your screenshots in .ai/qa/DEMO-21/. Write your QA report on DEMO-21, then move it as your definition says.\n\nWhere a criterion or a Verification line asks for green CI, the evidence is the CI of cccccccc, the commit Development runs (gh run list --commit ${RUNNING}), not the CI of the head of PR #15: the tree after a merge is not the tree the CI of its PR built.`,
  );
  // T14 of C2, finding 5: QA of SHOP-82 took the green CI of the PR head for V1 while CI of the merge on develop was red.
  assert.match(decision.lines.join('\n'), /Development runs cccccccc, which holds the merge of PR #15/);
});

test('on Production qa gets no basic auth: Production is open', () => {
  const [run] = decide(qaFacts({ qa: { environment: 'production', running: { sha: RUNNING, deployment: 9, url: 'https://pilot.ao.t2g.io.vn' } } })).runs;
  assert.equal(run.qa.auth, false);
  assert.doesNotMatch(run.prompt, /E2E_HTTP_USER/);
});

test('/ao-qa stops while the item is not in Ready for QA, and says what comes instead', () => {
  const inReview = decide(qaFacts({ item: { state: 'in-review', status: 'In Review' }, pr: { state: 'open', merged: false, mergeCommit: null } }));
  assert.equal(inReview.go, false);
  assert.equal(inReview.reason, 'DEMO-21 is In Review, not Ready for QA');
  assert.equal(inReview.next, '/ao-review 15 or /ao-fix 15');
  assert.equal(decide(qaFacts({ item: { workType: 'epic', type: 'Epic', state: 'in-progress', status: 'In Progress' } })).reason, 'DEMO-21 is an Epic: /ao-qa takes a Story, Task or Bug');
  assert.match(decide(qaFacts({ item: { flagged: true, flag: 'audit' } })).reason, /flagged Needs you by audit/);
});

test('a qa run stopped by the usage limit goes on in its session with its worktree, URL and basic auth, even once qa picked the item up', () => {
  const stopped = { key: 'DEMO-21', runs: [{ n: 1, command: 'qa', role: 'qa', purpose: 'qa', effort: 'high', session: 's-qa-1', outcome: 'usage-limit', qa: { environment: 'development', sha: RUNNING } }] };
  for (const item of [{}, { state: 'in-qa', status: 'In QA' }]) {
    const decision = decide(qaFacts({ item, run: stopped }));
    assert.equal(decision.go, true, item.state ?? 'ready-for-qa');
    const [run] = decision.runs;
    assert.equal(run.resume, 's-qa-1');
    assert.equal(run.prompt, 'Your run stopped before it ended. Read .ai/ledger/DEMO-21.md and go on from where you stopped.');
    assert.deepEqual(run.worktree, { kind: 'qa', name: 'DEMO-21-qa', sha: RUNNING, install: true });
    assert.deepEqual(run.env, { E2E_BASE_URL: URL });
    assert.deepEqual(run.qa, { environment: 'development', sha: RUNNING, auth: true });
  }
  // Medium of reviewer on ao-pilot PR #23: killed before the first line of its log, it has no session; it starts afresh
  // with its URL and basic auth.
  const killed = decide(qaFacts({ run: { key: 'DEMO-21', runs: [{ ...stopped.runs[0], session: null, outcome: 'unfinished' }] } })).runs[0];
  assert.deepEqual([killed.resume, killed.env, killed.qa.auth], [undefined, { E2E_BASE_URL: URL }, true]);
  assert.match(killed.prompt, /^QA /);
  const finished = { key: 'DEMO-21', runs: [{ ...stopped.runs[0], outcome: 'done' }] };
  assert.equal(decide(qaFacts({ item: { state: 'in-qa', status: 'In QA' }, run: finished })).reason, 'DEMO-21 is In QA, not Ready for QA');
});

test('a qa run stopped because another deploy came during it is made afresh on the version that runs now, from In QA too', () => {
  // parallel-runs spec 5.1: it reported nothing, so the item stays In QA with no report.
  const superseded = { key: 'DEMO-21', runs: [{ n: 1, command: 'qa', role: 'qa', purpose: 'qa', effort: 'high', session: 's-qa-1', outcome: 'superseded', qa: { environment: 'development', sha: 'a'.repeat(40) } }] };
  for (const item of [{}, { state: 'in-qa', status: 'In QA' }]) {
    const decision = decide(qaFacts({ item, run: superseded }));
    assert.equal(decision.go, true, item.state ?? 'ready-for-qa');
    const [run] = decision.runs;
    assert.equal(run.resume, undefined, 'a fresh run, not the session of the old version');
    assert.match(run.prompt, /^QA /);
    assert.deepEqual(run.qa, { environment: 'development', sha: RUNNING, auth: true });
  }
});

test('--retest runs the whole QA again from In QA after a NOT TESTED report, as a fresh qa run, not a defect (SHOP-20)', () => {
  // Pilot 3, SHOP-20: a Bug of the environment (SHOP-56) made the report NOT TESTED; once it was fixed and the flag
  // cleared, /ao-qa stopped "is In QA, not Ready for QA", and the only way on was --note, the road of a defect you found.
  const inQa = { state: 'in-qa', status: 'In QA' };
  const decision = decide(qaFacts({ item: inQa, qaReport: { result: 'NOT TESTED', at: '2026-11-16T10:00:00.000Z' } }), { retest: true });
  assert.equal(decision.go, true);
  const [run] = decision.runs;
  assert.equal(run.purpose, 'qa', 'the whole QA, not the reproduction of a defect');
  assert.equal(run.resume, undefined);
  assert.equal(run.note, undefined);
  assert.match(run.prompt, /^QA /);
  assert.deepEqual(run.qa, { environment: 'development', sha: RUNNING, auth: true });

  // Without --retest the item In QA still stops, and only a NOT TESTED report opens the way.
  assert.equal(decide(qaFacts({ item: inQa, qaReport: { result: 'NOT TESTED', at: '2026-11-16T10:00:00.000Z' } })).go, false);
  for (const qaReport of [{ result: 'FAIL', at: '2026-11-16T10:00:00.000Z' }, { result: 'PASS', at: '2026-11-16T10:00:00.000Z' }, null]) {
    const stopped = decide(qaFacts({ item: inQa, qaReport }), { retest: true });
    assert.equal(stopped.go, false, JSON.stringify(qaReport));
    assert.match(stopped.reason, /--retest .*NOT TESTED/);
  }
  // A flag still on the item stops first: you clear it once the cause is fixed.
  const flagged = decide(qaFacts({ item: { ...inQa, flagged: true, flag: 'needs-you' }, qaReport: { result: 'NOT TESTED', at: '2026-11-16T10:00:00.000Z' } }), { retest: true });
  assert.equal(flagged.go, false);
});

test('/ao-qa stops while the QA environment does not run a release that holds the merge of the item', () => {
  const none = decide(qaFacts({ qa: { running: null, contains: false } }));
  assert.deepEqual([none.go, none.reason], [false, 'Development runs no release yet']);
  const older = decide(qaFacts({ qa: { contains: false } }));
  assert.equal(older.reason, 'Development runs cccccccc, which does not hold the merge of PR #15 (bbbbbbbb) yet');
  assert.match(older.next, /deployer/);
  assert.deepEqual([none.waits, older.waits], ['deploy', 'deploy']);
  const unmerged = decide(qaFacts({ pr: { state: 'open', merged: false, mergeCommit: null } }));
  assert.equal(unmerged.reason, 'PR #15 of DEMO-21 is not merged');
});

// private-car-v1, PCAR-21 and PCAR-22: QA of PCAR-21 started at 01:23 on what Development ran, two minutes before the
// deploy of the merge of PR #34 began; the deploy replaced Development during the QA.
test('/ao-qa waits while a newer head of develop is on its way to Development, so the deploy does not come during the QA', () => {
  const NEXT = 'd'.repeat(40);
  const coming = decide(qaFacts({ qa: { incoming: { sha: NEXT, deploying: false } } }));
  assert.deepEqual([coming.go, coming.waits], [false, 'deploy']);
  assert.equal(coming.reason, 'Development runs cccccccc, but the deployer has yet to put dddddddd, the head of develop, there: it would replace Development during the QA');
  assert.match(coming.next, /once its CI is green.*\/ao-qa DEMO-21 again/);
  const deploying = decide(qaFacts({ qa: { incoming: { sha: NEXT, deploying: true } } }));
  assert.deepEqual([deploying.go, deploying.waits], [false, 'deploy']);
  assert.equal(deploying.reason, 'the deployer is putting dddddddd, the head of develop, on Development: it would replace Development during the QA');
  // A qa run the usage limit stopped waits too: it would go on in a new worktree, on a version about to go.
  const stopped = { key: 'DEMO-21', runs: [{ n: 1, command: 'qa', role: 'qa', purpose: 'qa', effort: 'high', session: 's-qa-1', outcome: 'usage-limit', qa: { environment: 'development', sha: RUNNING } }] };
  assert.equal(decide(qaFacts({ qa: { incoming: { sha: NEXT, deploying: false } }, run: stopped })).waits, 'deploy');
  // Nothing on its way: qa runs.
  assert.equal(decide(qaFacts({ qa: { incoming: null } })).go, true);
});

test('Next of an item in Ready for QA is /ao-qa', () => {
  assert.equal(nextFor({ key: 'DEMO-21', workType: 'story', state: 'ready-for-qa', flagged: false }), '/ao-qa DEMO-21');
});

// After QA fail the item is In Progress and its PR is merged: the fix is a rebuild on a new branch (live-run-fixes 2.4).
test('after QA fail, /ao-qa says /ao-build, not the review of the merged PR', () => {
  const failed = decide(qaFacts({ item: { state: 'in-progress', status: 'In Progress' } }));
  assert.equal(failed.reason, 'DEMO-21 is In Progress, not Ready for QA');
  assert.equal(failed.next, '/ao-build DEMO-21');
  const item = { key: 'DEMO-21', workType: 'story', state: 'in-progress', flagged: false };
  assert.equal(nextFor(item, { number: 15, state: 'closed', merged: true, draft: false }), '/ao-build DEMO-21');
  assert.equal(nextFor(item, { number: 15, state: 'closed', merged: false, draft: false }), '/ao-build DEMO-21');
  assert.equal(nextFor(item, { number: 15, state: 'open', merged: false, draft: false }), '/ao-review 15');
});

test('/ao-qa stops when the deployment that runs has no URL: a deploy by another tool, such as the old fake deploy.yml', () => {
  const decision = decide(qaFacts({ qa: { running: { sha: RUNNING, deployment: 7, url: null } } }));
  assert.equal(decision.reason, 'the deployment of cccccccc on Development has no URL: only the deployer of the kit deploys there with one (spec 2.3)');
});

// project-scaffold part 2, spec 2.4: two public apps, each on its own host of project.yaml at the commit that runs.
const SHOP = [
  'apps:',
  '  user: { repo: shop, path: apps/user, profile: nextjs, dev: x, port: { env: PORT, default: 3000 }, health: /, public: true, hosts: { development: shop-dev.ao.t2g.io.vn, staging: shop-staging.ao.t2g.io.vn, production: shop.ao.t2g.io.vn } }',
  '  shop-admin: { repo: shop, path: apps/shop-admin, profile: react, dev: x, port: { env: PORT, default: 5173 }, health: /, public: true, hosts: { development: shop-admin-dev.ao.t2g.io.vn, staging: shop-admin-staging.ao.t2g.io.vn, production: shop-admin.ao.t2g.io.vn } }',
  '  api: { repo: shop, path: apps/api, profile: nestjs, dev: x, port: { env: PORT, default: 3001 }, health: /health }',
].join('\n');

test('/ao-qa with two public apps: qa gets the URL of each, and the prompt names them', () => {
  const running = { sha: RUNNING, deployment: 7, url: 'https://shop-dev.ao.t2g.io.vn', projectText: SHOP };
  const [run] = decide(qaFacts({ qa: { running } })).runs;
  assert.deepEqual(run.env, { E2E_BASE_URL: 'https://shop-dev.ao.t2g.io.vn', E2E_USER_URL: 'https://shop-dev.ao.t2g.io.vn', E2E_SHOP_ADMIN_URL: 'https://shop-admin-dev.ao.t2g.io.vn' });
  assert.match(run.prompt, /Its public apps answer at: user https:\/\/shop-dev\.ao\.t2g\.io\.vn, shop-admin https:\/\/shop-admin-dev\.ao\.t2g\.io\.vn\. Check DEMO-21/);
  assert.match(run.prompt, /run the E2E of the repo with E2E_BASE_URL, the E2E_<APP>_URL of each app, E2E_HTTP_USER and E2E_HTTP_PASSWORD, which are set/);
});

test('/ao-qa stops when the deployment answers on a host project.yaml does not name: the two files differ', () => {
  const running = { sha: RUNNING, deployment: 7, url: 'https://elsewhere.ao.t2g.io.vn', projectText: SHOP };
  const decision = decide(qaFacts({ qa: { running } }));
  assert.equal(decision.go, false);
  assert.match(decision.reason, /^development answers at https:\/\/elsewhere\.ao\.t2g\.io\.vn, which is the host of no public app in \.ai-orchestrator\/project\.yaml: the hosts there and in \/etc\/ao\/deployer\.yaml differ/);
});

// Kit followups, batch 4 item 14: an ops Task (label ao-ops) has no PR and no deploy. qa checks its Verification on the
// environments it names, from the evidence of devops, with the basic auth of Development and Staging, and no worktree.
test('/ao-qa of an ops Task: no PR and no deploy, qa checks its Verification with the basic auth, in no worktree', () => {
  const ops = qaFacts({ item: { type: 'Task', workType: 'task', labels: ['ao-ops', 'ao-devops'], ops: true }, pr: null, qa: null });
  const decision = decide(ops);
  assert.equal(decision.go, true, decision.reason);
  const [run] = decision.runs;
  assert.deepEqual([run.role, run.purpose, run.worktree, run.qa], ['qa', 'qa-ops', undefined, { environment: null, sha: null, auth: true }]);
  assert.match(run.prompt, /^QA ops Task DEMO-21\. It has no PR and no deploy: devops did its work on the environments its Verification names, and left its evidence in a comment with the heading Ops evidence\./);
  assert.match(run.prompt, /Pick it up, then check each line of its Verification on those environments yourself, without changing their data/);
  const early = decide(qaFacts({ item: { type: 'Task', workType: 'task', labels: ['ao-ops'], ops: true, state: 'in-progress', status: 'In Progress' }, pr: null, qa: null }));
  assert.match(early.reason, /^DEMO-21 is In Progress, not Ready for QA/);
});

// C1 spec section 2: an item of level light has no qa run. ao-step picks it up with the CI token, prints what to check,
// and posts the report the main session writes; the guards stay, so the human still Accepts on a PASS.
const LIGHT_TASK = { key: 'DEMO-30', type: 'Task', workType: 'task', summary: 'Hướng dẫn xóa sản phẩm', level: 'light' };
const DESCRIPTION = 'Goal\nViết hướng dẫn.\nVerification\nChữ trên nút khớp file i18n.\nMở S1 trên Development: ảnh khớp màn hình.\nDefinition of Ready\nCó plan.\n';
const REPORT = '# QA report: DEMO-30 Hướng dẫn xóa sản phẩm\n\n## Result\n\nPASS\n\n## Acceptance Criteria\n\n| Acceptance criterion | Result | Evidence |\n|---|---|---|\n| Chữ trên nút khớp file i18n | PASS | so với vi.json |\n';

test('/ao-qa of a light item: picked up by a script, then the lines to check, then the report of the main session', () => {
  const start = decide(qaFacts({ item: LIGHT_TASK }));
  assert.deepEqual(start.runs, [{ action: 'qa-light-start', key: 'DEMO-30', continue: true }]);
  const picked = decide(qaFacts({ item: { ...LIGHT_TASK, state: 'in-qa', status: 'In QA' }, description: DESCRIPTION }));
  assert.equal(picked.go, false);
  assert.match(picked.reason, /^DEMO-30 is at level light: no qa run\. Check each line below on Development/);
  // The command the skill runs (step 4 of ao-qa/SKILL.md): /ao-qa itself takes no --light-report.
  assert.match(picked.next, /node \.ai-orchestrator\/scripts\/ao-step\.mjs qa DEMO-30 --light-report \.ai\/runs\/DEMO-30\/light-report\.md --go$/);
  assert.deepEqual(picked.lines.slice(-3), ['To check:', '  Verification: Chữ trên nút khớp file i18n.', '  Verification: Mở S1 trên Development: ảnh khớp màn hình.']);
  const posted = decide(qaFacts({ item: { ...LIGHT_TASK, state: 'in-qa', status: 'In QA' } }), { lightReport: REPORT });
  assert.deepEqual(posted.runs, [{ action: 'qa-light-report', key: 'DEMO-30', result: 'PASS', body: REPORT }]);
  const passed = decide(qaFacts({ item: { ...LIGHT_TASK, state: 'in-qa', status: 'In QA' }, qaReport: { result: 'PASS', at: '2026-11-20T08:00:00.000Z', id: '10700', failed: [] } }));
  assert.match(passed.next, /click Accept on DEMO-30/);
  assert.equal(passed.waits, 'you');
});

test('a light report that is not about the item, or has no result, is refused', () => {
  const inQa = qaFacts({ item: { ...LIGHT_TASK, state: 'in-qa', status: 'In QA' } });
  assert.match(decide(inQa, { lightReport: REPORT.replace('DEMO-30', 'DEMO-31') }).reason, /not about DEMO-30/);
  assert.match(decide(inQa, { lightReport: REPORT.replace('PASS\n\n## Acceptance', 'OK\n\n## Acceptance') }).reason, /no PASS, FAIL or NOT TESTED/);
});

test('a light item whose PR touches a critical path is QA-ed by qa as before; one that failed QA stays light', () => {
  assert.equal(decide(qaFacts({ item: LIGHT_TASK, pr: { tier: 'critical' } })).runs[0].role, 'qa');
  assert.deepEqual(decide(qaFacts({ item: { ...LIGHT_TASK, rework: 1 } })).runs, [{ action: 'qa-light-start', key: 'DEMO-30', continue: true }], 'a QA fail keeps it light: the main session checks it again');
  assert.equal(decide(qaFacts({ item: { ...LIGHT_TASK, ops: true } })).runs[0].purpose, 'qa-ops', 'an ops Task keeps its road');
});

test('QA again at level standard checks only the criteria that failed, with the whole E2E suite; at heavy, every one', () => {
  const failed = { result: 'FAIL', at: '2026-11-20T08:00:00.000Z', id: '10592', failed: ['AC2: Given giỏ có 2 dòng, When xóa một dòng, Then còn một dòng', 'AC4: Given …'] };
  const again = decide(qaFacts({ item: { rework: 1 }, qaReport: failed }));
  const { prompt } = again.runs[0];
  assert.match(prompt, /This is QA again: your report 10592 of 2026-11-20 failed 2 criteria/);
  assert.match(prompt, /- AC2: Given giỏ có 2 dòng/);
  assert.match(prompt, /PASS ở báo cáo 10592/);
  assert.match(prompt, /Run the whole E2E suite as always/);
  assert.doesNotMatch(decide(qaFacts({ item: { rework: 1, level: 'heavy' }, qaReport: failed })).runs[0].prompt, /QA again/, 'heavy: every criterion');
  assert.doesNotMatch(decide(qaFacts({ qaReport: { ...failed, result: 'NOT TESTED' } })).runs[0].prompt, /QA again/, 'not after a NOT TESTED');
  assert.doesNotMatch(decide(qaFacts()).runs[0].prompt, /QA again/, 'not on a first QA');
});

// C1 spec section 2: before qa runs, the Medium and Low of the merged PR go to the findings Task of the Epic.
test('/ao-qa records the Medium and Low of the PR in the findings Task of the Epic first, then runs qa', () => {
  const minorFindings = [{ role: 'reviewer', severity: 'Low', where: 'a.ts:1', finding: 'x', id: '01234567' }];
  const epic = { key: 'DEMO-20' };
  const first = decide(qaFacts({ epic, pr: { minorFindings }, findings: { key: null, recorded: false } }));
  assert.deepEqual(first.runs, [{ action: 'findings-task', key: 'DEMO-21', epic: 'DEMO-20', task: null, pr: 15, findings: minorFindings, builtBy: [], continue: true }]);
  assert.equal(decide(qaFacts({ epic, pr: { minorFindings }, findings: { key: 'DEMO-40', recorded: true } })).runs[0].role, 'qa');
});

// SHOP-85 of shop (T14 of C2): the findings Task recorded the Lows of its own PR in itself, and its QA, which checks every
// finding of its comments, could not pass. Those stay on the reports of the PR, and the QA says so.
test('/ao-qa of the findings Task does not record the findings of its own PR in it, and says where they stay', () => {
  const minorFindings = [{ role: 'reviewer', severity: 'Low', where: 'a.ts:1', finding: 'x', id: '01234567' }, { role: 'reviewer', severity: 'Low', where: 'b.ts:2', finding: 'y', id: '89abcdef' }];
  const own = decide(qaFacts({ epic: { key: 'DEMO-20' }, pr: { minorFindings }, findings: { key: 'DEMO-21', recorded: false } }));
  assert.equal(own.runs[0].role, 'qa');
  const line = 'The 2 Medium and Low findings of PR #15 stay on its reports: DEMO-21 is the findings Task of the Epic, and does not record those of its own PR. Make a Task for them if you want them fixed';
  assert.ok(own.lines.includes(line), own.lines.join('\n'));
  // Review of shop PR #92 (reviewer, Low): the line is printed on the light road and on a run that goes on too.
  const light = decide(qaFacts({ item: { ...LIGHT_TASK, key: 'DEMO-21' }, epic: { key: 'DEMO-20' }, pr: { minorFindings }, findings: { key: 'DEMO-21', recorded: false } }));
  assert.deepEqual(light.runs, [{ action: 'qa-light-start', key: 'DEMO-21', continue: true }]);
  assert.ok(light.lines.includes(line), light.lines.join('\n'));
  const stoppedRun = { n: 1, command: 'qa', role: 'qa', key: 'DEMO-21', purpose: 'qa', effort: 'high', session: 's-qa', outcome: 'usage-limit', startedAt: '2026-11-20T08:00:00.000Z' };
  const goesOn = decide(qaFacts({ epic: { key: 'DEMO-20' }, pr: { minorFindings }, findings: { key: 'DEMO-21', recorded: false }, run: { key: 'DEMO-21', runs: [stoppedRun] } }));
  assert.equal(goesOn.runs[0].resume, 's-qa', 'the stopped run goes on');
  assert.ok(goesOn.lines.includes(line), goesOn.lines.join('\n'));
});

// /ao-run PCAR-52 of private-car-v1 (2026-12-16): the dispatcher read PCAR-59 as Ready for QA just before QA failed it
// back to In Progress; "/ao-qa PCAR-59: STOP … not Ready for QA" was a fix, and /ao-qa was never started again in that
// /ao-run. An item not Ready for QA waits for the item.
test('/ao-qa on an item not Ready for QA waits for the item, not for a fix', () => {
  assert.equal(decide(qaFacts({ item: { state: 'in-progress', status: 'In Progress' } })).waits, 'item');
});
