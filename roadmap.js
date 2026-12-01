// Markdown roadmap parsing and rendering. Depends on shared app state from app.js.

function stripMarkdownInline(text) {
  return text
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .trim();
}

function appendMarkdownInline(target, text) {
  const pattern = /(!?\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__)/g;
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      target.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }

    if (match[2] !== undefined && match[3] !== undefined && !match[1].startsWith('!')) {
      const href = match[3].trim();
      const safeHref = /^(https?:|mailto:|#|\/|\.\/|\.\.\/)/i.test(href);
      if (safeHref) {
        const a = document.createElement('a');
        a.href = href;
        a.textContent = match[2] || href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        target.appendChild(a);
      } else {
        target.appendChild(document.createTextNode(match[2] || href));
      }
    } else if (match[4]) {
      target.appendChild(document.createTextNode(match[4]));
    } else {
      const strong = document.createElement('strong');
      strong.textContent = match[5] || match[6] || '';
      target.appendChild(strong);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    target.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function parseRoadmapMarkdown(markdown, fileName) {
  const lines = markdown.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const items = [];
  let title = fileName.replace(/\.[^.]+$/, '') || '路线图';
  let inCode = false;
  let codeLang = '';
  let codeLines = [];

  function pushCode() {
    items.push({
      id: 'roadmap_' + Date.now() + '_' + items.length,
      type: 'code',
      lang: codeLang,
      text: codeLines.join('\n'),
    });
    codeLang = '';
    codeLines = [];
  }

  lines.forEach((rawLine) => {
    const line = rawLine.replace(/\s+$/, '');
    const fence = line.match(/^```(.*)$/);
    if (fence) {
      if (inCode) {
        pushCode();
        inCode = false;
      } else {
        inCode = true;
        codeLang = fence[1].trim();
      }
      return;
    }

    if (inCode) {
      codeLines.push(rawLine);
      return;
    }

    if (!line.trim()) return;

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const text = stripMarkdownInline(heading[2]);
      if (level === 1 && !items.length) title = text;
      items.push({
        id: 'roadmap_' + Date.now() + '_' + items.length,
        type: 'heading',
        level,
        text: heading[2].trim(),
        plainText: text,
      });
      return;
    }

    const task = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.+)$/);
    if (task) {
      items.push({
        id: 'roadmap_' + Date.now() + '_' + items.length,
        type: 'task',
        done: task[1].toLowerCase() === 'x',
        text: task[2].trim(),
      });
      return;
    }

    const bullet = line.match(/^\s*[-*]\s+(.+)$/);
    if (bullet) {
      items.push({
        id: 'roadmap_' + Date.now() + '_' + items.length,
        type: 'bullet',
        text: bullet[1].trim(),
      });
      return;
    }

    items.push({
      id: 'roadmap_' + Date.now() + '_' + items.length,
      type: 'text',
      text: line.trim(),
    });
  });

  if (inCode) pushCode();

  return {
    id: 'roadmap_project_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    title,
    fileName,
    importedAt: new Date().toISOString(),
    items,
  };
}

function renderRoadmap() {
  list.innerHTML = '';
  clearDoneBtn.style.display = 'none';
  const roadmap = getActiveRoadmap();

  if (!roadmap) {
    list.innerHTML = `<div class="empty-state">
      <div class="emoji">🗺️</div>
      <div>${roadmapProjects.length ? '请选择一个路线图项目' : '还没有路线图项目'}</div>
      <div class="hint">点击左侧“路线图”旁边的 + 导入 Markdown 文件</div>
    </div>`;
    countEl.textContent = '每个 Markdown 文件会成为一个独立项目';
    return;
  }

  listTitle.textContent = roadmap.title;

  const tasks = roadmap.items.filter(item => item.type === 'task');
  const doneCount = tasks.filter(item => item.done).length;
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  const view = document.createElement('div');
  view.className = 'roadmap-view';

  const toolbar = document.createElement('div');
  toolbar.className = 'roadmap-toolbar';
  const progress = document.createElement('div');
  progress.className = 'roadmap-progress';
  const progressBar = document.createElement('span');
  progressBar.style.width = percent + '%';
  progress.appendChild(progressBar);
  const progressLabel = document.createElement('div');
  progressLabel.className = 'roadmap-progress-label';
  progressLabel.textContent = tasks.length ? `${doneCount}/${tasks.length} 已完成 · ${percent}%` : '没有待办项';
  toolbar.appendChild(progress);
  toolbar.appendChild(progressLabel);
  view.appendChild(toolbar);

  roadmap.items.forEach((item) => {
    if (item.type === 'code') {
      const pre = document.createElement('pre');
      pre.className = 'roadmap-code';
      const code = document.createElement('code');
      code.textContent = item.text;
      pre.appendChild(code);
      view.appendChild(pre);
      return;
    }

    const block = document.createElement('div');
    block.className = 'roadmap-block';

    if (item.type === 'heading') {
      block.classList.add('roadmap-heading', 'level-' + Math.min(item.level, 4));
      appendMarkdownInline(block, item.text);
    } else if (item.type === 'task') {
      block.classList.add('roadmap-task');
      if (item.done) block.classList.add('done');
      const check = document.createElement('span');
      check.className = 'check';
      check.addEventListener('click', () => {
        item.done = !item.done;
        saveRoadmapProjects();
        renderRoadmap();
        renderSidebar();
      });
      const text = document.createElement('div');
      text.className = 'roadmap-task-text';
      appendMarkdownInline(text, item.text);
      block.appendChild(check);
      block.appendChild(text);
    } else {
      block.classList.add(item.type === 'bullet' ? 'roadmap-bullet' : 'roadmap-text');
      appendMarkdownInline(block, item.text);
    }

    view.appendChild(block);
  });

  list.appendChild(view);
  countEl.textContent = tasks.length ? `${getRoadmapOpenCount(roadmap)} 项待完成` : '路线图说明';
}
