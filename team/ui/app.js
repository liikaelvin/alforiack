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
const RACE_SYSTEMS = [
  { key: 'arknights', label: '明日方舟', races: ['阿戈尔', '萨卡兹', '萨科塔', '菲林', '鲁珀', '佩洛', '沃尔珀', '卡普里尼', '埃拉菲亚', '杜林', '阿斯兰', '乌萨斯', '库兰塔', '黎博利', '卡特斯', '瓦伊凡', '萨弗拉', '曼提柯', '鬼', '龙', '扎拉克', '匹特拉姆', '安努拉', '阿纳缇', '福德', '阿达克利斯', '伊特拉', '瑞柏巴', '奇美拉', '机器人', '塞拉托'] },];
/* 〔2026-12-07 所有者〕体系种族：键＝`体系-种族`，值是给模型看的**生理外貌**一句话。
 * 为什么要有：模型不认识「阿戈尔」这种体系专名，建档时把这句话写进认知：生理外貌，
 * 它才知道该种族长什么样。文案是团队构造·可调（改这里一处即可）。 */
/* 来源：萌娘百科《明日方舟/种族》（2026-12-07 查，按种族分节逐条核对）与 PRTS 种族情报。
 * 标准（所有者 2026-12-07，两次收紧后的口径）：
 * 1. 只写**通用**——该种族每个个体都有的生理外貌特征，取最小集合，写成描述性句子；
 *    「广泛／部分／有些」一律不写（例：菲林只写猫耳，不写尾巴，因为有无尾巴因个体而异）；
 * 2. 每条都先落到**人形**再挂种族特征——防止模型把她渲染成兽形／怪物。
 * 3. 查不到、拿不准、或与该口径冲突的**一个字都不写**（键不出现 ⇒ 界面不显示、不写进认知）。
 * 目前留空：福德（查不到可靠共同特征）、机器人（设定为「并不具人形」，与第 2 条冲突）。 */
const RACE_NOTES = {
  "明日方舟-阿戈尔": "人形，体表没有明显的动物或非人特征；耐得住水压，能在水下呼吸与交谈。",
  "明日方舟-萨卡兹": "人形，长着尖耳与形状奇特的角。",
  "明日方舟-萨科塔": "人形，头顶有悬浮的光环，背后有晶体状的光翼；光环与光翼都没有实体。",
  "明日方舟-菲林": "人形，头顶长着猫科的耳朵。",
  "明日方舟-卡特斯": "人形，头顶有一对长耳，身后有短小的尾巴。",
  "明日方舟-鲁珀": "人形，长着灰狼的耳朵与尾巴。",
  "明日方舟-沃尔珀": "人形，长着较尖的狐狸耳朵与蓬松的尾巴。",
  "明日方舟-佩洛": "人形，长着家犬的耳朵与尾巴。",
  "明日方舟-卡普里尼": "人形，头顶有较长的角，身后有较短的尾巴。",
  "明日方舟-埃拉菲亚": "人形，长着鹿的耳朵。",
  "明日方舟-杜林": "人形，身材极其矮小，长着尖耳。",
  "明日方舟-阿斯兰": "人形，长着狮子的耳朵与尾巴，尾巴末端带鬃毛。",
  "明日方舟-乌萨斯": "人形，头顶有较圆的熊耳，身后有短尾。",
  "明日方舟-库兰塔": "人形，长着类似马的较长耳朵与多毛的尾巴。",
  "明日方舟-黎博利": "人形，头发里混着类似鸟的羽毛。",
  "明日方舟-瓦伊凡": "人形，长着异形的角与尾巴。",
  "明日方舟-萨弗拉": "人形，长着尖耳，身后有覆鳞的尾巴。",
  "明日方舟-曼提柯": "人形，长着尖耳与巨大的蝎尾，头顶有膜状的翅。",
  "明日方舟-鬼": "人形，头顶长着肉质的角。",
  "明日方舟-龙": "人形，头顶有角，身后有覆鳞带鬃毛的尾巴。",
  "明日方舟-扎拉克": "人形，长着圆耳与一条尾巴，体型偏小。",
  "明日方舟-匹特拉姆": "人形，没有尾巴、角、鳞片等明显特征。",
  "明日方舟-安努拉": "人形，瞳孔类似蛙类。",
  "明日方舟-阿纳缇": "人形，长着鼬类的耳朵与尾巴。",
  "明日方舟-阿达克利斯": "人形，身后长着覆硬鳞的粗大尾巴。",
  "明日方舟-伊特拉": "人形，不长角；外形与马、鹿、羊的种族相近。",
  "明日方舟-瑞柏巴": "人形，长着较大的、带绒毛的耳朵与尾巴。",
  "明日方舟-奇美拉": "人形，同时带有多个种族的特征。",
  "明日方舟-塞拉托": "人形，头部长着肉质的角，体格坚韧、身材高大。"
};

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
  experienceProgram: false,
  model: { configured: false, key: '', baseUrl: 'https://api.deepseek.com/v1', models: [], selected: '', reasoning: '默认', status: 'idle', hasKey: false },
  archives: [],
  currentId: null,
  step: 1,
  coach: 0,
  form: { name: '', sex: '', raceMode: '', raceSystem: 'arknights', raceName: '', raceCustom: '', race: '', age: '', appearance: '', habit: '', callTas: [], userName: '', userSex: '', userBirth: '', callYous: [], taIsWho: [], iAmWho: [] },
  world: { sync: false, syncState: 'off', syncNow: null, nature: '', culture: '', locked: false },
  axes: Object.fromEntries(AXES.map((a) => [a.id, 0])),
  axesTouched: Object.fromEntries(AXES.map((a) => [a.id, false])),
  prose: '',
  appearance: '',
  habit: '',
  memos: [],
  rendering: false,
  settings: false,
  dshOpen: false,
  dshBound: false,
  sessions: [],
  deleteOpen: false,
  deleteInput: '',
  modelOpen: false,
  modelDirty: false,
  typing: false,
  phaseText: '',
  worldNow: null,
  daypart: '',
  modelStatus: null,
  bootTimer: null,
  syncTimer: null,
  snapshot: false,
  saving: false,
  /* 建档风险提示（同一次建档内有效）：确认过就不再弹；resetForm／拖轴时复位。 */
  riskAcknowledged: false,
  riskConfirmOpen: false,
  riskCountdown: 0,
  riskTimer: null,
  booted: false,
  /** 最近删除的档案（30 分钟内可恢复）：`{id,name,remainingSeconds}`。 */
  trash: [],
  /** 设置页「同步天气与位置」正在进行（防连点）。 */
  worldSyncing: false
};

/* ── 本机偏好（换窗口不丢；存的是这台机器上的这一个窗口） ── */
const PREF = {
  legal: 'xinyun.legal',
  coach: 'xinyun.coach',
  model: 'xinyun.model',
  welcomed: 'xinyun.welcomed'
};
const prefGet = (k, fallback) => {
  try { const v = localStorage.getItem(k); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
};
const prefSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 隐私模式里存不了也不拦 */ } };

const todayISO = () => new Date().toISOString().slice(0, 10);
const nowSeconds = () => Math.floor(Date.now() / 1000);
const displayNameOf = () => state.form.name.trim() || '未命名';
/* S1–S8 极性位：任何一根没拖（＝0）就返回 null（后端不收 0） */
const classBits = () => {
  let bits = '';
  for (let i = 1; i <= 8; i += 1) {
    const v = state.axes['S' + i];
    if (typeof v !== 'number' || !Number.isFinite(v) || v === 0) return null;
    bits += v > 0 ? 'R' : 'L';
  }
  return bits;
};
/* 13 根轴：拖过的那一端的人话，逐轴一行（后端 trait 区块只要这个） */
const poleTexts = () => AXES
  .filter((a) => state.axesTouched[a.id] && state.axes[a.id] !== 0)
  .map((a) => `${a.id}：${state.axes[a.id] > 0 ? a.right : a.left}`);

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const raceValue = () => {
  if (state.form.raceMode === 'system') {
    const system = RACE_SYSTEMS.find((r) => r.key === state.form.raceSystem) || RACE_SYSTEMS[0];
    return state.form.raceName ? `${system.label}-${state.form.raceName}` : '';
  }
  return state.form.raceMode === 'custom' ? state.form.raceCustom.trim() : '';
};
/** 这个体系种族该长什么样（给模型看的生理外貌一句话；自定义/未选 ⇒ 空） */
const raceNoteOf = () => RACE_NOTES[raceValue()] || '';
const syncRace = () => { state.form.race = raceValue(); };
const currentArchive = () => state.archives.find((a) => a.id === state.currentId) || null;
/* 显示名只从库里镜像（后端 namesOf：draft → dead-archive → 断面）；空就是「未命名」占位，不另存一份 */
const displayName = (archive) => (archive && archive.herName ? archive.herName : '未命名');
const tone = (value) => (value > 0.4 ? '偏右' : value < -0.4 ? '偏左' : '中間');

/* ── 建档风险提示（所有者 2026-12-06） ─────────────────────────────
 * 判据：P1（易感度）与 P2（恢复速度）都拖到最右端（本地滑条 +3）。
 * 只读滑条值：不做冲击模拟、不引第二套公式、不加阈值数据件。
 * 日后若要放宽到 +2 起，改这一行即可（本单不做）。
 */
const riskActive = () => state.axes.P1 === 3 && state.axes.P2 === 3;
/* 5 秒＝团队构造的 UX 常量（只用于确认倒计时，不参与风险判定，也不进数据件）。
 * 倒计时是「让人真的读到」的最小停顿，不是风险闸：等完仍可继续建档。 */
const RISK_CONFIRM_SECONDS = 5;
/* 滑条 −3…+3 → 后端 −100…+100（`personaPositionsOf` 按 t=(v+100)/200 归一）。
 * 只改提交载荷：S1–S8 的极性位（classBits）、人话（poleTexts）、风险判定仍读本地 ±3。
 * 取整：+1→33、+2→67、+3→100；负向对称（Math.round 对 −33.3→−33、−66.6→−67，实测过）。 */
const backendAxisValue = (axisValue) => Math.round((axisValue * 100) / 3);
const backendAxes = () => Object.fromEntries(Object.entries(state.axes).map(([id, value]) => [id, backendAxisValue(value)]));

/* 现实同步读数 → 人话（建档第③步与设置页共用，避免两处各写一套格式化）。
 * IP 定位只回区／市一级地名（实测见过只回一个区名：Kennedy Town）⇒ 有更上一级就带上。 */
function weatherPlaceOf(now) {
  if (!now) return '';
  const city = typeof now.city === 'string' ? now.city : '';
  const region = typeof now.region === 'string' ? now.region : '';
  if (city === '' && region === '') return '本地';
  const main = city || region;
  return region !== '' && region !== city ? `${main}（${region}）` : main;
}

