function readLocalValue(key, fallback = null) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch (error) {
    console.warn(`本地数据读取失败 (${key})`, error);
    return fallback;
  }
}

function writeLocalValue(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    console.error(`本地数据写入失败 (${key})`, error);
    const status = document.getElementById('syncStatus');
    if (status) {
      status.textContent = '本地保存失败，空间可能已用满；请导出备份并移除较大的背景图片';
      status.classList.add('error');
    }
    return false;
  }
}

function removeLocalValue(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.warn(`本地数据清理失败 (${key})`, error);
    return false;
  }
}

// Local snapshot persistence and Supabase authentication/sync.

const SUPABASE_URL = 'https://ocdllhgizeevgobypmbl.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_PUEyB8EFcjGirdo_oUfb_Q_-CmrwWwB';
var currentUser = null;
var syncReady = false;
var syncTimer = null;
var syncPromise = null;
var authInitialization = null;
var suppressSync = false;
var supabaseClient = null;
var appBootstrapped = false;


function setSyncStatus(message, type) {
  if (!syncStatus) return;
  syncStatus.textContent = message;
  syncStatus.classList.toggle('ok', type === 'ok');
  syncStatus.classList.toggle('error', type === 'error');
}

function getErrorMessage(error, fallback) {
  if (!error) return fallback;
  return error.message || error.details || error.hint || String(error) || fallback;
}

function setSyncBusy(isBusy) {
  [syncLoginBtn, syncSignupBtn, manualSyncBtn, syncLogoutBtn].forEach(btn => {
    if (btn) btn.disabled = isBusy;
  });
}

function updateAuthUI() {
  const signedIn = Boolean(currentUser);
  syncForm.hidden = signedIn;
  syncUser.hidden = !signedIn;
  syncUserEmail.textContent = signedIn ? currentUser.email : '';
}

function getSettingValue(key, fallback) {
  const value = readLocalValue(key);
  return value === null ? fallback : value;
}

function buildSnapshot() {
  return {
    version: SNAPSHOT_VERSION,
    todoLists: lists,
    roadmapProjects,
    settings: {
      theme: getTheme(),
      username: usernameEl.textContent || 'Lenovo',
      activeListId,
      bgType,
      bgIndex,
      customBgs: getCustomImages(),
      customBgIdx: customIdx,
      cardOpacity: getSettingValue('cardOpacity', '0.92'),
      cardBlur: getSettingValue('cardBlur', '8'),
    },
    updatedAt: new Date().toISOString(),
  };
}

