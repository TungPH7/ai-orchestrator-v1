// The dispatcher /ao-run (C2 spec section 5): which commands start in a round, what waits, and the loop around it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_STARTS, planRound, runDispatcher, scopeOf } from '../../lib/workflow/dispatch.mjs';

const epic = (state, more = {}) => ({ key: 'DEMO-20', type: 'Epic', workType: 'epic', state, flagged: false, requests: [], parent: null, ...more });
const story = (key, state, more = {}) => ({ key, type: 'Story', workType: 'story', state, flagged: false, requests: [], parent: 'DEMO-20', ...more });
const GO = (role, more = {}) => ({ go: true, runs: [{ role, ...more }], lines: [] });
const STOP = (waits, reason, extra = {}) => ({ go: false, waits, reason, next: `next of ${reason}`, lines: [], ...extra });
// decide(command, arg) from a table "command arg" → decision; anything else is a STOP fix, as a wrong command is.
const decider = (table) => async (command, arg) => table[`${command} ${arg}`] ?? STOP('fix', `no ${command} ${arg}`);
const round = (more) => planRound({ scope: { epic: 'DEMO-20' }, pulls: [], live: [], cap: 3, ...more });

test('the scope of an Epic is the Epic and its Stories, Tasks and Bugs; a list of keys is those items', () => {
  const items = [epic('in-progress'), story('DEMO-21', 'ready'), { ...story('DEMO-22', 'to-do'), workType: 'sub-task', parent: 'DEMO-21' }, story('DEMO-30', 'ready', { parent: null })];
  assert.deepEqual(scopeOf(items, { epic: 'DEMO-20' }).map(({ key }) => key), ['DEMO-20', 'DEMO-21']);
  assert.deepEqual(scopeOf(items, { keys: ['DEMO-30'] }).map(({ key }) => key), ['DEMO-30']);
});

// private-car-v1, /ao-run PCAR-52: qa and ba opened PCAR-98, 99 and 100 while working on the Epic; they were Ready and
// ao-step build said GO, but /ao-run stood idle, since a Bug is no child of the Epic.
test('the scope of an Epic takes the Bugs that relate to it or to one of its items once they leave New, and nothing else', () => {
  const bug = (key, state, relates) => ({ key, type: 'Bug', workType: 'bug', state, flagged: false, requests: [], parent: null, relates });
  const items = [
    epic('in-progress'),
    story('DEMO-21', 'ready'),
    bug('DEMO-98', 'ready', ['DEMO-20']),
    bug('DEMO-99', 'in-progress', ['DEMO-7', 'DEMO-20']),
    bug('DEMO-100', 'new', ['DEMO-20']),
    bug('DEMO-101', 'ready', ['DEMO-7']),
    bug('DEMO-102', 'ready', []),
    bug('DEMO-103', 'ready-for-qa', ['DEMO-21']),
    { ...story('DEMO-40', 'ready', { parent: null }), relates: ['DEMO-20'] },
  ];
  assert.deepEqual(scopeOf(items, { epic: 'DEMO-20' }).map(({ key }) => key), ['DEMO-20', 'DEMO-21', 'DEMO-98', 'DEMO-99', 'DEMO-103'], 'a Bug still in New waits for you to triage it, and holds no run');
  assert.deepEqual(scopeOf(items, { keys: ['DEMO-101'] }).map(({ key }) => key), ['DEMO-101'], 'a list of keys is those items, as before');
  const doneStory = [epic('in-progress', { children: [{ key: 'DEMO-22', state: 'done' }] }), bug('DEMO-104', 'ready', ['DEMO-22'])];
  assert.deepEqual(scopeOf(doneStory, { epic: 'DEMO-20' }).map(({ key }) => key), ['DEMO-20', 'DEMO-104'], 'a Bug of a Story already Done, which the board leaves out');
});

