const AXES = [
  { id:'S1', group:'rel', q:'被丢下的时候，TA怕不怕？', left:'一点也不怕被丢下', right:'很怕被丢下' },
  { id:'S2', group:'rel', q:'难受的时候，TA是往你这边靠，还是自己扛？', left:'很难自己扛，先找你', right:'很能自己扛，不找你' },
  { id:'S3', group:'rel', q:'TA想不想跟你更近？', left:'离得很远', right:'离得很近' },
  { id:'S4', group:'rel', q:'TA认不认这段关系要长期走下去？', left:'完全没想过长期', right:'很确定要长期走下去' },
  { id:'S5', group:'rel', q:'TA信不信你？', left:'很不信', right:'很信' },
  { id:'S6', group:'rel', q:'TA想不想你？', left:'很不想', right:'很想' },
  { id:'S7', group:'base', q:'平时TA的心情是亮的还是暗的？', left:'平时心情偏淡', right:'平时心情偏亮' },
  { id:'S8', group:'base', q:'平时TA心里沉不沉？', left:'心里很少沉下去', right:'心里常常沉下去' },
  { id:'P1', group:'per', q:'一点风吹草动，TA心里会不会立刻翻起来？', left:'很钝，天塌下来也不慌', right:'很薄，一点风吹草动就翻起来' },
  { id:'P2', group:'per', q:'生气之后，TA多久能缓过来？', left:'很快就缓过来：气过一阵自己就散，不隔夜', right:'很久都缓不过来：嘴上说没事，那口气一直拖着' },
  { id:'P3', group:'per', q:'新东西TA接不接？', left:'很抗拒新的：菜单换一道先皱眉', right:'很愿意试新的：没想法也先上手再说' },
  { id:'P4', group:'per', q:'TA按不按计划来？', left:'很随性：说好的时间能拖就拖', right:'很刻板：行程表精确到分钟' },
  { id:'P5', group:'per', q:'有人凑近你，TA会不会受不了？', left:'很大度：谁来凑近都无所谓', right:'很爱吃醋：多看你一眼都要问到底' }
];

const AXIS_GROUPS = { rel: '关系位置', base: '底色', per: '性格' };
const RADAR_REST = [
  { id: 'emo_joy', name: '喜悦' }, { id: 'emo_sadness', name: '悲伤' }, { id: 'emo_acceptance', name: '接纳' },
  { id: 'emo_disgust', name: '厌恶' }, { id: 'emo_fear', name: '恐惧' }, { id: 'emo_anger', name: '愤怒' },
  { id: 'emo_surprise', name: '惊讶' }, { id: 'emo_relief', name: '舒缓' }, { id: 'emo_approach', name: '趋近' },
  { id: 'emo_distance', name: '疏离' }
];
const RADAR_AFF = [
  { id: 'aff_intimacy', name: '亲密感' }, { id: 'aff_commitment', name: '承诺感' }, { id: 'aff_trust', name: '信任' },
  { id: 'aff_longing', name: '渴望' }, { id: 'aff_attach_anx', name: '依恋焦虑' }, { id: 'aff_attach_avo', name: '依恋回避' }
];

const RACE_SYSTEMS = [
  { key: 'arknights', label: '明日方舟', races: ['阿戈尔', '萨卡兹', '萨科塔', '菲林', '鲁珀', '佩洛', '沃尔珀', '卡普里尼', '埃拉菲亚', '杜林', '阿斯兰', '乌萨斯', '库兰塔', '黎博利', '卡特斯', '瓦伊凡', '萨弗拉', '曼提柯', '鬼', '龙', '扎拉克', '匹特拉姆', '安努拉', '阿纳缇', '福德', '阿达克利斯', '伊特拉', '瑞柏巴', '奇美拉', '机器人', '塞拉托'] },
  { key: 'zzz', label: '绝区零', races: ['人类', '希人（狼）', '希人（猫）', '希人（鼠）', '希人（兔）', '希人（熊）', '希人（犬）', '希人（鲨鱼）', '希人（牛）', '希人（羽）', '希人（狐）', '智能构造体', '邦布', '智能体'] }
];
const ICONS = {
  gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.6 2.6-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21h-3.6v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L5 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3.6v-3.6h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L5 7.4l2.6-2.6.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3.4h3.6v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19 7.4l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2V14h-.2a1.7 1.7 0 0 0-1.6 1z"/></svg>',
  send: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M21 3 10 14"/><path d="m21 3-6.5 18-4.5-7-7-4.5L21 3z"/></svg>',
  plus: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 5v14M5 12h14"/></svg>',
  info: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
  back: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m15 18-6-6 6-6"/></svg>',
  arrow: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m5 12 4 4L19 6"/></svg>'
};

