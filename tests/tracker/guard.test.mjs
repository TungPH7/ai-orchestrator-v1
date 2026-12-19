import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { loadContract } from '../../lib/contract.mjs';
import { readMapping } from '../../lib/tracker/mapping.mjs';
import { decide } from '../../lib/tracker/guard.mjs';
import { CONTRACT_DIR, ROOT } from '../helpers/kit.mjs';

const contract = loadContract(CONTRACT_DIR);
const mapping = readMapping(join(ROOT, 'tracker'));

const status = (name, category = 'indeterminate') => ({ name, statusCategory: { key: category } });
// Jira as the agent's token sees it: one item, the transitions it may make there, and the agent's work in progress.
function fakeJira({ type = 'Story', st = status('Ready', 'new'), labels = [], transitions = [], busy = [], comments = [] } = {}) {
  const calls = [];
  return {
    calls,
    async get(path) {
      calls.push(path);
      if (path === '/rest/api/3/issue/DEMO-12/transitions') return { transitions };
      if (path === '/rest/api/3/issue/DEMO-12') {
        return { key: 'DEMO-12', fields: { issuetype: { name: type }, status: st, labels, description: null, parent: null, subtasks: [], issuelinks: [] } };
      }
      throw new Error(`Jira GET ${path} returned 404`);
    },
    async searchAll() {
      return busy.map((key) => ({ key, fields: { subtasks: [] } }));
    },
    async getAll() {
      return comments;
    },
  };
}
// GitHub with the branch of DEMO-12 already pushed and no blocking item.
const github = {
  async get(path) {
    if (path === '/git/matching-refs/heads/feature/DEMO-12-') return [{ ref: 'refs/heads/feature/DEMO-12-login' }];
    if (path.startsWith('/git/matching-refs/')) return [];
    throw new Error(`GitHub GET ${path} returned 404`);
  },
  async getAll() {
    return [];
  },
};
const call = (agentType, toolInput) => ({
  hook_event_name: 'PreToolUse',
  tool_name: 'mcp__atlassian__transitionJiraIssue',
  tool_input: { cloudId: mapping.cloud_id, issueIdOrKey: 'DEMO-12', ...toolInput },
  ...(agentType === undefined ? {} : { agent_type: agentType }),
});
const run = (input, jira = fakeJira(), gh = github) => decide(input, { contract, mapping, jira, github: gh });

test('the main session, or an agent without a role of the contract, may not move an item', async () => {
  const jira = fakeJira();
  assert.deepEqual(await run(call(undefined, { transitionName: 'Start' }), jira), {
    allow: false,
    reason: 'jira-guard: only an agent may move a Jira item; this call does not come from a subagent named after a role of the contract',
  });
  for (const role of ['general-purpose', 'human', 'automation']) {
    assert.deepEqual(await run(call(role, { transitionName: 'Start' }), jira), {
      allow: false,
      reason: `jira-guard: "${role}" is not an agent role of the contract`,
    });
  }
  // Decided without reading Jira.
  assert.deepEqual(jira.calls, []);
});

test('qa may not accept: the transition is for you, whatever the status of the item', async () => {
  for (const st of [status('In QA'), status('Ready', 'new'), status('Cancelled', 'done')]) {
    assert.deepEqual(await run(call('qa', { transitionName: 'Accept' }), fakeJira({ st })), {
      allow: false,
      reason: 'jira-guard: qa may not make "Accept" on DEMO-12; it is for human',
    });
  }
});

test('fe-dev may start when the guards hold', async () => {
  assert.deepEqual(await run(call('fe-dev', { transitionName: 'Start' })), { allow: true });
});

test('fe-dev may not start with no WIP left; the reason names the guard', async () => {
  assert.deepEqual(await run(call('fe-dev', { transitionName: 'Start' }), fakeJira({ busy: ['DEMO-3'] })), {
    allow: false,
    reason: 'jira-guard: "Start" on DEMO-12 needs wip-available',
  });
});

// C2 spec section 6: with runs.agents_per_role of the project, a second fe-dev starts its own item.
test('fe-dev may start next to another fe-dev item when runs.agents_per_role gives it two agents', async () => {
  const busy = fakeJira({ busy: ['DEMO-3'] });
  assert.deepEqual(await decide(call('fe-dev', { transitionName: 'Start' }), { contract, mapping, jira: busy, github, agentsPerRole: { 'fe-dev': 2 } }), { allow: true });
  assert.equal((await decide(call('fe-dev', { transitionName: 'Start' }), { contract, mapping, jira: fakeJira({ busy: ['DEMO-3', 'DEMO-4'] }), github, agentsPerRole: { 'fe-dev': 2 } })).allow, false);
});

test('a missing branch shows up with the other missing guards', async () => {
  const noBranch = { ...github, get: async (path) => (path.startsWith('/git/matching-refs/') ? [] : github.get(path)) };
  assert.deepEqual(await run(call('fe-dev', { transitionName: 'Start' }), fakeJira({ busy: ['DEMO-3'] }), noBranch), {
    allow: false,
    reason: 'jira-guard: "Start" on DEMO-12 needs wip-available, branch-created',
  });
});