// private-car-v1, /ao-run PCAR-52: one dry run took about 12 s, so a round of 29 items asked one after the other took
// about 6 minutes, and an item whose flag you took off waited for the round after.
test('a round asks ao-step about four candidates at a time, and plans them in the order of the board', async () => {
  const keys = ['DEMO-21', 'DEMO-22', 'DEMO-23', 'DEMO-24', 'DEMO-25', 'DEMO-26', 'DEMO-27'];
  const items = [epic('in-progress'), ...keys.map((key) => story(key, 'ready'))];
  let running = 0;
  let most = 0;
  // The later on the board, the sooner its answer: the order of the plan is the board's, not that of the answers.
  const decide = async (command, arg) => {
    running += 1;
    most = Math.max(most, running);
    await new Promise((done) => setTimeout(done, 5 * (30 - Number(arg.split('-')[1]))));
    running -= 1;
    return command === 'build' && arg === 'DEMO-23' ? STOP('next', 'go on', { then: { command: 'qa', arg } }) : STOP('item', `wait ${arg}`);
  };
  const { waiting } = await round({ items, decide });
  assert.equal(most, 4);
  assert.deepEqual(waiting.map(({ key, reason }) => `${key} ${reason}`), [...keys.map((key) => `${key} wait ${key}`)]);
});

test('a round starts what is done first: QA, then review, then build, each kind in the order of the board', async () => {
  const items = [epic('in-progress'), story('DEMO-21', 'ready'), story('DEMO-22', 'ready-for-qa'), story('DEMO-23', 'in-review'), story('DEMO-24', 'ready')];
  const pulls = [{ key: 'DEMO-23', number: 15, draft: false }];
  const decide = decider({ 'build DEMO-21': GO('be-dev'), 'qa DEMO-22': GO('qa', { qa: { environment: 'development' } }), 'review 15': GO('reviewer'), 'build DEMO-24': GO('fe-dev') });
  const { start } = await round({ items, pulls, decide, cap: 3 });
  assert.deepEqual(start.map(({ command, arg }) => `${command} ${arg}`), ['qa DEMO-22', 'review 15', 'build DEMO-21']);
});

test('the cap, one dev agent of a role, one QA on an environment and an item that runs hold a command back', async () => {
  const items = [epic('in-progress'), story('DEMO-21', 'ready'), story('DEMO-24', 'ready'), story('DEMO-25', 'ready-for-qa'), story('DEMO-26', 'ready-for-qa'), story('DEMO-27', 'ready')];
  const decide = decider({ 'build DEMO-21': GO('be-dev'), 'build DEMO-24': GO('be-dev'), 'qa DEMO-25': GO('qa', { qa: { environment: 'development' } }), 'qa DEMO-26': GO('qa', { qa: { environment: 'development' } }), 'build DEMO-27': GO('fe-dev') });
  const live = [{ name: 'DEMO-27', command: 'build', key: 'DEMO-27', role: 'fe-dev', slot: 0, pid: 1 }];
  const { start, waiting } = await round({ items, decide, live, cap: 4 });
  assert.deepEqual(start.map(({ command, arg }) => `${command} ${arg}`), ['qa DEMO-25', 'build DEMO-21']);
  assert.deepEqual(waiting.filter(({ waits }) => waits === 'item').map(({ key }) => key), ['DEMO-24', 'DEMO-26']);
  const full = await round({ items, decide, live, cap: 2 });
  assert.deepEqual(full.start.map(({ arg }) => arg), ['DEMO-25']);
  // Two agents of be-dev (runs.agents_per_role, C2 spec section 6): both be-dev builds start.
  const two = await round({ items, decide, live, cap: 4, agentsPerRole: { 'be-dev': 2 } });
  assert.deepEqual(two.start.map(({ command, arg }) => `${command} ${arg}`), ['qa DEMO-25', 'build DEMO-21', 'build DEMO-24']);
});

test('a command that runs alone waits until nothing runs, and nothing new starts while it waits', async () => {
  const items = [epic('specifying'), story('DEMO-21', 'ready', { parent: 'DEMO-20' })];
  const decide = decider({ 'spec DEMO-20': GO('ba'), 'build DEMO-21': GO('be-dev') });
  const busy = await round({ items, decide, live: [{ name: 'DEMO-30', command: 'build', key: 'DEMO-30', role: 'fe-dev', slot: 0, pid: 1 }] });
  assert.deepEqual(busy.start, []);
  const free = await round({ items, decide });
  assert.deepEqual(free.start.map(({ command, arg }) => `${command} ${arg}`), ['spec DEMO-20']);
  // A command that runs alone holds the project: nothing starts next to it.
  const alone = await round({ items: [story('DEMO-21', 'ready')], decide, live: [{ name: '_project', command: 'plan', key: 'DEMO-20', pid: 1 }] });
  assert.deepEqual(alone.start, []);
});

