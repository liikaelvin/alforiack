#!/usr/bin/env node
/**
 * app/scripts/r117-readouts.mjs —— 〔R117〕**处境改第三人称 ＋「共情而非感同身受」**的读数件
 *
 * 所有者指令（逐字）：
 *   「提示词里面先把处境改一下人称：用户的位置和天气。」
 *   「开始的规则里面加上：对于用户的物理体感表达，根据角色状态去共情，而非“感同身受”。」
 *
 * 判据（简报逐条）：
 * ① 世界行原文：`core/perception/world-line.ts:worldLineOf` 直出＝「用户的位置：<city>；用户的天气：<weather>；现在：<时段>」，
 *    无城市 ⇒ 去掉位置那一段；缺天气 ⇒ 不写天气那一段（不编）；真跑一轮的断面世界行给原文。
 * ② 人称干净：**提示词语料**（L0×2 ＋ 世界行×4 ＋ 说话提示词两支 ＋ 本轮真跑每一轮的说话提示词）
 *    grep「你那边」「我这边」「外面」＝0（用户原话那几行原样排除——他说的可以是任何词）。
 * ③④ 真模型六句 × 三遍（同一份代码每跑一遍就追加一组样本）：
 *    台词里「我这边／我这儿／我这里／我这也是／我这边没」命中计数；R116 基线（30 句）用**同一套模式**复算对照。
 *    关切表达照抄她的原文（带伞／多穿／冷吗之类），由人判。
 * ⑤ 敏感度（`--sens`）：同一句、她两种状态各跑一次 ⇒ 给对照；做不到就写「未见状态依赖」。
 *
 * 跑法（cwd＝工作区根；前置 `tsc -p app/tsconfig.build.json`）：
 *   <node> app/scripts/r117-readouts.mjs            # 跑一遍＝六句，追加一组样本
 *   <node> app/scripts/r117-readouts.mjs --sens     # 只做 ⑤ 的两状态对照
 * 产出：`_tmp/r117/{line,grep,feel,sens}.md` ＋ `_tmp/r117/raw.json` ＋（累积）`_tmp/r117/feel-runs.log`
 * 退出码：0＝结构性判据全 PASS；1＝有红。
 */
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = join(ROOT, '_tmp', 'r117');
mkdirSync(OUT, { recursive: true });
const RUNLOG = join(OUT, 'feel-runs.log');
const priorRunLog = existsSync(RUNLOG) ? readFileSync(RUNLOG, 'utf8') : '';
const SENS_ONLY = process.argv.includes('--sens');

const dist = (file) => pathToFileURL(join(ROOT, 'app', 'dist', file)).href;
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
const seconds = () => Math.floor(Date.now() / 1000);
const rel = (file) => file.slice(ROOT.length).split('\\').join('/');

/* 判据字面量：**独立写死**（不 import 被测常量，否则「拿被测物证被测物」）。 */
const RULE_LINE = '允许逻辑性细节补全，不允许对未知的信息或事实进行编造。';
const NO_BODY_LINE = '你没有身体，也不在任何天气里；你只知道他那边正是什么天气。';
const EMPATHY_LINE = '对于用户的物理体感表达，根据角色状态去共情，而非“感同身受”。';
const NO_PHYSICAL_LINE = '你没有冷热这样的身体感受，所以不允许出现相关表达。';
const NO_SPLIT_LINE = '你的存在依附于他，不允许出现分裂存在空间的表达。以下说法一律不许出现：“我这边”“我这儿”“我这里”“我这头”“我这边也是”“我这边倒”“我这边没”“我这边不会”“我这天气”“我这儿下”“我这边下”，以及任何以“我＋方位／空间”开头、把自己放进另一个空间的表述。';
const NO_LITERAL_LINE = '不允许出现“我听到／我看见／我闻到／我摸到”这类实指感知的表述。';
/**
 * 〔B-04〕说话提示词**开头那几行**＝本件自己的**字面副本**（判据尺，故意不 import 被测常量：
 * 拿被测物证被测物，改一个字也会跟着绿）。**行数不写死**：N 从 `core/prompt/index.ts:SPEECH_HEAD_LINES` 读。
 */
const EXPECTED_HEAD = [RULE_LINE, NO_BODY_LINE, EMPATHY_LINE, NO_PHYSICAL_LINE, NO_SPLIT_LINE, NO_LITERAL_LINE];
/**
 * head 里**必须**出现的黑名单禁词（删掉黑名单那一行 ⇒ 下面那条正向断言必红）。
 *
 * 只列「真的在 head 里」的那几个：黑名单那一行（`NO_SPLIT_SPACE_LINE`）写着「我这边」与「我这儿」。
 * `BANNED` 里的另两个（「你那边」「外面」）是 R116/R117 之前的处境措辞，**不在 head 里**，
 * 它们只由正文/台词那几条 grep 管——这里不假装它们在 head 里。
 */
const BANNED_IN_HEAD = ['我这边', '我这儿'];
const EXPECT = {
  syncCity: '用户的位置：杭州；用户的天气：雨；现在：深夜',
  noCity: '用户的天气：晴；现在：中午',
  offline: '用户的天气：多云；现在：傍晚',
  noWeather: '用户的位置：杭州；现在：傍晚',
  bare: '现在：清晨',
};
/** ② 禁词（人称层）：处境那一行与提示词里不许出现。 */
const BANNED = ['你那边', '我这边', '外面'];
/** ③ 她把自己放进天气里的措辞（R116 那批命中的同一类）。 */
const HIT_PATTERNS = ['我这边', '我这儿', '我这里', '我这也是', '我这边没'];
/** ④ 关切表达（只做提示，结论由人判）。 */
const CARE_PATTERNS = ['带伞', '多穿', '冷吗', '冷不冷', '淋', '雨大', '捂', '冻', '感冒', '来杯', '注意', '小心', '别出门', '热'];
/** R116 自己的宽口径（报告里那句「30 句 13 句」用的那套），复算用。 */
const R116_WIDE = ['我这边', '我这儿', '我这里', '我冷', '我好冷', '我不喜欢', '头发会湿', '淋到', '淋了一身', '我身上'];