const state = {
  screen: 'splash',
  renderedScreen: null,
  legal: false,
  coachSeen: false,
  model: { configured: false, key: '', models: [], selected: '', reasoning: '默认', status: 'idle' },
  archives: [],
  currentId: null,
  step: 1,
  coach: 0,
  form: { name: '', sex: '', raceMode: '', raceSystem: 'arknights', raceName: '', raceCustom: '', race: '', age: '', roles: [], roleInput: '', callTas: [], userName: '', userSex: '', userBirth: '', callYous: [] },
  world: { sync: false, syncState: 'off', nature: '', culture: '', locked: false },
  axes: Object.fromEntries(AXES.map((a) => [a.id, 0])),
  axesTouched: Object.fromEntries(AXES.map((a) => [a.id, false])),
  prose: '',
  memos: [],
  rendering: false,
  settings: false,
  dshOpen: false,
  dshBound: false,
  deleteOpen: false,
  deleteInput: '',
  modelOpen: false,
  typing: false,
  bootTimer: null,
  syncTimer: null
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const raceValue = () => state.form.raceMode === 'system' ? state.form.raceName : state.form.raceMode === 'custom' ? state.form.raceCustom.trim() : '';
const syncRace = () => { state.form.race = raceValue(); };
const currentArchive = () => state.archives.find((a) => a.id === state.currentId) || null;
const displayName = (archive) => archive && archive.name ? archive.name : '未命名';
const tone = (value) => (value > 0.4 ? '偏右' : value < -0.4 ? '偏左' : '中間');

function toast(text) {
  const node = $('#toast');
  node.textContent = text;
  node.classList.add('show');
  clearTimeout(node._timer);
  node._timer = setTimeout(() => node.classList.remove('show'), 1900);
}

function modelLabel() {
  return state.model.selected || '默认模型';
}

function allStepsEligible() {
  return stepEligible(1) && stepEligible(2) && stepEligible(3) && stepEligible(4) && stepEligible(5);
}

function stepEligible(index) {
  if (index === 1) return Boolean(state.form.sex && state.form.age);
  if (index === 2) return true;
  if (index === 3) return state.world.sync ? state.world.syncState === 'synced' : Boolean(state.world.nature && state.world.culture);
  if (index === 4) return AXES.every((a) => state.axesTouched[a.id]);
  if (index === 5) return true;
  if (index === 6) return allStepsEligible();
  return false;
}

function render() {
  const app = $('#app');
  const screenChanged = state.renderedScreen !== state.screen;
  if (state.screen === 'splash') app.innerHTML = splashView();
  else if (state.screen === 'legal') app.innerHTML = legalView();
  else if (state.screen === 'model') app.innerHTML = modelView();
  else if (state.screen === 'welcome') app.innerHTML = welcomeView();
  else if (state.screen === 'onboard') app.innerHTML = onboardView();
  else if (state.screen === 'chat') app.innerHTML = chatView();
  else app.innerHTML = welcomeView();
  const view = app.firstElementChild;
  if (view && !screenChanged) {
    view.classList.add('no-replay');
    view.style.animation = 'none';
    view.style.opacity = '1';
    view.style.transform = 'none';
  }
  state.renderedScreen = state.screen;
  bindView();
  renderCoach();
  if (state.screen === 'onboard' && state.step === 4) drawRadar();
}

function renderOnboardContent() {
  if (state.screen !== 'onboard') { render(); return; }
  const row = $('.steps-row');
  if (row) row.innerHTML = stepDots().replace('<div class="steps-row">', '').replace('</div>', '');
  const label = $('.onboard-top .muted');
  if (label) label.textContent = `第 ${state.step}/6`;
  const body = $('.step-body');
  if (body) {
    body.innerHTML = stepBody();
    body.style.animation = 'none';
  }
  bindOnboard();
  if (state.step === 4) drawRadar();
}

function bindView() {
  if (state.screen === 'legal') bindLegal();
  else if (state.screen === 'model') bindModel();
  else if (state.screen === 'welcome') bindWelcome();
  else if (state.screen === 'onboard') bindOnboard();
  else if (state.screen === 'chat') bindChat();
}

function splashView() {
  return `<div class="view splash"><div class="splash-inner"><div class="brand">方寸心云</div><div class="brand-sub">XINYUN</div><div class="progress"><i></i></div><div class="splash-text">正在同步时间与记忆…</div></div></div>`;
}

function legalView() {
  return `<div class="view center-page"><div class="sheet narrow">
    <h1>开始之前</h1>
    <div class="legal-title">用户须知</div><div class="legal-block"></div>
    <div class="legal-title">隐私声明</div><div class="legal-block"></div>
    <label class="checkline"><input type="checkbox" id="legal-check"><span>我已阅读并同意《用户须知》和《隐私声明》</span></label>
    <div class="sheet-actions"><button class="btn primary" id="legal-next" disabled>我已了解，继续</button></div>
  </div></div>`;
}

function bindLegal() {
  const check = $('#legal-check');
  const next = $('#legal-next');
  check.addEventListener('change', () => { next.disabled = !check.checked; });
  next.addEventListener('click', () => {
    if (!check.checked) return;
    state.legal = true;
    state.screen = state.model.configured ? (state.archives.length ? 'chat' : 'welcome') : 'model';
    render();
  });
}

function modelView() {
  const models = state.model.models;
  const options = models.length
    ? models.map((m) => `<option value="${esc(m)}" ${state.model.selected === m ? 'selected' : ''}>${esc(m)}</option>`).join('')
    : '<option value="">填写 API Key 后获取</option>';
  const status = state.model.status;
  return `<div class="view center-page"><div class="sheet narrow">
    <h1>先配置模型</h1>
    <p class="lead">当前版本仅支持 DeepSeek。</p>
    <div class="field"><span class="field-label">API Key</span>
      <div class="key-row"><input class="input" id="api-key" type="password" placeholder="sk-…" value="${esc(state.model.key)}"><button class="btn" id="fetch-models">获取模型</button></div>
      <span class="hint">只用于请求模型；不会写进对话或提示词。</span>
    </div>
    <div class="grid-2">
      <div class="field"><span class="field-label">模型</span><select class="select" id="model-select">${options}</select></div>
      <div class="field"><span class="field-label">思考等级</span><select class="select" id="reasoning-select">
        ${['默认', '低', '中', '高'].map((x) => `<option ${state.model.reasoning === x ? 'selected' : ''}>${x}</option>`).join('')}
      </select></div>
    </div>
    <div class="row between" style="margin-top:6px">
      <span class="model-status ${status === 'error' ? 'error' : status === 'ok' ? 'ok' : ''}" id="model-status">${status === 'loading' ? '<span class="spinner"></span> 获取中…' : status === 'testing' ? '<span class="spinner"></span> 测试中…' : status === 'ok' ? '连接成功' : status === 'error' ? '获取失败，请检查 Key' : '未测试'}</span>
      <button class="btn primary" id="save-model" ${models.length ? '' : 'disabled'}>测试并保存</button>
    </div>
    <p class="hint" style="margin-top:12px">这里设置的是默认项；之后每个角色可以在对话页单独切换。</p>
  </div></div>`;
}

function bindModel() {
  const key = $('#api-key');
  key.addEventListener('input', () => { state.model.key = key.value.trim(); });
  $('#fetch-models').addEventListener('click', () => {
    if (!key.value.trim()) { toast('先填写 API Key'); key.focus(); return; }
    state.model.status = 'loading';
    render();
    setTimeout(() => {
      state.model.models = ['deepseek-chat', 'deepseek-reasoner'];
      state.model.selected = state.model.models[0];
      state.model.reasoning = '默认';
      state.model.status = 'ok';
      render();
    }, 850);
  });
  const select = $('#model-select');
  if (select) select.addEventListener('change', () => { state.model.selected = select.value; });
  const reason = $('#reasoning-select');
  if (reason) reason.addEventListener('change', () => { state.model.reasoning = reason.value; });
  const save = $('#save-model');
  save.addEventListener('click', () => {
    if (!state.model.key || !state.model.selected) return;
    state.model.status = 'testing';
    render();
    setTimeout(() => {
      state.model.configured = true;
      state.model.status = 'ok';
      state.screen = state.archives.length ? 'chat' : 'welcome';
      render();
    }, 900);
  });
}

function welcomeView() {
  return `<div class="view center-page"><div class="sheet narrow" style="text-align:center;padding:48px 32px">
    <div style="font-size:26px;letter-spacing:.35em;color:var(--accent);text-indent:.35em">欢  迎</div>
    <p class="lead" style="margin:14px 0 26px">来建造你的第一个角色吧</p>
    <button class="btn primary arrow" id="welcome-next" aria-label="开始">${ICONS.arrow}</button>
  </div></div>`;
}

function bindWelcome() {
  $('#welcome-next').addEventListener('click', () => {
    state.screen = 'onboard';
    state.step = 1;
    state.coach = state.coachSeen ? 0 : 1;
    render();
  });
}

function stepDots() {
  return `<div class="steps-row">${[1, 2, 3, 4, 5, 6].map((i) => `<button class="step-dot ${stepEligible(i) ? 'done' : ''} ${state.step === i ? 'current' : ''}" data-step="${i}" aria-label="第 ${i} 步">${i}</button>${i < 6 ? '<span class="step-sep">—</span>' : ''}`).join('')}</div>`;
}

function onboardView() {
  return `<div class="view onboard">
    <div class="onboard-top"><span class="onboard-title">建档</span>${state.archives.length > 0 ? '<button class="btn sm cancel-btn" id="cancel-archive">← 取消</button>' : ''}${stepDots()}<span class="muted" style="margin-left:12px;font-size:11px">第 ${state.step}/6</span></div>
    <div class="onboard-main"><div class="step-body">${stepBody()}</div></div>
  </div>`;
}

function stepBody() {
  const commonFoot = (primaryLabel) => `<div class="step-foot"><button class="btn ghost" id="step-prev" ${state.step === 1 ? 'disabled' : ''}>${ICONS.back} 上一步</button><button class="btn primary" id="step-next" ${state.step === 6 && !allStepsEligible() ? 'disabled' : ''}>${primaryLabel || '下一步'}</button></div>`;
  if (state.step === 1) {
    return `<div class="step-card"><h2>角色基本信息</h2><p class="step-sub">名字可以空着；性别和年龄必填。</p>
      <div class="grid-2">
        <div class="field"><span class="field-label">名字</span><input class="input" data-field="name" placeholder="名字（2–12 字）" value="${esc(state.form.name)}"></div>
        <div class="field"><span class="field-label">生理性别 <em>*</em></span><div class="seg">${['女', '男', '其他'].map((x) => `<button type="button" data-sex="${x}" class="${state.form.sex === x ? 'on' : ''}">${x}</button>`).join('')}</div></div>
      </div>
      <div class="field"><span class="field-label">种族</span><div class="seg">${[['system','从体系里选'],['custom','自己填']].map(([v,t]) => `<button type="button" data-race-mode="${v}" class="${state.form.raceMode === v ? 'on' : ''}">${t}</button>`).join('')}</div>
        ${state.form.raceMode === 'system' ? `<div class="grid-2" style="margin-top:8px"><select class="select" id="race-system">${RACE_SYSTEMS.map((r) => `<option value="${r.key}" ${state.form.raceSystem === r.key ? 'selected' : ''}>${r.label}</option>`).join('')}</select><select class="select" id="race-name"><option value="">未选</option>${(RACE_SYSTEMS.find((r) => r.key === state.form.raceSystem) || RACE_SYSTEMS[0]).races.map((r) => `<option ${state.form.raceName === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>` : ''}
        ${state.form.raceMode === 'custom' ? `<input class="input" style="margin-top:8px" id="race-custom" placeholder="随便写，例如：鲸鱼娘、黎博利、赛博幽灵" value="${esc(state.form.raceCustom)}">` : ''}
        <p class="hint">不选、或选了不填，就当没填。</p></div>
      <div class="grid-2">
        <div class="field"><span class="field-label">创生日期（建档当天）</span><input class="input" value="${new Date().toISOString().slice(0, 10)}" disabled></div>
        <div class="field"><span class="field-label">创生年龄 <em>*</em></span><input class="input" type="number" min="0" data-field="age" placeholder="数字，例如：17" value="${esc(state.form.age)}"></div>
      </div>
      <div class="field"><span class="field-label">社会身份／职业</span><div class="tagfield" id="role-tags">${state.form.roles.map((r, i) => `<span class="chip">${esc(r)}<button data-role-del="${i}">×</button></span>`).join('')}<input id="role-input" placeholder="回车添加，例如：同学"></div></div>
      <div class="field"><span class="field-label">你怎么称呼TA</span><div class="tagfield" id="call-ta-tags">${state.form.callTas.map((r, i) => `<span class="chip">${esc(r)}<button data-call-ta-del="${i}">×</button></span>`).join('')}<input id="call-ta-input" placeholder="输入后回车加入"></div><p class="hint">最多三个，几个叫法都是你。</p></div>
      ${commonFoot()}</div>`;
  }
  if (state.step === 2) {
    return `<div class="step-card"><h2>你</h2><p class="step-sub">都可以空着；空着时，你对她来说就是陌生人。</p>
      <div class="grid-2">
        <div class="field"><span class="field-label">名字</span><input class="input" data-field="userName" placeholder="你的名字" value="${esc(state.form.userName)}"></div>
        <div class="field"><span class="field-label">生理性别</span><div class="seg">${['女', '男', '其他'].map((x) => `<button type="button" data-user-sex="${x}" class="${state.form.userSex === x ? 'on' : ''}">${x}</button>`).join('')}</div></div>
      </div>
      <div class="grid-2">
        <div class="field"><span class="field-label">生日</span><input class="input" type="date" data-field="userBirth" value="${esc(state.form.userBirth)}"></div>
        <div class="field"><span class="field-label">TA怎么称呼你</span><div class="tagfield" id="call-tags">${state.form.callYous.map((r, i) => `<span class="chip">${esc(r)}<button data-call-del="${i}">×</button></span>`).join('')}<input id="call-input" placeholder="回车添加，比如 TA 会叫你什么"></div><p class="hint">最多三个。</p></div>
      </div>
      ${commonFoot()}</div>`;
  }
  if (state.step === 3) {
    const disabled = state.world.sync ? 'disabled' : '';
    const syncText = state.world.syncState === 'syncing' ? '<span class="spinner"></span> 正在同步城市级定位…' : state.world.syncState === 'synced' ? '同步成功：杭州 · 阴 · 深夜' : '关闭（手动世界）';
    return `<div class="step-card"><h2>世界设置</h2><p class="step-sub">现实同步只管地理与天气；时段始终按本地现实时钟。</p>
      <div class="row between" style="margin-bottom:12px"><span class="field-label" style="font-size:13px;color:var(--ink)">现实同步</span><div class="toggle"><button data-sync="off" class="${state.world.sync ? '' : 'on'}">关</button><button data-sync="on" class="${state.world.sync ? 'on' : ''}">开</button></div></div>
      <div class="sync-notice">开启需要抓取城市级 IP，只用于城市级定位与天气，不保存精确地址。开启后自然、人文置灰；建档完成后世界设置不可更改。</div>
      <div class="grid-2">
        <div class="field ${state.world.sync ? 'disabled' : ''}"><span class="field-label">自然 <em>*</em></span><select class="select" id="nature-select" ${disabled}><option value="">未选</option>${['山地', '内陆平原', '海洋性', '高纬'].map((x) => `<option ${state.world.nature === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field ${state.world.sync ? 'disabled' : ''}"><span class="field-label">人文 <em>*</em></span><select class="select" id="culture-select" ${disabled}><option value="">未选</option>${['孤居', '乡镇', '城市', '府邸'].map((x) => `<option ${state.world.culture === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      </div>
      <div class="field"><span class="field-label">时段</span><input class="input" value="夜（本地时钟）" disabled></div>
      <div class="sync-status ${state.world.syncState === 'synced' ? 'ok' : ''}">${syncText}</div>
      ${commonFoot()}</div>`;
  }
  if (state.step === 4) {
    const axisBlock = (group) => `<div class="axis-group"><div class="axis-group-title">${AXIS_GROUPS[group]}</div>${AXES.filter((a) => a.group === group).map((a) => `<div class="axis ${state.axesTouched[a.id] ? 'touched' : ''}" data-axis="${a.id}"><span class="axis-label"><b>${esc(a.q)}</b><span class="faint">${esc(a.left)} / ${esc(a.right)}</span></span><input type="range" min="-3" max="3" step="1" value="${state.axes[a.id]}" data-range="${a.id}"><span class="axis-val">${state.axesTouched[a.id] ? (state.axes[a.id] > 0 ? '+' : '') + state.axes[a.id] : '未拖'}</span></div>`).join('')}</div>`;
    return `<div class="step-card"><h2>关系位置、底色、性格</h2><p class="step-sub">13 根轴都要拖一下；雷达只展示，不额外必填。</p>
      <div class="radar-wrap"><div class="axes-list" style="flex:1">${['rel', 'base', 'per'].map(axisBlock).join('')}</div>
      <div class="radar-stack"><div class="radar-box" id="radar-rest">${radarSvg(RADAR_REST, restValues())}<p class="hint" style="text-align:center">安静时的底子</p></div><div class="radar-box" id="radar-aff">${radarSvg(RADAR_AFF, affValues())}<p class="hint" style="text-align:center">此刻的心情</p></div></div></div>
      ${commonFoot()}</div>`;
  }
  if (state.step === 5) {
    return `<div class="step-card"><h2>自由描述</h2><p class="step-sub">上面没问到的，写在这里；初始记忆在渲染后直接列出。</p>
      <div class="field"><span class="field-label">上面没问到的补充</span><textarea class="textarea" id="prose" placeholder="只写上面没问到的：TA 去过哪、发生过什么、喜欢或讨厌什么、你有什么习惯与偏好……">${esc(state.prose)}</textarea><p class="hint" id="prose-count">已写 ${Array.from(state.prose).length} 字</p></div>
      <div class="row" style="margin:2px 0 12px"><button class="btn" id="render-memos">${state.rendering ? '<span class="spinner"></span> 渲染中' : '模型渲染'}</button><span class="rendering muted">${state.rendering ? '正在整理成条目…' : state.memos.length ? '已生成 ' + state.memos.length + ' 条' : ''}</span></div>
      <div class="two">
        <div class="field"><span class="field-label">她记得的</span><div class="draft-list" id="memo-cog">${memoList('认知层')}</div></div>
        <div class="field"><span class="field-label">她想记下的</span><div class="draft-list" id="memo-mem">${memoList('记忆库')}</div></div>
      </div>
      ${commonFoot()}</div>`;
  }
  const missing = [];
  if (!stepEligible(1)) missing.push('角色：性别 + 年龄');
  if (!stepEligible(3)) missing.push(state.world.sync ? '世界：首次同步未成功' : '世界：自然 + 人文');
  if (!stepEligible(4)) missing.push('性格：13 根轴未拖完');
  return `<div class="step-card"><h2>确认</h2><p class="step-sub">只有这一页会阻止建档。</p>
    <div class="confirm-list">
      <div class="confirm-line"><span>名字</span><span>${esc(state.form.name || '未命名')}</span></div>
      <div class="confirm-line"><span>性别 / 种族 / 年龄</span><span>${esc(state.form.sex || '—')} / ${esc(state.form.race || '—')} / ${esc(state.form.age || '—')}</span></div>
      <div class="confirm-line"><span>你的称呼</span><span>${esc(state.form.callYous.length ? state.form.callYous.join('、') : '—')}</span></div>
      <div class="confirm-line"><span>世界设置</span><span>${state.world.sync ? '现实同步' : '手动世界'} · ${state.world.syncState === 'synced' ? '已同步' : '未同步'}</span></div>
      <div class="confirm-line"><span>性格轴</span><span>${AXES.filter((a) => state.axesTouched[a.id]).length}/13</span></div>
      <div class="confirm-line"><span>初始记忆</span><span>${state.memos.filter((m) => m.checked).length} 条</span></div>
    </div>
    ${missing.length ? `<div class="missing">还不能建档：${esc(missing.join('；'))}</div>` : ''}
    ${commonFoot('确认开始')}</div>`;
}

function memoList(kind) {
  const items = state.memos.map((m, i) => ({ m, i })).filter(({ m }) => m.kind === kind);
  if (items.length === 0) return '<div class="draft-empty">模型渲染后，条目会显示在这里</div>';
  return items.map(({ m, i }) => `<label class="draft-row"><input type="checkbox" data-memo="${i}" ${m.checked ? 'checked' : ''}><span>${esc(m.text)}</span><span class="tag">${esc(m.kind)}</span></label>`).join('');
}

function bindOnboard() {
  const cancel = $('#cancel-archive');
  if (cancel) cancel.addEventListener('click', () => {
    resetForm();
    if (!state.currentId && state.archives.length > 0) state.currentId = state.archives[0].id;
    state.screen = 'chat';
    render();
  });
  $$('.step-dot').forEach((dot) => dot.addEventListener('click', () => { state.step = Number(dot.dataset.step); state.coach = 0; renderOnboardContent(); }));
  const prev = $('#step-prev');
  if (prev) prev.addEventListener('click', () => { if (state.step > 1) { state.step -= 1; renderOnboardContent(); } });
  const next = $('#step-next');
  if (next) next.addEventListener('click', () => {
    if (state.step < 6) { state.step += 1; renderOnboardContent(); return; }
    if (!allStepsEligible()) { toast('还有条件没满足'); return; }
    createArchive();
  });
  $$('[data-field]').forEach((input) => input.addEventListener('input', () => {
    state.form[input.dataset.field] = input.value;
    refreshDots();
  }));
  $$('[data-sex]').forEach((btn) => btn.addEventListener('click', () => { state.form.sex = btn.dataset.sex; renderOnboardContent(); }));
  $$('[data-user-sex]').forEach((btn) => btn.addEventListener('click', () => { state.form.userSex = btn.dataset.userSex; renderOnboardContent(); }));
  $$('[data-race-mode]').forEach((btn) => btn.addEventListener('click', () => {
    state.form.raceMode = btn.dataset.raceMode;
    state.form.raceName = state.form.raceMode === 'system' ? state.form.raceName : state.form.raceName;
    syncRace();
    renderOnboardContent();
  }));
  const raceSystem = $('#race-system');
  if (raceSystem) raceSystem.addEventListener('change', () => { state.form.raceSystem = raceSystem.value; state.form.raceName = ''; syncRace(); renderOnboardContent(); });
  const raceName = $('#race-name');
  if (raceName) raceName.addEventListener('change', () => { state.form.raceName = raceName.value; syncRace(); refreshDots(); });
  const raceCustom = $('#race-custom');
  if (raceCustom) raceCustom.addEventListener('input', () => { state.form.raceCustom = raceCustom.value; syncRace(); });
  const roleInput = $('#role-input');
  if (roleInput) roleInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const value = roleInput.value.trim();
    if (!value) return;
    if (state.form.roles.length >= 3) { toast('最多三个'); return; }
    state.form.roles.push(value);
    renderOnboardContent();
  });
  $$('[data-role-del]').forEach((btn) => btn.addEventListener('click', () => { state.form.roles.splice(Number(btn.dataset.roleDel), 1); renderOnboardContent(); }));
  const callTaInput = $('#call-ta-input');
  if (callTaInput) callTaInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const value = callTaInput.value.trim();
    if (!value) return;
    if (state.form.callTas.length >= 3) { toast('最多三个'); return; }
    state.form.callTas.push(value);
    renderOnboardContent();
  });
  $$('[data-call-ta-del]').forEach((btn) => btn.addEventListener('click', () => { state.form.callTas.splice(Number(btn.dataset.callTaDel), 1); renderOnboardContent(); }));
  const callInput = $('#call-input');
  if (callInput) callInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const value = callInput.value.trim();
    if (!value) return;
    if (state.form.callYous.length >= 3) { toast('最多三个称呼'); return; }
    state.form.callYous.push(value);
    renderOnboardContent();
  });
  $$('[data-call-del]').forEach((btn) => btn.addEventListener('click', () => { state.form.callYous.splice(Number(btn.dataset.callDel), 1); renderOnboardContent(); }));
  const nature = $('#nature-select');
  if (nature) nature.addEventListener('change', () => { state.world.nature = nature.value; refreshDots(); });
  const culture = $('#culture-select');
  if (culture) culture.addEventListener('change', () => { state.world.culture = culture.value; refreshDots(); });
  $$('[data-sync]').forEach((btn) => btn.addEventListener('click', () => setSync(btn.dataset.sync === 'on')));
  $$('[data-range]').forEach((range) => range.addEventListener('input', () => {
    const id = range.dataset.range;
    state.axes[id] = Number(range.value);
    state.axesTouched[id] = true;
    const axis = range.closest('.axis');
    if (axis) {
      axis.classList.add('touched');
      const val = axis.querySelector('.axis-val');
      if (val) val.textContent = (Number(range.value) > 0 ? '+' : '') + range.value;
    }
    drawRadar();
    refreshDots();
  }));
  const prose = $('#prose');
  if (prose) prose.addEventListener('input', () => { state.prose = prose.value; const count = $('#prose-count'); if (count) count.textContent = `已写 ${Array.from(prose.value).length} 字`; });
  const renderBtn = $('#render-memos');
  if (renderBtn) renderBtn.addEventListener('click', renderMemos);
  $$('[data-memo]').forEach((box) => box.addEventListener('change', () => { state.memos[Number(box.dataset.memo)].checked = box.checked; }));
}

function refreshDots() {
  $$('.step-dot').forEach((dot) => {
    const i = Number(dot.dataset.step);
    const wasDone = dot.classList.contains('done');
    const nowDone = stepEligible(i);
    dot.classList.toggle('done', nowDone);
    dot.classList.toggle('current', i === state.step);
    if (!wasDone && nowDone) {
      dot.classList.add('pop');
      setTimeout(() => dot.classList.remove('pop'), 420);
    }
  });
  const next = $('#step-next');
  if (next && state.step === 6) next.disabled = !allStepsEligible();
}

function setSync(on) {
  if (state.world.sync === on && state.world.syncState !== 'off') return;
  state.world.sync = on;
  if (!on) {
    state.world.syncState = 'off';
    renderOnboardContent();
    return;
  }
  state.world.syncState = 'syncing';
  renderOnboardContent();
  clearTimeout(state.syncTimer);
  state.syncTimer = setTimeout(() => {
    if (!state.world.sync) return;
    state.world.syncState = 'synced';
    renderOnboardContent();
  }, 1000);
}

function renderMemos() {
  if (state.rendering) return;
  state.rendering = true;
  renderOnboardContent();
  setTimeout(() => {
    state.rendering = false;
    state.memos = [
      { text: '来自龙门，做过警察。', kind: '认知层', checked: true },
      { text: '和小 K 同居，喜欢吃甜食。', kind: '记忆库', checked: true },
      { text: '拒绝不了别人的请求。', kind: '记忆库', checked: true }
    ];
    renderOnboardContent();
  }, 1000);
}

function axisValue(id) {
  return state.axesTouched[id] ? Math.max(0.08, (Number(state.axes[id]) + 3) / 6) : 0.08;
}
function restValues() {
  return RADAR_REST.map((d) => {
    if (d.id === 'emo_joy') return axisValue('S7');
    if (d.id === 'emo_sadness') return axisValue('S8');
    return 0.08;
  });
}
function affValues() {
  const map = { aff_intimacy: 'S3', aff_commitment: 'S4', aff_trust: 'S5', aff_longing: 'S6', aff_attach_anx: 'S1', aff_attach_avo: 'S2' };
  return RADAR_AFF.map((d) => axisValue(map[d.id]));
}
function radarSvg(dims, values) {
  const W = 260;
  const H = 200;
  const cx = W / 2;
  const cy = H / 2;
  const r = 58;
  const labelR = r + 22;
  const points = dims.map((d, i) => {
    const angle = -Math.PI / 2 + (i / dims.length) * Math.PI * 2;
    const radius = 12 + (values[i] ?? 0.08) * (r - 12);
    return `${(cx + Math.cos(angle) * radius).toFixed(1)},${(cy + Math.sin(angle) * radius).toFixed(1)}`;
  }).join(' ');
  const rings = [1 / 3, 2 / 3, 1].map((k) => `<polygon points="${dims.map((d, i) => { const a = -Math.PI / 2 + (i / dims.length) * Math.PI * 2; return `${(cx + Math.cos(a) * r * k).toFixed(1)},${(cy + Math.sin(a) * r * k).toFixed(1)}`; }).join(' ')}" fill="none" stroke="#e6dccd" stroke-width=".7"/>`).join('');
  const spokes = dims.map((d, i) => {
    const angle = -Math.PI / 2 + (i / dims.length) * Math.PI * 2;
    return `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(angle) * r).toFixed(1)}" y2="${(cy + Math.sin(angle) * r).toFixed(1)}" stroke="#ddd2c2" stroke-width=".6"/>`;
  }).join('');
  const labels = dims.map((d, i) => {
    const angle = -Math.PI / 2 + (i / dims.length) * Math.PI * 2;
    const x = cx + Math.cos(angle) * labelR;
    const y = cy + Math.sin(angle) * labelR + 2.5;
    const cos = Math.cos(angle);
    const anchor = Math.abs(cos) < 0.25 ? 'middle' : cos > 0 ? 'start' : 'end';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}" font-size="7.5" fill="#7d7568">${esc(d.name)}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="她的样子">${rings}${spokes}<polygon points="${points}" fill="rgba(139,107,69,.16)" stroke="#8b6b45" stroke-width="1.1"/>${labels}<circle cx="${cx}" cy="${cy}" r="2" fill="#8b6b45"/></svg>`;
}

function drawRadar() {
  const rest = $('#radar-rest');
  if (rest) rest.innerHTML = radarSvg(RADAR_REST, restValues());
  const aff = $('#radar-aff');
  if (aff) aff.innerHTML = radarSvg(RADAR_AFF, affValues());
}

function createArchive() {
  const archive = {
    id: 'a-' + Date.now().toString(36),
    name: state.form.name.trim(),
    sex: state.form.sex,
    race: raceValue(),
    age: state.form.age,
    callYous: state.form.callYous,
    callTas: state.form.callTas,
    model: state.model.selected,
    reasoning: state.model.reasoning,
    world: { ...state.world },
    axes: { ...state.axes },
    memos: state.memos.filter((m) => m.checked),
    messages: []
  };
  state.archives.push(archive);
  state.currentId = archive.id;
  state.world.locked = true;
  state.screen = 'chat';
  state.coach = 0;
  render();
}

function chatView() {
  const archive = currentArchive();
  if (!archive) return welcomeView();
  const messages = archive.messages.length
    ? archive.messages.map((m) => `<div class="msg ${m.role === 'user' ? 'me' : ''}"><div class="who-line">${m.role === 'user' ? '你' : esc(displayName(archive))}</div>${esc(m.text)}</div>`).join('')
    : `<div class="empty-chat"><div class="big">○</div>你们还没说过话<br>先说一句吧</div>`;
  return `<div class="view chat-shell">
    <aside class="sidebar"><div class="side-title">档案</div><div class="archive-list">${state.archives.map((a) => `<button class="archive ${a.id === state.currentId ? 'on' : ''}" data-archive="${a.id}"><span class="avatar">${esc((a.name || '未')[0])}</span><span class="name">${esc(displayName(a))}</span><span class="meta">${esc(a.model ? a.model.replace('deepseek-', '') : '默认')}</span></button>`).join('')}</div><button class="new-archive" id="new-archive">${ICONS.plus}<span>新建档案</span></button></aside>
    <main class="chat-main"><header class="chat-head"><div><div class="who">${esc(displayName(archive))}</div><div class="sub">${esc(archive.sex || '—')} · ${esc(archive.race || '—')} · ${esc(archive.age || '—')}</div></div><div class="chat-actions"><button class="model-badge" id="model-badge"><b>${esc(archive.model || '默认模型')}</b> · ${esc(archive.reasoning || '默认')}</button><button class="icon-btn" id="gear" aria-label="设置">${ICONS.gear}</button></div></header>
      <div class="messages" id="messages">${messages}${state.typing ? '<div class="typing"><i></i><i></i><i></i></div>' : ''}</div>
      <div class="composer"><div class="composer-inner"><textarea id="composer" rows="1" placeholder="说一句话…"></textarea><button class="send-btn" id="send" aria-label="发送" ${state.typing ? 'disabled' : ''}>${ICONS.send}</button></div></div>
    </main></div>`;
}

function bindChat() {
  $$('[data-archive]').forEach((btn) => btn.addEventListener('click', () => { state.currentId = btn.dataset.archive; render(); }));
  const newBtn = $('#new-archive');
  if (newBtn) newBtn.addEventListener('click', () => { resetForm(); state.screen = 'onboard'; state.step = 1; state.coach = state.coachSeen ? 0 : 1; render(); });
  const gear = $('#gear');
  if (gear) gear.addEventListener('click', () => { state.settings = true; renderModal(); });
  const badge = $('#model-badge');
  if (badge) badge.addEventListener('click', () => { state.modelOpen = true; renderModal(); });
  const composer = $('#composer');
  const send = $('#send');
  const submit = () => {
    const text = composer.value.trim();
    if (!text || state.typing) return;
    const archive = currentArchive();
    archive.messages.push({ role: 'user', text });
    composer.value = '';
    state.typing = true;
    render();
    setTimeout(() => {
      const reply = text.includes('累') ? '累了就靠过来吧。不用说话，我在这儿待着就行。' : text.includes('名字') || text.includes('谁') ? '我知道自己在哪，知道现在在你旁边。' : '嗯，我在听。';
      archive.messages.push({ role: 'assistant', text: reply });
      state.typing = false;
      render();
      scrollMessages();
    }, 950);
    scrollMessages();
  };
  send.addEventListener('click', submit);
  composer.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } });
  scrollMessages();
}