test('a stop that waits for next is asked again as its then command; one that waits for you is listed', async () => {
  const items = [epic('in-progress'), story('DEMO-21', 'in-review'), story('DEMO-22', 'in-review'), story('DEMO-23', 'in-progress')];
  const pulls = [{ key: 'DEMO-21', number: 15, draft: false }, { key: 'DEMO-22', number: 16, draft: false }, { key: 'DEMO-23', number: 17, draft: true }];
  const decide = decider({
    'review 15': STOP('next', 'the reports ask for changes', { then: { command: 'fix', arg: 15 } }),
    'fix 15': GO('be-dev'),
    'review 16': STOP('you', 'it waits for you at gate ③'),
  });
  const { start, waiting } = await round({ items, pulls, decide });
  assert.deepEqual(start.map(({ command, arg, key }) => `${command} ${arg} ${key}`), ['fix 15 DEMO-21']);
  assert.deepEqual(waiting.filter(({ waits }) => waits === 'you').map(({ key, text }) => `${key}: ${text}`), ['DEMO-22: next of it waits for you at gate ③', 'DEMO-23: /ao-preview DEMO-23 or /ao-review 17']);
});

test('an open request to an adviser on an item runs /ao-request, which runs alone; on an Epic in spec, /ao-spec takes it', async () => {
  const request = [{ from: 'be-dev', to: 'sa', text: 'hợp đồng API', at: 1 }];
  const decide = decider({ 'request DEMO-21': GO('sa'), 'spec DEMO-20': GO('ba') });
  const { start } = await round({ items: [epic('in-progress'), story('DEMO-21', 'in-progress', { requests: request })], decide: decider({ 'request DEMO-21': GO('sa'), 'build DEMO-21': STOP('item', 'waits for the answer') }) });
  assert.deepEqual(start.map(({ command, arg }) => `${command} ${arg}`), ['request DEMO-21']);
  const spec = await round({ items: [epic('specifying', { requests: request })], decide });
  assert.deepEqual(spec.start.map(({ command }) => command), ['spec']);
});

test('a command that failed in this run, or started MAX_STARTS times, is not started again', async () => {
  const items = [epic('in-progress'), story('DEMO-21', 'ready'), story('DEMO-22', 'ready')];
  const decide = decider({ 'build DEMO-21': GO('be-dev'), 'build DEMO-22': GO('fe-dev') });
  const starts = new Map([['build DEMO-22', MAX_STARTS]]);
  const { start, waiting } = await round({ items, decide, failed: new Map([['build DEMO-21', { key: 'DEMO-21', state: 'ready' }]]), starts });
  assert.deepEqual(start, []);
  assert.deepEqual(waiting.map(({ key, waits }) => `${key} ${waits}`), ['DEMO-21 fix', 'DEMO-22 fix']);
});

test('the scope is done when every item is Done or Cancelled, or the Epic waits only for Complete', async () => {
  const decide = decider({});
  assert.equal((await round({ items: [], decide })).done, true);
  assert.equal((await round({ items: [epic('in-progress', { children: [{ state: 'done' }, { state: 'cancelled' }] })], decide })).done, true);
  assert.equal((await round({ items: [epic('in-progress'), story('DEMO-21', 'in-qa')], decide })).done, false);
  assert.equal((await planRound({ scope: { keys: ['DEMO-30'] }, items: [], pulls: [], live: [], cap: 1, decide })).done, true);
});

// The loop, with a board that moves as the commands run, and a clock that moves only when the loop sleeps.
function world(board, effects) {
  let clock = 0;
  const log = [];
  const started = [];
  return {
    log,
    started,
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    },
    readBoard: async () => structuredClone(board),
    start: ({ command, arg }) => {
      started.push(`${command} ${arg}`);
      // An effect that returns null is a command that crashed.
      const id = `${command} ${arg}`;
      const result = id in effects ? effects[id](board) : { go: false, waits: 'you', reason: 'done' };
      return Promise.resolve(result);
    },
    logLine: (line) => log.push(line),
  };
}

