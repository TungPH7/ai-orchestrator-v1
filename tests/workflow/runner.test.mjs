import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { readRoster } from '../../lib/agents/roster.mjs';
import { readContract } from '../../lib/contract.mjs';
import { readGates } from '../../lib/quality/gates.mjs';
import { answersPrompt, packNote, qaWorktreeNote, resumePrompt, wipNote, worktreeNote } from '../../lib/workflow/prompts.mjs';
import { agentCommand, formatDecision, lastReport, runGo } from '../../lib/workflow/runner.mjs';
import { withLoggedSession } from '../../lib/workflow/runs.mjs';
import { decideStep } from '../../lib/workflow/steps.mjs';
import { CONTRACT_DIR, ROOT } from '../helpers/kit.mjs';
import { checkArgument, checkoutStop, homeBranch, longTmpDir, reviewTreePath, runsFile } from '../../scripts/ao-step.mjs';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

const contract = readContract(CONTRACT_DIR);
const roster = readRoster(join(ROOT, 'agents'));
const gates = readGates(join(ROOT, 'quality'));
const options = { roster, contract, gates };
const BRANCH = 'feature/DEMO-20-spec';
const SPEC = '# Spec\n\nMàn hình ở design.md.\n\n## Open Questions\n\nKhông có.\n';
const NFR = SPEC.replace('## Open Questions', '### Non-functional requirements\n\n- nhanh\n\n## Open Questions');
const ASKING = SPEC.replace('Không có.', '- Q1: có cần nút xóa tất cả không?');
const DESIGN = '# Design\n\n## Open Questions\n\nKhông có.\n';

// The stream-json lines of one run: its init and result events.
const runLines = ({ session = 's1', outcome = 'success', cost = 0.5, turns = 5, text = 'Done.' } = {}) => {
  const result = {
    success: { subtype: 'success', is_error: false },
    error: { subtype: 'error_during_execution', is_error: true },
    limit: { subtype: 'success', is_error: true, api_error_status: 429 },
  }[outcome];
  return [
    JSON.stringify({ type: 'system', subtype: 'init', session_id: session, model: 'claude-opus-5-5' }),
    ...(outcome === 'cut' ? [] : [JSON.stringify({ type: 'result', ...result, num_turns: turns, duration_ms: 60000, total_cost_usd: cost, modelUsage: { 'claude-opus-5-5': { inputTokens: 1, outputTokens: 100, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 } }, permission_denials: [], session_id: session, result: outcome === 'limit' ? "You've hit your 5-hour limit · resets 1:40am" : text })]),
  ];
};

// An Epic in Specifying whose artifacts appear as the fake agents "write" them: `world` is changed by each run.
function specWorld(start = {}) {
  const world = { spec: null, design: null, nfr: false, pr: null, flagged: false, ciPendingFor: 0, run: null, ...start };
  const facts = () => ({
    command: 'spec',
    space: 'DEMO',
    item: { key: 'DEMO-20', type: 'Epic', workType: 'epic', state: 'specifying', status: 'Specifying', summary: 'Xóa sản phẩm', labels: [], flagged: world.flagged, flag: world.flagged ? 'other' : null, children: [], requests: [...(world.requests ?? [])], subtasks: [] },
    docs: { branch: BRANCH, exists: Boolean(world.spec), pr: world.pr && { ...world.pr, ci: { pending: world.ciPendingFor > 0, green: world.ciPendingFor === 0, failed: false, started: world.ciStarted ?? true } }, spec: world.spec, design: world.design, plan: null },
    pr: null,
    wip: { epicShaping: { used: 1, limit: 1 }, devAgent: {} },
    ledger: false,
    run: world.run,
  });
  return { world, gather: async () => {
    if (world.ciPendingFor > 0) world.ciPendingFor -= 1;
    return facts();
  } };
}

// A harness: fake agents that do what `effects` says per purpose, a store in memory, git and time that do nothing.
function harness(world, effects, { outcomes = [], texts = [], throws = false, stopped = false } = {}) {
  const calls = [];
  const states = [];
  const last = {};
  let active = 0;
  let clock = 0;
  const store = {
    readState: () => world.run,
    writeState: (key, state) => {
      world.run = structuredClone(state);
      states.push(structuredClone(state));
    },
    writeLast: (key, text) => (last[key] = text),
  };
  const agent = async (run, { log }) => {
    active += 1;
    assert.equal(active, 1, 'two agents never run at once');
    calls.push({ role: run.role, purpose: run.purpose, resume: run.resume, prompt: run.prompt, log });
    if (throws) throw new Error('claude could not start');
    await new Promise((done) => setImmediate(done));
    const outcome = outcomes.shift() ?? 'success';
    if (outcome === 'success') effects[run.purpose]?.(world, run);
    active -= 1;
    return { stopped, lines: runLines({ session: `s-${run.role}-${calls.length}`, outcome, cost: 0.25 * calls.length, text: texts.shift() ?? 'Done.' }) };
  };
  const checkouts = [];
  const checkoutRuns = [];
  return {
    calls,
    states,
    last,
    checkouts,
    checkoutRuns,
    run: (more = {}) =>
      runGo({ command: 'spec', arg: 'DEMO-20', options: { ...options, ...more.options }, gather: more.gather, decide: more.decide, pack: more.pack, worktree: more.worktree, after: more.after, act: more.act, log: more.log, wip: more.wip, agent, git: async (c, r) => (checkouts.push(c), checkoutRuns.push(r), { ok: true }), dispatch: async () => {}, store, sleep: async (ms) => (clock += ms), now: () => clock, limits: { maxRuns: 8, ciWaitMs: 120000, syncWaitMs: 60000, pollMs: 30000, ...more.limits } }),
  };
}
const SPEC_EFFECTS = {
  'spec-write': (w) => (w.spec = SPEC),
  design: (w) => (w.design = DESIGN),
  'spec-nfr': (w) => (w.spec = NFR),
  'docs-pr': (w) => {
    w.pr = { number: 14, state: 'open', merged: false };
    w.ciPendingFor = 2;
  },
};

