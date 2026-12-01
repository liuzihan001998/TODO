const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = {};
vm.runInNewContext(fs.readFileSync(new URL('../data.js', `file://${__filename}`), 'utf8'), context);

const defaultLists = ['myday', 'important', 'planned', 'tasks'];

test('normalizes stored lists and task fields while restoring required lists', () => {
  const normalized = context.normalizeLists([
    { id: 'tasks', name: 'Tasks', todos: [
      { text: 'Valid', done: true, dueDate: '2024-02-29' },
      { text: 'Invalid date', done: 'yes', dueDate: '2024-02-30' },
      { done: false },
    ] },
    { id: 'custom_1', name: 'Custom', todos: [] },
  ]);

  assert.deepEqual(Array.from(normalized, item => item.id), [...defaultLists, 'custom_1']);
  assert.equal(normalized[3].todos.length, 2);
  assert.equal(normalized[3].todos[0].done, true);
  assert.equal(normalized[3].todos[0].dueDate, '2024-02-29');
  assert.equal(normalized[3].todos[1].done, false);
  assert.equal(normalized[3].todos[1].dueDate, null);
});

test('validates supported snapshot shapes', () => {
  const snapshot = {
    version: vm.runInContext('SNAPSHOT_VERSION', context),
    todoLists: [{ id: 'tasks', name: 'Tasks', todos: [{ text: 'Write tests', done: false }] }],
    roadmapProjects: [{ id: 'roadmap-1', title: 'Plan', items: [{ type: 'task', text: 'Ship', done: false }] }],
  };

  assert.equal(context.isValidSnapshot(snapshot), true);
  assert.equal(context.isValidSnapshot({ ...snapshot, version: 99 }), false);
  assert.equal(context.isValidSnapshot({ ...snapshot, todoLists: [{ id: 'tasks', todos: null }] }), false);
});

test('drops malformed roadmap entries and normalizes task state', () => {
  const projects = context.normalizeRoadmapProjects([
    { id: 'p1', title: 'Plan', items: [
      { type: 'task', text: 'Task', done: 'yes' },
      { type: 'unknown', text: 'Ignore me' },
      { type: 'code' },
    ] },
    { id: 'p1', title: 'Duplicate', items: [] },
  ]);

  assert.equal(projects.length, 1);
  assert.deepEqual(Array.from(projects[0].items, item => item.type), ['task']);
  assert.equal(projects[0].items[0].done, false);
});