const boardDecider = (board) => async (command, arg) => {
  const item = board.items.find(({ key }) => key === arg) ?? board.items.find(({ key }) => board.pulls.some((pull) => pull.number === arg && pull.key === key));
  if (!item) return STOP('fix', 'gone');
  if (command === 'review') return STOP('you', 'it waits for you at gate ③');
  return GO({ spec: 'ba', plan: 'sa', build: 'be-dev', qa: 'qa' }[command]);
};

test('the loop runs an Epic from spec to the stops that wait for you, then stops after idle_hours', async () => {
  const board = { items: [epic('specifying')], pulls: [] };
  const w = world(board, {
    'spec DEMO-20': (b) => {
      b.items[0].state = 'planning';
      return STOP('you', 'gate ①');
    },
    'plan DEMO-20': (b) => {
      b.items = [epic('in-progress'), story('DEMO-21', 'ready'), story('DEMO-22', 'ready')];
      return STOP('you', 'gate ②');
    },
    'build DEMO-21': (b) => {
      b.items[1].state = 'in-review';
      b.pulls.push({ key: 'DEMO-21', number: 15, draft: false });
      return STOP('next', 'PR open', { then: { command: 'review', arg: 15 } });
    },
    'build DEMO-22': (b) => {
      b.items[2].state = 'in-qa';
      return STOP('you', 'Accept');
    },
  });
  const end = await runDispatcher({ scope: { epic: 'DEMO-20' }, cap: 1, budgetUsd: 30, idleMs: 60 * 60000, pollMs: 120000, readBoard: w.readBoard, readLocks: () => [], decide: boardDecider(board), start: w.start, spent: () => 0, stopAsked: () => false, now: w.now, sleep: w.sleep, log: w.logLine });
  assert.deepEqual(w.started, ['spec DEMO-20', 'plan DEMO-20', 'build DEMO-21', 'build DEMO-22']);
  assert.equal(end.reason, 'idle');
  assert.ok(w.log.some((line) => /waiting for you: DEMO-21/.test(line)), w.log.join('\n'));
  assert.ok(w.now() >= 60 * 60000, 'it waited idle_hours before it stopped');
});

test('the budget, the usage limit and --stop start nothing new; a command that crashed is not started again', async () => {
  const ready = () => ({ items: [epic('in-progress'), story('DEMO-21', 'ready'), story('DEMO-22', 'ready')], pulls: [] });
  const base = (board, w, more) => ({ scope: { epic: 'DEMO-20' }, cap: 1, budgetUsd: 30, idleMs: 0, pollMs: 1000, readBoard: w.readBoard, readLocks: () => [], decide: boardDecider(board), start: w.start, spent: () => 0, stopAsked: () => false, now: w.now, sleep: w.sleep, log: w.logLine, ...more });

  const poor = ready();
  const w1 = world(poor, {});
  assert.equal((await runDispatcher(base(poor, w1, { spent: () => 30 }))).reason, 'budget');
  assert.deepEqual(w1.started, []);

  const tired = ready();
  const w2 = world(tired, { 'build DEMO-21': () => STOP('usage', 'be-dev hit the usage limit') });
  assert.equal((await runDispatcher(base(tired, w2))).reason, 'usage');
  assert.deepEqual(w2.started, ['build DEMO-21']);

  const asked = ready();
  const w3 = world(asked, {});
  assert.equal((await runDispatcher(base(asked, w3, { stopAsked: () => true }))).reason, 'stop');
  assert.deepEqual(w3.started, []);

  const broken = { items: [epic('in-progress'), story('DEMO-21', 'ready')], pulls: [] };
  const w4 = world(broken, { 'build DEMO-21': () => null });
  const end = await runDispatcher(base(broken, w4));
  assert.deepEqual(w4.started, ['build DEMO-21']);
  assert.equal(end.reason, 'idle');
  // What holds it is in the log, for the main session to act on.
  assert.ok(w4.log.includes('needs a fix: DEMO-21: build DEMO-21 failed in this run: /ao-status DEMO-21'), w4.log.join('\n'));
});

