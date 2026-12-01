// Theme, profile, and background preferences.

const html = document.documentElement;
const themeToggle = document.getElementById('themeToggle');

function getTheme() {
  const saved = readLocalValue('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(t) {
  if (t === 'dark') {
    html.classList.add('dark');
    themeToggle.innerHTML = '<svg class="theme-icon" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1110.2 3a7 7 0 0010.8 9.8z"/></svg>';
    themeToggle.title = '切换为浅色模式';
  } else {
    html.classList.remove('dark');
    themeToggle.innerHTML = '<svg class="theme-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M1 12h2M21 12h2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/></svg>';
    themeToggle.title = '切换为深色模式';
  }
  writeLocalValue('theme', t);
  scheduleCloudSync();
}

applyTheme(getTheme());

themeToggle.addEventListener('click', () => {
  applyTheme(html.classList.contains('dark') ? 'light' : 'dark');
});

// username editing
const usernameEl = document.querySelector('.sidebar .username');
const avatarEl = document.querySelector('.sidebar .avatar');

function initUsername() {
  const saved = readLocalValue('username');
  if (saved && saved.trim()) {
    const username = saved.trim().slice(0, 20);
    usernameEl.textContent = username;
    avatarEl.textContent = username.charAt(0).toUpperCase();
  }
}
initUsername();

usernameEl.addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = usernameEl.textContent;
  input.className = 'username-input';
  input.maxLength = 20;

  const finish = () => {
    const newName = input.value.trim();
    if (newName && newName !== usernameEl.textContent) {
      usernameEl.textContent = newName;
      avatarEl.textContent = newName.charAt(0).toUpperCase();
      writeLocalValue('username', newName);
      scheduleCloudSync();
    }
    input.replaceWith(usernameEl);
  };

  input.addEventListener('blur', finish);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { input.blur(); }
    if (e.key === 'Escape') { input.blur(); }
  });

  usernameEl.replaceWith(input);
  input.focus();
  input.select();
});

// card transparency init
const storedOpacity = Number(readLocalValue('cardOpacity'));
const savedOpacity = Number.isFinite(storedOpacity) ? Math.min(1, Math.max(0.3, storedOpacity)) : 0.92;
const savedBlur = Math.round((1 - savedOpacity) * 26);
document.documentElement.style.setProperty('--card-opacity', savedOpacity);
document.documentElement.style.setProperty('--card-blur', savedBlur + 'px');

const mainArea = document.querySelector('.main');
const bgBtn = document.getElementById('bgBtn');