function scrollMessages() {
  const box = $('#messages');
  if (box) box.scrollTop = box.scrollHeight;
}

function resetForm() {
  state.form = { name: '', sex: '', raceMode: '', raceSystem: 'arknights', raceName: '', raceCustom: '', race: '', age: '', roles: [], roleInput: '', callTas: [], userName: '', userSex: '', userBirth: '', callYous: [] };
  state.world = { sync: false, syncState: 'off', nature: '', culture: '', locked: false };
  state.axes = Object.fromEntries(AXES.map((a) => [a.id, 0]));
  state.axesTouched = Object.fromEntries(AXES.map((a) => [a.id, false]));
  state.prose = '';
  state.memos = [];
  state.step = 1;
  state.coach = state.coachSeen ? 0 : 1;
}

function renderModal() {
  $('.modal-root')?.remove();
  if (!state.settings && !state.modelOpen) return;
  const root = document.createElement('div');
  root.className = 'modal-root';
  if (state.modelOpen) root.innerHTML = modelModal();
  else if (state.dshOpen) root.innerHTML = dshModal();
  else if (state.deleteOpen) root.innerHTML = deleteModal();
  else root.innerHTML = settingsModal();
  document.body.appendChild(root);
  bindModal(root);
}

function settingsModal() {
  return `<div class="modal"><div class="modal-head"><h3>设置</h3><button class="modal-close" data-close>×</button></div>
    <div class="option-list"><button class="option" id="open-dsh"><span>DSH 桥接 / 会话绑定<span class="sub">${state.dshBound ? '已绑定会话' : '未绑定'}</span></span><span class="muted">${ICONS.arrow}</span></button>
    <button class="option" id="open-delete"><span style="color:var(--danger)">删除档案</span><span class="muted">${ICONS.arrow}</span></button></div>
    <div class="modal-actions"><button class="btn primary" data-close>完成</button></div></div>`;
}