function hasLocalUserData(snapshot) {
  const hasTodos = snapshot.todoLists.some(l => {
    const isDefault = defaultLists.some(d => d.id === l.id);
    return l.todos.length > 0 || !isDefault;
  });
  const hasRoadmaps = snapshot.roadmapProjects.length > 0;
  const settings = snapshot.settings;
  const hasCustomSettings = settings.username !== 'Lenovo'
    || settings.theme !== (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    || settings.bgType !== 'preset'
    || Number(settings.bgIndex) !== 0
    || settings.customBgs.length > 0
    || settings.cardOpacity !== '0.92'
    || settings.cardBlur !== '8';
  return hasTodos || hasRoadmaps || hasCustomSettings;
}

function saveLocalSnapshot(snapshot) {
  writeLocalValue('appSnapshot', JSON.stringify(snapshot || buildSnapshot()));
}

function applySnapshot(snapshot, { preserveActiveList = false } = {}) {
  if (!isValidSnapshot(snapshot)) {
    throw new Error('不支持的云端数据版本');
  }

  const requestedActiveListId = preserveActiveList ? activeListId : null;
  suppressSync = true;
  try {
    const settings = snapshot.settings || {};
    lists = normalizeLists(snapshot.todoLists);
    roadmapProjects = normalizeRoadmapProjects(snapshot.roadmapProjects);

    writeLocalValue('todoLists', JSON.stringify(lists));
    writeLocalValue('roadmapProjects', JSON.stringify(roadmapProjects));

    if (settings.theme === 'light' || settings.theme === 'dark') applyTheme(settings.theme);
    if (typeof settings.username === 'string' && settings.username.trim()) {
      const username = settings.username.trim().slice(0, 20);
      usernameEl.textContent = username;
      avatarEl.textContent = username.charAt(0).toUpperCase();
      writeLocalValue('username', username);
    }

    const customBgs = Array.isArray(settings.customBgs) ? settings.customBgs.filter(isSafeImageDataUrl) : [];
    bgType = settings.bgType === 'custom' && customBgs.length ? 'custom' : 'preset';
    bgIndex = Number.isInteger(Number(settings.bgIndex))
      ? Math.min(backgrounds.length - 1, Math.max(0, Number(settings.bgIndex))) : 0;
    customIdx = Number.isInteger(Number(settings.customBgIdx))
      ? Math.min(Math.max(0, customBgs.length - 1), Math.max(0, Number(settings.customBgIdx))) : 0;
    writeLocalValue('bgType', bgType);
    writeLocalValue('bgIndex', bgIndex);
    writeLocalValue('customBgIdx', customIdx);
    writeLocalValue('customBgs', JSON.stringify(customBgs));

    const opacityValue = Number(settings.cardOpacity);
    const cardOpacity = Number.isFinite(opacityValue) ? String(Math.min(1, Math.max(0.3, opacityValue))) : '0.92';
    const cardBlur = String(Math.round((1 - Number(cardOpacity)) * 26));
    writeLocalValue('cardOpacity', cardOpacity);
    writeLocalValue('cardBlur', cardBlur);
    document.documentElement.style.setProperty('--card-opacity', cardOpacity);
    document.documentElement.style.setProperty('--card-blur', cardBlur + 'px');

    const preferredRoadmapId = requestedActiveListId && requestedActiveListId.startsWith('roadmap:')
      ? getRoadmapIdFromListId(requestedActiveListId) : null;
    const canPreserveActiveList = requestedActiveListId === 'roadmap'
      || (preferredRoadmapId && roadmapProjects.some(project => project.id === preferredRoadmapId))
      || (requestedActiveListId && isSmartList(requestedActiveListId))
      || (requestedActiveListId && lists.some(item => item.id === requestedActiveListId));
    activeListId = canPreserveActiveList ? requestedActiveListId : (settings.activeListId || 'tasks');
    if (isRoadmapView(activeListId) && !getActiveRoadmap()) activeListId = 'tasks';
    if (!isRoadmapView(activeListId) && !defaultLists.some(d => d.id === activeListId) && !lists.some(l => l.id === activeListId)) {
      activeListId = 'tasks';
    }
    writeLocalValue('activeListId', activeListId);

    applyBackground();
    saveLocalSnapshot(snapshot);
    switchToList(activeListId);
  } finally {
    suppressSync = false;
  }
}

async function loadCloudSnapshot(user = currentUser) {
  if (!supabaseClient || !user) return null;
  const { data, error } = await supabaseClient
    .from('app_snapshots')
    .select('data, updated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) throw error;
  return data ? { snapshot: data.data, updatedAt: data.updated_at } : null;
}

function cloudRevisionKey(user = currentUser) {
  return user ? `cloudRevision:${user.id}` : null;
}

function saveCloudSnapshot(snapshot) {
  const user = currentUser;
  if (!user) return Promise.resolve();
  const previous = syncPromise || Promise.resolve();
  const operation = previous.catch(() => {}).then(() => persistCloudSnapshot(snapshot, user));
  syncPromise = operation;
  return operation.finally(() => {
    if (syncPromise === operation) syncPromise = null;
  });
}

async function persistCloudSnapshot(snapshot, user) {
  if (!supabaseClient || !user || currentUser?.id !== user.id) return;
  // Detect changes made by another device since this browser last loaded/saved.
  // This is a user-facing guard; the single-row snapshot model cannot merge tasks.
  if (syncReady) {
    const remote = await loadCloudSnapshot(user);
    if (currentUser?.id !== user.id) return;
    const baseline = readLocalValue(cloudRevisionKey(user));
    if (remote && baseline && Date.parse(remote.updatedAt) !== Date.parse(baseline)) {
      const keepLocal = confirm('云端数据已在其他设备更新。点击“确定”用本地数据覆盖云端；点击“取消”加载云端数据。');
      if (!keepLocal) {
        applySnapshot(remote.snapshot);
        writeLocalValue(cloudRevisionKey(user), remote.updatedAt);
        setSyncStatus('已加载其他设备的更新', 'ok');
        return;
      }
    } else if (!remote && baseline) {
      const recreate = confirm('云端快照已不存在。点击“确定”重新上传本地数据；点击“取消”暂停本次同步。');
      if (!recreate) {
        setSyncStatus('同步已暂停，本地数据保留', '');
        return;
      }
    }
  }
  const nextSnapshot = snapshot || buildSnapshot();
  nextSnapshot.updatedAt = new Date().toISOString();
  saveLocalSnapshot(nextSnapshot);

  setSyncStatus('正在同步...', '');
  const { error } = await supabaseClient
    .from('app_snapshots')
    .upsert({
      user_id: user.id,
      data: nextSnapshot,
      updated_at: nextSnapshot.updatedAt,
    }, { onConflict: 'user_id' });

  if (error) throw error;
  if (currentUser?.id !== user.id) return;
  writeLocalValue(cloudRevisionKey(user), nextSnapshot.updatedAt);
  setSyncStatus('已同步', 'ok');
}

function scheduleCloudSync() {
  if (suppressSync || !appBootstrapped) return;
  if (!currentUser || !syncReady) {
    try { saveLocalSnapshot(buildSnapshot()); } catch (e) {}
    return;
  }
  window.clearTimeout(syncTimer);
  syncTimer = window.setTimeout(() => {
    saveCloudSnapshot().catch(() => {
      setSyncStatus('本地已保存，云端同步失败，请点同步重试', 'error');
    });
  }, 900);
}

function handleSignedIn(user) {
  if (currentUser?.id === user.id) {
    if (syncReady) return Promise.resolve();
    if (authInitialization) return authInitialization;
  }
  currentUser = user;
  syncReady = false;
  updateAuthUI();
  setSyncStatus('正在读取云端...', '');
  const operation = resolveSignedIn(user);
  authInitialization = operation;
  return operation.finally(() => {
    if (authInitialization === operation) authInitialization = null;
  });
}

async function resolveSignedIn(user) {
  const navigationRevisionAtStart = navigationRevision;
  try {
    const cloudRecord = await loadCloudSnapshot(user);
    if (currentUser?.id !== user.id) return;
    const cloudSnapshot = cloudRecord && cloudRecord.snapshot;
    const localSnapshot = buildSnapshot();
    const resolvedKey = 'syncResolved:' + user.id;
    const hasResolved = readLocalValue(resolvedKey) === '1';
    let loadedCloudSnapshot = false;

    if (!cloudSnapshot) {
      await saveCloudSnapshot(localSnapshot);
      if (currentUser?.id !== user.id) return;
      writeLocalValue(resolvedKey, '1');
      const saved = await loadCloudSnapshot(user);
      if (currentUser?.id !== user.id) return;
      if (saved) writeLocalValue(cloudRevisionKey(user), saved.updatedAt);
    } else if (hasLocalUserData(localSnapshot) && !hasResolved) {
      const useCloud = confirm('云端已有数据。点击“确定”使用云端数据覆盖本地；点击“取消”上传本地数据覆盖云端。');
      if (useCloud) {
        applySnapshot(cloudSnapshot, { preserveActiveList: navigationRevision !== navigationRevisionAtStart });
        loadedCloudSnapshot = true;
        setSyncStatus('已加载云端数据', 'ok');
      } else {
        await saveCloudSnapshot(localSnapshot);
        if (currentUser?.id !== user.id) return;
      }
      writeLocalValue(resolvedKey, '1');
    } else {
      applySnapshot(cloudSnapshot, { preserveActiveList: navigationRevision !== navigationRevisionAtStart });
      loadedCloudSnapshot = true;
      setSyncStatus('已加载云端数据', 'ok');
    }

    if (cloudRecord && loadedCloudSnapshot) {
      writeLocalValue(cloudRevisionKey(user), cloudRecord.updatedAt);
    }

    syncReady = true;
  } catch (error) {
    // A failed initial read must not enable blind writes over an unknown snapshot.
    syncReady = false;
    setSyncStatus('云端同步初始化失败：' + getErrorMessage(error, '未知错误'), 'error');
    console.error(error);
  }
}

function handleSignedOut() {
  window.clearTimeout(syncTimer);
  currentUser = null;
  syncReady = false;
  authInitialization = null;
  updateAuthUI();
  setSyncStatus('未登录，本地保存', '');
}

function getAuthFields() {
  return {
    email: syncEmail.value.trim(),
    password: syncPassword.value,
  };
}

async function signUp() {
  if (!supabaseClient) return;
  const { email, password } = getAuthFields();
  if (!email || !password) {
    setSyncStatus('请输入邮箱和密码', 'error');
    return;
  }
  setSyncBusy(true);
  setSyncStatus('正在注册...', '');
  try {
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) throw error;
    if (data.session && data.user && (!currentUser || currentUser.id !== data.user.id)) {
      await handleSignedIn(data.user);
      setSyncStatus('注册成功，已同步', 'ok');
    } else {
      setSyncStatus('注册成功，请检查邮箱确认后再登录', 'ok');
    }
  } catch (error) {
    setSyncStatus(error.message || '注册失败', 'error');
  } finally {
    setSyncBusy(false);
  }
}

async function signIn() {
  if (!supabaseClient) return;
  const { email, password } = getAuthFields();
  if (!email || !password) {
    setSyncStatus('请输入邮箱和密码', 'error');
    return;
  }
  setSyncBusy(true);
  setSyncStatus('正在登录...', '');
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data.user && (!currentUser || currentUser.id !== data.user.id)) await handleSignedIn(data.user);
  } catch (error) {
    setSyncStatus(error.message || '登录失败', 'error');
  } finally {
    setSyncBusy(false);
  }
}