// Review of shop PR #80 (security, Medium): a request seo wrote runs no role, so /ao-run does not take the item to
// /ao-request for it: the item goes on with its own step.
test('a request of seo does not take its item to /ao-request', async () => {
  const request = [{ from: 'seo', to: 'ba', text: 'thêm AC', at: 1 }];
  const { start } = await round({ items: [epic('in-progress'), story('DEMO-21', 'ready', { requests: request })], decide: decider({ 'request DEMO-21': GO('ba'), 'build DEMO-21': GO('fe-dev') }) });
  assert.deepEqual(start.map(({ command, arg }) => `${command} ${arg}`), ['build DEMO-21']);
});

// T14 of C2, finding 6: at 11:16 the dispatcher said "waiting for you: SHOP-82: Accept or QA fail … after the QA report"
// while /ao-qa SHOP-82 still ran: an item whose command runs waits for that command, not for you.
test('an item whose command runs is not listed as waiting', async () => {
  const items = [epic('in-progress'), story('DEMO-21', 'in-qa'), story('DEMO-22', 'in-qa')];
  const live = [{ name: 'DEMO-21', command: 'qa', key: 'DEMO-21', role: 'qa', environment: 'development', slot: 0, pid: 1 }];
  const { waiting } = await round({ items, decide: decider({}), live });
  assert.deepEqual(waiting.map(({ key, waits }) => `${key} ${waits}`), ['DEMO-22 you']);
});