test('--go makes the runs one after another, deciding again after each, until the docs PR is open with CI done', async () => {
  const { world, gather } = specWorld();
  const h = harness(world, SPEC_EFFECTS);
  const { decision, made } = await h.run({ gather });
  assert.deepEqual(h.calls.map(({ role, purpose }) => `${role} ${purpose}`), ['ba spec-write', 'ux design', 'sa spec-nfr', 'ba docs-pr']);
  assert.deepEqual(made.map(({ n, log }) => `${n} ${log}`), ['1 1-ba.jsonl', '2 2-ux.jsonl', '3 3-sa.jsonl', '4 4-ba.jsonl']);
  assert.equal(decision.go, false);
  assert.match(decision.reason, /docs PR #14 of DEMO-20 is open: stage spec is done/);
  assert.deepEqual(h.checkouts, Array(4).fill({ branch: BRANCH, from: 'develop' }));
  // The run goes along with its checkout, so ao-step knows its lane (parallel-runs spec 4).
  assert.deepEqual(h.checkoutRuns.map((r) => `${r.role} ${r.key} ${r.purpose}`), ['ba DEMO-20 spec-write', 'ux DEMO-20 design', 'sa DEMO-20 spec-nfr', 'ba DEMO-20 docs-pr']);
});

// kit inbox 47: a request run on the branch of a PR works in the lane of its item. Its record keeps lane and story, so
// the work it put aside is looked for in that lane, and the run that goes on in its session works there too.
test('the record of a run keeps lane and story', async () => {
  const world = { run: null };
  const h = harness(world, {});
  let decided = 0;
  const asked = { role: 'ux', key: 'DEMO-22', purpose: 'request', effort: 'high', prompt: 'p', checkout: { branch: 'feature/DEMO-21-x', pull: true }, lane: true, story: 'DEMO-21', request: 1 };
  const decide = () => (decided++ === 0 ? { go: true, runs: [asked] } : { go: false, reason: 'done', next: '' });
  await h.run({ gather: async () => ({ item: { key: 'DEMO-22' } }), decide });
  assert.deepEqual([world.run.runs[0].lane, world.run.runs[0].story], [true, 'DEMO-21']);
});

test('state.json is written when a run starts and after it ends, before the next one starts', async () => {
  const { world, gather } = specWorld();
  const h = harness(world, SPEC_EFFECTS);
  await h.run({ gather });
  assert.deepEqual(h.states.map(({ runs }) => runs.length), [1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(h.states.map(({ runs }) => runs.at(-1).outcome), Array(4).fill(['unfinished', 'done']).flat());
  const first = h.states[1].runs[0];
  assert.deepEqual(
    { n: first.n, command: first.command, role: first.role, key: first.key, purpose: first.purpose, effort: first.effort, session: first.session, outcome: first.outcome, turns: first.turns, costUsd: first.costUsd, log: first.log },
    { n: 1, command: 'spec', role: 'ba', key: 'DEMO-20', purpose: 'spec-write', effort: roster.roles.ba.effort, session: 's-ba-1', outcome: 'done', turns: 5, costUsd: 0.25, log: '1-ba.jsonl' },
  );
  assert.deepEqual(first.checkout, { branch: BRANCH, from: 'develop' });
});

// release-workflow T22: Claude Code killed the shell of a qa run of DEMO-28 when memory ran low. Nothing was on record,
// so /ao-qa stopped at "In QA, not Ready for QA".
test('a run killed with its shell is on record as unfinished, and the next command goes on in the session of its log', async () => {
  const { world, gather } = specWorld();
  const killed = harness(world, SPEC_EFFECTS, { throws: true });
  await assert.rejects(killed.run({ gather }), /claude could not start/);
  const [open] = world.run.runs;
  assert.deepEqual({ n: open.n, role: open.role, purpose: open.purpose, session: open.session, outcome: open.outcome, costUsd: open.costUsd, log: open.log }, { n: 1, role: 'ba', purpose: 'spec-write', session: null, outcome: 'unfinished', costUsd: null, log: '1-ba.jsonl' });
  assert.ok(open.startedAt);

  world.run = withLoggedSession(world.run, () => runLines({ session: 's-killed', outcome: 'cut' }));
  const again = harness(world, SPEC_EFFECTS, { outcomes: ['limit'] });
  await again.run({ gather });
  assert.deepEqual(again.calls[0], { role: 'ba', purpose: 'spec-write', resume: 's-killed', prompt: resumePrompt('DEMO-20'), log: '2-ba.jsonl' });
});

test('a resumed run on record from its start keeps what its session cost so far, so the next one counts only what it adds', async () => {
  const { world, gather } = specWorld();
  await harness(world, SPEC_EFFECTS, { outcomes: ['limit'] }).run({ gather });
  const { session, cumulative } = world.run.runs[0];
  await assert.rejects(harness(world, SPEC_EFFECTS, { throws: true }).run({ gather }), /claude could not start/);
  const open = world.run.runs[1];
  assert.deepEqual([open.session, open.resumed, open.cumulative], [session, true, cumulative]);
});

test('a fix run keeps in state.json the head it started from and which note it was for', async () => {
  const { world, gather } = specWorld();
  const h = harness(world, {});
  let decided = 0;
  const fix = { role: 'fe-dev', key: 'DEMO-20', effort: 'high', purpose: 'fix', prompt: 'Fix PR #15.', head: 'd1d2d3d', note: '0123456789ab' };
  const decide = () => (decided++ === 0 ? { go: true, runs: [fix], lines: [] } : { go: false, reason: 'nothing left', next: '/ao-status DEMO-20', lines: [] });
  await h.run({ gather, decide });
  const [run] = h.states[0].runs;
  assert.deepEqual({ purpose: run.purpose, head: run.head, note: run.note }, { purpose: 'fix', head: 'd1d2d3d', note: '0123456789ab' });
});

// private-car-v1, plan of PCAR-52: whether the run of ba that creates the items made any, once it stops on max-turns,
// is the count of items and links of the Epic against the one it started from.
test('a run that creates the items keeps in state.json the count of items and links it started from', async () => {
  const { world, gather } = specWorld();
  const h = harness(world, {});
  let decided = 0;
  const items = { role: 'ba', key: 'DEMO-20', effort: 'high', purpose: 'plan-items', prompt: 'Create the items.', before: { items: 3, links: 1 } };
  const decide = () => (decided++ === 0 ? { go: true, runs: [items], lines: [] } : { go: false, reason: 'nothing left', next: '/ao-status DEMO-20', lines: [] });
  await h.run({ gather, decide });
  assert.deepEqual(h.states[0].runs[0].before, { items: 3, links: 1 });
});

// Pilot 1, review cost (option 2): the review agents start from a pack the runner writes, not from many fetches.
test('a full review run starts from the context pack the runner asks for; a build run and a review of the new part do not', async () => {
  const one = (run) => { let decided = 0; return () => (decided++ === 0 ? { go: true, runs: [run], lines: [] } : { go: false, reason: 'nothing left', next: '-', lines: [] }); };
  const review = { role: 'reviewer', key: 'DEMO-20', effort: 'xhigh', purpose: 'review', prompt: 'Review PR #15.' };
  const packed = [];
  const pack = async (run, facts) => (packed.push([run.purpose, Boolean(facts)]), '.ai/reviews/15-context.md');
  const first = specWorld();
  const h = harness(first.world, {});
  await h.run({ gather: first.gather, decide: one(review), pack });
  assert.deepEqual(packed, [['review', true]]);
  assert.equal(h.calls[0].prompt, `Review PR #15.\n\n${packNote('.ai/reviews/15-context.md')}`);
  assert.match(packNote('.ai/reviews/15-context.md'), /^The orchestrator wrote a context pack for this review: \.ai\/reviews\/15-context\.md\. .*list in your report what you read beyond it and why\.$/);
  const second = specWorld();
  const built = harness(second.world, {});
  await built.run({ gather: second.gather, decide: one({ ...review, role: 'fe-dev', purpose: 'build', prompt: 'Build DEMO-23.' }), pack });
  assert.equal(built.calls[0].prompt, 'Build DEMO-23.');
  assert.equal(packed.length, 1, 'no pack for a build');
  // The pack holds the diff of the whole PR, and a review of the new part reads the diff since its last report.
  const delta = specWorld();
  const newPart = harness(delta.world, {});
  await newPart.run({ gather: delta.gather, decide: one({ ...review, role: 'security', effort: 'high', purpose: 'review-delta', prompt: 'Review the new part of PR #15.' }), pack });
  assert.equal(newPart.calls[0].prompt, 'Review the new part of PR #15.');
  assert.equal(packed.length, 1, 'no pack for a review of the new part');
  const third = specWorld();
  const none = harness(third.world, {});
  await none.run({ gather: third.gather, decide: one(review), pack: async () => null });
  assert.equal(none.calls[0].prompt, 'Review PR #15.', 'without a pack the prompt is the plain one');
});

// Pilot 1, T10: a review starts on the base branch of the PR, so the instructions of its agent come from the approved
// branch and a PR cannot change them; the code of the PR is in a worktree the runner adds before the run and removes after.
test('a review run gets the worktree of its PR before it starts and loses it when it ends, also when the agent fails', async () => {
  const one = (run) => { let decided = 0; return () => (decided++ === 0 ? { go: true, runs: [run], lines: [] } : { go: false, reason: 'nothing left', next: '-', lines: [] }); };
  const review = { role: 'reviewer', key: 'DEMO-20', effort: 'xhigh', purpose: 'review', prompt: 'Review PR #15.', worktree: { name: 'pr-15', sha: 'abc1234def5678' } };
  const events = [];
  const worktree = { add: async (spec) => (events.push(['add', spec.name]), { ok: true, path: '.ai/reviews/pr-15' }), remove: async (spec) => (events.push(['remove', spec.name]), { ok: true }) };
  const first = specWorld();
  const h = harness(first.world, {});
  await h.run({ gather: first.gather, decide: one(review), worktree, pack: async () => '.ai/reviews/15-context.md' });
  assert.deepEqual(events, [['add', 'pr-15'], ['remove', 'pr-15']]);
  assert.equal(h.calls[0].prompt, ['Review PR #15.', packNote('.ai/reviews/15-context.md'), worktreeNote('.ai/reviews/pr-15', 'abc1234def5678')].join('\n\n'));
  const tree = 'C:/Temp/ao-reviews/shop-pr-15';
  assert.match(worktreeNote(tree, 'abc1234def5678'), /^The code of the PR at its head abc1234 is in the folder C:\/Temp\/ao-reviews\/shop-pr-15, a worktree outside the project\. /);
  assert.match(worktreeNote(tree, 'abc1234def5678'), /the folder has no node_modules, and CI ran the tests of the head/);
  // Second review of ao-sample PR #13: in the temp folder, not under the project, whose instruction files load.
  assert.equal(reviewTreePath('D:/work/shop', 'pr-15', 'C:/Temp'), join('C:/Temp', 'ao-reviews', 'shop-pr-15'));
  assert.equal(reviewTreePath('D:/work/shop/', 'pr-15', 'C:/Temp'), join('C:/Temp', 'ao-reviews', 'shop-pr-15'), 'a trailing slash');
  const project = resolve('D:/work/shop');
  const outside = relative(project, reviewTreePath(project, 'pr-15', tmpdir()));
  assert.ok(outside.startsWith('..') || isAbsolute(outside), 'never under the project, on its drive or another');
  assert.ok(worktreeNote('.ai/reviews/pr-15', 'abc1234def5678').includes('instruction files (CLAUDE.md, CLAUDE.local.md, AGENTS.md, .claude/) were removed from the worktree'));
  // The agent cannot start: the worktree goes all the same.
  events.length = 0;
  const failing = specWorld();
  const f = harness(failing.world, {}, { throws: true });
  await assert.rejects(f.run({ gather: failing.gather, decide: one(review), worktree }), /could not start/);
  assert.deepEqual(events, [['add', 'pr-15'], ['remove', 'pr-15']]);
  // No worktree, no run: the reason is the human's to read.
  const refused = specWorld();
  const r = harness(refused.world, {});
  const { decision } = await r.run({ gather: refused.gather, decide: one(review), worktree: { add: async () => ({ ok: false, reason: 'git could not add the worktree of PR #15: no such commit' }), remove: async () => assert.fail('nothing to remove') } });
  assert.equal(r.calls.length, 0);
  assert.equal(decision.go, false);
  assert.equal(decision.reason, 'git could not add the worktree of PR #15: no such commit');
  // A run without a worktree (a build) is left alone, and so is a runner without the effect.
  const plain = specWorld();
  const p = harness(plain.world, {});
  await p.run({ gather: plain.gather, decide: one({ ...review, worktree: undefined, prompt: 'Build DEMO-23.', purpose: 'build', role: 'fe-dev' }), worktree });
  assert.equal(p.calls[0].prompt, 'Build DEMO-23.');
  const without = specWorld();
  const w = harness(without.world, {});
  await w.run({ gather: without.gather, decide: one(review) });
  assert.equal(w.calls[0].prompt, 'Review PR #15.');
});

// Pilot 1, T10: an agent that stays alive after its result (a dev server it left running) is stopped by ao-step; the
// run keeps its answer, and state.json and the report of the command say what happened.
test('a run whose agent was stopped after its result is recorded as that; one that exited by itself is not', async () => {
  const one = (run) => { let decided = 0; return () => (decided++ === 0 ? { go: true, runs: [run], lines: [] } : { go: false, reason: 'nothing left', next: '-', lines: [] }); };
  const build = { role: 'fe-dev', key: 'DEMO-20', effort: 'high', purpose: 'build', prompt: 'Build DEMO-20.' };
  const said = [];
  const held = specWorld();
  const a = harness(held.world, {}, { stopped: true });
  await a.run({ gather: held.gather, decide: one(build), log: (line) => said.push(line) });
  assert.equal(a.states.at(-1).runs[0].stoppedAfterResult, true);
  assert.equal(a.states.at(-1).runs[0].outcome, 'done', 'its answer counts');
  assert.ok(said.some((line) => line === 'fe-dev stayed alive after its result and was stopped with what it left running'), said.join(' | '));
  const free = specWorld();
  const b = harness(free.world, {});
  await b.run({ gather: free.gather, decide: one(build) });
  assert.equal('stoppedAfterResult' in b.states.at(-1).runs[0], false);
});

test('an open question stops the runs; --answers resumes the session that asked, once', async () => {
  const { world, gather } = specWorld();
  const h = harness(world, { ...SPEC_EFFECTS, 'spec-write': (w) => (w.spec = ASKING) });
  const asked = await h.run({ gather });
  assert.deepEqual(h.calls.map(({ role }) => role), ['ba']);
  assert.deepEqual(asked.decision.questions, ['Q1: có cần nút xóa tất cả không?']);
  assert.match(h.last['DEMO-20'], /## Questions\n\n- Q1: có cần nút xóa tất cả không\?/);

  const answered = harness(world, { ...SPEC_EFFECTS, 'spec-write': (w) => (w.spec = SPEC) });
  await answered.run({ gather, options: { answers: 'Q1: không cần.' } });
  assert.deepEqual(answered.calls[0], { role: 'ba', purpose: 'spec-write', resume: 's-ba-1', prompt: answersPrompt('DEMO-20', 'Q1: không cần.'), log: '2-ba.jsonl' });
  assert.deepEqual(answered.calls.slice(1).map(({ role, resume }) => `${role} ${resume ?? 'new'}`), ['ux new', 'sa new', 'ba new'], 'the answers go to the first run only');
});

test('the usage limit and a run without a result stop the runner; the next command goes on in the same session', async () => {
  const { world, gather } = specWorld();
  const h = harness(world, SPEC_EFFECTS, { outcomes: ['success', 'limit'] });
  const stopped = await h.run({ gather });
  assert.deepEqual(h.calls.map(({ role }) => role), ['ba', 'ux']);
  assert.match(stopped.decision.reason, /^ux hit the usage limit: You've hit your 5-hour limit · resets 1:40am\. Run the same command again after it resets/);
  assert.equal(stopped.decision.next, '/ao-spec DEMO-20');
  // The dispatcher opens no new command after it (C2 spec 5.4).
  assert.equal(stopped.decision.waits, 'usage');

  const again = harness(world, SPEC_EFFECTS);
  await again.run({ gather });
  assert.deepEqual(again.calls[0], { role: 'ux', purpose: 'design', resume: 's-ux-2', prompt: resumePrompt('DEMO-20'), log: '3-ux.jsonl' });

  const cut = specWorld();
  const h2 = harness(cut.world, SPEC_EFFECTS, { outcomes: ['cut'] });
  assert.match((await h2.run({ gather: cut.gather })).decision.reason, /^ba stopped without a result/);
});

// T20 of human-loop: fe-dev hit the usage limit with its work not committed, and the next command could not switch the
// checkout. ao-step puts that work aside when a run stops, and the run that goes on in its session gets it back first,
// after its checkout and before its agent (live-run-fixes spec 2.1).
const STASH = 'f'.repeat(40);
const wipEffect = (events, { saved = { stash: STASH, branch: BRANCH }, restored = { ok: true, notes: [`The work the stopped run left uncommitted, put aside in stash ffffffff, is back on ${BRANCH}.`] } } = {}) => ({
  save: async (run) => (events.push(['save', run.n, run.role, run.outcome]), saved),
  restore: async (wip, run) => (events.push(['restore', wip.stash.slice(0, 8)]), events.push(['restore run', run.role, run.key]), restored),
});

test('a run the usage limit stops has its uncommitted work put aside; the run that goes on in its session gets it back first', async () => {
  const { world, gather } = specWorld();
  const events = [];
  const h = harness(world, SPEC_EFFECTS, { outcomes: ['success', 'limit'] });
  const stopped = await h.run({ gather, wip: wipEffect(events) });
  assert.deepEqual(events, [['save', 2, 'ux', 'usage-limit']], 'only the run that stopped, not the one that ended well');
  assert.deepEqual(world.run.runs.at(-1).wip, { stash: STASH, branch: BRANCH });
  assert.match(stopped.decision.reason, /the run goes on in its session\. Its work not committed is in stash ffffffff, and comes back when the run goes on$/);

  const again = harness(world, SPEC_EFFECTS);
  await again.run({ gather, wip: wipEffect(events) });
  assert.deepEqual(events.slice(-2), [['restore', 'ffffffff'], ['restore run', 'ux', 'DEMO-20']], 'restore gets the run, so ao-step knows its lane');
  assert.equal(again.calls[0].prompt, [resumePrompt('DEMO-20'), wipNote].join('\n\n'));
  const resumed = world.run.runs.find(({ n }) => n === 3);
  assert.equal(resumed.wip, undefined);
  assert.deepEqual(resumed.notes, [`The work the stopped run left uncommitted, put aside in stash ffffffff, is back on ${BRANCH}.`]);
  assert.match(wipNote, /has put it back in the checkout: run git status and read the diff before you go on/);
});

// Review of ao-sample PR #30: the work came back and its stash was dropped, but the run did not start, as when its
// worktree could not be added. The record still named the stash, so the next command refused the changed checkout.
test('work that came back is off the record at once, even when the run cannot start after it', async () => {
  const { world, gather } = specWorld();
  const events = [];
  await harness(world, SPEC_EFFECTS, { outcomes: ['success', 'limit'] }).run({ gather, wip: wipEffect(events) });
  const withTree = (command, facts, opts) => {
    const decision = decideStep(command, facts, opts);
    return decision.go ? { ...decision, runs: decision.runs.map((run) => ({ ...run, worktree: { name: 'pr-15', sha: 'abc1234def5678' } })) } : decision;
  };
  const failing = { add: async () => ({ ok: false, reason: 'git could not add the worktree of PR #15' }), remove: async () => assert.fail('nothing to remove') };
  const again = harness(world, SPEC_EFFECTS);
  const { decision } = await again.run({ gather, decide: withTree, worktree: failing, wip: wipEffect(events) });
  assert.equal(decision.reason, 'git could not add the worktree of PR #15');
  assert.equal(again.calls.length, 0);
  assert.equal(world.run.runs.find(({ n }) => n === 2).wip, undefined, 'the dropped stash is not named');

  const third = harness(world, SPEC_EFFECTS);
  await third.run({ gather, wip: wipEffect(events) });
  assert.deepEqual(events.filter(([what]) => what === 'restore'), [['restore', 'ffffffff']], 'restored once');
  assert.equal(third.calls[0].resume, 's-ux-2');
});

test('work that cannot come back stops the command before its agent; work that cannot be put aside is said, and nothing is on record', async () => {
  const { world, gather } = specWorld();
  const events = [];
  await harness(world, SPEC_EFFECTS, { outcomes: ['success', 'limit'] }).run({ gather, wip: wipEffect(events) });
  const refused = { ok: false, reason: `the work the run left is in stash ${STASH}, made on ${BRANCH} at aaaaaaaa, but ${BRANCH} is at bbbbbbbb now: apply it yourself with git stash apply ${STASH}, then drop it, and settle what conflicts` };
  const again = harness(world, SPEC_EFFECTS);
  const { decision } = await again.run({ gather, wip: wipEffect(events, { restored: refused }) });
  assert.equal(again.calls.length, 0);
  assert.equal(decision.reason, refused.reason);

  const other = specWorld();
  const failing = await harness(other.world, SPEC_EFFECTS, { outcomes: ['limit'] }).run({ gather: other.gather, wip: wipEffect([], { saved: { error: 'git stash push failed: Permission denied' } }) });
  assert.equal(other.world.run.runs.at(-1).wip, undefined);
  assert.match(failing.decision.reason, /Its work not committed could not be put aside \(git stash push failed: Permission denied\): put it aside yourself with git stash push --include-untracked before the next command$/);

  const clean = specWorld();
  const quiet = await harness(clean.world, SPEC_EFFECTS, { outcomes: ['cut'] }).run({ gather: clean.gather, wip: wipEffect([], { saved: null }) });
  assert.match(quiet.decision.reason, /^ba stopped without a result: run the same command again; the run goes on in its session$/);
});

test('an agent that fails twice in a row stops the command; a flag raised by an agent stops it too', async () => {
  const { world, gather } = specWorld({ spec: SPEC, design: DESIGN });
  const h = harness(world, SPEC_EFFECTS, { outcomes: ['error', 'error'] });
  const failed = await h.run({ gather });
  assert.deepEqual(h.calls.map(({ role }) => role), ['sa', 'sa']);
  assert.match(failed.decision.reason, /^sa failed 2 times in a row on DEMO-20/);

  const flagging = specWorld();
  const h2 = harness(flagging.world, { 'spec-write': (w) => (w.flagged = true) });
  const flagged = await h2.run({ gather: flagging.gather });
  assert.match(flagged.decision.reason, /flagged Needs you/);
  assert.equal(h2.calls.length, 1);
});

test('two requests to one role are two runs; a request its run leaves open stops the runner (human-loop spec 3.3)', async () => {
  const docsPr = { number: 14, state: 'open', merged: false };
  const asked = (at, from) => ({ from, to: 'ba', text: 'S2 cần nút hoàn tác không?', at });
  const both = specWorld({ spec: NFR, design: DESIGN, pr: docsPr, requests: [asked(1, 'ux'), asked(2, 'sa')] });
  const h = harness(both.world, { request: (w) => w.requests.shift() });
  const { decision } = await h.run({ gather: both.gather });
  assert.deepEqual(h.calls.map(({ role, purpose }) => `${role} ${purpose}`), ['ba request', 'ba request']);
  assert.match(decision.reason, /waits for you at gate ① spec-approval/);
  assert.deepEqual(both.world.run.runs.map(({ request }) => request), [1, 2]);

  const stuck = specWorld({ spec: NFR, design: DESIGN, pr: docsPr, requests: [asked(1, 'ux')] });
  const h2 = harness(stuck.world, {});
  const left = await h2.run({ gather: stuck.gather });
  assert.equal(h2.calls.length, 1);
  assert.match(left.decision.reason, /^ba ran request on DEMO-20 and it still has to run/);
});

test('an action with continue goes on to the runs decided after it; an action without it still ends the command (human-loop spec 4.6)', async () => {
  const review = { role: 'reviewer', key: 'DEMO-21', effort: 'high', purpose: 'review', prompt: 'Review PR #15.' };
  const decide = (_command, w) => {
    if (!w.ready) return { go: true, runs: [{ action: 'pr-ready', key: 'DEMO-21', number: 15, continue: true }, review], lines: [] };
    if (!w.reviewed) return { go: true, runs: [review], lines: [] };
    return { go: false, reason: 'both reports are on the head', next: 'gate ③', lines: [] };
  };
  const world = { ready: false, reviewed: false, run: null };
  const h = harness(world, { review: (w) => (w.reviewed = true) });
  const acted = [];
  const { decision, made } = await h.run({ gather: async () => world, decide, act: async (step) => (acted.push(step.action), (world.ready = true), ['Marked PR #15 ready.']) });
  assert.deepEqual(acted, ['pr-ready']);
  assert.deepEqual(h.calls.map(({ role, purpose }) => `${role} ${purpose}`), ['reviewer review']);
  assert.deepEqual(made.map(({ action, role }) => action ?? role), ['pr-ready', 'reviewer']);
  assert.equal(decision.reason, 'both reports are on the head');

  // GitHub does not show the change: the command stops instead of marking the PR again and again.
  const stuck = { ready: false, reviewed: false, run: null };
  const h2 = harness(stuck, {});
  const left = await h2.run({ gather: async () => stuck, decide, act: async () => ['Marked PR #15 ready.'] });
  assert.equal(h2.calls.length, 0);
  assert.match(left.decision.reason ?? '', /^pr-ready ran on DEMO-21, but the facts still ask for it after 1 minutes/);

  // An action without continue, such as the reports of a kit copy, is the one step of its command.
  const once = { ready: false, reviewed: false, run: null };
  const only = (_command, w) => (w.ready ? { go: true, runs: [review], lines: [] } : { go: true, runs: [{ action: 'kit-copy-reports', key: 'DEMO-21' }], lines: [] });
  const h3 = harness(once, {});
  await h3.run({ gather: async () => once, decide: only, act: async () => ((once.ready = true), []) });
  assert.equal(h3.calls.length, 0);
});

test('a run that ends well but leaves nothing for the facts is not made again in a loop', async () => {
  const { world, gather } = specWorld();
  const h = harness(world, {});
  const { decision } = await h.run({ gather });
  assert.equal(h.calls.length, 1);
  assert.match(decision.reason, /^ba ran spec-write on DEMO-20 and it still has to run/);
});

test('CI that does not finish in time stops the runner; so does the most runs per command', async () => {
  const { world, gather } = specWorld({ spec: NFR, design: DESIGN });
  const h = harness(world, { 'docs-pr': (w) => ((w.pr = { number: 14, state: 'open', merged: false }), (w.ciPendingFor = 99)) });
  const late = await h.run({ gather });
  assert.match(late.decision.reason, /^CI is still running after 2 minutes/);
  const many = specWorld();
  const h2 = harness(many.world, SPEC_EFFECTS);
  assert.match((await h2.run({ gather: many.gather, limits: { maxRuns: 2 } })).decision.reason, /^2 runs in one command/);
});

test('a PR whose CI has not started stops the runner after the start limit, not the whole CI wait (SMP-2)', async () => {
  const { world, gather } = specWorld({ spec: NFR, design: DESIGN });
  const h = harness(world, { 'docs-pr': (w) => ((w.pr = { number: 14, state: 'open', merged: false }), (w.ciPendingFor = 999), (w.ciStarted = false)) });
  const idle = await h.run({ gather, limits: { ciWaitMs: 30 * 60000, ciStartMs: 5 * 60000 } });
  assert.match(idle.decision.reason, /^no CI run started on PR #14 after 5 minutes/);
  assert.ok(world.ciPendingFor > 999 - 30, 'it stopped long before the 30 minutes of the CI wait');
  assert.ok(world.ciPendingFor <= 999 - 10, 'it waited the 5 minutes, 10 polls of 30 s, before it stopped');
});

// Phiên 33 of shop, PR #57 of SHOP-31: the PR conflicted with develop, so GitHub ran no workflow of pull_request on it,
// and ao-step waited 5 minutes, then said GitHub Actions did not start and to open the Actions tab.
test('a PR that conflicts with its base stops the runner at once, and says to merge the base into the branch', async () => {
  const { world, gather } = specWorld({ spec: NFR, design: DESIGN });
  const h = harness(world, { 'docs-pr': (w) => ((w.pr = { number: 14, state: 'open', merged: false, base: 'develop', conflicts: true }), (w.ciPendingFor = 999), (w.ciStarted = false)) });
  const stopped = await h.run({ gather, limits: { ciWaitMs: 30 * 60000, ciStartMs: 5 * 60000 } });
  assert.match(stopped.decision.reason, /^PR #14 conflicts with develop, and GitHub runs no CI on a PR it cannot merge: merge origin\/develop into its branch, resolve the conflict, push, then run the command again/);
  assert.equal(stopped.decision.waits, 'fix');
  assert.ok(world.ciPendingFor >= 999 - 2, 'it did not wait the 5 minutes');
});

// The limits a command gives are merged with LIMITS one by one, so a limit it leaves out keeps its default (T7b).
test('a limit the command leaves out keeps its default: CI that never starts stops the runner after the 5 minutes of LIMITS', async () => {
  const { world, gather } = specWorld({ spec: NFR, design: DESIGN });
  const h = harness(world, { 'docs-pr': (w) => ((w.pr = { number: 14, state: 'open', merged: false }), (w.ciPendingFor = 999), (w.ciStarted = false)) });
  const idle = await h.run({ gather, limits: { ciWaitMs: 30 * 60000 } });
  assert.match(idle.decision.reason, /^no CI run started on PR #14 after 5 minutes/);
  assert.ok(world.ciPendingFor > 999 - 30, 'it stopped long before the 30 minutes of the CI wait');
});

// The start limit is no longer than the whole CI wait, so the reason names the minutes the runner waited (T7b).
test('a CI wait shorter than the start limit: the runner stops when the CI wait ends and says how long it waited', async () => {
  const { world, gather } = specWorld({ spec: NFR, design: DESIGN });
  const h = harness(world, { 'docs-pr': (w) => ((w.pr = { number: 14, state: 'open', merged: false }), (w.ciPendingFor = 999), (w.ciStarted = false)) });
  const idle = await h.run({ gather, limits: { ciWaitMs: 2 * 60000, ciStartMs: 5 * 60000 } });
  assert.match(idle.decision.reason, /^no CI run started on PR #14 after 2 minutes/);
});

test('CI that starts a few polls after the PR opens does not stop the runner: it waits and goes on to gate ① (review of SMP-3)', async () => {
  const { world, gather } = specWorld({ spec: NFR, design: DESIGN });
  let polls = 0;
  const late = async () => {
    polls += 1;
    if (polls > 3) world.ciStarted = true;
    return gather();
  };
  const h = harness(world, { 'docs-pr': (w) => ((w.pr = { number: 14, state: 'open', merged: false }), (w.ciPendingFor = 6), (w.ciStarted = false)) });
  const { decision } = await h.run({ gather: late, limits: { ciWaitMs: 30 * 60000, ciStartMs: 5 * 60000 } });
  assert.match(decision.reason, /docs PR #14 of DEMO-20 is open: stage spec is done/);
});

test('an answer longer than state.json keeps says there where it was cut and where the whole of it is; last.md has all of it (SMP-2)', async () => {
  const { world, gather } = specWorld({ spec: NFR, design: DESIGN });
  const answer = `${'x'.repeat(2500)} would redirect to /notes.`;
  const h = harness(world, { 'docs-pr': (w) => (w.pr = { number: 14, state: 'open', merged: false }) }, { texts: [answer] });
  const { made } = await h.run({ gather });
  const [record] = world.run.runs;
  assert.match(record.text, /^x{2000} … \[cut at 2000 characters; the whole answer is in 1-ba\.jsonl\]$/);
  assert.ok(h.last['DEMO-20'].includes(`## 1. ba: its answer\n\n${answer}\n`), 'last.md holds the answer up to its last word');
  assert.doesNotMatch(h.last['DEMO-20'], /cut at 2000 characters/);
  assert.equal(made[0].text, answer);
});

test('the second /ao-plan asks for jira-sync and waits for the docs PR to be merged; no agent runs', async () => {
  let syncs = 0;
  const epic = () => ({
    command: 'plan',
    item: { key: 'DEMO-20', type: 'Epic', workType: 'epic', state: 'in-progress', status: 'In Progress', summary: 'Xóa', flagged: false, children: [{ key: 'DEMO-21', state: syncs > 0 ? 'ready' : 'new' }], requests: [], subtasks: [] },
    docs: { branch: BRANCH, exists: true, pr: { number: 14, state: syncs > 0 ? 'closed' : 'open', merged: syncs > 0, ci: { green: true, failed: false, pending: false } }, spec: NFR, plan: '# Plan' },
    pr: null,
    run: null,
  });
  const store = { readState: () => null, writeState: () => assert.fail('no run'), writeLast: () => {} };
  const { decision, made, facts } = await runGo({ command: 'plan', arg: 'DEMO-20', options, gather: async () => epic(), agent: () => assert.fail('no agent'), git: async () => ({ ok: true }), dispatch: async () => (syncs += 1), store, sleep: async () => {}, now: () => 0 });
  assert.deepEqual(made, [{ action: 'jira-sync', key: 'DEMO-20' }]);
  assert.deepEqual([decision.go, decision.next], [false, '/ao-build DEMO-21']);
  assert.equal(facts.docs.pr.state, 'closed', 'the facts the last decision was made on, for ao-step to put the checkout back');
});

// Phiên 33 of shop: a Task added to an Epic after its plan was approved stayed New. /ao-build asks jira-sync to refine
// it first, and goes on to the build once it is Ready, in the same command.
test('jira-sync with continue is a first step: the command goes on with what is decided after it', async () => {
  const world = { run: null };
  const h = harness(world, {});
  let gathers = 0;
  const gather = async () => ({ n: ++gathers });
  const decide = (command, facts) => {
    if (facts.n === 1) return { go: true, lines: [], runs: [{ action: 'jira-sync', key: 'DEMO-31', continue: true }] };
    if (h.calls.length === 0) return { go: true, lines: [], runs: [{ role: 'be-dev', key: 'DEMO-31', effort: 'high', purpose: 'build', prompt: 'Build DEMO-31.' }] };
    return { go: false, reason: 'DEMO-31 is built', next: '/ao-status DEMO-31', lines: [] };
  };
  const { decision, made } = await h.run({ command: 'build', gather, decide });
  assert.deepEqual(made.map((m) => m.action ?? `${m.role} ${m.purpose}`), ['jira-sync', 'be-dev build']);
  assert.equal(decision.reason, 'DEMO-31 is built');
});

test('last.md: a row per run with its measurements, the cost so far, why it stopped and what comes next', () => {
  const made = [{ n: 1, role: 'ba', key: 'DEMO-20', purpose: 'spec-write', effort: 'xhigh', outcome: 'done', turns: 19, durationMs: 443742, costUsd: 1.824105, text: 'I wrote the SPEC.' }];
  const text = lastReport({ command: 'spec', key: 'DEMO-20', made, decision: { go: false, reason: 'ba left 1 open question in docs/specs/DEMO-20/spec.md', next: 'Answer them in the chat', questions: ['Q1: ?'] }, state: { runs: [...made, { costUsd: 0.5 }] } });
  assert.match(text, /^# spec DEMO-20\n/);
  assert.match(text, /\| 1 \| ba \| DEMO-20 \| spec-write \| xhigh \| done \| 19 turns, 7\.4 min \| 1\.82 USD \|/);
  assert.match(text, /Cost of every run on DEMO-20 so far: 2\.32 USD\./);
  assert.match(text, /## 1\. ba: its answer\n\nI wrote the SPEC\./);
  assert.match(text, /## Stopped\n\nba left 1 open question in docs\/specs\/DEMO-20\/spec\.md\./);
  assert.match(text, /## Questions\n\n- Q1: \?\n\nNext: Answer them in the chat\n$/);
});

test('the printout: the facts, then GO and the runs, or STOP with the reason and the next command', () => {
  const go = formatDecision({ go: true, lines: ['DEMO-21 Story "Xóa": Ready'], runs: [{ role: 'be-dev', key: 'DEMO-22', purpose: 'build', effort: 'high' }, { role: 'fe-dev', key: 'DEMO-23', purpose: 'build', effort: 'xhigh', when: 'BE is done' }] });
  assert.equal(go, 'DEMO-21 Story "Xóa": Ready\nGO\n1. be-dev DEMO-22, build, effort high\n2. fe-dev DEMO-23, build, effort xhigh (when BE is done)');
  assert.equal(formatDecision({ go: true, lines: [], runs: [{ action: 'deploy-request', key: 'rollback-development' }] }), 'GO\n1. deploy-request for rollback-development, a script: no agent runs');
  assert.equal(formatDecision({ go: false, reason: 'DEMO-21 is New, not Ready', next: '/ao-status DEMO-21', lines:[] }), 'STOP: DEMO-21 is New, not Ready\nNext: /ao-status DEMO-21');
  assert.equal(formatDecision({ go: true, lines: [], runs: [{ action: 'jira-sync', key: 'DEMO-20', then: { mergeGate: 14 } }] }), 'GO\n1. jira-sync for DEMO-20, with your gh login; then merge-gate merges the docs PR #14');
});

test('the command of a run: ao-agent.mjs, stream-json, the effort as flag and variable, the five-minute cache, and never a token', () => {
  const run = { role: 'fe-dev', key: 'DEMO-23', effort: 'xhigh', prompt: 'Build Sub-task DEMO-23.', resume: 's-fe' };
  const { command, args, env } = agentCommand(run, 'D:\\work\\shop\\.ai-orchestrator');
  assert.equal(command, process.execPath);
  assert.deepEqual(args, ['D:/work/shop/.ai-orchestrator/scripts/ao-agent.mjs', 'fe-dev', '-p', 'Build Sub-task DEMO-23.', '--output-format', 'stream-json', '--verbose', '--effort', 'xhigh', '--resume', 's-fe']);
  // A run sends its requests seconds apart, so the five-minute cache is enough and its writes cost 5 USD per million
  // tokens on Opus 5.5 instead of 8 for the one-hour cache that claude -p on a subscription asks for (Pilot 1, PR #4).
  assert.deepEqual(env, { CLAUDE_CODE_EFFORT_LEVEL: 'xhigh', CLAUDE_CODE_PROMPT_CACHE_TTL: '5m' });
  assert.ok(![...args, ...Object.values(env)].some((word) => /gh[sopu]_|ATATT|token/i.test(word)));
});

test('the argument is a key of the space or a PR number; anything else stops before a request is made', () => {
  assert.equal(checkArgument('build', 'DEMO-21', 'DEMO'), null);
  assert.equal(checkArgument('review', '15', 'DEMO'), null);
  assert.equal(checkArgument('status', undefined, 'DEMO'), null);
  assert.match(checkArgument('build', 'SCRUM-1', 'DEMO'), /not in the space DEMO/);
  assert.match(checkArgument('fix', '15; rm -rf .', 'DEMO'), /takes a PR number/);
  assert.match(checkArgument('spec', 'DEMO-20 && echo', 'DEMO'), /takes a Jira key/);
  assert.match(checkArgument('deploy', 'DEMO-1', 'DEMO'), /unknown command deploy/);
  // release-workflow T14: /ao-release alone, or with the release and the cut point it printed.
  assert.equal(checkArgument('release', undefined, 'DEMO'), null);
  assert.equal(checkArgument('release', 'v0.1.0', 'DEMO', '22327a5'), null);
  assert.match(checkArgument('release', 'v0.1.0', 'DEMO'), /\/ao-release takes nothing, or a release such as v0\.1\.0 and the cut point it printed/);
  assert.match(checkArgument('release', '0.1.0', 'DEMO', '22327a5'), /takes nothing, or a release/);
  assert.match(checkArgument('release', 'v0.1.0', 'DEMO', '--force'), /takes nothing, or a release/);
  assert.match(checkArgument('build', 'DEMO-21', 'DEMO', 'extra'), /takes one argument/);
  // release-workflow T16: /ao-rollback takes an environment, and maybe a commit.
  assert.equal(checkArgument('rollback', 'production', 'DEMO'), null);
  assert.equal(checkArgument('rollback', 'development', 'DEMO', 'abc1234'), null);
  for (const [arg, extra] of [[undefined, undefined], ['qa', undefined], ['production', 'main'], ['production', '--force']]) {
    assert.match(checkArgument('rollback', arg, 'DEMO', extra), /\/ao-rollback takes an environment/);
  }
  // release-workflow T15: /ao-ship takes the release.
  assert.equal(checkArgument('ship', 'v0.1.0', 'DEMO'), null);
  for (const [arg, extra] of [[undefined, undefined], ['0.1.0', undefined], ['v0.1.0', '22327a5'], ['v0.1.0;rm', undefined]]) {
    assert.match(checkArgument('ship', arg, 'DEMO', extra), /\/ao-ship takes a release such as v0\.1\.0/);
  }
});

// Medium of security on the second review of ao-sample PR #13: ao-step, the kit and the agents' instructions come from
// the checkout, which after /ao-build was the branch of the PR, so the first review of a PR ran that PR's code.
test('/ao-review and /ao-fix start only on a protected branch; a command that ends with an open PR goes back to its base', () => {
  const branches = ['develop', 'main', 'release/*'];
  assert.equal(checkoutStop('review', 'develop', branches), null);
  assert.equal(checkoutStop('fix', 'release/v1.2.0', branches), null);
  assert.equal(checkoutStop('build', 'feature/DEMO-21-remove-line', branches), null, 'a build goes on on its branch');
  // A shell killed during a run leaves the checkout there, maybe with work not committed, which ao-step does not put
  // aside itself: it cannot tell that work is the agent's (live-run-fixes spec 2.1).
  assert.equal(checkoutStop('review', 'feature/DEMO-21-remove-line', branches), 'the checkout is on feature/DEMO-21-remove-line, not a protected branch (develop, main, release/*): ao-step, the kit and the instructions of the agents would come from it. Switch it to the base of the PR (git switch develop), then run /ao-review again. If git refuses to switch because a run stopped with its shell and left work not committed, put that work aside first with git stash push --include-untracked -m "<what it is>", and apply it again by its SHA once the run goes on');
  assert.match(checkoutStop('fix', '', branches), /^the checkout is on a detached HEAD, not a protected branch/);
  const open = { pr: { state: 'open', base: 'develop' } };
  for (const command of ['build', 'review', 'fix']) assert.equal(homeBranch(command, open, branches), 'develop', command);
  assert.equal(homeBranch('fix', { pr: { state: 'open', base: 'release/v1.2.0' } }, branches), 'release/v1.2.0');
  assert.equal(homeBranch('build', { pr: null }, branches), null, 'a build without its PR stays on its branch, where the next run goes on');
  assert.equal(homeBranch('fix', { pr: { state: 'closed', base: 'develop' } }, branches), null);
  assert.equal(homeBranch('review', { pr: { state: 'open', base: 'feature/DEMO-20-x' } }, branches), null);
  assert.equal(homeBranch('plan', open, branches), null);
  // A request to ba, ux or sa on an item with an open PR runs on its branch (kit inbox 47): the checkout goes back too.
  assert.equal(homeBranch('request', open, branches), 'develop');
  assert.equal(homeBranch('request', { pr: null }, branches), null, 'a request on an Epic keeps its docs branch');
  assert.equal(homeBranch('build', undefined, branches), null);
});

// Reviews of ao-pilot PR #14 (dev-workflow T15b).
test('--note and --answers read only a file in .ai/runs/ of the project', () => {
  const project = join(tmpdir(), 'ao-step-note');
  assert.equal(runsFile(project, '.ai/runs/DEMO-21/note.md'), join(project, '.ai', 'runs', 'DEMO-21', 'note.md'));
  assert.equal(runsFile(project, join(project, '.ai', 'runs', 'DEMO-21', 'answers.md')), join(project, '.ai', 'runs', 'DEMO-21', 'answers.md'));
  for (const file of ['.ai/runs/../../.env', '../secrets.txt', 'C:/Users/me/.ssh/id_ed25519', '.ai/ledger/DEMO-21.md', '.ai/runs']) {
    assert.throws(() => runsFile(project, file), /only a file in \.ai\/runs\//, file);
  }
});


// release-workflow T13: a qa run.
test('a qa run gets its worktree with the qa note; its follow-up runs before the worktree goes, and its notes reach state.json and last.md', async () => {
  const one = (run) => { let decided = 0; return () => (decided++ === 0 ? { go: true, runs: [run], lines: [] } : { go: false, reason: 'nothing left', next: '-', lines: [] }); };
  const qa = { role: 'qa', key: 'DEMO-20', effort: 'high', purpose: 'qa', prompt: 'QA Story DEMO-20.', worktree: { kind: 'qa', name: 'DEMO-20-qa', sha: 'abc1234def5678', install: true }, env: { E2E_BASE_URL: 'https://pilot-dev.ao.t2g.io.vn' }, qa: { environment: 'development', sha: 'abc1234def5678' } };
  const events = [];
  const worktree = { add: async (spec) => (events.push(['add', spec.name, spec.install]), { ok: true, path: 'C:/Temp/ao-reviews/shop-DEMO-20-qa' }), remove: async (spec) => (events.push(['remove', spec.name]), { ok: true }) };
  // after gets the start of the run: qa attaches only the files written since (live-run-fixes spec 2.5).
  const after = async (run, { tree }) => (events.push(['after', run.purpose, tree.path, run.startedAt]), ['Attached to DEMO-20: cart.png.']);
  const world = specWorld();
  const h = harness(world.world, {});
  await h.run({ gather: world.gather, decide: one(qa), worktree, after });
  const { startedAt } = h.states.at(-1).runs.at(-1);
  assert.match(startedAt, /^\d{4}-\d\d-\d\dT/);
  assert.deepEqual(events, [['add', 'DEMO-20-qa', true], ['after', 'qa', 'C:/Temp/ao-reviews/shop-DEMO-20-qa', startedAt], ['remove', 'DEMO-20-qa']]);
  assert.equal(h.calls[0].prompt, ['QA Story DEMO-20.', qaWorktreeNote('C:/Temp/ao-reviews/shop-DEMO-20-qa', 'abc1234def5678')].join('\n\n'));
  assert.match(qaWorktreeNote('C:/Temp/x', 'abc1234def5678'), /^The code of abc1234, the release the environment runs, is in the folder C:\/Temp\/x, a worktree outside the project, with its packages installed and the \.env files of runs\.copy in project\.yaml in place, so the @local tests start their apps as in a lane: do not write a runner to load them\. /);
  assert.deepEqual(h.states.at(-1).runs.at(-1).notes, ['Attached to DEMO-20: cart.png.']);
  // /ao-ship reads which commit a regression ran on from state.json (release-workflow T15).
  assert.deepEqual(h.states.at(-1).runs.at(-1).qa, { environment: 'development', sha: 'abc1234def5678' });
  assert.match(h.last['DEMO-20'], /## 1\. qa: notes of the orchestrator\n\n- Attached to DEMO-20: cart\.png\./);
});

test('the variables of a run reach ao-agent.mjs through its environment; a password never reaches its arguments', () => {
  const run = { role: 'qa', key: 'DEMO-21', effort: 'high', purpose: 'qa', prompt: 'QA Story DEMO-21.', env: { E2E_BASE_URL: 'https://pilot-dev.ao.t2g.io.vn', E2E_HTTP_USER: 'ao', E2E_HTTP_PASSWORD: 's3cr3t-pass' } };
  const { args, env } = agentCommand(run, 'D:/work/shop/.ai-orchestrator');
  assert.deepEqual(env, { CLAUDE_CODE_EFFORT_LEVEL: 'high', CLAUDE_CODE_PROMPT_CACHE_TTL: '5m', E2E_BASE_URL: 'https://pilot-dev.ao.t2g.io.vn', E2E_HTTP_USER: 'ao', E2E_HTTP_PASSWORD: 's3cr3t-pass' });
  assert.ok(!args.some((arg) => arg.includes('s3cr3t-pass')));
  assert.ok(!('JIRA_CI_TOKEN' in env));
});

test('a script step of a release command runs once through act, no agent; its notes reach last.md (release-workflow T14)', async () => {
  let decided = 0;
  const cut = { action: 'release-cut', key: 'v0.1.0', version: 'v0.1.0', sha: '22327a5b9bfd4d7169b9ca451dbcfc9dc6ddbca7' };
  const decide = () => (decided++ === 0 ? { go: true, runs: [cut], lines: [] } : { go: false, reason: 'release/v0.1.0 is open at 22327a5b', next: '/ao-ship v0.1.0', lines: [] });
  const acted = [];
  const world = specWorld();
  const h = harness(world.world, {});
  const { decision, made } = await h.run({ gather: world.gather, decide, act: async (run) => (acted.push(run.action), ['Created release/v0.1.0 at 22327a5b as tungph7-ao-dev[bot].', 'Fix Version v0.1.0 on DEMO-12, DEMO-21.']) });
  assert.deepEqual(acted, ['release-cut']);
  assert.equal(h.calls.length, 0, 'no agent runs');
  assert.deepEqual(made.map(({ action, key }) => `${action} ${key}`), ['release-cut v0.1.0']);
  assert.equal(decision.reason, 'release/v0.1.0 is open at 22327a5b');
  assert.match(h.last['DEMO-20'], /\| - \| release-cut \| v0\.1\.0 \|/);
  assert.match(h.last['DEMO-20'], /- Created release\/v0\.1\.0 at 22327a5b as tungph7-ao-dev\[bot\]\./);
});

test('last.md after a command that ends on a state, such as /ao-preview --go: Next with the state, no "Stopped" (Pilot 3, T4)', () => {
  const made = [{ action: 'preview-start', key: 'DEMO-21' }];
  const decision = { status: true, lines: ['The preview of DEMO-21 runs on feature/DEMO-21-x: web http://localhost:3000/'], next: '/ao-preview DEMO-21 --stop, when you are done with it' };
  const text = lastReport({ command: 'preview', key: 'DEMO-21', made, decision, state: { runs: [] } });
  assert.match(text, /## Next\n\nThe preview of DEMO-21 runs on feature\/DEMO-21-x: web http:\/\/localhost:3000\/\nNext: \/ao-preview DEMO-21 --stop, when you are done with it\n/);
  assert.doesNotMatch(text, /Stopped|undefined/);
});

// parallel-runs spec 5.1: a qa run stopped because another deploy came during it.
test('a superseded qa run is on record as superseded, attaches nothing, and the runner decides again', async () => {
  const states = {};
  const store = { readState: (k) => states[k] ?? null, writeState: (k, s) => (states[k] = s), writeLast: () => {} };
  const qaRun = (sha) => ({ role: 'qa', key: 'DEMO-21', effort: 'high', purpose: 'qa', prompt: `QA on ${sha}`, qa: { environment: 'development', sha, auth: true } });
  let decisions = 0;
  const decide = () => {
    decisions += 1;
    if (decisions === 1) return { go: true, runs: [qaRun('a'.repeat(40))] };
    if (decisions === 2) return { go: true, runs: [qaRun('c'.repeat(40))] };
    return { go: false, reason: 'DEMO-21 is In QA, not Ready for QA', next: 'Accept', lines: [] };
  };
  const afters = [];
  let calls = 0;
  const agent = async () => {
    calls += 1;
    return calls === 1
      ? { lines: runLines({ outcome: 'cut' }), stopped: false, superseded: 'development ran aaaaaaaa when qa started, and cccccccc came during the run' }
      : { lines: runLines({ session: 's2' }), stopped: false };
  };
  const { decision, made } = await runGo({ command: 'qa', arg: 'DEMO-21', options, gather: async () => ({ command: 'qa', item: { key: 'DEMO-21' }, pr: null, docs: null }), decide, agent, git: async () => ({ ok: true }), dispatch: async () => {}, after: async (run) => (afters.push(run.qa.sha), ['attached']), store, sleep: async () => {}, now: () => 0 });
  assert.deepEqual(made.map(({ outcome }) => outcome), ['superseded', 'done']);
  assert.match(made[0].notes.join(' '), /cccccccc came during the run/);
  assert.deepEqual(afters, ['c'.repeat(40)], 'only the run that ended attaches its evidence');
  assert.equal(decision.go, false);
});

// Review of shop PR #93 (security Medium 1): what ao-step reads after a run, such as the hash of the report of a review
// after merge, stays on the record of that run.
test('the record of a run keeps what the step after it read, such as the hash of its report', async () => {
  const states = {};
  const store = { readState: (k) => states[k] ?? null, writeState: (k, s) => (states[k] = s), writeLast: () => {} };
  let decisions = 0;
  const decide = () => (++decisions === 1 ? { go: true, runs: [{ role: 'reviewer', key: 'DEMO-20', effort: 'high', purpose: 'review-after-merge', prompt: 'Review after merge', head: 'd'.repeat(40), note: 'after-merge:31' }] } : { go: false, reason: 'done', next: '/ao-status DEMO-20', lines: [] });
  const agent = async () => ({ lines: runLines({ session: 's1' }), stopped: false });
  const after = async () => ({ notes: [], record: { report: { name: 'DEMO-20-reviewer-ddddddd.md', sha256: 'f'.repeat(64) } } });
  const { made } = await runGo({ command: 'review', arg: 'DEMO-20', options, gather: async () => ({ command: 'review', item: { key: 'DEMO-20' }, pr: null, docs: null }), decide, agent, git: async () => ({ ok: true }), dispatch: async () => {}, after, store, sleep: async () => {}, now: () => 0 });
  assert.deepEqual(made[0].report, { name: 'DEMO-20-reviewer-ddddddd.md', sha256: 'f'.repeat(64) });
  assert.deepEqual(states['DEMO-20'].runs[0].report, made[0].report);
});

test('the temp folder of the worktrees is its long path: pnpm --filter finds no app under a short 8.3 path (QA SHOP-68)', () => {
  // Pilot 3: os.tmpdir() gave C:/Users/HUUTUN~1/AppData/Local/Temp, and pnpm --filter in the qa worktree found no app.
  const long = 'C:/Users/Huu Tung/AppData/Local/Temp';
  assert.equal(longTmpDir((path) => (path === 'C:/Users/HUUTUN~1/AppData/Local/Temp' ? long : path), 'C:/Users/HUUTUN~1/AppData/Local/Temp'), long);
  assert.equal(longTmpDir(() => { throw new Error('ENOENT'); }, 'C:/Temp'), 'C:/Temp', 'the path as it is when it cannot be read');
});

// C1 spec 6.6: after a run of seo, ao-step commits its change; a change outside docs/specs/ stops the command there.
test('after may stop the command with a reason, once the run is on record with its notes', async () => {
  const { world, gather } = specWorld();
  const h = harness(world, SPEC_EFFECTS);
  const after = async (run) => (run.purpose === 'design' ? { notes: ['ux changed a file'], stop: 'seo changed apps/user/x.ts, outside docs/specs/: ao-step committed nothing' } : []);
  const { decision, made } = await h.run({ gather, after });
  assert.deepEqual(h.calls.map(({ role, purpose }) => `${role} ${purpose}`), ['ba spec-write', 'ux design']);
  assert.equal(decision.go, false);
  assert.equal(decision.reason, 'seo changed apps/user/x.ts, outside docs/specs/: ao-step committed nothing');
  assert.deepEqual(made.at(-1).notes, ['ux changed a file']);
});

// /ao-run PCAR-52 of private-car-v1: "4 lanes are open (…), the most runs.lanes_max allows" stopped /ao-build PCAR-58 as
// a fix, so the dispatcher never started it again once a lane was free. A checkout that waits for another item's lane
// is a stop that waits for an item; any other checkout that fails is still a fix.
test('a checkout refused because the lanes are full waits for an item; another refused checkout is a fix', async () => {
  const store = { readState: () => null, writeState: () => {}, writeLast: () => {} };
  const decide = () => ({ go: true, runs: [{ role: 'be-dev', key: 'DEMO-21', effort: 'high', purpose: 'build', prompt: 'x', checkout: { branch: 'develop', pull: true } }], lines: [] });
  const go = (answer) => runGo({ command: 'build', arg: 'DEMO-21', options, gather: async () => ({ command: 'build', item: { key: 'DEMO-21' }, pr: null, docs: null }), decide, agent: () => assert.fail('no agent'), git: async () => answer, dispatch: async () => {}, store, sleep: async () => {}, now: () => 0 });
  const full = await go({ ok: false, waits: 'item', reason: '4 lanes are open (DEMO-1, DEMO-2, DEMO-3, DEMO-4), the most runs.lanes_max allows: DEMO-21 waits until the PR of one is merged or closed' });
  assert.deepEqual([full.decision.go, full.decision.waits], [false, 'item']);
  assert.match(full.decision.reason, /^4 lanes are open/);
  const broken = await go({ ok: false, reason: 'git fetch failed: no network' });
  assert.deepEqual([broken.decision.waits, broken.decision.reason], ['fix', 'git fetch failed: no network']);
});

// /ao-run PCAR-52 of private-car-v1 (2026-12-13): Claude Code could not use the subscription ("a payment is past due"),
// two qa runs of 1 turn and 0 USD were counted as agent failures, and /ao-qa stayed stopped once it was paid. Such a
// run is on record as environment, is no failure of the agent, and stops as a usage limit does.
test('a run Claude Code could not make for the subscription stops like a usage limit and is no failure', async () => {
  const states = {};
  const store = { readState: (k) => states[k] ?? null, writeState: (k, s) => (states[k] = s), writeLast: () => {} };
  const decide = () => ({ go: true, runs: [{ role: 'qa', key: 'DEMO-21', effort: 'high', purpose: 'qa', prompt: 'x' }], lines: [] });
  const text = "Claude Code can't use your Claude subscription, usually because a payment is past due.";
  const agent = async () => ({
    stopped: false,
    lines: [
      JSON.stringify({ type: 'system', subtype: 'init', session_id: 's1', model: 'claude-opus-5-5' }),
      JSON.stringify({ type: 'result', subtype: 'success', is_error: true, num_turns: 1, duration_ms: 900, total_cost_usd: 0, permission_denials: [], session_id: 's1', result: text }),
    ],
  });
  const { decision, made } = await runGo({ command: 'qa', arg: 'DEMO-21', options, gather: async () => ({ command: 'qa', item: { key: 'DEMO-21' }, pr: null, docs: null }), decide, agent, git: async () => ({ ok: true }), dispatch: async () => {}, store, sleep: async () => {}, now: () => 0 });
  assert.deepEqual(made.map(({ outcome }) => outcome), ['environment']);
  assert.equal(decision.waits, 'usage');
  assert.match(decision.reason, /^qa could not run: Claude Code can't use your Claude subscription/);
  assert.match(decision.reason, /run the same command again/);
});
