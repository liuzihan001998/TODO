const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = {};
vm.runInNewContext(fs.readFileSync(new URL('../roadmap.js', `file://${__filename}`), 'utf8'), context);
const parseRoadmapMarkdown = context.parseRoadmapMarkdown;

test('parses roadmap title, headings, and task completion state', () => {
  const project = parseRoadmapMarkdown('# Release plan\n## Build\n- [ ] Add feature\n- [x] Review', 'plan.md');

  assert.equal(project.title, 'Release plan');
  assert.deepEqual(Array.from(project.items, item => item.type), ['heading', 'heading', 'task', 'task']);
  assert.equal(project.items[2].done, false);
  assert.equal(project.items[3].done, true);
});

test('keeps fenced code as one code item', () => {
  const project = parseRoadmapMarkdown('```js\nconst answer = 42;\n```', 'code.md');
  assert.equal(project.items.length, 1);
  assert.equal(project.items[0].type, 'code');
  assert.equal(project.items[0].lang, 'js');
  assert.equal(project.items[0].text, 'const answer = 42;');
});