function weatherLineOf(now) {
  if (!now) return '';
  const weather = now.weatherUnavailable || !now.weather ? '天气暂不可用' : now.weather;
  const temp = typeof now.temperatureC === 'number' ? ` ${Math.round(now.temperatureC)}℃` : '';
  /* 走本地种子推算的天气要**如实标出来**，不冒充已联网 */
  return `${weather}${temp}${now.source === '推算' ? '（推算）' : ''}`;
}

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
  if (index === 4) return AXES.every((a) => state.axesTouched[a.id] && state.axes[a.id] !== 0);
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
  syncRiskHints();
  renderCoach();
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
  syncRiskHints();
  bindOnboard();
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

const LEGAL_TEXT = {
  user: [
    '<h4>这是什么</h4>',
    '<p>方寸心云是跑在你自己电脑上的虚构角色引擎，不是在线服务，作者没有你的数据。角色是虚构人物：她的情绪、记忆、日记由规则与模型生成，不是真人，也没有意识。本软件不内置模型，不是陪伴、心理咨询、医疗、法律或投资服务。</p>',
    '<h4>使用前提</h4>',
    '<p>你需要自备模型服务（API Key 或本机模型），并自负费用与合规责任。当前是上线前测试版，功能与数据格式可能变化；升级前请自行备份 product/ 目录。</p>',
    '<h4>你不得利用本软件</h4>',
    '<p>从事违法活动或生成法律法规禁止的信息；侵害他人的名誉、隐私、肖像、知识产权；生成涉及未成年人的性化内容、非自愿的性内容或未经同意使用他人肖像与声音；制作仇恨、歧视、骚扰、暴力或自伤诱导内容；冒充真人实施欺骗、诈骗、情感操纵或骚扰；未经同意输入或传播他人个人信息；规避模型服务商的安全机制；把生成内容冒充为人工创作、专业意见或事实报道。</p>',
    '<h4>内容提示</h4>',
    '<p>角色可能说出冒犯、偏激、露骨或令你不适的话，这不代表作者立场。长期使用可能产生情感投入——请记住她是虚构的；若影响现实生活、情绪或判断，请暂停使用，必要时寻求专业帮助。请勿向角色输入你不希望被模型服务商看到的秘密或他人隐私。</p>',
    '<h4>人工智能生成内容</h4>',
    '<p>输出属于人工智能生成合成内容。你对外发布、传播时，应依《人工智能生成合成内容标识办法》等规定添加标识，不得删除或篡改。你若以本软件向公众提供生成式人工智能服务，应自行履行备案、安全评估与内容安全义务。</p>',
    '<h4>未成年人</h4>',
    '<p>本软件含成人向的情感与角色模拟内容，不建议未成年人独立使用。未满 18 周岁的，应在监护人知情并同意下使用，由监护人承担监督责任。</p>',
    '<h4>许可（源码公开，非开源）</h4>',
    '<p>维护者：KaElvin Lii；联系邮箱：873388746@qq.com。</p>',
    '<p>著作权归作者所有。本软件以源码公开（source-available）方式发布，不是 OSI 定义的开源软件：可阅读、修改源码，但不得用于商业用途（收费产品、企业内部商业运营、商业分发等），商业使用须事先取得作者书面许可。具体条款以仓库根目录 LICENSE（PolyForm Noncommercial 1.0.0）为准。第三方组件（如 flexsearch，Apache-2.0）依其自身许可。</p>',
    '<h4>免责</h4>',
    '<p>本软件按「现状」提供，不附带任何明示或默示担保。在法律允许的最大范围内，作者不对因使用或无法使用本软件产生的间接、附带、特殊或惩罚性损失承担责任（法律强制规定不得排除的除外）。第三方服务的中断、收费与数据处理行为由该第三方负责。</p>',
    '<p>勾选并继续，即表示你已阅读、理解并同意本文；不同意的请停止使用并删除本软件。完整文本见源码仓库 docs/legal/ 目录。</p>'
  ].join(''),
  privacy: [
    '<h4>一句话</h4>',
    '<p>本软件跑在你自己电脑上，作者不设服务器、不建账号、不接收你的数据；没有遥测、埋点、崩溃上报或广告 SDK；不读取剪贴板、麦克风、摄像头、屏幕或通讯录。</p>',
    '<h4>本机保存了什么</h4>',
    '<p>state/preferences.json：声明同意、体验计划开关、模型配置与 API Key（明文保存，页面不回显）。archives/&lt;档案编号&gt;/app/runtime/：对话记录（最近 500 行）、记忆、日记、断面、期待与信念、角色设定。state/logs/：请求路径、档案编号与接口报错。state/ui-profile/：软件专用浏览器配置的缓存与 Cookie。app/runtime/experience.jsonl 仅在你加入「用户体验改进计划」后写入（原话、回复、当时判断）；feedback.jsonl 仅在你点「这句不对」时写入。</p>',
    '<h4>会联网的情形</h4>',
    '<p>1）模型调用：每轮对话把系统提示词（角色设定、记忆、日记摘要、信念、期待）与最近对话发给你配置的模型服务商，未配置时用本机 DSH 已有配置指向的地址（缺省 DeepSeek 官方）。2）获取模型列表：向同一地址的 /models 发送你的 Key。3）现实同步（可在建档第③步关闭）：ip-api.com 收到你的公网 IP（HTTP 明文），open-meteo.com 收到城市级经纬度；开启后定位每小时、天气每 15 分钟检查一次。4）DSH 会话绑定（可选）：她的发言会发到本机 127.0.0.1:19390 的 DSH。5）页面与后端：仅 127.0.0.1 的 8099／8100／8101。</p>',
    '<h4>凭据</h4>',
    '<p>未在页面配置模型时，软件会读取本机 DSH 的配置与凭据（~/.dsh 下的 cordis.yml 与 .credentials.yaml），只读、不写、不改。请勿把 preferences.json、日志或整个 product/ 目录上传到公开仓库或网盘。能登录这台电脑的人可以读到全部数据与明文 Key。</p>',
    '<h4>删除</h4>',
    '<p>设置 → 删除档案（输入档案名确认）会把档案目录移入 archives/.trash/&lt;编号&gt;/，<b>30 分钟内在设置页「最近删除」可以一键恢复</b>；超过 30 分钟，软件会在下次启动或读列表时物理删除它。想立刻彻底删除：退出软件后手动删掉 product/archives/.trash/。清空全部数据：退出软件后删除 product/archives/、product/state/ 与 product/app/runtime/。超过 30 分钟的删除不可恢复，作者没有你的数据，无法代为恢复或代为查询。</p>',
    '<h4>第三方与跨境</h4>',
    '<p>模型服务商、ip-api.com 与 open-meteo.com 可能位于境外，数据由它们按所在地法律处理；其隐私政策适用于你与它们之间。不希望数据出境，请改用本机模型并关闭现实同步。完整文本与实现依据见源码仓库 docs/legal/ 目录。</p>'
  ].join('')
};

/** 屏幕版正文：'user' 或 'privacy'。 */
function legalText(kind) {
  return LEGAL_TEXT[kind] || '';
}

function legalView() {
  return `<div class="view center-page"><div class="sheet narrow">
    <h1>开始之前</h1>
    <div class="legal-title">用户须知</div><div class="legal-block">${legalText('user')}</div>
    <div class="legal-title">隐私声明</div><div class="legal-block">${legalText('privacy')}</div>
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
    prefSet(PREF.legal, true);
    api.savePrefs({ legal: true }).catch(() => { /* 存不住也不挡这一屏 */ });
    state.screen = !state.model.configured ? 'model' : state.snapshot ? 'chat' : 'welcome';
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
    <p class="lead">填任意 OpenAI 兼容服务的地址和 Key（DeepSeek 官方、OpenAI、OpenRouter、本地 vLLM 都行）。</p>
    ${state.modelStatus && state.modelStatus.available ? `<p class="hint">本机检测到可用模型：${esc(state.modelStatus.model || '')}${state.modelStatus.source === 'dsh' ? '（来自 DSH 配置）' : ''}。不想填 Key 就点下面的「用本机已配好的 DSH 模型」。</p>` : ''}
    <div class="field"><span class="field-label">API Key</span>
      <div class="key-row"><input class="input" id="api-key" type="password" placeholder="${state.model.hasKey ? '已保存（留空＝沿用）' : 'sk-…'}" value="${esc(state.model.key)}"><button class="btn" id="fetch-models">获取模型</button></div>
      <span class="hint">${state.model.hasKey ? 'Key 已保存过，页面不回显；<b>留空＝沿用已保存的那把</b>，只改地址/模型也可以直接保存。' : '只用于请求模型；明文存在本机 state/preferences.json，不回显、不进对话与提示词。'}</span>
    </div>
    <div class="field"><span class="field-label">接口地址</span><input class="input" id="api-base" placeholder="https://api.deepseek.com/v1" value="${esc(state.model.baseUrl)}"><span class="hint">默认 DeepSeek 官方；换别的兼容服务就改这里。</span></div>
    <div class="grid-2">
      <div class="field"><span class="field-label">模型</span><select class="select" id="model-select">${options}</select></div>
      <div class="field"><span class="field-label">思考等级</span><select class="select" id="reasoning-select">
        ${['默认', '低', '中', '高'].map((x) => `<option ${state.model.reasoning === x ? 'selected' : ''}>${x}</option>`).join('')}
      </select><span class="hint">默认＝不指定（与改前相同）。低/中/高会随请求发「reasoning_effort」；<b>本地端点可能不支持该参数</b>——不支持时这一轮会报错并点名，不会假装生效。</span></div>
    </div>
    <div class="row between" style="margin-top:6px">
      <span class="model-status ${status === 'error' ? 'error' : status === 'ok' ? 'ok' : ''}" id="model-status">${status === 'loading' ? '<span class="spinner"></span> 获取中…' : status === 'testing' ? '<span class="spinner"></span> 测试中…' : status === 'ok' ? '连接成功' : status === 'error' ? esc(state.model.error || '获取失败，请检查 Key') : '未测试'}</span>
      <button class="btn primary" id="save-model" ${models.length ? '' : 'disabled'}>测试并保存</button>
    </div>
    <p class="hint" style="margin-top:12px">模型暂时整台机器统一（全局一个）；换 Key／换模型都在这一屏。</p>
    <div class="row" style="margin-top:10px"><button class="btn ghost" id="use-dsh">用本机已配好的 DSH 模型（不填 Key）</button></div>
  </div></div>`;
}

