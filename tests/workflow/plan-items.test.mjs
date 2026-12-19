import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemCounts, planItemsProblems, taskListItems } from '../../lib/workflow/plan-items.mjs';

// The shape of the Task List of the plan of PCAR-52 (private-car-v1): a preamble, phases with the items and a note of
// who waits for whom, and checkpoints whose lines are no items.
const PLAN = `# Implementation Plan: Tuyến

## Task List

Thứ tự build từ trên xuống. Các item cùng role không phụ thuộc nhau build cùng lúc.

### Phase 1: Nền

- [ ] Task 1: Design system của web · fe-dev · level standard
  - \`src/styles/tokens.css\`; test chờ JVM con với hạn đó.
- [ ] Task 2: Lược đồ của Epic · be-dev · level heavy: migration
- [ ] Task 3: Nơi lưu ảnh · be-dev · level heavy: khóa AWS
  - Phụ thuộc: Task 2

Task 3 chờ Task 2, vì cả hai sửa \`pom.xml\`.

### Checkpoint: Nền

- [ ] \`lint\` xanh ở cả ba app.

### Phase 2: Web

- [ ] Story 4: Danh sách tuyến (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard · seo: USR-ROUT01

### Checkpoint: Web

- [ ] E2E pass trên Development.

## New Libraries

- Không có.
`;

const child = (key, summary, more = {}) => ({ key, summary, workType: 'task', blockedBy: [], subtasks: [], ...more });
const DONE = [
  child('PCAR-53', 'Design system của web'),
  child('PCAR-54', 'Lược đồ của Epic'),
  child('PCAR-55', 'Nơi lưu ảnh', { blockedBy: ['PCAR-54'] }),
  child('PCAR-56', 'Danh sách tuyến', { workType: 'story', blockedBy: ['PCAR-53'], subtasks: [{ key: 'PCAR-57' }, { key: 'PCAR-58' }] }),
];
const epic = (children, keysCommented = children.map(({ key }) => key)) => ({ key: 'PCAR-52', children, keysCommented });

test('the items of the Task List leave out the checkpoints, and keep the notes of who waits for whom', () => {
  const { items, notes } = taskListItems(PLAN);
  assert.deepEqual(items.map(({ title }) => title), ['Design system của web', 'Lược đồ của Epic', 'Nơi lưu ảnh', 'Danh sách tuyến']);
  assert.deepEqual(items.map(({ depends }) => depends), [false, false, true, false]);
  // The preamble says "không phụ thuộc nhau", and a line of an item says "chờ": neither is a note of a phase.
  assert.deepEqual(notes, ['Task 3 chờ Task 2, vì cả hai sửa `pom.xml`.']);
  // A line that carries the key ba added names it.
  assert.equal(taskListItems(PLAN.replace('- [ ] Task 1:', '- [ ] PCAR-53 Task 1:')).items[0].key, 'PCAR-53');
  assert.equal(taskListItems('# Plan\n\n## Overview\n\nx\n'), null);
});

test('stage plan is done when every line has its item, named as the line, with its links and its key commented', () => {
  assert.deepEqual(planItemsProblems(PLAN, epic(DONE)), []);
  // No Task List: nothing to compare.
  assert.deepEqual(planItemsProblems('# Plan\n', epic([])), []);
});

// private-car-v1, plan of PCAR-52: ba stopped on max-turns after 42 of the items, with no Blocks link and no comment of
// the keys; ao-step said the items were done. Then 12 items had names unlike their lines (item 21 of the kit inbox).
test('a line with no item, a name unlike its line, a missing link and keys not commented are each named', () => {
  const short = DONE.slice(0, 2);
  assert.deepEqual(planItemsProblems(PLAN, epic(short)), [
    'the Task List has 4 items and the Epic 2 Stories and Tasks: no item for "Nơi lưu ảnh", "Danh sách tuyến"',
    'no item has a Blocks link, though the Task List says who waits for whom: "Task 3 chờ Task 2, vì cả hai sửa `pom.xml`."',
  ]);

  const renamed = DONE.map((c) => (c.key === 'PCAR-54' ? { ...c, summary: 'Lược đồ CSDL của Epic' } : c));
  const [line, name] = planItemsProblems(PLAN, epic(renamed));
  assert.equal(line, 'the Task List has 4 items and the Epic 4 Stories and Tasks: no item for "Lược đồ của Epic"');
  assert.equal(name, 'PCAR-54 "Lược đồ CSDL của Epic" is named unlike every line of the Task List: name each item as the title of its line, which review reads its part of the plan by');
  // With the key ba wrote on the line, the item is found, and only its name is wrong.
  assert.deepEqual(planItemsProblems(PLAN.replace('- [ ] Task 2:', '- [ ] PCAR-54 Task 2:'), epic(renamed)), [name]);

  const unlinked = DONE.map((c) => ({ ...c, blockedBy: [] }));
  assert.deepEqual(planItemsProblems(PLAN, epic(unlinked)), ['PCAR-55 has no "is blocked by" link, though its line names a dependency']);
  const noInline = PLAN.replace('  - Phụ thuộc: Task 2\n', '');
  assert.deepEqual(planItemsProblems(noInline, epic(unlinked)), ['no item has a Blocks link, though the Task List says who waits for whom: "Task 3 chờ Task 2, vì cả hai sửa `pom.xml`."']);

  const toSubtask = DONE.map((c) => (c.key === 'PCAR-55' ? { ...c, blockedBy: ['PCAR-57'] } : c));
  assert.deepEqual(planItemsProblems(PLAN, epic(toSubtask)), ['PCAR-55 is blocked by the Sub-task PCAR-57: a Blocks link joins Stories and Tasks, since a Sub-task has no PR and never counts as merged']);

  assert.deepEqual(planItemsProblems(PLAN, epic(DONE, ['PCAR-53'])), ['the keys of PCAR-54, PCAR-55, PCAR-56 are not in a comment of ba on PCAR-52']);
  // Facts that did not read the comments say nothing about them.
  assert.deepEqual(planItemsProblems(PLAN, { key: 'PCAR-52', children: DONE }), []);
  // A Bug of the Epic is no line of the Task List.
  assert.deepEqual(planItemsProblems(PLAN, epic([...DONE, child('PCAR-98', 'Lỗi ảnh', { workType: 'bug' })], DONE.map(({ key }) => key))), []);
});

test('the items and links of an Epic, to tell whether a run made any', () => {
  assert.deepEqual(itemCounts(epic(DONE)), { items: 6, links: 2 });
  assert.deepEqual(itemCounts(epic([])), { items: 0, links: 0 });
});