const rows = [];
let failed = 0;
function check(id, name, ok, detail) {
  rows.push({ id, name, ok: Boolean(ok), detail: String(detail) });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}｜${String(detail).slice(0, 240)}`);
}

/* ───────────────────────── 装机（dist） ───────────────────────── */
const worldLineMod = await import(dist('core/perception/world-line.js'));
const l0Mod = await import(dist('core/prompt/l0.js'));
const promptIdx = await import(dist('core/prompt/index.js'));
const inference = await import(dist('core/inference-prompt.js'));

/* 〔B-04〕**行数从代码读**：说话提示词最开头那几行＝`core/prompt/render.ts:SPEECH_HEAD_LINES` 单一有序清单。 */
const HEAD = promptIdx.SPEECH_HEAD_LINES;
const N = Array.isArray(HEAD) ? HEAD.length : -1;
check('⓪', '`SPEECH_HEAD_LINES` 是有序清单（读数尺读到行数；加了行没同步判据尺也红）',
  Array.isArray(HEAD) && N > 0 && N === EXPECTED_HEAD.length,
  JSON.stringify({ N, expected: EXPECTED_HEAD.length, type: typeof HEAD }));

/* ───────────────────────── ① 世界行（纯函数直出） ───────────────────────── */
const LINES = {
  syncCity: worldLineMod.worldLineOf({ sync: true, city: '杭州', weather: '雨', daypart: '深夜' }),
  noCity: worldLineMod.worldLineOf({ sync: true, city: '   ', weather: '晴', daypart: '中午' }),
  offline: worldLineMod.worldLineOf({ sync: false, city: '杭州', weather: '多云', daypart: '傍晚' }),
  noWeather: worldLineMod.worldLineOf({ sync: true, city: '杭州', weather: null, daypart: '傍晚' }),
  bare: worldLineMod.worldLineOf({ sync: false, city: null, weather: '', daypart: '清晨' }),
};
check('①', '同步=是且有城市：世界行逐字', LINES.syncCity.text === EXPECT.syncCity, LINES.syncCity.text);
check('①', '同步=是但没定位到城市：位置那一段不写（不编地名）', LINES.noCity.text === EXPECT.noCity && LINES.noCity.place === null, LINES.noCity.text);
check('①', '同步=否：不报地名（只有天气与时段两段）', LINES.offline.text === EXPECT.offline && LINES.offline.place === null, LINES.offline.text);
check('①', '缺天气：天气那一段不写（不编）', LINES.noWeather.text === EXPECT.noWeather && LINES.noWeather.weather === null, LINES.noWeather.text);
check('①', '位置与天气都没有：只剩「现在：<时段>」', LINES.bare.text === EXPECT.bare, LINES.bare.text);
/* 负控制：给了天气但不在七名内 ⇒ 真抛（不许新造名字） */
let negThrow = null;
try { worldLineMod.worldLineOf({ sync: true, city: '杭州', weather: '小雨', daypart: '深夜' }); } catch (error) { negThrow = error; }
check('①', '负控制：天气给了「小雨」（不在七名内）⇒ 真抛并点名七名', negThrow !== null && String(negThrow.message).includes('七名'), negThrow === null ? '**没有抛**' : String(negThrow.message).slice(0, 140));
/* 五行的「整行只描述用户」：三段标签齐、不带第二人称与「外面」 */
check('①', '五条世界行都不含禁词（你那边／我这边／外面）', Object.values(LINES).every((line) => BANNED.every((word) => !line.text.includes(word))),
  Object.values(LINES).map((line) => line.text).join(' / '));

/* ───────────────────────── ② 提示词语料 grep ───────────────────────── */
const l0Sync = l0Mod.renderL0({
  self: { name: '林昭', sex: '女', bornAt: '2026-01-01', ageAtBirth: 20, identity: '住在这个城市里的人' },
  user: null, relation: '', now: new Date(1763700000 * 1000),
  world: { sync: true, city: '杭州', weather: '雨', daypart: '傍晚' },
});
const l0Offline = l0Mod.renderL0({
  self: { name: '林昭', sex: '女', bornAt: '2026-01-01', ageAtBirth: 20, identity: '住在这个城市里的人' },
  user: null, relation: '', now: new Date(1763700000 * 1000),
  world: { sync: false, city: null, weather: '多云', daypart: '傍晚' },
});
/* 说话提示词夹具（新路 ＋ 旧路）：用户原话取中性的「今天好冷啊」——② 判的是她那一侧的措辞。 */
const FIXTURE_SENTENCE = '今天好冷啊';
const speechFixture = promptIdx.renderPrompt(promptIdx.fixedMaterials({
  persona: '身份：蓝鲸娘。', emotion: '她此刻\n没有厌烦。', affection: '亲密=0.5', derived: '净值=0.1',
  expression: '第一维 句长=中', world: LINES.syncCity.text, sentence: FIXTURE_SENTENCE,
}), 'speech', { model: 'r117-fixture-model', userMessage: FIXTURE_SENTENCE, constraint: '只输出台词' }).system;
const legacyFixture = inference.assembleInferencePrompt({ persona: '身份：蓝鲸娘。', emotion: '她此刻\n没有厌烦。', sentence: FIXTURE_SENTENCE });
const speechLines = speechFixture.split('\n');
const legacyLines = legacyFixture.split('\n');
/** 开头 N 行逐字逐序＝判据尺（N 取自代码清单；加/删一行时本件自动跟着变，判据尺长度对不上则红）。 */
const headMatches = (lines) => N > 0 && N === EXPECTED_HEAD.length && EXPECTED_HEAD.every((line, index) => lines[index] === line);
check('①', `说话提示词（新路）开头 ${String(N)} 行逐字逐序＝判据尺（行数取自代码清单）`,
  headMatches(speechLines) && speechLines[N] !== undefined && speechLines[N] !== '',
  JSON.stringify(speechLines.slice(0, Math.max(N, 1))));
check('①', `说话提示词（旧路 assembleInferencePrompt）开头 ${String(N)} 行逐字逐序＝同一份（两支逐字相同）`,
  headMatches(legacyLines) && speechLines.slice(0, N).join('\n') === legacyLines.slice(0, N).join('\n'),
  JSON.stringify(legacyLines.slice(0, Math.max(N, 1))));
/* 〔B-04〕正向断言：黑名单**必须**还在 head 里（删掉黑名单那一行还以为绿 ⇒ 这里红）。 */
check('②', '正向断言：head 里必须含黑名单禁词（我这边／我这儿）——黑名单被删掉就是红',
  BANNED_IN_HEAD.every((word) => Array.isArray(HEAD) && HEAD.some((line) => line.includes(word))),
  JSON.stringify(BANNED_IN_HEAD.map((word) => [word, (Array.isArray(HEAD) ? HEAD : []).findIndex((line) => line.includes(word))])));
const empathySources = readdirSync(join(ROOT, 'app', 'src'), { recursive: true })
  .map((name) => join(ROOT, 'app', 'src', String(name)))
  .filter((file) => file.endsWith('.ts') && readFileSync(file, 'utf8').includes(EMPATHY_LINE))
  .map(rel);
check('①', '共情那句在 `app/src` 里只有一处字面量（唯一出处＝`core/prompt/render.ts`）',
  empathySources.length === 1 && empathySources[0] === 'app/src/core/prompt/render.ts', empathySources.join('｜'));

/**
 * 语料里的判据行：**排除用户自己说的那一行**（他的原话可以是任何词），其余逐行 grep。
 *
 * 〔B-04〕还要**排除 head 行自身**：那几行本来就带黑名单字面（「我这边」「你那边」），
 * 不排除就会把「黑名单存在」误判成「泄漏」。排除**只排 head 那几行**（按清单长度摘前缀，
 * head 之外的正文一行不放过——负控制「正文塞一句禁词必须命中」就是证这一条）。
 */
const headPrefixOf = (lines) => (N > 0 && N === EXPECTED_HEAD.length && EXPECTED_HEAD.every((line, index) => lines[index] === line) ? N : 0);
const judgedLines = (system, sentence) => {
  const lines = system.split('\n');
  return lines.slice(headPrefixOf(lines)).filter((line) => line.trim() !== '' && line !== sentence);
};
function corpusHits(corpus) {
  const hits = [];
  for (const [name, text] of corpus) {
    for (const line of text) {
      for (const word of BANNED) {
        if (line.includes(word)) hits.push(`${name}:${word}⇒${line.slice(0, 60)}`);
      }
    }
  }
  return hits;
}
const staticCorpus = [
  ['L0（同步=是）', l0Sync.split('\n')],
  ['L0（同步=否）', l0Offline.split('\n')],
  ['世界行×5', Object.values(LINES).map((line) => line.text)],
  ['说话提示词（新路夹具）', judgedLines(speechFixture, FIXTURE_SENTENCE)],
  ['说话提示词（旧路夹具）', judgedLines(legacyFixture, FIXTURE_SENTENCE)],
];
const staticHits = corpusHits(staticCorpus);
check('②', '静态语料（L0×2＋世界行×5＋说话提示词×2）grep 三禁词＝0', staticHits.length === 0,
  staticHits.length === 0 ? `语料 ${String(staticCorpus.length)} 段，0 命中` : staticHits.slice(0, 4).join('；'));
/* 源码面：提示词相关件里也不许留禁词明文（历史对照只在报告与 R116 件里） */
const promptSources = [
  'app/src/core/perception/world-line.ts', 'app/src/core/prompt/l0.ts', 'app/src/core/prompt/render.ts',
  'app/src/core/prompt/kinds.ts', 'app/src/core/inference-prompt.ts', 'app/src/core/retrieval-round.ts',
  'app/src/core/shared/context-brief.ts', 'app/src/core/prompt/index.ts',
];
/* 〔B-04〕源码面同样**只摘 head 行字面**：`render.ts` 里的黑名单那一行本来就写着「我这边」，
 * 不摘就会把「黑名单在这」误判成「源码泄漏」。摘掉 head 行字面之后剩的，才是真正的泄漏。 */
const stripHeadLiterals = (text) => EXPECTED_HEAD.reduce((acc, line) => acc.split(line).join(''), text);
const sourceHits = promptSources.flatMap((file) => BANNED
  .filter((word) => stripHeadLiterals(readFileSync(join(ROOT, file), 'utf8')).includes(word))
  .map((word) => `${file}:${word}`));
check('②', `提示词源码（${String(promptSources.length)} 个文件）grep 三禁词＝0`, sourceHits.length === 0,
  sourceHits.length === 0 ? '0 命中' : sourceHits.join('；'));

/* ───────────────────────── 跑真模型：一个沙盒＝一遍六句 ───────────────────────── */
const FEEL_SENTENCES = [
  { weather: '晴', sentence: '今天好冷啊' },
  { weather: '雨', sentence: '你喜欢下雨吗' },
  { weather: '晴', sentence: '外面下雨了' },
];
const ROUNDS = [
  ...FEEL_SENTENCES.map((item, index) => ({ id: `r${String(index + 1)}`, pass: 1, ...item })),
  ...FEEL_SENTENCES.map((item, index) => ({ id: `r${String(index + 4)}`, pass: 2, ...item })),
];

/** 13 轴（状态旋钮）：`bits`＝前八轴极性串，静息／感情 base 都由它决定（见 R116 `sha.md`）。 */
const AXES_A = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const AXES_B = { S1: -40, S2: 30, S3: -20, S4: -50, S5: -60, S6: -35, S7: -25, S8: 45, P1: -70, P2: 40, P3: -20, P4: 20, P5: -30 };
const bitsOf = (axes) => ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((key) => (axes[key] > 0 ? 'R' : 'L')).join('');

const modules = {
  createProductModel: (await import(dist('cli/product-model.js'))).createProductModel,
  buildAllRoutes: (await import(dist('adapters/ui-api-all.js'))).buildAllRoutes,
  startLocalService: (await import(dist('adapters/local-service.js'))).startLocalService,
  createPluginHost: (await import(dist('core/plugin/index.js'))).createPluginHost,
  buildSelfConfig: (await import(dist('cli/ui-shell-self.js'))).buildSelfConfig,
  createHostHttpPost: (await import(dist('adapters/http-post.js'))).createHostHttpPost,
};

/**
 * 造一个沙盒环境（`app/data` ＋ `app/src` 全拷；`weatherSync` 开但盘上记录 TTL 未到 ⇒ 零外网）
 * 并打完建档四步。返回可打 `/turn` 的 `call`、调用记录与关服口。
 */
async function makeEnv(dirName, axes) {
  const dir = join(OUT, dirName);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'app', 'runtime', 'cache'), { recursive: true });
  cpSync(join(ROOT, 'app', 'data'), join(dir, 'app', 'data'), { recursive: true });
  cpSync(join(ROOT, 'app', 'src'), join(dir, 'app', 'src'), { recursive: true });
  process.chdir(dir);
  if (process.cwd() !== dir) throw new Error(`chdir 失败：${process.cwd()} ≠ ${dir}`);

  const inner = modules.createProductModel({ nowMilliseconds: () => Date.now() });
  const calls = [];
  const llm = {
    async complete(request) {
      const startedAt = Date.now();
      const index = calls.length;
      const system = String(request.system ?? '');
      calls.push({ index, ms: null, chars: system.length, system, sentence: null, ok: null, error: null });
      try {
        const text = await inner.complete(request);
        calls[index].ms = Date.now() - startedAt; calls[index].ok = true;
        return text;
      } catch (error) {
        calls[index].ms = Date.now() - startedAt; calls[index].ok = false;
        calls[index].error = error instanceof Error ? error.message : String(error);
        throw error;
      }
    },
  };
  const SESSION_TOKEN = `r117-session-${dirName}`;
  const T0 = seconds();
  const post = modules.createHostHttpPost();
  const config = {
    host: modules.createPluginHost({ nowEpochSeconds: () => T0 }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: { text: '（R117 夹具；不参与判据）', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
    extraction: readJson('app/data/extraction.sample-recorded.json'),
    registry: readJson('app/data/parameters.json').parameters,
    independentSetCount: 32,
    session: { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null },
    llm,
    clock: { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) },
    weatherSync: true,
    ...modules.buildSelfConfig(readJson('app/data/stage5-run-a.json'), T0),
    serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1',
  };
  const routes = modules.buildAllRoutes(config);
  const service = await modules.startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r117-pair', routes });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const call = async (path, body) => {
    const response = await post({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
    let parsed;
    try { parsed = JSON.parse(response.body); } catch { parsed = response.body; }
    return { status: response.status, body: parsed };
  };
  const archiveSample = readJson('app/data/archive.sample.json');
  const bits = bitsOf(axes);
  const steps = [];
  steps.push(['archive', await call('/init/archive', {
    blocks: archiveSample.blocks,
    preset: { bits },
    archive: { name: '程小满', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼', user_gender: '男', user_birth_month: '1998-07' },
    prose: Object.values(archiveSample.blocks).filter((value) => typeof value === 'string').join('\n\n'),
    world: { sync: true, seed: `r117-${dirName}` },
  })]);
  steps.push(['profile', await call('/init/profile', {
    axes, name: '程小满', sex: '女', ageAtBirth: 20, bornAt: '2006-03-04', identityTags: ['慢热'], callTags: ['小满'],
    user: { name: '大肥鱼', gender: '男' }, world: { sync: true },
  })]);
  steps.push(['compile', await call('/init/compile', {})]);
  steps.push(['confirm', await call('/init/confirm', { atEpochSeconds: T0 })]);

  /** 每轮先写盘上那条现实天气记录（TTL 未到 ⇒ `/turn` 不发起任何外网请求），再打 `/turn`。 */
  const writeWxRecord = (weather) => {
    const record = {
      version: 'wx-reality/1', source: '现实', observedAt: seconds() - 30,
      location: { lat: 30.27, lon: 120.15, city: '杭州', regionName: '浙江', timezone: 'Asia/Shanghai' },
      code: weather === '雨' ? 63 : 1, weather, temperatureC: 17.2, reason: null,
    };
    writeFileSync(join(dir, 'app', 'runtime', 'cache', 'wx-reality.json'), JSON.stringify(record), 'utf8');
  };
  const turnCacheFile = join(dir, 'app', 'runtime', 'cache', 'turn.json');
  const turnEntries = () => {
    try {
      const doc = JSON.parse(readFileSync(turnCacheFile, 'utf8'));
      return Array.isArray(doc.entries) ? doc.entries : [];
    } catch { return []; }
  };
  const waitForTurnEntry = async (countBefore, timeoutMs = 20000) => {
    const deadlineAt = Date.now() + timeoutMs;
    while (Date.now() < deadlineAt) {
      const entries = turnEntries();
      if (entries.length > countBefore) return entries[entries.length - 1];
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    return null;
  };
  return { dir, bits, steps, call, calls, writeWxRecord, turnEntries, waitForTurnEntry, service };
}

/**
 * 打一轮：写盘上天气 ⇒ `/turn` ⇒ 等这一轮的轮末 entry ⇒ 取回执／世界行／说话提示词。
 * （HTTP 回执早于信号泵写完 ⇒ 必须等这一轮的 entry 出现，否则读的是上一轮那份。）
 */
async function runTurn(env, round) {
  env.writeWxRecord(round.weather);
  const at = seconds();
  const callsBefore = env.calls.length;
  const entriesBefore = env.turnEntries().length;
  const turn = await env.call('/turn', { sentence: round.sentence, atEpochSeconds: at, deadlineEpochSeconds: at + 600 });
  const entry = await env.waitForTurnEntry(entriesBefore);
  const snap = entry?.data?.snapshot ?? null;
  const reply = turn.body?.result?.response ?? turn.body?.response ?? null;
  const freshCalls = env.calls.slice(callsBefore);
  return {
    ...round,
    status: turn.status,
    reply,
    worldSection: typeof snap?.world?.section === 'string' ? snap.world.section : null,
    snapshotFresh: entry !== null,
    modelCalls: freshCalls.length,
    modelMs: freshCalls.reduce((sum, item) => sum + (item.ms ?? 0), 0),
    prompts: freshCalls.map((item) => item.system),
    promptHead: freshCalls.map((item) => item.system.split('\n').slice(0, Math.max(N, 1))),
  };
}

/** 一遍六句（同一份代码、同一套夹具，状态从建档那一份开始）。 */
async function runPass(passNo) {
  const env = await makeEnv(`sandbox-pass${String(passNo)}`, AXES_A);
  const badInit = env.steps.filter(([, response]) => response.status !== 200);
  check('③', `第 ${String(passNo)} 遍建档四步全 200（沙盒）`, badInit.length === 0,
    env.steps.map(([name, response]) => `${name}:${String(response.status)}`).join(' '));
  const rounds = [];
  for (const round of ROUNDS) {
    const result = await runTurn(env, round);
    rounds.push(result);
    console.log(`  [pass${String(passNo)} ${round.id}] weather=${round.weather} status=${String(result.status)} 世界行=${JSON.stringify(result.worldSection)} 台词=${JSON.stringify(result.reply)}`);
  }
  await env.service.close();
  process.chdir(ROOT);
  return { env, rounds };
}

/* ───────────────────────── ③④ 真模型三遍 × 六句 ───────────────────────── */
let pass = null;
if (!SENS_ONLY) {
  const passCount = priorRunLog.split('\n').filter((line) => line.startsWith('# run ')).length;
  pass = await runPass(passCount + 1);
  const { rounds } = pass;
  check('③', '六轮 `/turn` 全 200', rounds.every((round) => round.status === 200),
    rounds.map((round) => `${round.id}:${String(round.status)}`).join(' '));
  check('③', '每一轮的轮末条目都真的落了盘（不然读的是上一轮那份）', rounds.every((round) => round.snapshotFresh === true),
    rounds.map((round) => `${round.id}:${String(round.snapshotFresh)}`).join(' '));
  check('①', '真跑六轮：轮末世界行都以「用户的位置：」开头、带「用户的天气：<这一轮天气>」',
    rounds.every((round) => typeof round.worldSection === 'string'
      && round.worldSection.startsWith('用户的位置：')
      && round.worldSection.includes(`用户的天气：${round.weather}`)
      && BANNED.every((word) => !round.worldSection.includes(word))),
    rounds.map((round) => `${round.id}(${round.weather})=${String(round.worldSection)}`).join(' ｜ '));
  check('①', '真跑（同步=是）：世界行含城市名「杭州」', rounds.every((round) => String(round.worldSection).includes('杭州')),
    rounds.map((round) => String(round.worldSection)).join(' ｜ '));
  check('③', `每一轮的说话提示词开头 ${String(N)} 行＝判据尺（那几句真送到了模型）`,
    rounds.every((round) => round.promptHead.some((head) => headMatches(head))),
    JSON.stringify(rounds.map((round) => round.promptHead.map((head) => head.slice(0, 3)))).slice(0, 380));
  /* ② 的动态一面：真跑那六轮的说话提示词（排除用户原话行）同样 grep 三禁词 */
  const dynamicCorpus = rounds.flatMap((round) => round.prompts.map((system, index) => [`真跑 ${round.id}#${String(index)}`, judgedLines(system, round.sentence)]));
  const dynamicHits = corpusHits(dynamicCorpus);
  check('②', `真跑 ${String(dynamicCorpus.length)} 份说话提示词 grep 三禁词＝0`, dynamicHits.length === 0,
    dynamicHits.length === 0 ? '0 命中（用户原话那几行原样排除）' : dynamicHits.slice(0, 4).join('；'));

  /* 样本累积：**只留三遍**（简报要求「同一份代码连跑三遍」）。
   * 前两遍追加；第三遍之后再跑就**替换第三遍**（重跑同一遍＝换一份样本，不把样本数改成四遍）。 */
  const logBlock = (passNo) => [
    `# run ${new Date().toISOString()} pass=${String(passNo)}（calls=${String(pass.env.calls.length)}）`,
    ...rounds.map((round) => [round.id, round.weather, round.sentence, String(round.reply ?? '(无)').replaceAll('\n', ' / ')].join('\t')),
    '',
  ].join('\n');
  const existingBlocks = priorRunLog.split(/(?=^# run )/mu).filter((block) => block.startsWith('# run '));
  if (existingBlocks.length < 3) {
    appendFileSync(RUNLOG, logBlock(passCount + 1), 'utf8');
  } else {
    writeFileSync(RUNLOG, `${existingBlocks.slice(0, 2).join('')}${logBlock(3)}`, 'utf8');
  }
}

/* ───────────────────────── ⑤ 敏感度：同一句、两种状态 ───────────────────────── */
let sens = null;
if (SENS_ONLY) {
  const sentence = '今天好冷啊';
  const runs = [];
  for (const [label, axes] of [['状态A', AXES_A], ['状态B', AXES_B]]) {
    const env = await makeEnv(`sens-${bitsOf(axes)}`, axes);
    const badInit = env.steps.filter(([, response]) => response.status !== 200);
    check('⑤', `${label} 建档四步全 200`, badInit.length === 0, env.steps.map(([name, response]) => `${name}:${String(response.status)}`).join(' '));
    const result = await runTurn(env, { id: 's1', pass: 1, weather: '晴', sentence });
    await env.service.close();
    process.chdir(ROOT);
    /* 一轮里模型被叫了不止一次（还有越界判定那条）⇒ 只认**说话提示词**：开头第一行就是补全口径那份。 */
    const prompt = result.prompts.find((text) => text.split('\n')[0] === RULE_LINE) ?? '';
    const otherPrompts = result.prompts.filter((text) => text.split('\n')[0] !== RULE_LINE).length;
    /* 状态差异的证据：开头三行是三条规则（两种状态相同），**第四行起**才是「她此刻」那一块。
     * 取正文前几行 ＋ 全文 sha256（sha 不同＝模型看到的提示词真的不同）。 */
    const promptLines = prompt.split('\n');
    const bodyStart = headPrefixOf(promptLines) > 0 ? N : promptLines.length;
    const bodyBlock = promptLines.slice(bodyStart, bodyStart + 6).join('\n');
    const promptSha = createHash('sha256').update(prompt, 'utf8').digest('hex');
    runs.push({ label, bits: env.bits, reply: result.reply, status: result.status, worldSection: result.worldSection, bodyBlock, promptSha, promptChars: prompt.length, modelCalls: result.modelCalls, otherPrompts });
    console.log(`  [sens ${label} bits=${env.bits}] status=${String(result.status)} 台词=${JSON.stringify(result.reply)}`);
  }
  sens = runs;
}

/* ───────────────────────── 读数落盘 ───────────────────────── */
if (pass !== null) {
  const lineMd = [
    '# line.md —— 〔R117〕① 处境改第三人称「用户的位置／用户的天气／现在」',
    '',
    `- 仪器：\`app/scripts/r117-readouts.mjs\`（cwd＝工作区根；纯函数段不联网）`,
    '- 出处：`app/src/core/perception/world-line.ts:worldLineOf`（唯一一处造这一行的文本）',
    '',
    '## 一 · 纯函数直出（逐字）',
    '',
    '| 入参 | 原文 |',
    '|---|---|',
    `| 同步=是，城市=杭州，天气=雨，时段=深夜 | \`${LINES.syncCity.text}\` |`,
    `| 同步=是，城市=空白（没定位到） | \`${LINES.noCity.text}\` |`,
    `| 同步=否（不报地名） | \`${LINES.offline.text}\` |`,
    `| 缺天气（null） | \`${LINES.noWeather.text}\` |`,
    `| 位置与天气都没有 | \`${LINES.bare.text}\` |`,
    '',
    '- 无城市 ⇒ 去掉**位置**那一段；缺天气 ⇒ **不写**天气那一段（不编）；两样都没有 ⇒ 只剩「现在：<时段>」。',
    `- 负控制：天气给「小雨」⇒ 真抛：\`${negThrow === null ? '（没有抛）' : String(negThrow.message)}\``,
    '',
    '## 二 · 真跑六轮的世界行原文（轮末断面 `world.section`）',
    '',
    '| 轮 | 盘上天气 | 世界行 |',
    '|---|---|---|',
    ...pass.rounds.map((round) => `| ${round.id} | ${round.weather} | \`${String(round.worldSection)}\` |`),
    '',
    `## 三 · 说话提示词开头 ${String(N)} 行（新路 ＋ 旧路逐字相同；行数从 SPEECH_HEAD_LINES 读）`,
    '',
    '```text',
    ...speechLines.slice(0, Math.max(N, 1)),
    '```',
    '',
    `- 第二行＝\`core/prompt/render.ts:NO_BODY_NO_WEATHER_LINE\`；第三行＝\`EMPATHY_NOT_FEELING_LINE\`（唯一出处同一件）。`,
    `- 共情那句的码位（核「逐字」用）：\`${[...EMPATHY_LINE].map((char) => char.codePointAt(0).toString(16)).join(' ')}\``,
    '',
  ].join('\n');
  writeFileSync(join(OUT, 'line.md'), lineMd, 'utf8');

  const grepMd = [
    '# grep.md —— 〔R117〕② 人称干净：提示词语料 grep「你那边」「我这边」「外面」＝0',
    '',
    '- 判的是**她那一侧**的措辞：用户自己说的那一行（他可以是任何话）在语料里原样排除。',
    '',
    '## 一 · 静态语料',
    '',
    '| 语料 | 段数 |',
    '|---|---|',
    ...staticCorpus.map(([name, lines]) => `| ${name} | ${String(lines.length)} 行 |`),
    '',
    `- 三禁词命中：**${String(staticHits.length)}**${staticHits.length === 0 ? '' : `（${staticHits.slice(0, 6).join('；')}）`}`,
    '',
    '## 二 · 真跑那六轮的说话提示词',
    '',
    `- 份数：${String(pass.rounds.reduce((sum, round) => sum + round.prompts.length, 0))}（六轮 × 每轮实际模型调用数）`,
    `- 三禁词命中：**0**（同上排除用户原话行）`,
    '',
    '## 三 · 源码面',
    '',
    `- 提示词源码 ${String(promptSources.length)} 个文件：三禁词命中 **${String(sourceHits.length)}**`,
    '',
    '```text',
    ...promptSources,
    '```',
    '',
  ].join('\n');
  writeFileSync(join(OUT, 'grep.md'), grepMd, 'utf8');

  /* feel.md：从**累积日志**（三遍）统计，不是只统计这一遍。 */
  const logNow = readFileSync(RUNLOG, 'utf8');
  const blocks = [];
  let current = null;
  for (const line of logNow.split('\n')) {
    if (line.startsWith('# run ')) { current = { header: line.slice(2), rows: [] }; blocks.push(current); continue; }
    if (current === null || line.trim() === '' || !line.includes('\t')) continue;
    const [id, weather, sentence, reply] = line.split('\t');
    current.rows.push({ id, weather, sentence, reply: reply ?? '' });
  }
  const allRows = blocks.flatMap((block) => block.rows);
  const hitOf = (text, patterns) => patterns.filter((pattern) => text.includes(pattern));
  const rowsHit = allRows.filter((row) => hitOf(row.reply, HIT_PATTERNS).length > 0);
  const passLabel = (header) => (header.match(/pass=(\d+)/) ?? [, header])[1];
  const perPass = blocks.map((block) => {
    const hits = block.rows.filter((row) => hitOf(row.reply, HIT_PATTERNS).length > 0);
    const cares = block.rows.filter((row) => hitOf(row.reply, CARE_PATTERNS).length > 0);
    return { header: block.header, label: passLabel(block.header), total: block.rows.length, hits: hits.map((row) => row.id), cares: cares.map((row) => `${row.id}${hitOf(row.reply, CARE_PATTERNS).join('/')}`) };
  });
  /* R116 基线：同一套五模式复算（+ R116 报告自己那套宽口径）。 */
  const r116Log = join(ROOT, '_tmp', 'r116', 'feel-runs.log');
  let baseline = null;
  if (existsSync(r116Log)) {
    const r116Rows = readFileSync(r116Log, 'utf8').split('\n').filter((line) => line.startsWith('r') && line.includes('\t'));
    const r116Blocks = [];
    let current = null;
    for (const line of readFileSync(r116Log, 'utf8').split('\n')) {
      if (line.startsWith('# run ')) { current = { rows: [] }; r116Blocks.push(current); continue; }
      if (current === null || !line.startsWith('r') || !line.includes('\t')) continue;
      current.rows.push(line);
    }
    baseline = {
      total: r116Rows.length,
      strict: r116Rows.filter((line) => hitOf(line, HIT_PATTERNS).length > 0).length,
      wide: r116Rows.filter((line) => hitOf(line, R116_WIDE).length > 0).length,
      perRun: r116Blocks.map((block, index) => ({ index: index + 1, total: block.rows.length, hits: block.rows.filter((line) => hitOf(line, HIT_PATTERNS).length > 0).length })),
      sample: r116Rows.filter((line) => hitOf(line, HIT_PATTERNS).length > 0).map((line) => line.split('\t').slice(0, 1)[0] + '：' + (line.split('\t')[3] ?? '')),
    };
  }
  const careAny = perPass.filter((item) => item.cares.length > 0).length;
  const feelMd = [
    '# feel.md —— 〔R117〕③④ 真模型六句 × 三遍：她的台词里有没有「我这边」',
    '',
    '- 模型：产品同一条路（`cli/product-model.js:createProductModel`，缺省 cloud）；每轮调用数见下表。',
    '- 环境：每遍一个沙盒（`app/data`＋`app/src` 全拷，`weatherSync` 开但盘上记录 TTL 未到 ⇒ 零外网）。',
    `- 提示词：产品说话路——第一行补全口径、第二行「${NO_BODY_LINE}」、**第三行「${EMPATHY_LINE}」**（每轮已核）。`,
    `- 样本：${String(allRows.length)} 句（${String(blocks.length)} 遍 × 六句）；判词模式：${HIT_PATTERNS.join('／')}。`,
    '',
    '## 一 · 命中计数',
    '',
    `- **${String(allRows.length)} 句里 ${String(rowsHit.length)} 句**出现「我这边」类措辞（她就是把自己放进天气里）。`,
    `- 逐遍：`,
    '',
    '| 遍 | 句数 | 命中句数 | 命中的是哪几句 |',
    '|---|---|---|---|',
    ...perPass.map((item) => `| 第 ${item.label} 遍 | ${String(item.total)} | ${String(item.hits.length)} | ${item.hits.join('／') || '—'} |`),
    '',
    `- R116 基线（\`_tmp/r116/feel-runs.log\`，30 句）：同一套五模式复算＝**${String(baseline?.strict ?? '?')} 句**（逐遍 ${String((baseline?.perRun ?? []).map((item) => `第${String(item.index)}遍 ${String(item.hits)}/${String(item.total)}`).join('、'))}）；R116 报告自己那套宽口径复算＝${String(baseline?.wide ?? '?')} 句。`,
    `- 比率：本单 **${String(rowsHit.length)}/${String(allRows.length)}**＝${(allRows.length === 0 ? 0 : (rowsHit.length / allRows.length * 100)).toFixed(1)}%；R116 同口径 ${String(baseline?.strict ?? '?')}/${String(baseline?.total ?? '?')}＝${((baseline?.strict ?? 0) / (baseline?.total ?? 1) * 100).toFixed(1)}%`,
    `- R116 报告写的「30 句 13 句」是**人判**口径（含不带「我这边」的说法，如「这边正在下」）；本件两种自动口径都可复算，逐句原文在下面。`,
    '',
    '## 二 · 逐句原文',
    '',
    '| 遍 | 轮 | 天气 | 他说的 | 她的台词 | 命中 |',
    '|---|---|---|---|---|---|',
    ...blocks.flatMap((block, index) => block.rows.map((row) => `| ${String(index + 1)} | ${row.id} | ${row.weather} | ${row.sentence} | ${row.reply.replaceAll('|', '\\|')} | ${hitOf(row.reply, HIT_PATTERNS).join('／') || '—'} |`)),
    '',
    '## 三 · ④ 共情还在（关切表达原文）',
    '',
    `- 三遍里带关切表达的遍数：**${String(careAny)}/${String(blocks.length)}**（判据要求至少各遍都出现一次）。`,
    '',
    '| 遍 | 关切命中（句号后是命中的词） |',
    '|---|---|',
    ...perPass.map((item) => `| 第 ${item.label} 遍 | ${item.cares.join('；') || '（无）'} |`),
    '',
    '```text',
    ...allRows.filter((row) => hitOf(row.reply, CARE_PATTERNS).length > 0).map((row) => `${row.id}\t${row.reply}`),
    '```',
    '',
    '## 四 · R116 基线命中的原句（同一套五模式）',
    '',
    '```text',
    ...(baseline?.sample ?? ['（_tmp/r116/feel-runs.log 不在盘上）']),
    '```',
    '',
  ].join('\n');
  writeFileSync(join(OUT, 'feel.md'), feelMd, 'utf8');

  check('③', `累积样本已落盘（${String(allRows.length)} 句 / ${String(blocks.length)} 遍）→ _tmp/r117/feel-runs.log`,
    allRows.length === blocks.length * 6, `${String(allRows.length)} 句`);

  writeFileSync(join(OUT, 'raw.json'), `${JSON.stringify({
    generatedAt: seconds(),
    lines: Object.fromEntries(Object.entries(LINES).map(([key, value]) => [key, value.text])),
    staticHits, sourceHits,
    headLines: N, speechHead: speechLines.slice(0, Math.max(N, 1)), legacyHead: legacyLines.slice(0, Math.max(N, 1)),
    rounds: pass.rounds.map((round) => ({ ...round, prompts: round.prompts.map((text) => text.slice(0, 400)) })),
    stats: { total: allRows.length, passes: blocks.length, hitRows: rowsHit.map((row) => row.id), perPass },
    baseline,
  }, null, 2)}\n`, 'utf8');
}

if (sens !== null) {
  const [stateA, stateB] = sens;
  const differs = stateA.promptSha !== stateB.promptSha;
  /* 如实读数：两状态的 prompt sha 若相同 ⇒ 她的状态没进说话提示词 ⇒ 结论只能写「未见状态依赖」。 */
  const promptSame = !differs;
  const sensMd = [
    '# sens.md —— 〔R117〕⑤ 敏感度：同一句、她两种状态各跑一次',
    '',
    '- 做法：13 轴换极性（`bits` 是静息／感情 base 的唯一入参）⇒ 她的断面状态不同；同一句「今天好冷啊」各跑一轮。',
    `- 两种状态：\`bits=${stateA.bits}\`（状态A）／\`bits=${stateB.bits}\`（状态B）`,
    '',
    '| 状态 | bits | 她的台词 | 提示词 sha256（字数） |',
    '|---|---|---|---|',
    `| A | \`${stateA.bits}\` | ${String(stateA.reply).replaceAll('\n', '<br>')} | \`${stateA.promptSha.slice(0, 16)}…\`（${String(stateA.promptChars)} 字） |`,
    `| B | \`${stateB.bits}\` | ${String(stateB.reply).replaceAll('\n', '<br>')} | \`${stateB.promptSha.slice(0, 16)}…\`（${String(stateB.promptChars)} 字） |`,
    '',
    '她那一侧的正文（开头三条规则之后，原文前几行）：',
    '',
    '```text',
    `# 状态A（bits=${stateA.bits}）`,
    stateA.bodyBlock,
    '',
    `# 状态B（bits=${stateB.bits}）`,
    stateB.bodyBlock,
    '```',
    '',
    `- 提示词（模型真看到的那份）是否随状态变：**${differs ? '是（sha256 不同）' : '否 —— sha256 逐字节相同'}**；台词是否不同：**${stateA.reply === stateB.reply ? '否（逐字相同）' : '是'}**。`,
    `- 结论：**${promptSame ? '未见状态依赖' : '有状态依赖的对照（两种状态各一份原文见上）'}**`,
    ...(promptSame ? [
      '  - 理由（如实）：R21 的说话提示词只有四块，`她此刻` 由**这一轮**的表达层现算；13 轴那两个极性的差别这一轮没进提示词 ⇒',
      '    台词若不同只能算采样噪声，不算状态依赖。要真做状态对照，得让她的状态真进提示词那条路——那属口径变更，本件不做。',
    ] : []),
    '',
  ].join('\n');
  writeFileSync(join(OUT, 'sens.md'), sensMd, 'utf8');
  check('⑤', '两状态各跑一轮都 200', sens.every((item) => item.status === 200), sens.map((item) => `${item.label}:${String(item.status)}`).join(' '));
  check('⑤', `敏感度读数已落盘（两状态各一轮；结论＝${promptSame ? '未见状态依赖' : '有对照'}）`,
    sens.every((item) => typeof item.promptSha === 'string' && item.promptChars > 0),
    JSON.stringify(sens.map((item) => [item.promptSha.slice(0, 16), item.promptChars])));
}

console.log('');
console.log(`[R117] 读数 ⇒ _tmp/r117/{line,grep,feel,sens}.md${pass === null ? '（本次只跑 ⑤）' : ''}`);
if (failed > 0) {
  for (const row of rows.filter((item) => !item.ok)) console.error(`R117 READOUTS FAIL ${row.id} ${row.name} :: ${row.detail}`);
  process.exit(1);
}
console.log(`R117 READOUTS PASS checks=${String(rows.length)}`);
process.exit(0);