function bindModel() {
  const key = $('#api-key');
  const base = $('#api-base');
  key.addEventListener('input', () => { state.model.key = key.value.trim(); state.modelDirty = true; });
  if (base) base.addEventListener('input', () => { state.model.baseUrl = base.value.trim(); state.modelDirty = true; });
  $('#fetch-models').addEventListener('click', async () => {
    if (!state.model.key) { toast('先填 API Key'); return; }
    if (!state.model.baseUrl) { toast('先填接口地址'); return; }
    state.model.status = 'loading';
    render();
    try {
      /* 真请求：先把这份配置存下来，再让后端拿这把 key 去问供应商要模型列表 */
      await api.savePrefs({ model: { baseUrl: state.model.baseUrl, apiKey: state.model.key, model: state.model.selected || 'deepseek-chat', reasoning: state.model.reasoning } }).catch(() => null);
      const reply = await api.providerModels();
      const ids = (reply && reply.list) || [];
      if (ids.length === 0) throw new Error('供应商没回模型');
      state.model.models = ids;
      state.model.selected = ids[0];
      state.model.status = 'ok';
    } catch (error) {
      state.model.status = 'error';
      toast(error.reason || error.message || '拿不到模型列表');
    }
    render();
  });
  const select = $('#model-select');
  if (select) select.addEventListener('change', () => { state.model.selected = select.value; });
  const reason = $('#reasoning-select');
  if (reason) reason.addEventListener('change', () => { state.model.reasoning = reason.value; });
  const save = $('#save-model');
  const useDsh = $('#use-dsh');
  if (useDsh) useDsh.addEventListener('click', () => {
    /* 不填 Key：直接用机器上 DSH 已经配好的模型（后端 model 口缺省走 DSH 配置） */
    state.model.configured = true;
    state.model.status = 'ok';
    prefSet(PREF.model, { configured: true, mode: 'dsh' });
    state.screen = state.snapshot ? 'chat' : 'welcome';
    render();
  });
  save.addEventListener('click', async () => {
    if (!state.model.selected) return;
    /* 〔2026-12-07〕先记住"改之前那份"：测试失败要**回滚到它**，不能回滚成"没有模型"
     *（实机：点开模型配置、测试一失败，原来能用的配置就没了）。 */
    const before = await api.prefs().catch(() => null);
    const previousModel = before && before.model ? before.model : null;
    state.model.status = 'testing';
    render();
    try {
      await api.savePrefs({
        model: {
          baseUrl: state.model.baseUrl,
          ...(state.model.key === '' ? {} : { apiKey: state.model.key }),
          model: state.model.selected,
          reasoning: state.model.reasoning
        },
        legal: true
      });
      /* 〔真测试〕用刚保存的这个 Key 向供应商要一次模型列表（`/ui/models` 是真请求）。
       * 连不上 ⇒ 立刻回滚成「没有模型配置」：绝不在盘上留一个用不了的 Key
       *（那种 Key 会让每句话都被当成「模型不可达」拒掉，而页面上看不出来）。 */
      let listed = null;
      try { listed = await api.providerModels(); } catch (error) { listed = null; }
      const usable = listed !== null && Array.isArray(listed.list) && listed.list.length > 0;
      if (!usable) {
        /* 回滚到**改之前**那份；改前本来就没有配置才清空。绝不把原来能用的顶掉。 */
        await api.savePrefs({ model: previousModel }).catch(() => {});
        state.model.status = 'error';
        state.model.error = previousModel === null
          ? '这个 Key 连不上，已不保存。换一个 Key，或点「用本机已配好的 DSH 模型」。'
          : '这个 Key 没测通，已恢复成原来那份配置。';
        state.modelDirty = true;
        render();
        return;
      }
      state.model.configured = true;
      state.model.status = 'ok';
      state.modelDirty = false;
      if (previousModel === null) state.model.hasKey = state.model.key !== '';
      state.screen = state.snapshot ? 'chat' : 'welcome';
    } catch (error) {
      state.model.status = 'error';
      toast(error.reason || error.message || '存不住配置');
    }
    render();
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
    prefSet(PREF.welcomed, true);
    state.screen = 'onboard';
    state.step = 1;
    state.coach = state.coachSeen ? 0 : 1;
    if (!state.coachSeen) { state.coachSeen = true; prefSet(PREF.coach, true); api.savePrefs({ coachSeen: true }).catch(() => {}); }
    render();
  });
}

function stepDots() {
  return `<div class="steps-row">${[1, 2, 3, 4, 5, 6].map((i) => `<button class="step-dot ${stepEligible(i) ? 'done' : ''} ${state.step === i ? 'current' : ''}" data-step="${i}" aria-label="第 ${i} 步">${i}</button>${i < 6 ? '<span class="step-sep">—</span>' : ''}`).join('')}</div>`;
}

function onboardView() {
  return `<div class="view onboard">
    <div class="onboard-top"><span class="onboard-title">建档</span>${state.archives.some((a) => a.hasSnapshot) ? '<button class="btn sm cancel-btn" id="cancel-archive">← 取消</button>' : ''}${stepDots()}<span class="muted" style="margin-left:12px;font-size:11px">第 ${state.step}/6</span></div>
    ${state.step >= 4 && riskActive() ? riskBannerView() : ''}
    <div class="onboard-main"><div class="step-body">${stepBody()}</div></div>
  </div>`;
}

const riskBannerView = () => `<div class="risk-banner" id="risk-banner" role="alert">
  <p class="risk-banner-main">当前角色性格风险值较高，请谨慎设置。</p>
  <p class="risk-banner-sub">「易感度」和「恢复速度」都在最极端的一端：她会被推得最猛、回落最慢。</p>
</div>`;

/* 横幅与 P1／P2 高亮靠这里同步：renderOnboardContent() 只重绘 steps-row 与 step-body，
 * 不会重建横幅 ⇒ 每次进出第 4–6 步、拖轴之后都要调一次（插／删 #risk-banner，同步 .axis.risk）。 */
function syncRiskHints() {
  if (state.screen !== 'onboard') return;
  const show = state.step >= 4 && riskActive();
  const main = $('.onboard-main');
  let banner = $('#risk-banner');
  if (show && !banner && main) {
    const node = document.createElement('div');
    node.innerHTML = riskBannerView();
    banner = node.firstElementChild;
    main.parentNode.insertBefore(banner, main);
  } else if (!show && banner) {
    banner.remove();
  }
  $$('.axis[data-axis="P1"], .axis[data-axis="P2"]').forEach((row) => row.classList.toggle('risk', show));
}