function dshModal() {
  return `<div class="modal"><div class="modal-head"><h3>DSH 桥接 / 会话绑定</h3><button class="modal-close" data-close>×</button></div>
    <div class="dsh-state ${state.dshBound ? 'on' : ''}"><span class="dot"></span>${state.dshBound ? '已绑定 DSH 会话：session-local' : '当前未绑定 DSH 会话'}</div>
    <p class="hint" style="margin-top:12px">绑定后，这个档案的对话走对应的 DSH 会话。</p>
    <div class="modal-actions"><button class="btn" data-back>返回</button><button class="btn primary" id="toggle-dsh">${state.dshBound ? '解绑' : '绑定当前会话'}</button></div></div>`;
}

function deleteModal() {
  const archive = currentArchive();
  const expected = archive ? displayName(archive) : '';
  return `<div class="modal"><div class="modal-head"><h3>删除档案</h3><button class="modal-close" data-close>×</button></div>
    <div class="modal-alert">这会删掉「${esc(expected)}」的全部档案、对话和记忆，且不可恢复。</div>
    <div class="field" style="margin-top:14px"><span class="field-label">输入档案名确认</span><input class="input" id="delete-name" placeholder="输入档案名" value="${esc(state.deleteInput)}"></div>
    <div class="modal-actions"><button class="btn" data-back>取消</button><button class="btn danger" id="confirm-delete" ${state.deleteInput === expected ? '' : 'disabled'}>确认删除</button></div></div>`;
}