const backgrounds = [
  { name: '天空蓝', css: 'linear-gradient(135deg, #2564CF 0%, #3b82f6 40%, #60a5fa 100%)' },
  { name: '紫罗兰', css: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
  { name: '粉霞', css: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' },
  { name: '冰蓝', css: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' },
  { name: '薄荷绿', css: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' },
  { name: '日落橘', css: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' },
  { name: '薰衣草', css: 'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)' },
  { name: '海洋蓝', css: 'linear-gradient(135deg, #0c3483 0%, #a2b6df 100%)' },
  { name: '夜空', css: 'linear-gradient(135deg, #09203f 0%, #537895 100%)' },
  { name: '暮光', css: 'linear-gradient(135deg, #2b5876 0%, #4e4376 100%)' },
  { name: '深夜蓝', css: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)' },
  { name: '暗影', css: 'linear-gradient(135deg, #000000 0%, #434343 100%)' },
];

function getCustomImages() {
  try {
    const images = JSON.parse(readLocalValue('customBgs') || '[]');
    if (!Array.isArray(images)) return [];
    return images.filter(isSafeImageDataUrl);
  } catch (error) {
    console.warn('无法读取自定义背景图片', error);
    return [];
  }
}

function isSafeImageDataUrl(value) {
  return typeof value === 'string'
    && /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/]+=*$/i.test(value);
}

function saveCustomImages(imgs) {
  writeLocalValue('customBgs', JSON.stringify(imgs));
  scheduleCloudSync();
}

const storedBgIndex = Number.parseInt(readLocalValue('bgIndex'), 10);
const storedCustomIdx = Number.parseInt(readLocalValue('customBgIdx'), 10);
let bgIndex = Number.isInteger(storedBgIndex) ? Math.min(backgrounds.length - 1, Math.max(0, storedBgIndex)) : 0;
let bgType = readLocalValue('bgType') === 'custom' ? 'custom' : 'preset';
let customIdx = Number.isInteger(storedCustomIdx) ? Math.max(0, storedCustomIdx) : 0;

function applyBackground() {
  if (bgType === 'custom') {
    const imgs = getCustomImages();
    if (imgs[customIdx]) {
      mainArea.style.setProperty('--hero-bg', `url(${imgs[customIdx]}) center/cover no-repeat`);
    } else {
      bgType = 'preset'; bgIndex = 0;
      mainArea.style.setProperty('--hero-bg', backgrounds[bgIndex].css);
    }
  } else {
    mainArea.style.setProperty('--hero-bg', backgrounds[bgIndex].css);
  }
}

applyBackground();

const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = 'image/png,image/jpeg,image/webp,image/gif';
fileInput.style.cssText = 'position:fixed;left:-9999px;top:0;';
document.body.appendChild(fileInput);

fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
    alert('请使用 PNG、JPEG、WebP 或 GIF 图片。');
    fileInput.value = '';
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    alert('图片超过 2 MB，请使用较小的图片。');
    fileInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const imgs = getCustomImages();
    imgs.push(reader.result);
    saveCustomImages(imgs);
    bgType = 'custom';
    customIdx = imgs.length - 1;
    writeLocalValue('bgType', 'custom');
    writeLocalValue('customBgIdx', customIdx);
    scheduleCloudSync();
    applyBackground();
    openPicker();
  };
  reader.onerror = () => {
    alert('图片读取失败，请重试。');
  };
  reader.readAsDataURL(file);
  // clear so same file can be re-selected
  fileInput.value = '';
});

function openPicker() {
  const existing = document.querySelector('.overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.className = 'overlay';

  const customImgs = getCustomImages();

  let gridHTML = backgrounds.map((b, i) => {
    const sel = (bgType === 'preset' && i === bgIndex) ? ' selected' : '';
    return `<div class="swatch${sel}" style="background:${b.css}" data-type="preset" data-index="${i}" title="${b.name}"></div>`;
  }).join('');

  gridHTML += `<div class="swatch upload-tile" title="上传本地图片">+</div>`;

  const opacityValue = Number(readLocalValue('cardOpacity'));
  const cardOpacity = Number.isFinite(opacityValue) ? Math.min(1, Math.max(0.3, opacityValue)) : 0.92;

  overlay.innerHTML = `<div class="picker" style="position:relative">
    <button class="close" type="button" aria-label="关闭">&times;</button>
    <h2>选择背景</h2>
    <div class="sub">选择你喜欢的主题或上传本地图片</div>
    <div class="grid">${gridHTML}</div>
    <div class="opacity-row">
      <label for="opacitySlider">卡片透明度</label>
      <input type="range" id="opacitySlider" min="0.3" max="1" step="0.01" value="${cardOpacity}">
      <span class="val" id="opacityVal">${Math.round(cardOpacity * 100)}%</span>
    </div>
  </div>`;

  if (customImgs.length > 0) {
    const label = document.createElement('div');
    label.className = 'custom-label';
    label.textContent = '我的图片';
    const customGrid = document.createElement('div');
    customGrid.className = 'custom-grid';
    customImgs.forEach((url, index) => {
      const swatch = document.createElement('div');
      swatch.className = 'custom-swatch'
        + (bgType === 'custom' && index === customIdx ? ' selected' : '');
      swatch.dataset.type = 'custom';
      swatch.dataset.index = index;
      swatch.style.backgroundImage = `url("${url}")`;
      const remove = document.createElement('span');
      remove.className = 'rm';
      remove.dataset.rm = index;
      remove.textContent = '×';
      swatch.appendChild(remove);
      customGrid.appendChild(swatch);
    });
    overlay.querySelector('.opacity-row').before(label, customGrid);
  }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closePicker();
  });
  overlay.querySelector('.close').addEventListener('click', closePicker);

  overlay.querySelector('.grid').addEventListener('click', (e) => {
    const swatch = e.target.closest('.swatch');
    if (!swatch) return;
    if (swatch.classList.contains('upload-tile')) {
      fileInput.click();
      return;
    }
    bgType = swatch.dataset.type;
    if (bgType === 'preset') {
      bgIndex = parseInt(swatch.dataset.index);
    } else {
      customIdx = parseInt(swatch.dataset.index);
    }
    writeLocalValue('bgType', bgType);
    writeLocalValue('bgIndex', bgIndex);
    writeLocalValue('customBgIdx', customIdx);
    scheduleCloudSync();
    applyBackground();
    overlay.querySelectorAll('.swatch, .custom-swatch').forEach(s => s.classList.remove('selected'));
    swatch.classList.add('selected');
    setTimeout(closePicker, 150);
  });

  const customGrid = overlay.querySelector('.custom-grid');
  if (customGrid) {
    customGrid.addEventListener('click', (e) => {
      const swatch = e.target.closest('.custom-swatch');
      if (!swatch) return;
      if (e.target.classList.contains('rm')) return;
      bgType = 'custom';
      customIdx = parseInt(swatch.dataset.index);
      writeLocalValue('bgType', 'custom');
      writeLocalValue('customBgIdx', customIdx);
      scheduleCloudSync();
      applyBackground();
      overlay.querySelectorAll('.swatch, .custom-swatch').forEach(s => s.classList.remove('selected'));
      swatch.classList.add('selected');
      setTimeout(closePicker, 150);
    });

    customGrid.querySelectorAll('.rm').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = parseInt(btn.dataset.rm);
        const imgs = getCustomImages();
        imgs.splice(idx, 1);
        saveCustomImages(imgs);
        if (bgType === 'custom') {
          if (imgs.length === 0) { bgType = 'preset'; bgIndex = 0; }
          else if (customIdx >= imgs.length) customIdx = imgs.length - 1;
          writeLocalValue('bgType', bgType);
          writeLocalValue('customBgIdx', customIdx);
          scheduleCloudSync();
        }
        applyBackground();
        openPicker();
      });
    });
  }

  // opacity slider
  const opacitySlider = overlay.querySelector('#opacitySlider');
  const opacityVal = overlay.querySelector('#opacityVal');
  opacitySlider.addEventListener('input', () => {
    document.documentElement.style.setProperty('--card-opacity', opacitySlider.value);
    document.documentElement.style.setProperty('--card-blur', Math.round((1 - opacitySlider.value) * 26) + 'px');
    opacityVal.textContent = Math.round(opacitySlider.value * 100) + '%';
    writeLocalValue('cardOpacity', opacitySlider.value);
    writeLocalValue('cardBlur', Math.round((1 - opacitySlider.value) * 26));
    scheduleCloudSync();
  });

  document.body.appendChild(overlay);
}

function closePicker() {
  const overlay = document.querySelector('.overlay');
  if (!overlay) return;
  overlay.classList.add('closing');
  setTimeout(() => overlay.remove(), 150);
}

bgBtn.addEventListener('click', openPicker);