function stepBody() {
  const commonFoot = (primaryLabel) => `<div class="step-foot"><button class="btn ghost" id="step-prev" ${state.step === 1 ? 'disabled' : ''}>${ICONS.back} 上一步</button><button class="btn primary" id="step-next" ${state.step === 6 && !allStepsEligible() ? 'disabled' : ''}>${primaryLabel || '下一步'}</button></div>`;
  if (state.step === 1) {
    return `<div class="step-card"><h2>角色基本信息</h2><p class="step-sub">名字可以空着；性别和年龄必填。</p>
      <div class="grid-2">
        <div class="field"><span class="field-label">名字</span><input class="input" data-field="name" maxlength="12" placeholder="名字（2–12 字，可空）" value="${esc(state.form.name)}"></div>
        <div class="field"><span class="field-label">生理性别 <em>*</em></span><div class="seg">${['女', '男', '其他'].map((x) => `<button type="button" data-sex="${x}" class="${state.form.sex === x ? 'on' : ''}">${x}</button>`).join('')}</div></div>
      </div>
      <div class="field"><span class="field-label">种族</span><div class="seg">${[['system','从体系里选'],['custom','自己填']].map(([v,t]) => `<button type="button" data-race-mode="${v}" class="${state.form.raceMode === v ? 'on' : ''}">${t}</button>`).join('')}</div>
        ${state.form.raceMode === 'system' ? `<div class="grid-2" style="margin-top:8px"><select class="select" id="race-system">${RACE_SYSTEMS.map((r) => `<option value="${r.key}" ${state.form.raceSystem === r.key ? 'selected' : ''}>${r.label}</option>`).join('')}</select><select class="select" id="race-name"><option value="">未选</option>${(RACE_SYSTEMS.find((r) => r.key === state.form.raceSystem) || RACE_SYSTEMS[0]).races.map((r) => `<option ${state.form.raceName === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>` : ''}
        ${state.form.raceMode === 'custom' ? `<input class="input" style="margin-top:8px" id="race-custom" placeholder="随便写，例如：鲸鱼娘、黎博利、赛博幽灵" value="${esc(state.form.raceCustom)}">` : ''}
        ${raceNoteOf() ? `<p class="hint" style="margin-top:8px">她会先这样认识这个种族：<b>${esc(raceNoteOf())}</b></p>` : ''}
        <p class="hint">不选、或选了不填，就当没填。</p></div>
      <div class="grid-2">
        <div class="field"><span class="field-label">创生日期（建档当天）</span><input class="input" value="${new Date().toISOString().slice(0, 10)}" disabled></div>
        <div class="field"><span class="field-label">创生年龄 <em>*</em></span><input class="input" type="number" min="0" data-field="age" placeholder="数字，例如：17" value="${esc(state.form.age)}"></div>
      </div>
      <div class="field"><span class="field-label">你怎么称呼TA</span><div class="tagfield" id="call-ta-tags">${state.form.callTas.map((r, i) => `<span class="chip">${esc(r)}<button data-call-ta-del="${i}">×</button></span>`).join('')}<input id="call-ta-input" placeholder="输入后回车加入"></div><p class="hint">你叫她什么？可以有多个。</p></div>
      ${commonFoot()}</div>`;
  }
  if (state.step === 2) {
    return `<div class="step-card"><h2>你</h2><p class="step-sub">都可以空着；空着时，你对她来说就是陌生人。</p>
      <div class="grid-2">
        <div class="field"><span class="field-label">名字</span><input class="input" data-field="userName" maxlength="20" placeholder="你的名字" value="${esc(state.form.userName)}"></div>
        <div class="field"><span class="field-label">生理性别</span><div class="seg">${['女', '男', '其他'].map((x) => `<button type="button" data-user-sex="${x}" class="${state.form.userSex === x ? 'on' : ''}">${x}</button>`).join('')}</div></div>
      </div>
      <div class="grid-2">
        <div class="field"><span class="field-label">生日</span><input class="input" type="date" data-field="userBirth" value="${esc(state.form.userBirth)}"></div>
        <div class="field"><span class="field-label">TA怎么称呼你</span><div class="tagfield" id="call-tags">${state.form.callYous.map((r, i) => `<span class="chip">${esc(r)}<button data-call-del="${i}">×</button></span>`).join('')}<input id="call-input" placeholder="回车添加，比如 TA 会叫你什么"></div><p class="hint">她叫你什么？可以有多个。</p></div>
      </div>
      <div class="grid-2">
        <div class="field"><span class="field-label">她把你当成什么人</span><div class="tagfield" id="ta-is-who-tags">${state.form.taIsWho.map((r, i) => `<span class="chip">${esc(r)}<button data-ta-is-who-del="${i}">×</button></span>`).join('')}<input id="ta-is-who-input" placeholder="回车添加，例如：主人、朋友"></div><p class="hint">她眼里你是什么，例如：主人、爱人。可以不止一个。</p></div>
        <div class="field"><span class="field-label">你把她当成什么人</span><div class="tagfield" id="i-am-who-tags">${state.form.iAmWho.map((r, i) => `<span class="chip">${esc(r)}<button data-i-am-who-del="${i}">×</button></span>`).join('')}<input id="i-am-who-input" placeholder="回车添加，例如：女仆、恋人"></div><p class="hint">你眼里她是什么，例如：女仆、恋人。可以不止一个。</p></div>
      </div>
      ${commonFoot()}</div>`;
  }
  if (state.step === 3) {
    const disabled = state.world.sync ? 'disabled' : '';
    const now = state.world.syncNow;
    const nowText = now ? `${weatherPlaceOf(now)} · ${weatherLineOf(now)}` : '';
    const syncText = state.world.syncState === 'syncing'
      ? '<span class="spinner"></span> 正在同步城市级定位…'
      : state.world.syncState === 'synced'
        ? '同步成功：' + esc(nowText)
        : '关闭（手动世界）';
    return `<div class="step-card"><h2>世界设置</h2><p class="step-sub">现实同步只管地理与天气；时段始终按本地现实时钟。</p>
      <div class="row between" style="margin-bottom:12px"><span class="field-label" style="font-size:13px;color:var(--ink)">现实同步</span><div class="toggle"><button data-sync="off" class="${state.world.sync ? '' : 'on'}">关</button><button data-sync="on" class="${state.world.sync ? 'on' : ''}">开</button></div></div>
      <div class="sync-notice">开启需要抓取城市级 IP，只用于城市级定位与天气，不保存精确地址。开启后自然、人文置灰；建档完成后世界设置不可更改。</div>
      <div class="grid-2">
        <div class="field ${state.world.sync ? 'disabled' : ''}"><span class="field-label">自然 <em>*</em></span><select class="select" id="nature-select" ${disabled}><option value="">未选</option>${['山地', '内陆平原', '海洋性', '高纬'].map((x) => `<option ${state.world.nature === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field ${state.world.sync ? 'disabled' : ''}"><span class="field-label">人文 <em>*</em></span><select class="select" id="culture-select" ${disabled}><option value="">未选</option>${['孤居', '乡镇', '城市', '府邸'].map((x) => `<option ${state.world.culture === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      </div>
      <div class="field"><span class="field-label">时段</span><input class="input" value="夜（本地时钟）" disabled></div>
      <div class="sync-status ${state.world.syncState === 'synced' ? 'ok' : ''}">${syncText}${state.world.sync ? '<button class="link-btn" id="relocate">重新定位</button>' : ''}</div>
      ${commonFoot()}</div>`;
  }
  if (state.step === 4) {
    const axisBlock = (group) => `<div class="axis-group"><div class="axis-group-title">${AXIS_GROUPS[group]}</div>${AXES.filter((a) => a.group === group).map((a) => `<div class="axis ${state.axesTouched[a.id] ? 'touched' : ''} ${riskActive() && (a.id === 'P1' || a.id === 'P2') ? 'risk' : ''}" data-axis="${a.id}"><span class="axis-label"><b>${esc(a.q)}</b><span class="faint">${esc(a.left)} / ${esc(a.right)}</span></span><input type="range" min="-3" max="3" step="1" value="${state.axes[a.id]}" data-range="${a.id}"><span class="axis-val">${state.axesTouched[a.id] ? (state.axes[a.id] > 0 ? '+' : '') + state.axes[a.id] : '未拖'}</span></div>`).join('')}</div>`;
    return `<div class="step-card"><h2>关系位置、底色、性格</h2><p class="step-sub">13 根轴都要拖一下；雷达只展示，不额外必填。</p>
      <div class="axes-list">${['rel', 'base', 'per'].map(axisBlock).join('')}</div>
      ${commonFoot()}</div>`;
  }
  if (state.step === 5) {
    return `<div class="step-card"><h2>外貌、习惯、初始记忆</h2><p class="step-sub">三栏分开写；写完后点「模型渲染」，由模型整理成条目。</p>
      <div class="field"><span class="field-label">外貌描述</span><textarea class="textarea" id="appearance" placeholder="长相、身材、常穿的衣服、身上的特征……">${esc(state.form.appearance)}</textarea></div>
      <div class="field"><span class="field-label">行为习惯</span><textarea class="textarea" id="habit" placeholder="说话方式、小动作、怕什么、喜欢什么、遇到什么事会怎么做……">${esc(state.form.habit)}</textarea></div>
      <div class="field"><span class="field-label">初始记忆</span><textarea class="textarea" id="prose" placeholder="她记得的事：见过谁、发生过什么、答应过什么……">${esc(state.prose)}</textarea><p class="hint" id="prose-count">已写 ${Array.from(state.prose).length} 字</p></div>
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
  if (cancel) cancel.addEventListener('click', () => { void cancelOnboarding(); });
  $$('.step-dot').forEach((dot) => dot.addEventListener('click', () => { state.step = Number(dot.dataset.step); state.coach = 0; renderOnboardContent(); }));
  const prev = $('#step-prev');
  if (prev) prev.addEventListener('click', () => { if (state.step > 1) { state.step -= 1; renderOnboardContent(); } });
  const next = $('#step-next');
  if (next) next.addEventListener('click', () => {
    if (state.step < 6) { state.step += 1; renderOnboardContent(); return; }
    if (!allStepsEligible()) { toast('还有条件没满足'); return; }
    /* 风险判据只在最后一档成立：先弹确认（同一次建档确认过就不再弹），否则直接建档。 */
    if (riskActive() && !state.riskAcknowledged) { openRiskConfirm(); return; }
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
  const callTaInput = $('#call-ta-input');
  if (callTaInput) callTaInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const value = callTaInput.value.trim();
    if (!value) return;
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
    state.form.callYous.push(value);
    renderOnboardContent();
  });
  $$('[data-call-del]').forEach((btn) => btn.addEventListener('click', () => { state.form.callYous.splice(Number(btn.dataset.callDel), 1); renderOnboardContent(); }));
  const taIsWhoInput = $('#ta-is-who-input');
  if (taIsWhoInput) taIsWhoInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const value = taIsWhoInput.value.trim();
    if (!value) return;
    state.form.taIsWho.push(value);
    renderOnboardContent();
  });
  $$('[data-ta-is-who-del]').forEach((btn) => btn.addEventListener('click', () => { state.form.taIsWho.splice(Number(btn.dataset.taIsWhoDel), 1); renderOnboardContent(); }));
  const iAmWhoInput = $('#i-am-who-input');
  if (iAmWhoInput) iAmWhoInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const value = iAmWhoInput.value.trim();
    if (!value) return;
    state.form.iAmWho.push(value);
    renderOnboardContent();
  });
  $$('[data-i-am-who-del]').forEach((btn) => btn.addEventListener('click', () => { state.form.iAmWho.splice(Number(btn.dataset.iAmWhoDel), 1); renderOnboardContent(); }));
  const nature = $('#nature-select');
  if (nature) nature.addEventListener('change', () => { state.world.nature = nature.value; refreshDots(); });
  const culture = $('#culture-select');
  if (culture) culture.addEventListener('change', () => { state.world.culture = culture.value; refreshDots(); });
  $$('[data-sync]').forEach((btn) => btn.addEventListener('click', () => setSync(btn.dataset.sync === 'on')));
  const relocate = $('#relocate');
  if (relocate) relocate.addEventListener('click', async () => {
    /* 手点「重新定位」：绕过 1 小时定位 TTL 重来一次（换网络／关掉 VPN 之后用它纠正城市）。
     * 现场：开着 VPN 点了同步 ⇒ 定位成香港；VPN 关掉后一小时内改不回来。 */
    if (!state.world.sync || state.world.syncState === 'syncing') return;
    state.world.syncState = 'syncing';
    renderOnboardContent();
    try {
      state.world.syncNow = await api.worldNow({ fresh: '1' });
      state.world.syncState = 'synced';
    } catch (error) {
      state.world.syncState = 'synced';
      toast(error.reason || '重新定位没成');
    }
    renderOnboardContent();
  });
  $$('[data-range]').forEach((range) => range.addEventListener('input', () => {
    const id = range.dataset.range;
    /* 后端 `readAxes` 拒 0（页面硬规矩①「中线不可选」）⇒ 滑条不许停在 0：
     * 落在 0 时按「刚才在哪一侧」就近顶到 ±1（没有来向就 +1），并把滑条本身也拨过去。
     * 否则「拖到 0」会被当成已拖、提交后后端 400，用户卡在确认页。 */
    let value = Number(range.value);
    if (value === 0) {
      value = state.axes[id] > 0 ? 1 : state.axes[id] < 0 ? -1 : 1;
      range.value = String(value);
    }
    state.axes[id] = value;
    state.axesTouched[id] = true;
    /* 改了任一轴 ⇒ 之前那次「我已知晓」作废：回到确认页要重新计时（派单 §4.2 重入）。 */
    state.riskAcknowledged = false;
    const axis = range.closest('.axis');
    if (axis) {
      axis.classList.add('touched');
      const val = axis.querySelector('.axis-val');
      if (val) val.textContent = (value > 0 ? '+' : '') + value;
    }
    syncRiskHints();
    refreshDots();
  }));
  const appearance = $('#appearance');
  if (appearance) appearance.addEventListener('input', () => { state.form.appearance = appearance.value; });
  const habit = $('#habit');
  if (habit) habit.addEventListener('input', () => { state.form.habit = habit.value; });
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
  if (!on) {
    state.world.sync = false;
    state.world.syncState = 'off';
    state.world.syncNow = null;
    renderOnboardContent();
    return;
  }
  /* 现实同步＝一次真实的城市级定位＋当前天气（后端 /ui/world-now；不保存精确地址） */
  state.world.sync = true;
  state.world.syncState = 'syncing';
  renderOnboardContent();
  api.worldNow().then((now) => {
    if (!state.world.sync) return;
    state.world.syncNow = now;
    state.world.syncState = 'synced';
    renderOnboardContent();
  }).catch((error) => {
    if (!state.world.sync) return;
    state.world.sync = false;
    state.world.syncState = 'off';
    toast(error.reason || '同步没成（定位或天气拿不到），先用手动世界');
    renderOnboardContent();
  });
}

/* 模型偶尔会自己写一条「生理外貌：…」：与固定条目同义、措辞不同 ⇒ 会变成两个条目。
 * 就地剔掉（只剔这一种前缀，别的认知条目不动）。 */
function dropAppearanceClaims(rows) {
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i];
    if (row && row.kind === '认知层' && typeof row.text === 'string' && /^\s*生理外貌\s*[：:]/u.test(row.text)) rows.splice(i, 1);
  }
}