async function signOut() {
  if (!supabaseClient) return;
  setSyncBusy(true);
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    handleSignedOut();
  } catch (error) {
    setSyncStatus('退出登录失败：' + getErrorMessage(error, '未知错误'), 'error');
  } finally {
    setSyncBusy(false);
  }
}

async function manualSync() {
  if (!currentUser || !syncReady) {
    setSyncStatus('请先登录', 'error');
    return;
  }
  try {
    await saveCloudSnapshot();
  } catch (error) {
    setSyncStatus('本地已保存，云端同步失败：' + getErrorMessage(error, '未知错误'), 'error');
  }
}

async function initSupabaseSync() {
  updateAuthUI();

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
    setSyncStatus('Supabase 未配置，本地保存', 'error');
    return;
  }

  if (!window.supabase || !window.supabase.createClient) {
    setSyncStatus('Supabase SDK 加载失败', 'error');
    return;
  }

  try {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

    syncLoginBtn.addEventListener('click', signIn);
    syncSignupBtn.addEventListener('click', signUp);
    syncLogoutBtn.addEventListener('click', signOut);
    manualSyncBtn.addEventListener('click', manualSync);
    [syncEmail, syncPassword].forEach(el => {
      el.addEventListener('keydown', event => {
        if (event.key === 'Enter') signIn();
      });
    });

    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') handleSignedOut();
      if (event === 'SIGNED_IN' && session && (!currentUser || currentUser.id !== session.user.id)) {
        handleSignedIn(session.user);
      }
    });

    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;

    if (data.session) await handleSignedIn(data.session.user);
    else handleSignedOut();
  } catch (error) {
    syncReady = false;
    setSyncStatus('初始化云同步失败：' + getErrorMessage(error, '未知错误'), 'error');
    console.error(error);
  }
}