test('an item with the needs-you label waits for you, whatever the agent', async () => {
  assert.deepEqual(await run(call('fe-dev', { transitionName: 'Start' }), fakeJira({ labels: ['needs-you'] })), {
    allow: false,
    reason: 'jira-guard: DEMO-12 has the label needs-you and waits for you',
  });
});

test('a transition id is turned into its name through the transitions the agent may make', async () => {
  const jira = fakeJira({ transitions: [{ id: '21', name: 'Start', to: { name: 'In Progress' } }] });
  assert.deepEqual(await run(call('fe-dev', { transitionId: '21' }), jira), { allow: true });
  assert.deepEqual(await run(call('fe-dev', { transitionId: '41' }), jira), {
    allow: false,
    reason: 'jira-guard: transition 41 is not available on DEMO-12',
  });
});

// PCAR-50 of private-car-v1 (2026-12-11): the atlassian MCP server now takes transition: {id | name} or targetStatus,
// and refuses transitionId and transitionName; the guard read only those, and refused every transition of an agent.
test('the transition comes as transition: {name} or {id}, as the atlassian MCP server takes it since December 2026', async () => {
  const jira = () => fakeJira({ transitions: [{ id: '21', name: 'Start', to: { name: 'In Progress' } }] });
  assert.deepEqual(await run(call('fe-dev', { transition: { name: 'Start' } }), jira()), { allow: true });
  assert.deepEqual(await run(call('fe-dev', { transition: { id: '21' } }), jira()), { allow: true });
  assert.deepEqual(await run(call('fe-dev', { transition: { id: '41' } }), jira()), { allow: false, reason: 'jira-guard: transition 41 is not available on DEMO-12' });
  assert.deepEqual(await run(call('fe-dev', { transition: { id: '21', name: 'Reopen' } }), jira()), {
    allow: false,
    reason: 'jira-guard: transition 21 on DEMO-12 is "Start", not "Reopen"',
  });
  assert.deepEqual(await run(call('fe-dev', { transition: { name: 'Reopen' } }), jira()), {
    allow: false,
    reason: 'jira-guard: the contract has no transition "Reopen" for a Story',
  });
  // A transition to the sprint alone, or no transition at all, moves nothing the guard can check.
  assert.deepEqual(await run(call('fe-dev', { sprint: { name: 'Sprint 1' } }), jira()), {
    allow: false,
    reason: 'jira-guard: name the transition to make on DEMO-12, as transition: {name: "<transition>"}',
  });
});

test('a target status is turned into the one transition that lands on it; none or more than one is refused', async () => {
  const one = () => fakeJira({ transitions: [{ id: '21', name: 'Start', to: { name: 'In Progress' } }, { id: '31', name: 'Cancel', to: { name: 'Cancelled' } }] });
  assert.deepEqual(await run(call('fe-dev', { targetStatus: { name: 'In Progress' } }), one()), { allow: true });
  // Its id is a transition id, as the server reads it.
  assert.deepEqual(await run(call('fe-dev', { targetStatus: { id: '21' } }), one()), { allow: true });
  assert.deepEqual(await run(call('fe-dev', { targetStatus: { id: '21', name: 'Cancelled' } }), one()), {
    allow: false,
    reason: 'jira-guard: transition 21 on DEMO-12 leads to "In Progress", not "Cancelled"',
  });
  assert.deepEqual(await run(call('fe-dev', { targetStatus: { name: 'Done' } }), one()), {
    allow: false,
    reason: 'jira-guard: no transition available on DEMO-12 leads to "Done"',
  });
  const two = fakeJira({ transitions: [{ id: '21', name: 'Start', to: { name: 'In Progress' } }, { id: '22', name: 'Resume', to: { name: 'In Progress' } }] });
  assert.deepEqual(await run(call('fe-dev', { targetStatus: { name: 'In Progress' } }), two), {
    allow: false,
    reason: 'jira-guard: "Start" and "Resume" lead to "In Progress" on DEMO-12; name one, as transition: {name: "<transition>"}',
  });
  assert.deepEqual(await run(call('fe-dev', { transition: { name: 'Start' }, targetStatus: { name: 'In Progress' } }), one()), {
    allow: false,
    reason: 'jira-guard: give transition or targetStatus, not both',
  });
});

test('a transition the contract does not have, or not from the current status, is refused', async () => {
  assert.deepEqual(await run(call('fe-dev', { transitionName: 'Start' }), fakeJira({ st: status('In Review') })), {
    allow: false,
    reason: 'jira-guard: the contract has no transition "Start" from "In Review" for a Story',
  });
  assert.deepEqual(await run(call('fe-dev', { transitionName: 'Reopen' })), {
    allow: false,
    reason: 'jira-guard: the contract has no transition "Reopen" for a Story',
  });
  assert.deepEqual(await run(call('fe-dev', { transitionName: 'Start' }), fakeJira({ type: 'Improvement' })), {
    allow: false,
    reason: 'jira-guard: DEMO-12 is a Improvement, which the contract does not know',
  });
});