async function renderMemos() {
  if (state.rendering) return;
  if (!state.prose.trim() && !state.form.appearance.trim() && !state.form.habit.trim() && !raceNoteOf()) { toast('三栏至少写一栏，再让模型整理'); return; }
  state.rendering = true;
  renderOnboardContent();
  try {
    /* 真渲染：**三栏各自独立整理**（各调一次），结果合并；条目带来源栏，便于分辨。
     * 〔2026-12-09 修〕外貌这一栏**只喂用户自己写的**：种族描述由下面那条固定条目承担。
     * 改前把种族描述也塞给模型 ⇒ 模型回一条（「她有一对鲸鱼耳鳍」），再置顶一条「生理外貌：…」
     * ⇒ 同一个外貌出现两个条目（所有者在明日方舟体系上实测到）。 */
    const columns = [
      { key: 'appearance', label: '外貌', text: state.form.appearance.trim() },
      { key: 'habit', label: '行为习惯', text: state.form.habit.trim() },
      { key: 'memory', label: '初始记忆', text: state.prose.trim() },
    ].filter((column) => column.text !== '');
    const merged = [];
    for (const column of columns) {
      /* 〔2026-12-09〕把**角色本人**的档案摘要一起交过去：渲染提示词按 `profile.sex` 决定第三人称
       * （女→她／男→他／其他→TA）。改前不传 ⇒ 模型只能照提示词示例写成「她」。 */
      const result = await api.render(`${column.label}：${column.text}`, nowSeconds() + 600, {
        name: displayNameOf(),
        sex: state.form.sex,
        race: raceValue()
      });
      for (const item of result.items || []) {
        merged.push({
          text: item.text,
          kind: item.kind === 'cognition' ? '认知层' : '记忆库',
          source: column.label,
          checked: true,
          id: item.id,
        });
      }
    }
    /* 〔2026-12-07〕种族描述**先展示**：不管模型怎么整理，认知层第一条固定是「生理外貌：<种族>」。
     * 〔2026-12-09〕它现在是种族外貌的**唯一**来源（不再喂给模型）⇒ 恒置顶；
     * 模型若自己写了「生理外貌：」开头的条目，先丢掉避免撞车。 */
    const note = raceNoteOf();
    if (note !== '') {
      dropAppearanceClaims(merged);
      merged.unshift({ text: '生理外貌：' + note, kind: '认知层', source: '外貌', checked: true, id: 'race-appearance' });
    }
    state.memos = merged;
    if (state.memos.length === 0) toast('模型没给出条目');
  } catch (error) {
    toast(error.reason || '渲染没成');
  }
  state.rendering = false;
  renderOnboardContent();
}

/* 建档三样：档案区块（blocks）／世界两维／预设极性串 —— 键名与格式照后端既有契约，不另立一份 */
function archiveBlocksOf() {
  const name = displayNameOf();
  const bornAt = todayISO();
  const identity = [];
  if (name) identity.push('名字：' + name);
  if (state.form.sex) identity.push('生理性别：' + state.form.sex);
  if (raceValue()) identity.push('种族：' + raceValue());
  identity.push('创生日期：' + bornAt);
  if (state.form.age) identity.push('创生年龄：' + state.form.age + ' 岁');
  /* 〔三栏散文〕外貌描述进 identity 的「生理外貌：」行；行为习惯进 trait 区块。 */
  const appearanceText = [raceNoteOf(), state.form.appearance.trim()].filter((part) => part !== '').join('；');
  if (appearanceText) identity.push('生理外貌：' + appearanceText);
  if (state.form.callTas.length) identity.push('你怎么称呼TA：' + state.form.callTas.join('、'));
  /* 反向那一句：她怎么称呼你 —— 候选句（「他：Kaelvin（姓名）／宝贝（昵称）」）只认这一行。 */
  if (state.form.callYous.length) identity.push('她怎么称呼你：' + state.form.callYous.join('、'));
  const blocks = {
    identity: identity.join('\n'),
    /* trait ＝ 13 根轴生成的性格文字 ＋ 三栏里的「行为习惯」（合并，不互相覆盖）。 */
    trait: [poleTexts().join('\n'), state.form.habit.trim()].filter((part) => part !== '').join('\n'),
    notice_whitelist: ['日常起居', '情绪起伏', '关系变化'],
    /* 校验要恰好 3 条，**顺序由读侧定**（`prompt-layers-wire.ts` 的 `称呼：他叫你「A」；你叫他「B」；你自称「C」`）：
     *   A 他叫你 ＝「你怎么称呼TA」（callTas，用户→她）
     *   B 你叫他 ＝「TA怎么称呼你」（callYous，她→用户）
     *   C 你自称 ＝ 她的名字
     * 2026-12-08 修：这两路先后接反两次（先是 A/B 互换，后是只换了兜底）⇒ 提示词里曾出现「他叫你主人；你叫他安安」。 */
    address_terms: [
      state.form.callTas[0] || name || '你',
      state.form.callYous[0] || name || '你',
      name || '你'
    ]
  };
  const userLines = [];
  /* 用户的名字／性别／生日要进提示词：`blocks.user` 与死档案 `user_name` 两处都写（同一份表单）。 */
  if (state.form.userName) userLines.push('名字：' + state.form.userName);
  if (state.form.userSex) userLines.push('生理性别：' + state.form.userSex);
  if (state.form.userBirth) userLines.push('生日：' + state.form.userBirth);
  if (state.form.callYous.length) userLines.push('TA怎么称呼你：' + state.form.callYous.join('、'));
  if (userLines.length) blocks.user = userLines.join('\n');
  return { blocks, bornAt };
}

/* 死档案 6 项（键名／枚举／日期格式全按后端数据件；页面不另编） */
function deadArchiveOf() {
  const name = displayNameOf();
  return {
    name,
    self_claim: name,
    birthday: todayISO(),
    user_name: state.form.userName,
    user_gender: state.form.userSex === '其他' ? '其它' : (state.form.userSex || ''),
    user_birth_month: state.form.userBirth ? state.form.userBirth.slice(0, 7) : ''
  };
}

/**
 * 建档＝真写入：profile → 写档案 → 编译 → 确认（四步，后端既有顺序）。
 * 中途失败就停在那一步：前面写好的不退回去，改好再点一次。
 */
async function createArchive() {
  if (state.saving) return;
  const name = displayNameOf();
  const age = Number(state.form.age);
  /* 名字可空（空 ⇒ 未命名）；填了就按死档案库的 2–12 字来，别等后端报「过短／超长」 */
  const typed = state.form.name.trim();
  if (typed !== '') {
    const len = Array.from(typed).length;
    if (len < 2 || len > 12) { toast('名字要么留空，要么 2–12 字（现在 ' + len + ' 字）'); return; }
  }
  if (!state.form.sex) { toast('还缺生理性别'); return; }
  if (!Number.isFinite(age) || age < 0) { toast('还缺创生年龄'); return; }
  if (state.world.sync && state.world.syncState !== 'synced') { toast('现实同步还没成功'); return; }
  if (!state.world.sync && (!state.world.nature || !state.world.culture)) { toast('还缺世界两维'); return; }
  const bits = classBits();
  if (bits === null) { toast('13 根轴还有没拖的'); return; }
  /* 后端 `readAxes` 拒 0（中线不可选）。滑条已被顶到 ±1，但旧草稿／旧 localStorage 仍可能带着 0
   * ⇒ 提交前再拦一道，别让它变成 400 卡在确认页。 */
  const zeroed = AXES.filter((a) => !Number.isFinite(state.axes[a.id]) || state.axes[a.id] === 0).map((a) => a.id);
  if (zeroed.length > 0) { toast('这些轴还停在中线：' + zeroed.join('、') + '（移到任意一侧再建档）'); return; }
  /* 同步开：世界由现实决定（后端只收 {sync:true}，两维取废止占位）；关：收自然／人文 */
  const worldPayload = state.world.sync
    ? { sync: true }
    : { nature: state.world.nature, civ: state.world.culture };

  state.saving = true;
  toast('建档中：画像 → 写档案 → 编译 → 确认');
  try {
    const { blocks, bornAt } = archiveBlocksOf();
    await api.profile({
      name,
      sex: state.form.sex,
      ageAtBirth: age,
      bornAt,
      race: raceValue(),
      /* 提交前把 −3…+3 投到后端 −100…100（只改这一处载荷，见 backendAxisValue 注释）。 */
      axes: backendAxes(),
      identityTags: [],
      callTags: state.form.callTas,
      user: {
        name: state.form.userName,
        sex: state.form.userSex,
        birthday: state.form.userBirth,
        callYou: state.form.callYous[0] || ''
      },
      world: worldPayload
    });
    await api.writeArchive({
      blocks,
      world: worldPayload,
      preset: { bits },
      archive: deadArchiveOf(),
      prose: state.prose,
      /* 〔两栏归属〕「TA是你的什么人」进档案区块 relation_anchor；「你是TA的什么人」写成认知层条目。 */
      relation: {
        taIsWho: state.form.taIsWho.slice(),
        ...(state.form.iAmWho.length === 0 ? {} : { iAmWho: state.form.iAmWho.join('、') })
      }
    });
    if (state.memos.length) {
      try {
        await api.renderConfirm(state.memos.map((m) => ({
          kind: m.kind === '认知层' ? 'cognition' : 'memory',
          text: m.text,
          about: m.kind === '认知层' ? 'self' : 'user'
        })));
      } catch (error) { toast('初始记忆没写进去：' + (error.reason || '后端拒绝')); }
    }
    await api.compile();
    await api.confirm(nowSeconds());
    state.snapshot = true;
    state.world.locked = true;
    clearDraft();
    /* 不往索引另写名字：显示名由后端从 build 库（draft／死档案）现读 */
    await loadArchives();
    await loadChatLog();
    state.screen = 'chat';
    state.saving = false;
    render();
  } catch (error) {
    state.saving = false;
    toast((error.reason || '这一步没成') + '（停在这一步；前面写好的不退回去）');
    renderOnboardContent();
  }
}

