import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findingsComment, findingsStep, findingsTask, recordedLine } from '../../lib/workflow/findings.mjs';

const MINOR = [
  { role: 'reviewer', severity: 'Medium', where: 'apps/api/src/cart/cart.service.ts:12', finding: 'Giỏ rỗng làm hỏng tổng. Tái hiện: giỏ có 0 sản phẩm → 500', id: 'a1b2c3d4' },
  { role: 'security', severity: 'Low', where: 'apps/web/src/cart.tsx:3', finding: 'Tên biến\nkhó đọc', id: 'e5f60718', asked: 'Medium' },
];

test('the comment names the PR on its first line, then one finding a line with its severity, id, role and place', () => {
  const text = findingsComment({ key: 'DEMO-21', pr: 15, findings: MINOR });
  assert.deepEqual(text.split('\n'), [
    'Finding chưa sửa của PR #15 (DEMO-21):',
    '',
    '- Medium a1b2c3d4, reviewer: apps/api/src/cart/cart.service.ts:12: Giỏ rỗng làm hỏng tổng. Tái hiện: giỏ có 0 sản phẩm → 500',
    '- Low (Medium không có dòng tái hiện) e5f60718, security: apps/web/src/cart.tsx:3: Tên biến khó đọc',
  ]);
  assert.ok(text.startsWith(recordedLine(15)));
  assert.ok(!text.startsWith(recordedLine(1)), 'PR #1 is not PR #15');
});

// private-car-v1, Findings Task PCAR-96 of Epic PCAR-52: findings of api and of web PRs in one Task, which said to label
// it with the roles that build it, ao-be-dev and ao-fe-dev; with both, /ao-build stopped, since it does not guess who
// builds it. Each comment names who built its PR, and the Task says how to split it so that /ao-build runs it.
test('the comment names who built the PR, so you can tell the BE findings from the FE ones', () => {
  assert.equal(findingsComment({ key: 'DEMO-21', pr: 15, findings: MINOR, builtBy: ['be-dev'] }).split('\n')[0], 'Finding chưa sửa của PR #15 (DEMO-21, do be-dev làm):');
  const both = findingsComment({ key: 'DEMO-21', pr: 15, findings: MINOR, builtBy: ['be-dev', 'fe-dev'] });
  assert.equal(both.split('\n')[0], 'Finding chưa sửa của PR #15 (DEMO-21, do be-dev và fe-dev làm):');
  assert.ok(both.startsWith(recordedLine(15)), 'still found as recorded');
  assert.equal(findingsComment({ key: 'DEMO-21', pr: 15, findings: MINOR, builtBy: [] }).split('\n')[0], 'Finding chưa sửa của PR #15 (DEMO-21):');
});

test('the Task follows templates/task.md, in Vietnamese under English headings', () => {
  const { summary, description } = findingsTask({ epic: 'DEMO-20' });
  assert.equal(summary, 'Finding Medium và Low chưa sửa của DEMO-20');
  for (const heading of ['## Goal', '## Technical Checklist', '## Dependencies', '## Verification']) assert.ok(description.includes(heading), heading);
  // One role label when the findings are of one side; a BE and an FE Sub-task when of both, as a Story has.
  assert.ok(!description.includes('(ao-be-dev, ao-fe-dev)'), 'no longer asks for both labels on the Task');
  assert.match(description, /Finding chỉ của một phía: gắn một nhãn role lên Task này \(ao-be-dev hay ao-fe-dev\)\./);
  assert.match(description, /Finding của cả hai phía: tạo hai Sub-task dưới Task này, BE và FE, mỗi Sub-task một nhãn role, như một Story: \/ao-build chạy Sub-task BE rồi FE trên cùng nhánh\./);
  assert.match(description, /Task mang hai nhãn role thì \/ao-build dừng\./);
});

test('the step: only for a merged PR of an item in an Epic, with Medium or Low on its head, not recorded yet', () => {
  const facts = (more = {}) => ({ item: { key: 'DEMO-21', roles: ['be-dev'], subtasks: [] }, epic: { key: 'DEMO-20' }, pr: { number: 15, merged: true, minorFindings: MINOR }, findings: { key: null, recorded: false }, ...more });
  assert.deepEqual(findingsStep(facts()), { action: 'findings-task', key: 'DEMO-21', epic: 'DEMO-20', task: null, pr: 15, findings: MINOR, builtBy: ['be-dev'], continue: true });
  const story = { key: 'DEMO-21', roles: [], subtasks: [{ key: 'DEMO-22', role: 'be-dev' }, { key: 'DEMO-23', role: 'fe-dev' }] };
  assert.deepEqual(findingsStep(facts({ item: story })).builtBy, ['be-dev', 'fe-dev'], 'the roles of its Sub-tasks');
  assert.deepEqual(findingsStep(facts({ item: { key: 'DEMO-21' } })).builtBy, [], 'no role label');
  assert.equal(findingsStep(facts({ findings: { key: 'DEMO-40', recorded: false } })).task, 'DEMO-40', 'the Task the Epic has');
  assert.equal(findingsStep(facts({ findings: { key: 'DEMO-40', recorded: true } })), null, 'recorded already');
  assert.equal(findingsStep(facts({ epic: null })), null, 'an item outside an Epic');
  assert.equal(findingsStep(facts({ pr: { number: 15, merged: true, minorFindings: [] } })), null, 'no Medium or Low');
  assert.equal(findingsStep(facts({ pr: { number: 15, merged: false, minorFindings: MINOR } })), null, 'not merged');
  assert.equal(findingsStep(facts({ findings: { key: 'DEMO-21', recorded: false } })), null, 'the PR of the findings Task itself (SHOP-85 of shop)');
});