test('a Sub-task uses its own workflow', async () => {
  const jira = fakeJira({ type: 'Sub-task', st: status('To Do', 'new') });
  assert.deepEqual(await run(call('be-dev', { transitionName: 'Start' }), jira), { allow: true });
  assert.deepEqual(await run(call('qa', { transitionName: 'Start' }), jira), {
    allow: false,
    reason: 'jira-guard: qa may not make "Start" on DEMO-12; it is for fe-dev, be-dev',
  });
});

test('when the facts cannot be read, the call is refused', async () => {
  const broken = { ...fakeJira(), get: async () => { throw new Error('Jira GET /rest/api/3/issue/DEMO-12 returned 401: Unauthorized'); } };
  assert.deepEqual(await run(call('fe-dev', { transitionName: 'Start' }), broken), {
    allow: false,
    reason: 'jira-guard: could not check DEMO-12: Jira GET /rest/api/3/issue/DEMO-12 returned 401: Unauthorized',
  });
});

// Kit followups, batch 4 item 14: an ops Task (label ao-ops) has no branch and no PR. devops starts it, then hands it to
// QA once its evidence is on the item; no other role, no other item.
test('devops starts an ops Task with no branch, and hands it over to QA only with its evidence', async () => {
  const noBranch = { ...github, get: async (path) => (path.startsWith('/git/matching-refs/') ? [] : github.get(path)) };
  const ops = (more = {}) => fakeJira({ type: 'Task', labels: ['ao-ops'], ...more });
  assert.deepEqual(await run(call('devops', { transitionName: 'Start' }), ops(), noBranch), { allow: true });
  const evidence = { created: '2026-11-19T08:00:00.000+0700', body: 'DevOps Engineer: xong\n\n## Ops evidence\n\nGET /api/products trả 200' };
  const inProgress = { st: status('In Progress') };
  assert.deepEqual(await run(call('devops', { transitionName: 'Hand over' }), ops({ ...inProgress, comments: [evidence] }), noBranch), { allow: true });
  assert.deepEqual(await run(call('devops', { transitionName: 'Hand over' }), ops(inProgress), noBranch), { allow: false, reason: 'jira-guard: "Hand over" on DEMO-12 needs ops-evidence' });
  assert.deepEqual(await run(call('devops', { transitionName: 'Hand over' }), fakeJira({ type: 'Task', ...inProgress, comments: [evidence] }), noBranch), { allow: false, reason: 'jira-guard: "Hand over" on DEMO-12 needs ops-task' });
  assert.deepEqual(await run(call('be-dev', { transitionName: 'Hand over' }), ops(inProgress), noBranch), { allow: false, reason: 'jira-guard: be-dev may not make "Hand over" on DEMO-12; it is for devops' });
});

test('a Story with the label ao-ops is no ops Task: devops may not hand it over (review of shop PR #78)', async () => {
  const noBranch = { ...github, get: async (path) => (path.startsWith('/git/matching-refs/') ? [] : github.get(path)) };
  const evidence = { created: '2026-11-19T08:00:00.000+0700', body: 'DevOps Engineer: xong\n\n## Ops evidence\n\nGET trả 200' };
  const story = fakeJira({ type: 'Story', labels: ['ao-ops'], st: status('In Progress'), comments: [evidence] });
  assert.deepEqual(await run(call('devops', { transitionName: 'Hand over' }), story, noBranch), { allow: false, reason: 'jira-guard: "Hand over" on DEMO-12 needs ops-task' });
});

// private-car-v1, PCAR-91 and PCAR-93: a run longer than an hour got 401 from GitHub at Complete, since the App token
// of the session had ended. The reason says so, and that running the command again is enough: its session gets a new
// token. A 401 of Jira is not about that token, and stays as it was.
test('a 401 of GitHub says the token of the session expired and that running the command again is enough', async () => {
  const expired = {
    async get(path) {
      throw Object.assign(new Error(`GitHub GET ${path} returned 401: {"message":"Bad credentials"}`), { status: 401 });
    },
    async getAll(path) {
      throw Object.assign(new Error(`GitHub GET ${path} returned 401: {"message":"Bad credentials"}`), { status: 401 });
    },
  };
  const result = await run(call('fe-dev', { transitionName: 'Start' }), fakeJira(), expired);
  assert.equal(result.allow, false);
  assert.match(result.reason, /^jira-guard: could not check DEMO-12: GitHub GET .* returned 401: .*Bad credentials/);
  assert.match(result.reason, /the GitHub token of this agent session has expired/);
  assert.match(result.reason, /run the same command again, such as \/ao-build <KEY>/);
  assert.doesNotMatch(result.reason, /renew/i);
});