function chatView() {
  const archive = currentArchive();
  if (!archive) return welcomeView();
  /* 副标题只写拿得到的：性别／种族／年龄（有才写）＋ 城市·天气（库里读到才写） */
  const headerSub = [archive.sex, archive.race, archive.age]
    .filter((v) => typeof v === 'string' && v !== '')
    .concat(state.worldNow && state.worldNow.city ? [state.worldNow.city + (state.worldNow.weather ? ' ' + state.worldNow.weather : '')] : [])
    .concat(state.daypart ? [state.daypart] : [])
    .join(' · ');
  const messages = archive.messages.length
    ? archive.messages.map((m, i) => `<div class="msg ${m.role === 'user' ? 'me' : ''}"><div class="who-line">${m.role === 'user' ? '你' : esc(displayName(archive))}</div>${esc(m.text)}${m.role === 'user' || !state.experienceProgram ? '' : `<button class="fb-btn" data-feedback="${i}">这句不对</button>`}</div>`).join('')
    : `<div class="empty-chat"><div class="big">○</div>你们还没说过话<br>先说一句吧</div>`;
  /* 没有档案列表（比如没起启动器）时是单列：两列模板下只放一个 main 会掉进 240px 那列 */
  const hasSidebar = state.archives.some((a) => a.hasSnapshot);
  return `<div class="view chat-shell${hasSidebar ? '' : ' solo'}">
    ${state.archives.some((a) => a.hasSnapshot) ? `<aside class="sidebar"><div class="side-title">档案</div><div class="archive-list">${state.archives.filter((a) => a.hasSnapshot).map((a) => `<button class="archive ${a.id === state.currentId ? 'on' : ''}" data-archive="${a.id}"><span class="avatar">${esc((displayName(a) || '未')[0])}</span><span class="name">${esc(displayName(a))}</span><span class="meta">${esc(modelLabel())}</span></button>`).join('')}</div><button class="new-archive" id="new-archive">${ICONS.plus}<span>新建档案</span></button></aside>` : ''}
    <main class="chat-main"><header class="chat-head"><div><div class="who">${esc(displayName(archive))}</div><div class="sub">${esc(headerSub)}</div></div><div class="chat-actions"><button class="model-badge" id="model-badge"><b>${esc(modelLabel())}</b></button><button class="icon-btn" id="gear" aria-label="设置">${ICONS.gear}</button></div></header>
      <div class="messages" id="messages">${messages}${state.typing ? `<div class="typing"><i></i><i></i><i></i>${state.phaseText ? `<span class="typing-phase">${esc(state.phaseText)}</span>` : ''}</div>` : ''}</div>
      <div class="composer"><div class="composer-inner"><textarea id="composer" rows="1" placeholder="${state.typing ? '她还在想——你可以插一句…' : '说一句话…'}"></textarea><button class="send-btn" id="send" aria-label="发送">${ICONS.send}</button></div></div>
    </main></div>`;
}

function bindChat() {
  $$('[data-archive]').forEach((btn) => btn.addEventListener('click', async () => {
    if (btn.dataset.archive === state.currentId) return;
    if (!api.hasControl) { state.currentId = btn.dataset.archive; render(); return; }
    try {
      await api.switchArchive(btn.dataset.archive);
      state.currentId = btn.dataset.archive;
      const st = await api.state();
      state.snapshot = !!st.snapshot;
      await loadChatLog();
      render();
    } catch (error) {
      toast(error.reason || '切不过去');
    }
  }));
  const newBtn = $('#new-archive');
  if (newBtn) newBtn.addEventListener('click', async () => {
    if (!api.hasControl) return;
    try {
      /* 真建档：先让启动器给一个空运行目录，再走六步 */
      await api.newArchive('');
      await loadArchives();
      state.snapshot = false;
      resetForm();
      state.screen = 'onboard';
      state.step = 1;
      state.coach = state.coachSeen ? 0 : 1;
      if (!state.coachSeen) { state.coachSeen = true; prefSet(PREF.coach, true); api.savePrefs({ coachSeen: true }).catch(() => {}); }
      render();
    } catch (error) {
      toast(error.reason || '新建不了档案');
    }
  });
  const gear = $('#gear');
  if (gear) gear.addEventListener('click', () => { state.settings = true; renderModal(); });
  const badge = $('#model-badge');
  if (badge) badge.addEventListener('click', () => { state.modelOpen = true; renderModal(); });
  const composer = $('#composer');
  const send = $('#send');
  const submit = async () => {
    const text = composer.value.trim();
    if (!text) return;
    const archive = currentArchive();
    if (!archive) return;
    /* 她还在想：这句走「插队」口（递进当前这一轮），不再开新的一轮 */
    if (state.typing) {
      composer.value = '';
      try {
        const sent = await api.steer(text);
        /* 接口把结果折在 result 里（`{status, body}`）；ok:false ⇒ 没递进去，说人话 */
        if (sent && sent.body && sent.body.ok === false) {
          toast(sent.body.reason || '这句没递进去');
          return;
        }
        archive.messages.push({ role: 'user', text });
        toast('递给她了（这一轮里会看到）');
        render();
        scrollMessages();
      } catch (error) {
        toast(error.reason || '这句没递进去');
      }
      return;
    }
    archive.messages.push({ role: 'user', text });
    composer.value = '';
    state.typing = true;
    state.phaseText = '';
    render();
    scrollMessages();
    const stopPoll = startPhasePolling();
    try {
      /* 真对话：POST /turn 一次算完再回（不是流式）；等待期间轮询 /turn/state 显示她在做什么 */
      const result = await api.turn(text);
      archive.messages.push({ role: 'assistant', text: (result && result.response) || '' });
    } catch (error) {
      archive.messages.push({ role: 'assistant', text: '（她没能出声：' + (error.reason || '后台出错') + '）' });
    } finally {
      stopPoll();
      state.typing = false;
      state.phaseText = '';
      render();
      scrollMessages();
    }
  };
  send.addEventListener('click', submit);
  composer.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } });
  /* 「这句不对」：把她这条回复＋上一句原话记到本机（体验计划开着才显示按钮） */
  $$('[data-feedback]').forEach((btn) => btn.addEventListener('click', async () => {
    const archive = currentArchive();
    if (!archive) return;
    const index = Number(btn.dataset.feedback);
    const herText = archive.messages[index] ? archive.messages[index].text : '';
    let userText = '';
    for (let i = index - 1; i >= 0; i -= 1) {
      if (archive.messages[i].role === 'user') { userText = archive.messages[i].text; break; }
    }
    try {
      await api.feedback({ userText, herText, note: '' });
      toast('记下了（只留在本机）');
    } catch (error) {
      toast(error.reason || '没记上');
    }
  }));
  scrollMessages();
}

/** 阶段 → 人话（后端 TurnPhase 的取值；认不出就不显示） */
const PHASE_TEXT = {
  thinking: '她在想',
  recalling: '她在翻记忆',
  diarizing: '她在写日记',
  tidying: '她在整理记忆',
  working: '她在忙',
  saving: '她在记下来',
};

/** 这一轮没回来之前，每 400ms 问一次 `/turn/state`（后端就是为这个留的口）。 */
function startPhasePolling() {
  const timer = setInterval(async () => {
    try {
      const reading = await api.turnState();
      const text = PHASE_TEXT[(reading && reading.phase) || ''] || '';
      if (text !== state.phaseText) {
        state.phaseText = text;
        render();
        scrollMessages();
      }
    } catch { /* 读不到就不显示（这一轮照走） */ }
  }, 400);
  return () => clearInterval(timer);
}

function scrollMessages() {
  const box = $('#messages');
  if (box) box.scrollTop = box.scrollHeight;
}

/**
 * 取消建档 ⇒ 回到最近一个**已完成建档**的档案。
 * 首次建档不该走到这里（按钮只在「有已完成档案」时显示）；走到就如实说没有可回的。
 */
async function cancelOnboarding() {
  const target = state.archives.find((a) => a.hasSnapshot);
  if (!target) { toast('还没有可回的档案'); return; }
  const scratch = currentArchive();
  try {
    /* 取消掉的是刚建的空壳：从列表摘掉（移进 .trash，可人工找回），不留垃圾 */
    if (scratch && scratch.id !== target.id && !scratch.hasSnapshot && api.hasControl && state.archives.length > 1) {
      await api.deleteArchive(scratch.id).catch(() => { /* 摘不掉也不拦取消 */ });
    }
    if (api.hasControl) await api.switchArchive(target.id).catch(() => { /* 已经指过去就无所谓 */ });
    state.currentId = target.id;
    const st = await api.state().catch(() => null);
    state.snapshot = st ? !!st.snapshot : target.hasSnapshot === true;
    await loadArchives();
    if (state.snapshot) await loadChatLog();
  } catch (error) {
    toast(error.reason || '取消没成');
    return;
  }
  resetForm();
  state.screen = state.snapshot ? 'chat' : 'onboard';
  render();
}

function resetForm() {
  state.form = { name: '', sex: '', raceMode: '', raceSystem: 'arknights', raceName: '', raceCustom: '', race: '', age: '', callTas: [], userName: '', userSex: '', userBirth: '', callYous: [], taIsWho: [], iAmWho: [] };
  state.world = { sync: false, syncState: 'off', nature: '', culture: '', locked: false };
  state.axes = Object.fromEntries(AXES.map((a) => [a.id, 0]));
  state.axesTouched = Object.fromEntries(AXES.map((a) => [a.id, false]));
  state.prose = '';
  state.memos = [];
  state.step = 1;
  state.coach = state.coachSeen ? 0 : 1;
  /* 新的一次建档：风险确认重新算（重置表单时若弹窗还开着，一并收掉）。 */
  state.riskAcknowledged = false;
  closeRiskModal();
  clearDraft();
}

/* ── 建档草稿（填一半关窗口／中途报错，不许白填一遍） ── */
const DRAFT_KEY = 'xinyun.onboard.draft.v1';
let draftTimer = null;

function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      form: state.form,
      world: state.world,
      axes: state.axes,
      axesTouched: state.axesTouched,
      prose: state.prose,
      memos: state.memos,
      step: state.step
    }));
  } catch { /* 存不了也不拦页面 */ }
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw);
    return draft && typeof draft === 'object' && draft.form ? draft : null;
  } catch { return null; }
}

function clearDraft() {
  try { localStorage.removeItem(DRAFT_KEY); } catch { /* 清不掉也不拦 */ }
}

/* 标签栏一律是数组：旧草稿／旧 localStorage 里可能是字符串（`iAmWho` 曾是一个输入框），
 * 不归一会让 `state.form.iAmWho.map` 直接抛 ⇒ 启动时卡在 splash（2026-12-08 实测）。 */
const asTags = (value) => {
  if (Array.isArray(value)) return value.filter((x) => typeof x === 'string' && x.trim() !== '');
  if (typeof value === 'string') return value.split(/[、,，;；]\s*/u).map((x) => x.trim()).filter((x) => x !== '');
  return [];
};

