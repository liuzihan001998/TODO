// Shared data schema and normalization helpers for local, imported, and cloud data.

const SNAPSHOT_VERSION = 1;

const defaultLists = [
  { id: 'myday', name: '我的一天', icon: 'sun' },
  { id: 'important', name: '重要', icon: 'star' },
  { id: 'planned', name: '计划内', icon: 'calendar' },
  { id: 'tasks', name: '任务', icon: 'list' },
];

function normalizeDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value;
}

function normalizeLists(data) {
  if (!Array.isArray(data)) return null;
  const seenIds = new Set();
  const validLists = data.filter(item => {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string'
      || !Array.isArray(item.todos) || seenIds.has(item.id)) return false;
    seenIds.add(item.id);
    return true;
  })
    .map(item => ({
      ...item,
      todos: item.todos.filter(task => task && typeof task.text === 'string').map(task => ({
        ...task,
        done: task.done === true,
        important: task.important === true,
        myDay: task.myDay || null,
        dueDate: normalizeDate(task.dueDate),
      })),
    }))
    .filter(item => item.id !== 'roadmap');
  const byId = new Map(validLists.map(item => [item.id, item]));
  return [
    ...defaultLists.map(item => byId.get(item.id) || { ...item, todos: [] }),
    ...validLists.filter(item => !defaultLists.some(defaultList => defaultList.id === item.id)),
  ];
}

function normalizeRoadmapProjects(data) {
  if (!Array.isArray(data)) return [];
  const seenIds = new Set();
  return data.filter(project => {
    if (!project || typeof project.id !== 'string' || typeof project.title !== 'string'
      || !Array.isArray(project.items) || seenIds.has(project.id)) return false;
    seenIds.add(project.id);
    return true;
  }).map(project => ({
    ...project,
    items: project.items.filter(item => item && ['heading', 'task', 'bullet', 'text', 'code'].includes(item.type)
      && typeof item.text === 'string')
      .map(item => item.type === 'task' ? { ...item, done: item.done === true } : item),
  }));
}

function isValidSnapshot(snapshot) {
  if (!snapshot || snapshot.version !== SNAPSHOT_VERSION
    || !Array.isArray(snapshot.todoLists) || !Array.isArray(snapshot.roadmapProjects)) return false;
  const listIds = snapshot.todoLists.map(item => item && item.id);
  const projectIds = snapshot.roadmapProjects.map(project => project && project.id);
  return Boolean(listIds.every(id => typeof id === 'string')
    && new Set(listIds).size === listIds.length
    && projectIds.every(id => typeof id === 'string')
    && new Set(projectIds).size === projectIds.length
    && snapshot.todoLists.every(item => item && typeof item.id === 'string'
      && typeof item.name === 'string' && Array.isArray(item.todos)
      && item.todos.every(task => task && typeof task.text === 'string' && typeof task.done === 'boolean'))
    && snapshot.roadmapProjects.every(project => project && typeof project.id === 'string'
      && typeof project.title === 'string' && Array.isArray(project.items)
      && project.items.every(item => item && ['heading', 'task', 'bullet', 'text', 'code'].includes(item.type)
        && typeof item.text === 'string'
        && (item.type !== 'task' || typeof item.done === 'boolean'))));
}