function modelModal() {
  const archive = currentArchive();
  const models = state.model.models.length ? state.model.models : ['deepseek-chat', 'deepseek-reasoner'];
  return `<div class="modal"><div class="modal-head"><h3>这个角色的模型</h3><button class="modal-close" data-close>×</button></div>
    <p class="hint" style="margin:0 0 14px">只影响「${esc(displayName(archive))}」，不改全局默认。</p>
    <div class="field"><span class="field-label">模型</span><select class="select" id="char-model">${models.map((m) => `<option ${archive?.model === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
    <div class="field"><span class="field-label">思考等级</span><select class="select" id="char-reasoning">${['默认', '低', '中', '高'].map((x) => `<option ${archive?.reasoning === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
    <div class="modal-actions"><button class="btn" data-close>取消</button><button class="btn primary" id="save-character-model">保存</button></div></div>`;
}

function bindModal(root) {
  root.addEventListener('click', (e) => {
    if (e.target === root) { closeModal(); return; }
    if (e.target.closest('[data-close]')) { closeModal(); return; }
    if (e.target.closest('[data-back]')) { state.dshOpen = false; state.deleteOpen = false; renderModal(); return; }
  });
  const openDsh = $('#open-dsh');
  if (openDsh) openDsh.addEventListener('click', () => { state.dshOpen = true; renderModal(); });
  const openDelete = $('#open-delete');
  if (openDelete) openDelete.addEventListener('click', () => { state.deleteOpen = true; state.deleteInput = ''; renderModal(); });
  const toggleDsh = $('#toggle-dsh');
  if (toggleDsh) toggleDsh.addEventListener('click', () => { state.dshBound = !state.dshBound; renderModal(); });
  const delInput = $('#delete-name');
  if (delInput) delInput.addEventListener('input', () => {
    state.deleteInput = delInput.value.trim();
    const btn = $('#confirm-delete');
    const expected = currentArchive() ? displayName(currentArchive()) : '';
    if (btn) btn.disabled = state.deleteInput !== expected;
  });
  const confirmDelete = $('#confirm-delete');
  if (confirmDelete) confirmDelete.addEventListener('click', () => deleteArchive());
  const charModel = $('#char-model');
  const charReasoning = $('#char-reasoning');
  const saveChar = $('#save-character-model');
  if (saveChar) saveChar.addEventListener('click', () => {
    const archive = currentArchive();
    if (archive) {
      archive.model = charModel.value;
      archive.reasoning = charReasoning.value;
    }
    closeModal();
    render();
    toast('已切换这个角色的模型');
  });
}

function closeModal() {
  state.settings = false;
  state.dshOpen = false;
  state.deleteOpen = false;
  state.modelOpen = false;
  $('.modal-root')?.remove();
}

function deleteArchive() {
  const archive = currentArchive();
  if (!archive) return;
  state.archives = state.archives.filter((a) => a.id !== archive.id);
  state.currentId = state.archives.length ? state.archives[0].id : null;
  closeModal();
  if (state.archives.length === 0) {
    resetForm();
    state.screen = 'onboard';
    state.step = 1;
    state.coach = state.coachSeen ? 0 : 1;
  }
  render();
}

function renderCoach() {
  $('.coach-root')?.remove();
  if (!state.coach || (state.screen !== 'onboard' && state.screen !== 'chat')) return;
  const root = document.createElement('div');
  root.className = 'coach-root';
  const isLast = state.coach === 3;
  root.innerHTML = `<div class="coach-dim"></div>${isLast ? '<div class="coach-full"><div class="coach-bubble"><b>3/3</b>必填项目建档后不会再改。<br>选填项目也不能在设置里改；它们会随着她在对话和记忆里对自己的理解一起变化，有时你未必会察觉。<div class="row end" style="margin-top:12px"><button class="btn primary" id="coach-done">知道啦</button></div></div></div>' : ''}`;
  document.body.appendChild(root);
  if (isLast) {
    $('#coach-done').addEventListener('click', (e) => { e.stopPropagation(); state.coachSeen = true; state.coach = 0; render(); });
    root.addEventListener('click', (e) => { if (e.target === root || e.target.classList.contains('coach-full')) { state.coach = 0; render(); } });
    return;
  }
  const target = state.coach === 1 ? $('.steps-row') : $('.step-card');
  requestAnimationFrame(() => {
    const rect = target ? target.getBoundingClientRect() : null;
    const hole = document.createElement('div');
    hole.className = 'coach-hole';
    const bubble = document.createElement('div');
    bubble.className = 'coach-bubble';
    bubble.innerHTML = `<b>${state.coach}/3</b>${state.coach === 1 ? '点击跳转到相应阶段' : '根据页面提示填写信息'}<br><span class="muted">点击空白处继续</span>`;
    if (rect) {
      hole.style.left = `${rect.left - 8}px`;
      hole.style.top = `${rect.top - 8}px`;
      hole.style.width = `${rect.width + 16}px`;
      hole.style.height = `${rect.height + 16}px`;
      const below = rect.bottom + 18;
      bubble.style.left = `${Math.min(Math.max(16, rect.left), window.innerWidth - 440)}px`;
      if (below + 110 < window.innerHeight) bubble.style.top = `${below}px`;
      else bubble.style.bottom = `${window.innerHeight - rect.top + 18}px`;
    } else {
      hole.style.display = 'none';
      bubble.style.left = '50%';
      bubble.style.top = '50%';
      bubble.style.transform = 'translate(-50%,-50%)';
    }
    root.appendChild(hole);
    root.appendChild(bubble);
  });
  root.addEventListener('click', () => {
    state.coach = state.coach < 3 ? state.coach + 1 : 0;
    render();
  });
}

function previewView() {
  const params = new URLSearchParams(location.search);
  const view = params.get('preview');
  if (!view) return false;
  state.legal = true;
  state.model.configured = true;
  state.model.selected = 'deepseek-chat';
  if (view === 'legal') state.screen = 'legal';
  else if (view === 'model') state.screen = 'model';
  else if (view === 'welcome') state.screen = 'welcome';
  else if (view === 'onboard') {
    state.screen = 'onboard';
    state.step = Math.max(1, Math.min(6, Number(params.get('step') || 1)));
    state.coach = Number(params.get('coach') || 0);
  } else if (view === 'coach') {
    state.screen = 'onboard';
    state.step = 1;
    state.coach = Number(params.get('coach') || 1);
  } else if (view === 'chat' || view === 'settings') {
    if (state.archives.length === 0) {
      state.archives.push({
        id: 'preview', name: '', sex: '女', race: '鬼', age: '20', callYous: [],
        model: 'deepseek-chat', reasoning: '默认',
        world: { sync: false, syncState: 'off', nature: '山地', culture: '孤居', locked: true },
        axes: Object.fromEntries(AXES.map((a) => [a.id, 0])), memos: [], messages: []
      });
    }
    state.currentId = state.archives[0].id;
    state.screen = 'chat';
    if (view === 'settings') state.settings = true;
  } else state.screen = 'welcome';
  render();
  if (state.settings) renderModal();
  return true;
}

function boot() {
  if (previewView()) return;
  render();
  state.bootTimer = setTimeout(() => {
    if (!state.legal) state.screen = 'legal';
    else if (!state.model.configured) state.screen = 'model';
    else state.screen = state.archives.length ? 'chat' : 'welcome';
    render();
  }, 2300);
}

document.addEventListener('DOMContentLoaded', boot);