function restoreDraft(draft) {
  if (draft.form) state.form = { ...state.form, ...draft.form };
  for (const key of ['callTas', 'callYous', 'taIsWho', 'iAmWho']) state.form[key] = asTags(state.form[key]);
  if (draft.axes) state.axes = { ...state.axes, ...draft.axes };
  if (draft.axesTouched) state.axesTouched = { ...state.axesTouched, ...draft.axesTouched };
  if (typeof draft.prose === 'string') state.prose = draft.prose;
  if (Array.isArray(draft.memos)) state.memos = draft.memos;
  if (draft.world) {
    /* 现实同步的读数不存盘：恢复成「已同步」状态，但城市天气要现读 */
    state.world = { ...state.world, ...draft.world, syncNow: null, syncState: draft.world.sync ? 'synced' : 'off' };
  }
  if (typeof draft.step === 'number') state.step = Math.min(6, Math.max(1, draft.step));
}

function scheduleDraftSave() {
  if (state.screen !== 'onboard') return;
  if (draftTimer !== null) clearTimeout(draftTimer);
  draftTimer = setTimeout(() => { draftTimer = null; saveDraft(); }, 200);
}
document.addEventListener('input', scheduleDraftSave, true);
document.addEventListener('change', scheduleDraftSave, true);
document.addEventListener('click', scheduleDraftSave, true);

/* ── 建档风险确认弹窗（自带一层 .modal-root，与设置弹窗的状态机无关） ──
 * 判据见 riskActive()；只拦「点确认开始」这一下，不拦建档本身。
 * 倒计时结束前主按钮 disabled，Enter 也不触发；Esc／返回修改＝不建档。
 */
let riskReturnFocus = null;

function riskModalView() {
  const ready = state.riskCountdown <= 0;
  return `<div class="modal risk-modal" id="risk-confirm" role="dialog" aria-modal="true" aria-labelledby="risk-confirm-title" aria-describedby="risk-confirm-body">
    <div class="modal-head"><h3 id="risk-confirm-title">确认建档？</h3></div>
    <div id="risk-confirm-body">
      <p class="risk-modal-main">当前角色性格风险值较高，请谨慎设置。</p>
      <p class="risk-modal-sub">「易感度」和「恢复速度」都在最极端的一端：她会被推得最猛、回落最慢。</p>
      <p class="risk-modal-irreversible">建档后不可逆：第七步是唯一的关卡。</p>
    </div>
    <p class="risk-count" id="risk-count" aria-live="polite">${ready ? '现在可以继续建档' : `还可以继续：${state.riskCountdown} 秒后可以确认`}</p>
    <div class="modal-actions">
      <button class="btn" id="risk-confirm-back">返回修改</button>
      <button class="btn primary" id="risk-confirm-ok" ${ready ? '' : 'disabled'}>${ready ? '我已知晓，继续建档' : `我已知晓（${state.riskCountdown}）`}</button>
    </div>
  </div>`;
}

function renderRiskModal() {
  $('#risk-confirm-root')?.remove();
  if (!state.riskConfirmOpen) return;
  riskReturnFocus = document.activeElement;
  const root = document.createElement('div');
  root.className = 'modal-root';
  root.id = 'risk-confirm-root';
  root.innerHTML = riskModalView();
  document.body.appendChild(root);
  bindRiskModal(root);
  const modal = $('#risk-confirm');
  if (modal) { modal.tabIndex = -1; modal.focus(); }
}

function bindRiskModal(root) {
  /* 点弹窗外不关闭（避免误触）：只在 root 背景上吞掉点击，事件不落到页面。 */
  root.addEventListener('click', (e) => { if (e.target === root) e.stopPropagation(); });
  const back = $('#risk-confirm-back');
  if (back) back.addEventListener('click', closeRiskModal);
  const ok = $('#risk-confirm-ok');
  if (ok) ok.addEventListener('click', () => {
    if (state.riskCountdown > 0) return;
    state.riskAcknowledged = true;
    closeRiskModal();
    void createArchive();
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeRiskModal(); return; }
    /* 倒计时期间 Enter 不触发（避免误建）；倒计时结束后放行——焦点在「我已知晓，继续建档」上时
     * Enter＝点它，与常见键盘习惯一致。 */
    if (e.key === 'Enter' && state.riskCountdown > 0) { e.preventDefault(); return; }
    if (e.key !== 'Tab') return;
    const focusables = $$('button:not(:disabled)', root);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (!focusables.includes(active)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); return; }
    if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  });
}

function openRiskConfirm() {
  if (state.riskConfirmOpen) return;
  state.riskConfirmOpen = true;
  state.riskCountdown = RISK_CONFIRM_SECONDS;
  renderRiskModal();
  if (state.riskTimer !== null) clearInterval(state.riskTimer);
  state.riskTimer = setInterval(() => {
    state.riskCountdown = Math.max(0, state.riskCountdown - 1);
    if (state.riskCountdown <= 0) { clearInterval(state.riskTimer); state.riskTimer = null; }
    syncRiskCountdown();
  }, 1000);
}

function syncRiskCountdown() {
  const ready = state.riskCountdown <= 0;
  const ok = $('#risk-confirm-ok');
  if (ok) {
    ok.disabled = !ready;
    ok.textContent = ready ? '我已知晓，继续建档' : `我已知晓（${state.riskCountdown}）`;
  }
  const live = $('#risk-count');
  if (live) live.textContent = ready ? '现在可以继续建档' : `还可以继续：${state.riskCountdown} 秒后可以确认`;
}

function closeRiskModal() {
  if (state.riskTimer !== null) { clearInterval(state.riskTimer); state.riskTimer = null; }
  state.riskConfirmOpen = false;
  $('#risk-confirm-root')?.remove();
  const back = riskReturnFocus;
  riskReturnFocus = null;
  if (back && typeof back.focus === 'function' && document.contains(back)) back.focus();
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
  const archive = currentArchive();
  const bound = archive && archive.handoffSessionId ? (archive.handoffSessionTitle || archive.handoffSessionId) : '';
  return `<div class="modal"><div class="modal-head"><h3>设置</h3><button class="modal-close" data-close>×</button></div>
    <div class="option-list">
      <button class="option" id="open-model"><span>模型配置<span class="sub">${esc(modelLabel())}</span></span><span class="muted">${ICONS.arrow}</span></button>
      <button class="option" id="sync-world"><span>同步天气与位置<span class="sub">${esc(state.worldSyncing ? '正在同步…' : (state.worldNow ? weatherPlaceOf(state.worldNow) + ' · ' + weatherLineOf(state.worldNow) : '手动重新定位并重取天气'))}</span></span><span class="muted">${ICONS.arrow}</span></button>
      <button class="option" id="open-dsh"><span>DSH 桥接 / 会话绑定<span class="sub">${bound ? '已绑定：' + esc(bound) : '未绑定'}</span></span><span class="muted">${ICONS.arrow}</span></button>
      <button class="option" id="toggle-experience"><span>用户体验改进计划<span class="sub">${state.experienceProgram ? '已加入：自动保留对话样本（原话＋系统判断），只在本机' : '未加入'}</span></span><span class="muted">${state.experienceProgram ? '开' : '关'}</span></button>
      <button class="option" id="open-delete"><span style="color:var(--danger)">删除档案</span><span class="muted">${ICONS.arrow}</span></button>
      ${(state.trash || []).length === 0 ? '' : `<div class="trash-block"><div class="trash-title">最近删除（30 分钟内可恢复）</div>${state.trash.map((row) => `<div class="trash-row"><span class="trash-name">${esc(row.name || row.id)}</span><span class="trash-left">剩 ${Math.max(1, Math.ceil((row.remainingSeconds || 0) / 60))} 分钟</span><button class="link-btn" data-restore="${esc(row.id)}">恢复</button></div>`).join('')}</div>`}
    </div>
    <div class="modal-actions"><button class="btn primary" data-close>完成</button></div></div>`;
}

function dshModal() {
  const archive = currentArchive();
  const bound = archive && archive.handoffSessionId ? archive.handoffSessionId : '';
  const list = (state.sessions || []).map((s) => `<button class="option" data-bind="${esc(s.id)}"><span>${esc(s.title || s.id)}<span class="sub">${esc(s.id)}</span></span>${s.id === bound ? '<span class="muted">已绑定</span>' : ''}</button>`).join('');
  return `<div class="modal"><div class="modal-head"><h3>DSH 桥接 / 会话绑定</h3><button class="modal-close" data-close>×</button></div>
    <div class="dsh-state ${bound ? 'on' : ''}"><span class="dot"></span>${bound ? '已绑定会话：' + esc(bound) : '当前未绑定 DSH 会话'}</div>
    <p class="hint" style="margin-top:12px">绑的是她「找人帮忙」时用的那个 DSH 会话（一档案一套）。那一边的对话产品不展示、也不展开——想看就自己去 DSH 打开那条会话（DECISIONS #81 ⑥）。下面按名字挑，不抄 id。</p>
    <div class="option-list" style="max-height:260px;overflow:auto">${list || '<div class="muted" style="padding:12px">读不到会话列表</div>'}</div>
    <div class="modal-actions"><button class="btn" data-back>返回</button><button class="btn ${bound ? 'danger' : ''}" id="toggle-dsh" ${bound ? '' : 'disabled'}>${bound ? '解绑' : '先选一条'}</button></div></div>`;
}

function deleteModal() {
  const archive = currentArchive();
  const expected = archive ? displayName(archive) : '';
  return `<div class="modal"><div class="modal-head"><h3>删除档案</h3><button class="modal-close" data-close>×</button></div>
    <div class="modal-alert">这会删掉「${esc(expected)}」的全部档案、对话和记忆。<b>30 分钟内可以恢复</b>（设置页「最近删除」），过了就真删。</div>
    <div class="field" style="margin-top:14px"><span class="field-label">输入档案名确认</span><input class="input" id="delete-name" placeholder="输入档案名" value="${esc(state.deleteInput)}"></div>
    <div class="modal-actions"><button class="btn" data-back>取消</button><button class="btn danger" id="confirm-delete" ${state.deleteInput === expected ? '' : 'disabled'}>确认删除</button></div></div>`;
}

function modelModal() {
  /* 模型暂时整台机器统一（所有者 2026-12-04：全局一个），这里只读显示，不给按角色改的假开关 */
  const current = state.model.selected || '本机 DSH 配置的模型';
  return `<div class="modal"><div class="modal-head"><h3>模型</h3><button class="modal-close" data-close>×</button></div>
    <p class="hint" style="margin:0 0 14px">当前整台机器共用一个模型，不按角色分。</p>
    <div class="field"><span class="field-label">正在用</span><div class="model-status ok">${esc(current)}</div></div>
    <p class="hint">要换模型或换 Key，去设置 → 模型配置（重开窗口时也会先问）。</p>
    <div class="modal-actions"><button class="btn primary" data-close>知道了</button></div></div>`;
}