// T14 of C2, finding 7: between the merge of PR #83 and its deploy, SHOP-82 was "needs a fix: its PR is closed". A
// merged PR waits for its deploy, after which jira-sync moves the item to Ready for QA; a PR closed unmerged still
// needs you to look.
test('an item In Review whose PR is merged waits for its deploy; one whose PR closed unmerged needs a fix', async () => {
  const items = [epic('in-progress'), story('DEMO-21', 'in-review'), story('DEMO-22', 'in-review')];
  const { waiting } = await round({ items, decide: decider({}), merged: [{ key: 'DEMO-21', number: 15 }] });
  assert.deepEqual(waiting.map(({ key, waits }) => `${key} ${waits}`), ['DEMO-21 deploy', 'DEMO-22 fix']);
  assert.match(waiting[0].text, /PR #15 is merged: jira-sync moves DEMO-21 to Ready for QA once its QA environment runs it/);
  // An open PR of the item counts before a merged one: an item In Progress after QA fail has its new PR open.
  const again = await round({ items: [epic('in-progress'), story('DEMO-21', 'in-review')], decide: decider({ 'review 16': GO('reviewer') }), pulls: [{ key: 'DEMO-21', number: 16, draft: false }], merged: [{ key: 'DEMO-21', number: 15 }] });
  assert.deepEqual(again.start.map(({ command, arg }) => `${command} ${arg}`), ['review 16']);
});

// /ao-run PCAR-52 of private-car-v1 (2026-12-16 at 01:42 and 2026-12-18 at 02:40): one "ao-step status --json gave no
// board: ao-step: fetch failed" ended the dispatcher while it only waited for you, and nobody was told. A board that
// cannot be read is read again after pollMs; only five failures in a row, once nothing runs, end the run, saying why.
test('a board that cannot be read is read again; five failures in a row end the run with why', async () => {
  const board = { items: [epic('in-progress'), story('DEMO-21', 'ready')], pulls: [] };
  const w = world(board, {
    'build DEMO-21': (b) => {
      b.items[1].state = 'in-qa';
      return STOP('you', 'Accept');
    },
  });
  let reads = 0;
  const flaky = async () => {
    reads += 1;
    if (reads <= 2) throw new Error('ao-step status --json gave no board: ao-step: fetch failed');
    return structuredClone(board);
  };
  const base = { scope: { epic: 'DEMO-20' }, cap: 1, budgetUsd: 30, idleMs: 0, pollMs: 120000, readLocks: () => [], decide: boardDecider(board), start: w.start, spent: () => 0, stopAsked: () => false, now: w.now, sleep: w.sleep, log: w.logLine };
  const end = await runDispatcher({ ...base, readBoard: flaky });
  assert.equal(end.reason, 'idle');
  assert.deepEqual(w.started, ['build DEMO-21']);
  assert.equal(w.log.filter((line) => line === 'board unreadable: ao-step status --json gave no board: ao-step: fetch failed, tries again in 2 min').length, 2, w.log.join('\n'));
  assert.ok(w.now() >= 2 * 120000, 'it waited pollMs after each failure');

  const w2 = world(board, {});
  const down = async () => {
    throw new Error('ao-step status --json gave no board: ao-step: fetch failed');
  };
  const stopped = await runDispatcher({ ...base, readBoard: down, start: w2.start, now: w2.now, sleep: w2.sleep, log: w2.logLine });
  assert.equal(stopped.reason, 'board');
  assert.equal(stopped.error, 'ao-step status --json gave no board: ao-step: fetch failed');
  assert.deepEqual(w2.started, []);
  assert.equal(w2.log.filter((line) => line.startsWith('board unreadable:')).length, 5, w2.log.join('\n'));
  assert.equal(w2.log.at(-1), 'the board could not be read 5 times in a row: /ao-run stops');
  assert.equal(w2.now(), 4 * 120000, 'it waited pollMs between the five tries');
});

// The same Epic: a command started before the board went down still runs, so the dispatcher waits for it to end, and
// tries the board again meanwhile, rather than leave it behind.
test('a board that cannot be read does not end the run while one of its commands runs', async () => {
  const board = { items: [epic('in-progress'), story('DEMO-21', 'ready')], pulls: [] };
  let release;
  const running = new Promise((done) => {
    release = done;
  });
  let reads = 0;
  let clock = 0;
  const log = [];
  const end = await runDispatcher({
    scope: { epic: 'DEMO-20' }, cap: 1, budgetUsd: 30, idleMs: 0, pollMs: 1000,
    readBoard: async () => {
      reads += 1;
      if (reads === 1) return structuredClone(board);
      if (reads === 8) release({ go: false, waits: 'you', reason: 'Accept' });
      throw new Error('fetch failed');
    },
    readLocks: () => [], decide: boardDecider(board), start: () => running, spent: () => 0, stopAsked: () => false,
    now: () => clock, sleep: async (ms) => { clock += ms; }, log: (line) => log.push(line),
  });
  assert.equal(end.reason, 'board');
  assert.ok(log.includes('end /ao-build DEMO-21: STOP Accept'), log.join('\n'));
  assert.ok(log.indexOf('end /ao-build DEMO-21: STOP Accept') < log.indexOf('the board could not be read 5 times in a row: /ao-run stops'), log.join('\n'));
});

// /ao-run PCAR-52 (2026-12-17): no round from 07:56 to 08:33, and nothing said why. A round that takes more than 5
// minutes says so, so a dispatcher that seems quiet shows where its time goes.
test('a round that takes more than 5 minutes is logged', async () => {
  const board = { items: [epic('in-progress'), story('DEMO-21', 'in-qa')], pulls: [] };
  let clock = 0;
  const log = [];
  await runDispatcher({
    scope: { epic: 'DEMO-20' }, cap: 1, budgetUsd: 30, idleMs: 0, pollMs: 1000,
    readBoard: async () => {
      clock += 7 * 60000;
      return structuredClone(board);
    },
    readLocks: () => [], decide: boardDecider(board), start: async () => null, spent: () => 0, stopAsked: () => false,
    now: () => clock, sleep: async (ms) => { clock += ms; }, log: (line) => log.push(line),
  });
  assert.ok(log.includes('a round took 7 min: reading the board and the dry runs of ao-step'), log.join('\n'));
});

// /ao-run PCAR-52 of private-car-v1 (2026-12-16): /ao-qa PCAR-59 stopped while the item was In Progress, and "qa PCAR-59
// failed in this run" held it for the rest of the run, though it came back to Ready for QA. A command that failed is
// tried again once its item is in another state.
test('a command that failed is tried again once its item changed state', async () => {
  const items = [epic('in-progress'), story('DEMO-21', 'ready-for-qa')];
  const decide = decider({ 'qa DEMO-21': GO('qa', { qa: { environment: 'development' } }) });
  const same = new Map([['qa DEMO-21', { key: 'DEMO-21', state: 'ready-for-qa' }]]);
  assert.deepEqual((await round({ items, decide, failed: same })).start, []);
  const moved = new Map([['qa DEMO-21', { key: 'DEMO-21', state: 'in-progress' }]]);
  const { start } = await round({ items, decide, failed: moved });
  assert.deepEqual(start.map(({ command, arg }) => `${command} ${arg}`), ['qa DEMO-21']);
  assert.equal(moved.size, 0, 'the failure is forgotten');
});

// /ao-run PCAR-52 (2026-12-13 and 2026-12-17): "/ao-build PCAR-58: STOP 4 lanes are open …" was taken as a failure,
// and PCAR-58 was never started again once lanes were free. A command that ended waiting for an item is tried again at
// the next round, and such a try does not count towards MAX_STARTS: it made no run.
test('a command that ended waiting for an item is started again, past MAX_STARTS, until it runs', async () => {
  const board = { items: [epic('in-progress'), story('DEMO-21', 'ready')], pulls: [] };
  let tries = 0;
  const w = world(board, {
    'build DEMO-21': (b) => {
      tries += 1;
      if (tries <= MAX_STARTS + 1) return STOP('item', '4 lanes are open (DEMO-1, DEMO-2, DEMO-3, DEMO-4), the most runs.lanes_max allows');
      b.items[1].state = 'in-qa';
      return STOP('you', 'Accept');
    },
  });
  const end = await runDispatcher({ scope: { epic: 'DEMO-20' }, cap: 1, budgetUsd: 30, idleMs: 60 * 60000, pollMs: 120000, readBoard: w.readBoard, readLocks: () => [], decide: boardDecider(board), start: w.start, spent: () => 0, stopAsked: () => false, now: w.now, sleep: w.sleep, log: w.logLine });
  assert.equal(w.started.length, MAX_STARTS + 2);
  assert.equal(end.reason, 'idle');
  assert.ok(!w.log.some((line) => line.startsWith('needs a fix')), w.log.join('\n'));
});

// /ao-run PCAR-52 (2026-12-13): "start /ao-fix 58" read as a fix of PCAR-58, while 58 was the PR of PCAR-55. A command
// on a PR names its item.
test('the start of a command on a PR names its item', async () => {
  const board = { items: [epic('in-progress'), story('DEMO-21', 'in-review')], pulls: [{ key: 'DEMO-21', number: 58, draft: false }] };
  const w = world(board, { 'review 58': (b) => ((b.items[1].state = 'in-qa'), STOP('you', 'gate ③')) });
  const decide = async (command, arg) => (command === 'review' && arg === 58 && board.items[1].state === 'in-review' ? GO('reviewer') : STOP('you', 'later'));
  await runDispatcher({ scope: { epic: 'DEMO-20' }, cap: 1, budgetUsd: 30, idleMs: 0, pollMs: 1000, readBoard: w.readBoard, readLocks: () => [], decide, start: w.start, spent: () => 0, stopAsked: () => false, now: w.now, sleep: w.sleep, log: w.logLine });
  assert.ok(w.log.includes('start /ao-review 58 (DEMO-21)'), w.log.join('\n'));
});

// Only a stop that waits for a fix holds a command for the rest of the run. One that waits for the deploy of develop
// (/ao-qa while a head of develop is on its way to Development) made no run either: it is tried again, as one that
// waits for an item, and counts towards neither the failures nor MAX_STARTS.
test('a command that ended waiting for the deploy is no failure and is tried again', async () => {
  const board = { items: [epic('in-progress'), story('DEMO-21', 'ready-for-qa')], pulls: [] };
  let tries = 0;
  const w = world(board, {
    'qa DEMO-21': (b) => {
      tries += 1;
      if (tries <= MAX_STARTS + 1) return STOP('deploy', 'a head of develop is on its way to development');
      b.items[1].state = 'in-qa';
      return STOP('you', 'Accept');
    },
  });
  await runDispatcher({ scope: { epic: 'DEMO-20' }, cap: 1, budgetUsd: 30, idleMs: 0, pollMs: 120000, readBoard: w.readBoard, readLocks: () => [], decide: boardDecider(board), start: w.start, spent: () => 0, stopAsked: () => false, now: w.now, sleep: w.sleep, log: w.logLine });
  assert.equal(w.started.length, MAX_STARTS + 2);
  assert.ok(!w.log.some((line) => line.startsWith('needs a fix')), w.log.join('\n'));
});
