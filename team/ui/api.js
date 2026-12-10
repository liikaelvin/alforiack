/**
 * api.js —— 页面与后端说话的**唯一出口**（同源；不再有第二个端口）。
 *
 * 三种东西分清楚：
 * 1. 后端接口（`/init/*`、`/turn`、`/chat/log`…）：同源，带 `Authorization: Bearer <token>`，
 *    成功一律 `{code:'ok', result}`（服务层信封），400 是 `{code, reason}`；
 * 2. 启动器控制口（`/__archives`、`/__new`、`/__switch`、`/__delete`、`/__sessions`）：
 *    要动运行目录，只能由启动器做；地址由后端注入到页面（`__XINYUN__.control`），跨源但同在本机；
 * 3. 本机偏好（声明同意、蒙版已看）：存浏览器 localStorage —— 换窗口不丢，换电脑不管。
 */
(function () {
  const CFG = window.__XINYUN__ || {};
  const BASE = CFG.base || '';
  const CONTROL = CFG.control || '';
  const TOKEN = CFG.token || '';

  class ApiError extends Error {
    constructor(code, reason, status, extra) {
      super(reason || code || '调用失败');
      this.code = code || 'error';
      this.reason = reason || '';
      this.status = status;
      this.extra = extra || null;
    }
  }

  async function request(url, options) {
    let response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      throw new ApiError('network', '连不上后台服务：' + (error && error.message ? error.message : error), 0);
    }
    let payload = null;
    const text = await response.text();
    try { payload = text ? JSON.parse(text) : null; } catch { payload = { reason: text }; }
    if (!response.ok) {
      throw new ApiError(payload && payload.code, (payload && payload.reason) || 'HTTP ' + response.status, response.status, payload);
    }
    if (payload && typeof payload === 'object' && 'code' in payload) {
      if (payload.code === 'ok') return payload.result;
      throw new ApiError(payload.code, payload.reason || payload.code, response.status, payload);
    }
    return payload;
  }

  function headers(json) {
    const h = {};
    if (TOKEN) h.Authorization = 'Bearer ' + TOKEN;
    if (json) h['Content-Type'] = 'application/json';
    return h;
  }

  const api = {
    CFG,
    hasControl: CONTROL !== '',
    ApiError,

    get: (path, query) => {
      const qs = query ? '?' + new URLSearchParams(query).toString() : '';
      return request(BASE + path + qs, { headers: headers(false) });
    },
    post: (path, body) => request(BASE + path, { method: 'POST', headers: headers(true), body: JSON.stringify(body || {}) }),

    /* ── 启动器控制口 ── */
    control: (path, method, body) => request(CONTROL + path, {
      method: method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: method === 'POST' ? JSON.stringify(body || {}) : undefined,
    }),
    state: () => api.control('/__state'),
    archives: () => api.control('/__archives'),
    newArchive: (name) => api.control('/__new', 'POST', { name: name || '' }),
    switchArchive: (id) => api.control('/__switch', 'POST', { id }),
    renameArchive: (id, name) => api.control('/__rename', 'POST', { id, name }),
    deleteArchive: (id) => api.control('/__delete', 'POST', { id }),
    /* 〔2026-12-09〕删掉 30 分钟内的档案可以恢复 */
    restoreArchive: (id) => api.control('/__restore', 'POST', { id }),
    sessions: () => api.control('/__sessions'),

    /* ── 后端接口 ── */
    health: () => api.get('/health'),
    bootState: () => api.get('/boot/state'),
    initState: () => api.get('/init/state'),
    initWorld: () => api.get('/init/world'),
    profile: (payload) => api.post('/init/profile', payload),
    render: (freeText, deadlineEpochSeconds, profile) => api.post('/init/render', { freeText, deadlineEpochSeconds, profile }),
    renderConfirm: (items) => api.post('/init/render/confirm', { items }),
    feedback: (payload) => api.post('/feedback', payload),
    writeArchive: (payload) => api.post('/init/archive', payload),
    compile: () => api.post('/init/compile', {}),
    confirm: (atEpochSeconds) => api.post('/init/confirm', { atEpochSeconds }),
    turn: (sentence, messageId) => api.post('/turn', {
      sentence,
      messageId,
      deadlineEpochSeconds: Math.floor(Date.now() / 1000) + 600,
    }),
    chatLog: (limit) => api.get('/chat/log', { limit: String(limit || 200) }),
    /* 这一轮她做到哪一步（只读、进程内）；页面上「她在想／在翻记忆／在整理」就靠它 */
    turnState: () => api.get('/turn/state'),
    /* 她还在想的时候插一句（递进当前这一轮） */
    steer: (text) => api.post('/turn/steer', { text }),
    /* 「这句不对」：原句＋她的回复＋备注，只留在本机 app/runtime/feedback.jsonl */
    feedback: (payload) => api.post('/feedback', payload),
    selfMemory: () => api.get('/self/memory'),
    models: () => api.get('/v1/models'),
    /* 本机偏好（声明同意／蒙版已看／模型配置）：落在产品 state/preferences.json，不只活在浏览器里 */
    prefs: () => api.get('/ui/prefs'),
    savePrefs: (patch) => api.post('/ui/prefs', patch),
    providerModels: () => api.get('/ui/models'),
    modelStatus: () => api.get('/ui/model-status'),
    worldNow: (query) => api.get('/ui/world-now', query),
  };

  window.api = api;
  window.ApiError = ApiError;
})();