function bindModal(root) {
  root.addEventListener('click', (e) => {
    if (e.target === root) { closeModal(); return; }
    if (e.target.closest('[data-close]')) { closeModal(); return; }
    if (e.target.closest('[data-back]')) { state.dshOpen = false; state.deleteOpen = false; renderModal(); return; }
  });
  const toggleExperience = $('#toggle-experience');
  if (toggleExperience) toggleExperience.addEventListener('click', async () => {
    state.experienceProgram = !state.experienceProgram;
    await api.savePrefs({ experienceProgram: state.experienceProgram }).catch(() => {});
    renderModal();
  });
  const openModel = $('#open-model');
  if (openModel) openModel.addEventListener('click', () => {
    /* 中途换 Key／换模型：走同一屏配置页（存完回对话页） */
    state.settings = false;
    state.screen = 'model';
    state.model.status = 'idle';
    render();
  });
  const syncWorld = $('#sync-world');
  if (syncWorld) syncWorld.addEventListener('click', async () => {
    /* 设置页的手动同步：**无视两个 TTL**（`?fresh=1`），重新 IP 定位并重取天气。
     * 换网络、关掉 VPN、换城市之后用它纠正——不用等 1 小时的定位 TTL。 */
    if (state.worldSyncing) return;
    state.worldSyncing = true;
    renderModal();
    try {
      const now = await api.worldNow({ fresh: '1' });
      state.worldNow = now;
      const line = now ? `${weatherPlaceOf(now)} · ${weatherLineOf(now)}` : '没有读数';
      toast(`已同步：${line}`);
    } catch (error) {
      toast(error.reason || '同步没成');
    }
    state.worldSyncing = false;
    renderModal();
  });
  $$('[data-restore]').forEach((btn) => btn.addEventListener('click', async () => {
    /* 恢复刚删掉的档案：接口把人话原因带回来（过期／不在回收站） */
    btn.disabled = true;
    try {
      await api.restoreArchive(btn.dataset.restore);
      await loadArchives();
      toast('已恢复');
    } catch (error) {
      toast(error.reason || '恢复没成');
    }
    renderModal();
  }));
  const openDsh = $('#open-dsh');
  if (openDsh) openDsh.addEventListener('click', async () => {
    state.dshOpen = true;
    await refreshSessions();
    renderModal();
  });
  const openDelete = $('#open-delete');
  if (openDelete) openDelete.addEventListener('click', () => { state.deleteOpen = true; state.deleteInput = ''; renderModal(); });
  const toggleDsh = $('#toggle-dsh');
  if (toggleDsh) toggleDsh.addEventListener('click', async () => {
    const archive = currentArchive();
    if (!archive || !archive.handoffSessionId) return;
    try {
      await api.control('/__handoff', 'POST', { id: archive.id, sessionId: '' });
      await loadArchives();
      toast('已解绑');
    } catch (error) { toast(error.reason || '解绑没成'); }
    renderModal();
  });
  $$('[data-bind]').forEach((btn) => btn.addEventListener('click', async () => {
    const archive = currentArchive();
    if (!archive) return;
    try {
      await api.control('/__handoff', 'POST', { id: archive.id, sessionId: btn.dataset.bind });
      await loadArchives();
      toast('已绑定会话');
    } catch (error) { toast(error.reason || '绑定没成'); }
    renderModal();
  }));
  const delInput = $('#delete-name');
  if (delInput) delInput.addEventListener('input', () => {
    state.deleteInput = delInput.value.trim();
    const btn = $('#confirm-delete');
    const expected = currentArchive() ? displayName(currentArchive()) : '';
    if (btn) btn.disabled = state.deleteInput !== expected;
  });
  const confirmDelete = $('#confirm-delete');
  if (confirmDelete) confirmDelete.addEventListener('click', () => deleteArchive());
  /* 〔TASK-MODEL-REASONING·A6〕单角色模型的死控件已移除：模板里不再有 `#char-model`／`#char-reasoning`／
   * `#save-character-model`（整台机器共用一个模型，模型屏与设置页都已写明），这里不再挂"点了才说没接"的监听。 */
}

function closeModal() {
  state.settings = false;
  state.dshOpen = false;
  state.deleteOpen = false;
  state.modelOpen = false;
  $('.modal-root')?.remove();
}

async function deleteArchive() {
  const archive = currentArchive();
  if (!archive) return;
  if (!api.hasControl) { toast('档案操作只有成品窗口里能用'); return; }
  try {
    /* 真删：启动器把目录移进 archives/.trash-…，从列表摘掉（可人工找回，不销毁） */
    await api.deleteArchive(archive.id);
    await loadArchives();
    closeModal();
    await loadArchives();
    /* 删的是当前档案 ⇒ 按设计文档：有下一个已完成档案就切过去，没有就回引导 */
    const next = state.archives.find((a) => a.hasSnapshot);
    if (next) {
      await api.switchArchive(next.id);
      state.currentId = next.id;
      const stateNow = await api.state().catch(() => null);
      state.snapshot = !!(stateNow && stateNow.snapshot);
      if (state.snapshot) await loadChatLog();
    } else {
      state.snapshot = false;
      resetForm();
      state.screen = 'onboard';
      state.step = 1;
      state.coach = state.coachSeen ? 0 : 1;
    }
    render();
  } catch (error) {
    toast(error.reason || '删不掉');
  }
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
    root.addEventListener('click', (e) => { if (e.target === root || e.target.classList.contains('coach-full')) { state.coachSeen = true; state.coach = 0; render(); } });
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
    if (state.coach === 0) state.coachSeen = true;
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

async function loadArchives() {  if (!api.hasControl) return;
  const view = await api.archives();
  const existing = new Map(state.archives.map((a) => [a.id, a]));
  state.archives = (view.list || []).map((item) => {
    const prev = existing.get(item.id);
    return {
      id: item.id,
      name: item.name || '',
      herName: item.herName || '',
      userName: item.userName || '',
      hasSnapshot: !!item.hasSnapshot,
      handoffSessionId: item.handoffSessionId || '',
      handoffSessionTitle: item.handoffSessionTitle || '',
      model: prev ? prev.model : '',
      reasoning: prev ? prev.reasoning : '',
      messages: prev ? prev.messages : []
    };
  });
  /* 〔2026-12-09〕删掉的档案（30 分钟内可恢复）：启动器把「还剩几秒」一起给过来 */
  state.trash = Array.isArray(view.trash) ? view.trash : [];
  if (view.current) state.currentId = view.current;
  void refreshSessions();
}

async function refreshSessions() {
  if (!api.hasControl) return;
  try {
    const reply = await api.sessions();
    state.sessions = reply.list || [];
  } catch { state.sessions = []; }
}

async function loadChatLog() {  const archive = currentArchive();
  if (!archive) return;
  try {
    const log = await api.chatLog(200);
    archive.messages = (log.lines || []).map((line) => ({
      role: line.who === 'user' ? 'user' : 'assistant',
      text: line.text
    }));
  } catch { /* 读不到记录不拦页面：空对话就是空对话 */ }
}

/* 〔2026-12-07〕模型页有没保存的改动时，关窗口先问一句（浏览器/壳支持才弹；
 * 不支持也不会更糟——至少不静默）。 */
window.addEventListener('beforeunload', (event) => {
  if (!state.modelDirty) return;
  event.preventDefault();
  event.returnValue = '模型配置还没保存，关掉就丢了。';
});

/** 开工前把真实状态读一遍：声明／蒙版／模型／档案／对话记录 */
async function hydrate() {
  let prefs = null;
  try { prefs = await api.prefs(); } catch { prefs = null; }
  state.legal = prefs !== null ? prefs.legal === true : prefGet(PREF.legal, false);
  state.coachSeen = prefs !== null ? prefs.coachSeen === true : prefGet(PREF.coach, false);
  state.experienceProgram = prefs !== null ? prefs.experienceProgram === true : false;
  const serverModel = prefs !== null ? prefs.model : null;
  if (serverModel) {
    state.model.configured = true;
    state.model.selected = serverModel.model || '';
    state.model.baseUrl = serverModel.baseUrl || state.model.baseUrl;
    state.model.reasoning = serverModel.reasoning || '默认';
    state.model.hasKey = !!serverModel.hasKey;
    state.model.models = serverModel.model ? [serverModel.model] : [];
  } else {
    const saved = prefGet(PREF.model, null);
    if (saved && saved.configured) {
      state.model.configured = true;
      state.model.selected = saved.selected || '';
      state.model.reasoning = saved.reasoning || '默认';
      if (saved.selected) state.model.models = [saved.selected];
    }
  /* 探测本机有没有现成模型：**只作提示**，不替用户跳过这一屏（出厂后要能自己填 Key） */
  if (!state.model.configured) {
    api.modelStatus().then((status) => { state.modelStatus = status; render(); }).catch(() => { /* 问不到就不提示 */ });
  }
  }
  try {
    if (api.hasControl) {
      const st = await api.state();
      state.snapshot = !!st.snapshot;
      state.daypart = st.daypart || '';
      state.currentId = st.current || null;
      await loadArchives();
    } else {
      const initState = await api.initState();
      state.snapshot = !!(initState && initState.confirmed);
      state.archives = [{ id: 'current', name: '', messages: [] }];
      state.currentId = 'current';
    }
    /* 没建过档：上次填一半关窗口／中途报错，把草稿接回来（不许白填） */
    if (!state.snapshot) {
      const draft = loadDraft();
      if (draft) { restoreDraft(draft); state.resumedDraft = true; }
    }
    if (state.snapshot) await loadChatLog();
    /* 城市／天气：走产品既有读数口（联网或推算，页面照实显示）；拿不到就不显示，不编 */
    if (state.snapshot) {
      api.worldNow().then((now) => { state.worldNow = now; render(); }).catch(() => { /* 没有就不显示 */ });
    }
  } catch (error) {
    toast('连不上后台：' + (error.reason || (error.message || '')));
  }
}

function boot() {
  if (previewView()) return;
  render();
  hydrate().then(() => {
    if (!state.legal) state.screen = 'legal';
    else if (!state.model.configured) state.screen = 'model';
    else if (state.snapshot) state.screen = 'chat';
    else if (!prefGet(PREF.welcomed, false) && !state.resumedDraft) state.screen = 'welcome';
    else state.screen = 'onboard';
    state.saving = false;
    try {
      render();
    } catch (error) {
      /* 任何渲染异常都不许把人留在启动进度条上：落到引导页并说一句（细节进控制台）。 */
      console.error('[boot] render 失败：', error);
      resetForm();
      state.screen = 'onboard';
      state.step = 1;
      render();
      toast('恢复上次内容时出错，已重开一份空白建档（原内容还在本机草稿里）');
    }
    /* 草稿接回来了：直接落在原来那一步，并说一句 */
    if (state.resumedDraft && state.screen === 'onboard') toast('已接回上次没填完的建档内容（第 ' + state.step + ' 步）');
  });
}

document.addEventListener('DOMContentLoaded', boot);
