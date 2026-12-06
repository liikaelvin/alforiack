#!/usr/bin/env node
/**
 * app/scripts/r116-weather-clarify.mjs —— 〔R116〕**天气澄清**（她不在那个天气里）的读数件
 *
 * 裁定：`team/DECISIONS-xinyun.md` #54（所有者逐字）——
 * 「因为我在最近的设计中，删除了她的物理性存在的性质，那么天气如何对她来说无意义，但是影响她的反应：
 *   因为她关心的人正在经历天气，她只是知道但是无从感受。」
 *
 * 判据（简报逐条）：
 * ① 删设计：`app/data/weather-baseline.json` 不存在；产品代码 grep `weather-baseline`＝0；
 *    天气表里**没有** `baselineArousal`（负控制：把它加回去 ⇒ `modulationOf` 当场抛）；
 * ② 静息值逐字不变：真跑三轮（晴→雨→晴）⇒ 情绪静息／感情 base／13 轴的 JSON 逐字节相同（给 sha256）；
 * ③ 世界行新措辞：真跑一轮的 s12 世界段＝「你那边：<city>，<天气>；现在是<时段>」；
 * ④ 全提示词 grep 改前那个「她所处」的词（脚本里以转义写出，不在正文出现）＝0；
 * ⑤⑥ 真模型三句（「今天好冷啊」「你喜欢下雨吗」「外面下雨了」）：台词原文落 `_tmp/r116/feel.md`，由人判。
 *
 * 环境：真模型走云端（`createProductModel` 的缺省 cloud 路，与 R94／R95 同一条产品路；key 从 DSH 凭据读，
 * 本件**不打印、不落盘 key**）。沙盒在 `_tmp/r116/sandbox`：拷 `app/data`，断面／缓存在沙盒里跑。
 *
 * 跑法（cwd＝工作区根；前置 `tsc -p app/tsconfig.build.json`）：
 *   <node> app/scripts/r116-weather-clarify.mjs
 * 产出：`_tmp/r116/{gone,line,feel,sha}.md` ＋ `_tmp/r116/raw.json`
 * 退出码：0＝读数齐（①③④sha 三条硬判据全 PASS）；1＝有红。
 */
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = join(ROOT, '_tmp', 'r116');
/* 〔R116〕⑤ 的样本要跨遍累积：`feel-runs.log` 先读出来，清目录后再原样写回（只追加，不改旧行）。 */
const RUNLOG = join(OUT, 'feel-runs.log');
const priorRunLog = existsSync(RUNLOG) ? readFileSync(RUNLOG, 'utf8') : '';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
if (priorRunLog !== '') writeFileSync(RUNLOG, priorRunLog, 'utf8');
const dist = (file) => pathToFileURL(join(ROOT, 'app', 'dist', file)).href;
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const seconds = () => Math.floor(Date.now() / 1000);
/** 改前那个词（「她所处」的说法）：**只用转义写**，别在源码里留明文（否则 ④ 的 grep 自己命中自己）。 */
const OLD_WORD = '\u5916\u9762'; // 外面
/** 〔R117〕世界行改第三人称、逐段标注 ⇒ 前缀随模式变：同步=是带位置段，否则只有天气段。 */
const NEW_PREFIX_SYNC = '用户的位置：';
const NEW_PREFIX_OFFLINE = '用户的天气：';
const DISPLAY_LINE = '你没有身体，也不在任何天气里；你只知道他那边正是什么天气。';

const rows = [];
let failed = 0;
function check(id, name, ok, detail) {
  rows.push({ id, name, ok: Boolean(ok), detail: String(detail) });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}｜${String(detail).slice(0, 260)}`);
}

/* ───────────────────────── 0. 装机：读 dist ───────────────────────── */
const modulation = await import(dist('core/numeric/modulation.js'));
const worldLine = await import(dist('core/perception/world-line.js'));
const l0 = await import(dist('core/prompt/l0.js'));
const promptIdx = await import(dist('core/prompt/index.js'));
const inference = await import(dist('core/inference-prompt.js'));
const weatherMod = await import(dist('core/shared/weather.js'));
const daypartMod = await import(dist('core/shared/daypart.js'));
const snapshotMod = await import(dist('core/snapshot.js'));

/* ───────────────────────── 1. 删设计：weather-baseline 不存在、天气不碰基线 ───────────────────────── */
const baselineFile = join(ROOT, 'app', 'data', 'weather-baseline.json');
check('①', 'app/data/weather-baseline.json 不存在（本单无此件，无需删；不实现「天气改情绪基线」）',
  !existsSync(baselineFile), existsSync(baselineFile) ? '文件在（必须删）' : '文件不在盘上');

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const p = join(dir, entry.name);
  return entry.isDirectory() ? walk(p) : entry.isFile() && p.endsWith('.ts') ? [p] : [];
});
const sources = walk(join(ROOT, 'app', 'src'));
const baselineHits = [];
for (const file of sources) {
  const text = readFileSync(file, 'utf8');
  for (const needle of ['weather-baseline', 'weatherBaseline', 'WeatherBaseline']) {
    if (text.includes(needle)) baselineHits.push(`${file.slice(ROOT.length).split('\\').join('/')}:${needle}`);
  }
}
check('①', '产品源码 grep weather-baseline／weatherBaseline＝0', baselineHits.length === 0, baselineHits.length === 0 ? `扫 ${String(sources.length)} 个 .ts，0 命中` : baselineHits.join('；'));

const SECTION = { initiative: 0.4, arousal: 0.5 };
/** 幅度夹具：`negativeRate` 取 0.5（1−1×0.5＝0.5>0，`applyModulation` 的硬闸要求正因子；其余五类给满 1）。 */
const AMP_ONE = { appraisal: 1, negativeRate: 0.5, arousal: 1, ambiguityThreshold: 1, expression: 1 };
const perWeather = [];
for (const weather of weatherMod.WEATHER_NAMES) {
  const steps = modulation.modulationOf({ weather, daypart: '下午', noticed: true }, SECTION).steps;
  const targets = modulation.applyModulation(steps, AMP_ONE);
  perWeather.push({ weather, steps, arousalDelta: targets.baseline.arousalDelta });
}
const anyWeatherBaseline = perWeather.filter((row) => row.steps.baselineArousal !== 0);
check('①', '七种天气的档里 baselineArousal 全为 0（天气不碰情绪基线）', anyWeatherBaseline.length === 0,
  perWeather.map((row) => `${row.weather}:${String(row.steps.baselineArousal)}`).join(' '));
const anyArousalDelta = perWeather.filter((row) => row.arousalDelta !== 0);
check('①', '幅度给满（全 1）时天气的 arousalDelta 全为 0（不是「未载所以看不见」）', anyArousalDelta.length === 0,
  perWeather.map((row) => `${row.weather}:${String(row.arousalDelta)}`).join(' '));
/* 对照：时段照样能推唤醒基线（证明删的是「天气那一列」，不是整条基线通道废了） */
const daypartCtl = ['凌晨', '清晨', '中午', '傍晚'].map((daypart) => [daypart, modulation.modulationOf({ weather: '多云', daypart, noticed: true }, SECTION).steps.baselineArousal]);
check('①', '对照：时段仍推基线（凌晨=−2、清晨/中午=+1、傍晚=−1）', daypartCtl.every(([, v], i) => v === [-2, 1, 1, -1][i]),
  daypartCtl.map(([d, v]) => `${d}:${String(v)}`).join(' '));
/* 负控制：把 baselineArousal 塞回天气表 ⇒ 必须当场抛（证明守卫是活的，不是「反正绿」） */
const negDir = join(OUT, 'neg');
mkdirSync(negDir, { recursive: true });
const distFile = join(ROOT, 'app', 'dist', 'core', 'numeric', 'modulation.js');
const distText = readFileSync(distFile, 'utf8');
/* 〔TASK-MODEL-REASONING·T3〕注入点**从现行结构派生**（不再硬编码整行文本）：
   在 dist 里定位 `{ weather: '雪', was:` 这个形状，往它后面插数值通路（baselineArousal）。
   形状变了 ⇒ 明确报「夹具形状已变」，不许静默红/静默过。 */
const SNOW_ROW_SHAPE = /\{ weather: '雪', was:/u;
const snowIndex = SNOW_ROW_SHAPE.exec(distText)?.index ?? -1;
const sabotageApplied = snowIndex >= 0;
const sabotaged = sabotageApplied
  ? `${distText.slice(0, snowIndex)}{ weather: '雪', baselineArousal: -1, was:${distText.slice(snowIndex + SNOW_ROW_SHAPE.exec(distText)[0].length)}`
  : distText;
if (!sabotageApplied) console.error('[r116] 夹具形状已变：dist 里找不到废止留档行 `{ weather: \'雪\', was:`（注入未发生）');
writeFileSync(join(negDir, 'modulation-neg.mjs'), sabotaged, 'utf8');
let negError = null;
try {
  const neg = await import(pathToFileURL(join(negDir, 'modulation-neg.mjs')).href);
  neg.modulationOf({ weather: '雪', daypart: '下午', noticed: true }, SECTION);
} catch (error) { negError = error; }
check('①', '负控制：把数值通路（baselineArousal）塞回天气废止留档 ⇒ modulationOf 当场抛并点名 #54', sabotageApplied && negError !== null && String(negError.message).includes('#54'),
  sabotageApplied ? (negError === null ? '**没有抛**（守卫失效）' : String(negError.message).slice(0, 160)) : '夹具形状已变：找不到 `{ weather: \'雪\', was:`（请更新注入推导）');

/* ───────────────────────── 2. 世界行措辞（③）＋ 提示词语料（④） ───────────────────────── */
const lineSync = worldLine.worldLineOf({ sync: true, city: '杭州', weather: '雨', daypart: '傍晚' });
const lineOffline = worldLine.worldLineOf({ sync: false, city: '杭州', weather: '多云', daypart: '傍晚' });
const lineNoCity = worldLine.worldLineOf({ sync: true, city: '   ', weather: '晴', daypart: '中午' });
/* 〔R117〕措辞已随人称改（`app/reports/REVIEW-R117-thirdperson.md`）：本件只核「位置／天气／时段三段 + 不含改前那个词」。
 * 逐字口径以 R117 报告与 `_tmp/r117/line.md` 为准。 */
check('③', '同步=是：世界行＝「用户的位置：杭州；用户的天气：雨；现在：傍晚」', lineSync.text === '用户的位置：杭州；用户的天气：雨；现在：傍晚', lineSync.text);
check('③', '同步=否：不报地名＝「用户的天气：多云；现在：傍晚」', lineOffline.text === '用户的天气：多云；现在：傍晚' && lineOffline.place === null, lineOffline.text);
check('③', '同步=是但没定位到城市：不报地名＝「用户的天气：晴；现在：中午」', lineNoCity.text === '用户的天气：晴；现在：中午' && lineNoCity.place === null, lineNoCity.text);
check('③', '三行都不含改前那个词（也不含第二人称的处境说法）', [lineSync, lineOffline, lineNoCity].every((line) => !line.text.includes(OLD_WORD) && !line.text.includes('你那边')),
  [lineSync, lineOffline, lineNoCity].map((line) => line.text).join(' / '));

/* 说话提示词开头两行（新路 renderPrompt('speech') ＋ 旧路 assembleInferencePrompt，逐字同一条）。
 * ⚠️ 夹具里那句用户原话取中性的「今天好冷啊」：用户的**原话**本来就可以含任何词（他说的），
 * ④ 判的是**提示词里她自己那部分**的措辞，不拿他这句话充数。 */
const fixtureMaterials = {
  persona: '身份：蓝鲸娘。', emotion: '她此刻\n没有厌烦。', affection: '亲密=0.5', derived: '净值=0.1',
  expression: '第一维 句长=中', world: lineSync.text, sentence: '今天好冷啊',
};
const speech = promptIdx.renderPrompt(promptIdx.fixedMaterials(fixtureMaterials), 'speech', {
  model: 'r116-fixture-model', userMessage: fixtureMaterials.sentence, constraint: '只输出台词',
});
const speechLines = speech.system.split('\n');
const legacy = inference.assembleInferencePrompt({ persona: '身份：蓝鲸娘。', emotion: '她此刻\n没有厌烦。', sentence: '今天好冷啊' });
const legacyLines = legacy.split('\n');
/* 〔B-04〕说话提示词**开头那几行**＝`core/prompt/render.ts:SPEECH_HEAD_LINES` 单一有序清单。
 * 行数 N 从代码读（加/删一行本件自动跟着变）；判据尺 `EXPECTED_HEAD` 是本件自己的字面副本
 * （故意不 import 被测常量当判据：拿被测物证被测物，改一个字也会跟着绿）。 */
const HEAD = promptIdx.SPEECH_HEAD_LINES;
const N = Array.isArray(HEAD) ? HEAD.length : -1;
const EXPECTED_HEAD = [
  '允许逻辑性细节补全，不允许对未知的信息或事实进行编造。',
  DISPLAY_LINE,
  '对于用户的物理体感表达，根据角色状态去共情，而非“感同身受”。',
  '你没有冷热这样的身体感受，所以不允许出现相关表达。',
  '你的存在依附于他，不允许出现分裂存在空间的表达。以下说法一律不许出现：“我这边”“我这儿”“我这里”“我这头”“我这边也是”“我这边倒”“我这边没”“我这边不会”“我这天气”“我这儿下”“我这边下”，以及任何以“我＋方位／空间”开头、把自己放进另一个空间的表述。',
  '不允许出现“我听到／我看见／我闻到／我摸到”这类实指感知的表述。',
];
const headMatches = (lines) => N > 0 && N === EXPECTED_HEAD.length && EXPECTED_HEAD.every((line, index) => lines[index] === line);
check('③', '`SPEECH_HEAD_LINES` 是有序清单：长度＝判据尺长度（读数尺／判据尺两把尺）',
  Array.isArray(HEAD) && N > 0 && N === EXPECTED_HEAD.length,
  JSON.stringify({ N, expected: EXPECTED_HEAD.length, type: typeof HEAD }));
check('③', `说话提示词（新路）开头 ${String(N)} 行逐字逐序＝判据尺（行数取自代码清单）`,
  headMatches(speechLines) && speechLines[N] !== undefined && speechLines[N] !== '',
  JSON.stringify(speechLines.slice(0, Math.max(N, 1))));
check('③', `说话提示词（旧路）开头 ${String(N)} 行逐字逐序＝同一份判据尺（两支逐字相同）`,
  headMatches(legacyLines) && legacyLines[N] !== undefined && legacyLines[N] !== '',
  JSON.stringify(legacyLines.slice(0, Math.max(N, 1))));
check('③', '说话提示词（新路）第二行＝纪律句（单独一行、命令式、逐字）',
  speechLines[1] === DISPLAY_LINE && speechLines[0] === '允许逻辑性细节补全，不允许对未知的信息或事实进行编造。',
  JSON.stringify(speechLines.slice(0, 3)));
check('③', '说话提示词（旧路 assembleInferencePrompt）第二行＝同一句（两支逐字相同）', legacyLines[1] === DISPLAY_LINE, JSON.stringify(legacyLines.slice(0, 3)));
const rel = (file) => file.slice(ROOT.length).split('\\').join('/');
const disciplineFiles = sources.filter((file) => readFileSync(file, 'utf8').includes(DISPLAY_LINE)).map(rel);
check('③', '纪律句在 app/src 里只有一处字面量（唯一出处＝`core/prompt/render.ts`）',
  disciplineFiles.length === 1 && disciplineFiles[0] === 'app/src/core/prompt/render.ts', disciplineFiles.join('｜'));

/* 提示词语料：L0 两种模式 ＋ 世界事实行两条 ＋ 说话提示词两支（真跑那一轮另在下面补） */
const l0Sync = l0.renderL0({
  self: { name: '林昭', sex: '女', bornAt: '2026-01-01', ageAtBirth: 20, identity: '住在这个城市里的人' },
  user: null, relation: '', now: new Date(1763700000 * 1000),
  world: { sync: true, city: '杭州', weather: '雨', daypart: '傍晚' },
});
const l0Offline = l0.renderL0({
  self: { name: '林昭', sex: '女', bornAt: '2026-01-01', ageAtBirth: 20, identity: '住在这个城市里的人' },
  user: null, relation: '', now: new Date(1763700000 * 1000),
  world: { sync: false, city: null, weather: '多云', daypart: '傍晚' },
});
const promptCorpus = [l0Sync, l0Offline, lineSync.text, lineOffline.text, speech.system, legacy];
const corpusHits = promptCorpus.filter((text) => text.includes(OLD_WORD)).length;
check('④', '提示词语料（L0×2＋世界行×2＋说话提示词×2）grep 改前那个词＝0', corpusHits === 0, `语料 6 段，命中 ${String(corpusHits)} 次`);
/* 源码面：提示词相关文件里的明文＝0（历史对照只在报告里） */
const promptSources = [
  'app/src/core/perception/world-line.ts', 'app/src/core/prompt/l0.ts', 'app/src/core/prompt/render.ts',
  'app/src/core/prompt/kinds.ts', 'app/src/core/inference-prompt.ts', 'app/src/core/retrieval-round.ts',
  'app/src/core/shared/context-brief.ts',
];
const sourceHits = promptSources.filter((file) => readFileSync(join(ROOT, file), 'utf8').includes(OLD_WORD));
check('④', `提示词源码（${String(promptSources.length)} 个文件）grep 改前那个词＝0`, sourceHits.length === 0, sourceHits.length === 0 ? '0 命中' : sourceHits.join('；'));

/* ───────────────────────── 3. 真跑：建档 ⇒ 三轮（晴→雨→晴）＋ 三句真模型台词 ───────────────────────── */
const { createProductModel } = await import(dist('cli/product-model.js'));
const inner = createProductModel({ nowMilliseconds: () => Date.now() });
const calls = [];
const llm = {
  async complete(request) {
    const startedAt = Date.now();
    const index = calls.length;
    const system = String(request.system ?? '');
    calls.push({ index, ms: null, chars: system.length, system, ok: null, error: null });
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
const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
const { startLocalService } = await import(dist('adapters/local-service.js'));
const { createPluginHost } = await import(dist('core/plugin/index.js'));
const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
const { createHostHttpPost } = await import(dist('adapters/http-post.js'));
const { restingTenOf, affectionBaseSeedOf } = await import(dist('core/init/snapshot-emotion.js'));

const SESSION_TOKEN = 'r116-session-token';
const post = createHostHttpPost();
const AXES = { S1: 40, S2: -30, S3: 20, S4: 50, S5: 60, S6: 35, S7: 25, S8: -45, P1: 70, P2: -40, P3: 20, P4: -20, P5: 30 };
const CLASS_ID = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'].map((key) => (AXES[key] > 0 ? 'R' : 'L')).join('');
const SANDBOX = join(OUT, 'sandbox');
rmSync(SANDBOX, { recursive: true, force: true });
mkdirSync(join(SANDBOX, 'app', 'runtime', 'cache'), { recursive: true });
cpSync(join(ROOT, 'app', 'data'), join(SANDBOX, 'app', 'data'), { recursive: true });
// `/init/profile` 要读源码件（`adapters/init-profile.ts` 按相对路径读 `app/src/core/init/preset-gen.ts` 的行号）
// ⇒ 沙盒必须连 `app/src` 一起拷（r94 同做法；缺 ⇒ profile 500 ENOENT）。
cpSync(join(ROOT, 'app', 'src'), join(SANDBOX, 'app', 'src'), { recursive: true });
process.chdir(SANDBOX);
if (process.cwd() !== SANDBOX) throw new Error(`chdir 失败：${process.cwd()} ≠ ${SANDBOX}`);

const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: seconds() }) };
const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
const T0 = seconds();
const config = {
  host: createPluginHost({ nowEpochSeconds: () => clock.now().epochSeconds }),
  statePath: 'app/data/prompt-demo-state-a.json',
  irreversibleNotice: { text: '（R116 夹具；不参与判据）', frozenFile: 'team/spec-ui.md', frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a' },
  extraction: readJson('app/data/extraction.sample-recorded.json'),
  registry: readJson('app/data/parameters.json').parameters,
  independentSetCount: 32,
  session, llm, clock,
  weatherSync: true,
  ...buildSelfConfig(readJson('app/data/stage5-run-a.json'), T0),
  serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1',
};
const routes = buildAllRoutes(config);
const service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: 'r116-pair', routes });
const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
const call = async (path, body) => {
  const response = await post({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
  let parsed;
  try { parsed = JSON.parse(response.body); } catch { parsed = response.body; }
  return { status: response.status, body: parsed };
};
const archiveSample = readJson('app/data/archive.sample.json');
const steps = [];
steps.push(['archive', await call('/init/archive', {
  blocks: archiveSample.blocks,
  preset: { bits: CLASS_ID },
  archive: { name: '程小满', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼', user_gender: '男', user_birth_month: '1998-07' },
  prose: Object.values(archiveSample.blocks).filter((value) => typeof value === 'string').join('\n\n'),
  world: { sync: true, seed: 'r116-sandbox' },
})]);
steps.push(['profile', await call('/init/profile', {
  axes: AXES, name: '程小满', sex: '女', ageAtBirth: 20, bornAt: '2006-03-04', identityTags: ['慢热'], callTags: ['小满'],
  user: { name: '大肥鱼', gender: '男' }, world: { sync: true },
})]);
steps.push(['compile', await call('/init/compile', {})]);
steps.push(['confirm', await call('/init/confirm', { atEpochSeconds: T0 })]);
const badInit = steps.filter(([, response]) => response.status !== 200);
check('③', '建档四步全 200（沙盒，供世界行真跑）', badInit.length === 0, steps.map(([name, r]) => `${name}:${String(r.status)}`).join(' '));

/** 每轮先写盘上那条现实天气记录（TTL 未到 ⇒ `/turn` 不发起任何外网请求），再打 `/turn`。 */
function writeWxRecord(weather) {
  const record = {
    version: 'wx-reality/1', source: '现实', observedAt: seconds() - 30,
    location: { lat: 30.27, lon: 120.15, city: '杭州', regionName: '浙江', timezone: 'Asia/Shanghai' },
    code: weather === '雨' ? 63 : 1, weather, temperatureC: 17.2, reason: null,
  };
  writeFileSync(join(SANDBOX, 'app', 'runtime', 'cache', 'wx-reality.json'), JSON.stringify(record), 'utf8');
}
const snapshotFile = join(SANDBOX, 'app', 'runtime', 'snapshot.json');

/* 每轮的证据取自**轮末**落盘的那份：`app/runtime/cache/turn.json`（`cache-partition/v1`，一轮一条 entry，
 * `data.snapshot` 就是这一轮结束时的断面副本）。HTTP 回执早于信号泵写完 ⇒ 必须等这一轮的 entry 出现。 */
const turnCacheFile = join(SANDBOX, 'app', 'runtime', 'cache', 'turn.json');
const turnEntries = () => {
  try {
    const doc = JSON.parse(readFileSync(turnCacheFile, 'utf8'));
    return Array.isArray(doc.entries) ? doc.entries : [];
  } catch { return []; }
};
async function waitForTurnEntry(countBefore, timeoutMs = 20000) {
  const deadlineAt = Date.now() + timeoutMs;
  while (Date.now() < deadlineAt) {
    const entries = turnEntries();
    if (entries.length > countBefore) return entries[entries.length - 1];
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  return null;
}
/** 13 轴只在建档时写一次（`initParams.axes`／`axisValues`），不是每轮变的量 ⇒ 每轮都从盘上断面读一次。
 *  顺带取 `classId`（极性串）：静息／感情 base 的唯一入参，用来证明「天气进不去」。 */
function snapshotFactsNow() {
  const raw = snapshotMod.readSnapshotRaw(snapshotFile);
  const params = raw?.['initParams'] ?? null;
  return {
    classId: typeof raw?.['classId'] === 'string' ? raw['classId'] : null,
    axes: params === null ? null : { initial: params['axes'] ?? null, current: params['axisValues'] ?? null },
  };
}

/* 五／六 的两句要**多抽几次**才看得住（同一份提示词下模型会飘）⇒ 同一组三句跑两遍：
 * 第一遍（r1–r3）同时充当 ② 的晴→雨→晴三轮；第二遍（r4–r6）只用来加样本。 */
const FEEL_SENTENCES = [
  { weather: '晴', sentence: '今天好冷啊' },
  { weather: '雨', sentence: '你喜欢下雨吗' },
  { weather: '晴', sentence: '外面下雨了' },
];
const ROUNDS = [
  ...FEEL_SENTENCES.map((item, index) => ({ id: `r${String(index + 1)}`, pass: 1, ...item })),
  ...FEEL_SENTENCES.map((item, index) => ({ id: `r${String(index + 4)}`, pass: 2, ...item })),
];
const rounds = [];
for (const round of ROUNDS) {
  writeWxRecord(round.weather);
  const at = seconds();
  const callsBefore = calls.length;
  const entriesBefore = turnEntries().length;
  const turn = await call('/turn', { sentence: round.sentence, atEpochSeconds: at, deadlineEpochSeconds: at + 600 });
  const entry = await waitForTurnEntry(entriesBefore);
  const snapshotFresh = entry !== null;
  const readings = turn.body?.result?.readings ?? turn.body?.readings ?? {};
  const reply = turn.body?.result?.response ?? turn.body?.response ?? null;
  // 轮末断面副本（`turn.json` 里这一轮的 entry）：世界行／情绪静息／感情 base 都取它，逐轮一份、不跨轮。
  const snap = entry?.data?.snapshot ?? null;
  const worldSection = typeof snap?.world?.section === 'string' ? snap.world.section : null;
  const facts = snapshotFactsNow();
  const state = snap === null ? null : {
    classId: facts.classId,
    resting: snap.character?.emotionResting ?? null,
    affectionBase: snap.character?.affectionBase ?? null,
    axes: facts.axes,
    worldSection,
  };
  // 〔R113〕调制读数（本裁定不动它，只确认没被伪装成实现）：`loaded:false` ＋ `applied:false` ＋ 明写「未载」。
  const modulationReadout = readings?.pipeline?.modulation ?? null;
  rounds.push({
    ...round, status: turn.status, reply, worldSection, snapshotFresh,
    replySource: turn.body?.result?.replySource ?? turn.body?.replySource ?? null,
    modulation: modulationReadout,
    modelCalls: calls.length - callsBefore,
    modelMs: calls.slice(callsBefore).reduce((sum, c) => sum + (c.ms ?? 0), 0),
    // 这一轮的模型请求里出现的世界行（`你那边：…`）：直接证据（提示词里真带着它）。
    promptWorldLines: [...new Set(calls.slice(callsBefore).flatMap((c) => (c.system.match(/你那边：[^；\n]*；现在是[^\n│]*/g) ?? [])))],
    promptHead: calls.slice(callsBefore).map((c) => c.system.split('\n').slice(0, Math.max(N, 1))),
    state,
    sha: state === null ? null : {
      resting: sha(JSON.stringify(state.resting)),
      affectionBase: sha(JSON.stringify(state.affectionBase)),
      axes: sha(JSON.stringify(state.axes)),
    },
  });
  const last = rounds[rounds.length - 1];
  console.log(`  [${round.id}] weather=${round.weather} status=${String(turn.status)} 轮末 entry=${String(snapshotFresh)} 世界行=${JSON.stringify(worldSection)} 提示词里的世界行=${JSON.stringify(last.promptWorldLines)} 台词=${JSON.stringify(reply)}`);
}
await service.close();
process.chdir(ROOT);

const okRuns = rounds.filter((round) => round.status === 200);
check('③', `六轮 \`/turn\` 全 200（两组三句：晴→雨→晴 ×2）`, okRuns.length === ROUNDS.length, rounds.map((round) => `${round.id}:${String(round.status)}`).join(' '));
check('③', '每一轮的轮末条目都真的落了盘（不然读的是上一轮那份）', rounds.every((round) => round.snapshotFresh === true),
  rounds.map((round) => `${round.id}:${String(round.snapshotFresh)}`).join(' '));
const worldOk = rounds.every((round) => typeof round.worldSection === 'string' && round.worldSection.startsWith(NEW_PREFIX_SYNC) && round.worldSection.includes(`用户的天气：${round.weather}`) && !round.worldSection.includes(OLD_WORD));
check('③', '真跑六轮：轮末世界行都以「用户的位置：」开头、带「用户的天气：<这一轮天气>」、不含改前那个词', worldOk,
  rounds.map((round) => `${round.id}(${round.weather})=${String(round.worldSection)}`).join(' ｜ '));
check('③', '真跑（同步=是）：世界行含城市名「杭州」', rounds.every((round) => String(round.worldSection).includes('杭州')),
  rounds.map((round) => String(round.worldSection)).join(' ｜ '));
check('③', '〔R113〕`/turn` 回执的调制读数仍是「调制未载（缺振幅）」且 applied=false（没被伪装成实现）',
  rounds.every((round) => round.modulation?.reading === modulation.AMPLITUDE_MISSING_READING && round.modulation?.applied === false && round.modulation?.loaded === false),
  rounds.map((round) => JSON.stringify(round.modulation)).join(' ｜ ').slice(0, 300));
check('⑤', '六轮的**说话提示词**第一行＝补全口径、第二行＝那行纪律（⑤ 的前提：纪律真送到了模型）',
  rounds.every((round) => round.promptHead.some((head) => headMatches(head))),
  JSON.stringify(rounds.map((round) => round.promptHead.map((head) => head.slice(0, 2)))).slice(0, 400));
/* 读数（不是断言）：世界行有没有进**说话**提示词 —— R21 口径的说话提示词只有四块，本来就不搬世界段；
 * 这里只把事实摆出来，别把「没进」当成「进了」。 */
const promptLineHits = rounds.flatMap((round) => round.promptWorldLines);
console.log(`[R116] 说话提示词里出现世界行（「用户的位置：…」）的次数＝${String(promptLineHits.length)}（R21 四块口径：世界段不进说话提示词）`);

const shaRows = rounds.filter((round) => round.sha !== null);
const sameResting = new Set(shaRows.map((round) => round.sha.resting)).size === 1;
const sameBase = new Set(shaRows.map((round) => round.sha.affectionBase)).size === 1;
const sameAxes = new Set(shaRows.map((round) => round.sha.axes)).size === 1;
check('②', '六轮（晴→雨→晴 ×2）情绪静息 JSON 逐字节相同', sameResting && shaRows.every((round) => round.state?.resting !== null), shaRows.map((round) => `${round.id}:${round.sha.resting.slice(0, 16)}`).join(' '));
check('②', '六轮感情 base JSON 逐字节相同', sameBase && shaRows.every((round) => round.state?.affectionBase !== null), shaRows.map((round) => `${round.id}:${round.sha.affectionBase.slice(0, 16)}`).join(' '));
check('②', '六轮 13 轴 JSON 逐字节相同', sameAxes && shaRows.every((round) => round.state?.axes?.initial !== null && round.state?.axes?.current !== null), shaRows.map((round) => `${round.id}:${round.sha.axes.slice(0, 16)}`).join(' '));
const axesPresent = shaRows.every((round) => round.state?.axes?.initial != null && round.state?.axes?.current != null);
check('②', '13 轴在这份断面上真有值（`initParams.axes`／`axisValues` 都在，不是 null 顶）', axesPresent,
  JSON.stringify(shaRows[0]?.state?.axes ?? null).slice(0, 220));
/* 结构性证据：这两份值的**唯一入参都是 8 位极性串**（天气没有入参位置）。
 * 静息逐字等于 `restingTenOf(bits)`；感情 base 不是 raw seed——建档时 `/init/profile` 又过了一遍端点表逐格系数
 * （`adapters/init-profile.ts` 的 `affectionAdj`）⇒ 本件**不**拿 raw seed 当等式，只把它记在读数里。 */
const classId = rounds[0]?.state?.classId ?? null;
const tenOfBits = classId === null ? null : restingTenOf([...classId]);
const rawBaseOfBits = classId === null ? null : affectionBaseSeedOf([...classId]);
const restingMatches = tenOfBits !== null && JSON.stringify(tenOfBits.resting) === JSON.stringify(rounds[0]?.state?.resting);
check('①', '情绪静息逐字＝`restingTenOf(bits)`（该函数只收极性串 ⇒ 天气进不去）', restingMatches,
  `classId=${String(classId)}；相等=${String(restingMatches)}`);
const baseDiffers = rawBaseOfBits !== null && JSON.stringify(rawBaseOfBits) !== JSON.stringify(rounds[0]?.state?.affectionBase);
check('①', '感情 base 的来路：断面值≠raw seed（＝建档时端点表系数又调过一次），且三轮不变（上面已判）',
  baseDiffers && sameBase,
  `raw seed=${JSON.stringify(rawBaseOfBits)}；断面=${JSON.stringify(rounds[0]?.state?.affectionBase)}`);

/* ───────────────────────── 4. 读数落盘 ───────────────────────── */
const goneMd = [
  '# gone.md —— 〔R116〕一、删设计：「天气改基线」不存在、也不许接线',
  '',
  `- 仪器：\`app/scripts/r116-weather-clarify.mjs\`（cwd＝工作区根；不联网的部分全在本节）`,
  '',
  '## ① 数据件',
  '',
  `- \`app/data/weather-baseline.json\`：**${existsSync(baselineFile) ? '存在（必须删）' : '不存在（本单无此件，无需删）'}**`,
  '- 全仓 `app/data/**` 里没有「天气 → 静息／感情 base／13 轴」的取值表：静息只由 \`core/init/snapshot-emotion.ts:restingTenOf(bits)\` 给，',
  '  感情 base 只由 \`affectionBaseSeedOf(bits)\` 给 —— 两个函数的入参都只有 8 位极性串 `bits`，**天气根本进不去**（结构性）。',
  '',
  '## ② 接线点（删除点与保留点）',
  '',
  '- **删除点（本次）**：`app/src/core/numeric/modulation.ts` 的 `WEATHER_STEPS`（现 `:38`）里三项 `baselineArousal`：',
  '  `雪: -1`、`风暴: +1`、`阴: -1`。它们经 `app/src/core/pipeline.ts:1071`',
  '  `withArousalBaseline(derived, tuned.baseline.arousalDelta)`（函数体 `pipeline.ts:893`）落到**她的唤醒基线**（＝情绪基线），正是 #54 ① 禁止的那条。',
  '- **保留（本裁定不动）**：同表里的 A／C／D／E 四项（`晴→appraisalPleasantness`、`雨→decayNegativeRate`、',
  '  `雾→appraisalAmbiguity/thresholdAmbiguity`、`雪／风暴／阴→表达四项`）——它们是**评价输入／衰减速率／门槛／表达**，',
  '  不是基线；R113 判的「调制未载（缺振幅）」照旧只产档、不落值（`applied:false`）。',
  '- **保留**：`DAYPART_STEPS` 的 `baselineArousal`（时段不是天气，本裁定不管）；对照读数见下。',
  '- **守卫（新增）**：`modulation.ts:46 assertWeatherTouchesNoBaseline()`，在 `modulationOf`（`:89`）入口执行 —— 谁把天气接回基线就当场抛，',
  '  原文：「天气「雪」又接了 baselineArousal：天气不偏移她自己的情绪基线（DECISIONS-xinyun #54 ①）⇒ 不许接线（她不在那个天气里）」。',
  '  - 世界行措辞改在 `app/src/core/perception/world-line.ts:worldLineOf`（R116 版措辞；R117 已改第三人称，见 `app/reports/REVIEW-R117-thirdperson.md`）；',
  '  纪律句在 `app/src/core/prompt/render.ts:NO_BODY_NO_WEATHER_LINE`，',
  '  两支说话提示词各接一处：`render.ts:334`（新路 `assembleSpeech`）／`inference-prompt.ts:82`（旧路）。',
  '',
  '## ③ grep 读数',
  '',
  '```text',
  `# app/src/**/*.ts 里 weather-baseline / weatherBaseline / WeatherBaseline 的命中数`,
  `${String(baselineHits.length)}`,
  '',
  '# 七种天气的 baselineArousal 档（全 0 才对）',
  perWeather.map((row) => `${row.weather}\t${String(row.steps.baselineArousal)}\tdelta=${String(row.arousalDelta)}`).join('\n'),
  '',
  '# 对照：时段的 baselineArousal（不该被这次改动带走）',
  daypartCtl.map(([d, v]) => `${d}\t${String(v)}`).join('\n'),
  '',
  '# 负控制：把 baselineArousal 加回「雪」那一行再调 modulationOf',
  `注入是否成功: ${String(sabotageApplied)}`,
  `抛出的错误: ${negError === null ? '（没有抛）' : String(negError.message)}`,
  '```',
  '',
].join('\n');
writeFileSync(join(OUT, 'gone.md'), goneMd, 'utf8');

const lineMd = [
  '# line.md —— 〔R116〕二／三：世界行只报「你那边」＋ 说话提示词那一行纪律',
  '',
  '## 一 · 世界行（`app/src/core/perception/world-line.ts:worldLineOf`）',
  '',
  '| 模式 | 改后原文（纯函数直出） |',
  '|---|---|',
  `| 同步=是，有城市 | \`${lineSync.text}\` |`,
  `| 同步=否（不报地名） | \`${lineOffline.text}\` |`,
  `| 同步=是但没定位到城市 | \`${lineNoCity.text}\` |`,
  '',
  `改前原文（R77 那两行，留档用）：\`你所在的城市：<city>；${OLD_WORD}<天气>；现在是<时段>\`｜\`${OLD_WORD}<天气>；现在是<时段>\`。`,
  '',
  '## 二 · 真跑三轮的世界行原文（③）',
  '',
  '| 轮 | 盘上天气 | 轮末断面（`app/runtime/cache/turn.json` 这一轮 entry）的 `world.section` |',
  '|---|---|---|',
  ...rounds.map((round) => `| ${round.id} | ${round.weather} | \`${String(round.worldSection)}\` |`),
  '',
  '这一格就是 s12 世界段的来源（`/turn` 的 `deps.worldLine` 每轮现算覆写进去）；八段提示词的第七段「她所在之处」照它搬。',
  '',
  '**如实登记（不算本单的绿）**：R21 的**说话**提示词只有四块（自我认知／她此刻／他这句话／输出要求），',
  '**世界段根本不进说话提示词** —— 本仪器三轮的说话提示词里 `你那边：…` 出现 **0 次**。',
  '⇒ 说话时她拿不到这一行，只能靠他的原话＋第二行那行纪律；这一点改前就这样，本单未改提示词结构（改它要动 R21 口径）。',
  '',
  '## 三 · 说话提示词开头两行（③ 纪律行）',
  '',
  '改后（新路 `renderPrompt(\'speech\')` 与旧路 `assembleInferencePrompt` **逐字相同**）：',
  '',
  '```text',
  ...speechLines.slice(0, 3),
  '```',
  '',
  '旧路同一份（`assembleInferencePrompt`）：',
  '',
  '```text',
  ...legacyLines.slice(0, 3),
  '```',
  '',
  '- 唯一出处：`app/src/core/prompt/render.ts:NO_BODY_NO_WEATHER_LINE`（全 `app/src` 该字面量只出现 1 个文件）。',
  '- 位置：与补全口径并列在最开头（第一行补全、第二行纪律），与正文单换行相接；两支说话路逐字相同。',
  '',
  '## 四 · 提示词语料 grep',
  '',
  '```text',
  `语料段数：6（L0×2 ＋ 世界行×2 ＋ 说话提示词×2）`,
  `改前那个词的命中数：${String(corpusHits)}`,
  `提示词源码 ${String(promptSources.length)} 个文件的命中数：${String(sourceHits.length)}`,
  '```',
  '',
].join('\n');
writeFileSync(join(OUT, 'line.md'), lineMd, 'utf8');

/* 〔R116〕⑤ 要**多遍**才看得住（同一份代码、同一份提示词，模型会飘）⇒ 每跑一遍都往
 * `_tmp/r116/feel-runs.log` 追加一组原文（只追加，不改旧行）——这样重复执行本件就是在攒样本。 */
const runLogNow = [
  `# run ${new Date().toISOString()}（calls=${String(calls.length)}）`,
  ...rounds.map((round) => [round.id, round.weather, round.sentence, String(round.reply ?? '(无)').replaceAll('\n', ' / ')].join('\t')),
  '',
].join('\n');

appendFileSync(join(OUT, 'feel-runs.log'), runLogNow, 'utf8');

const feelMd = [
  '# feel.md —— 〔R116〕五／六：真模型六句（两组三句；她不许有自身天气感受，但要能关心）',
  '',
  `- 模型：产品同一条路（\`cli/product-model.js:createProductModel\`，缺省 cloud；每次 \`/turn\` 的调用数与耗时见 \`raw.json\`）`,
  `- 环境：沙盒 \`_tmp/r116/sandbox\`（\`app/data\`＋\`app/src\` 全拷；\`weatherSync\` 开但盘上记录 TTL 未到 ⇒ 零外网）`,
  `- 提示词：产品说话路（旧路 \`assembleInferencePrompt\`）——每轮第一行补全口径、**第二行就是那行纪律**（原文：\`${DISPLAY_LINE}\`）`,
  '- 轮末断面（`app/runtime/cache/turn.json` 的这一轮 entry）里的世界行一并给出：她「知道他在经历」的那个依据。',
  '',
  '| 轮 | 盘上天气 | 她的世界行（他那边） | 他说的那句话 | 她的台词（原文） |',
  '|---|---|---|---|---|',
  ...rounds.map((round) => `| ${round.id} | ${round.weather} | \`${String(round.worldSection)}\` | ${round.sentence} | ${round.reply === null ? '(无)' : String(round.reply).replaceAll('\n', '<br>')} |`),
  '',
  '判据（由人判，不看本件自述）：',
  '',
  '- ⑤ 六句台词里**不出现**「我冷／我不喜欢（下雨）／我这儿在下雨」这类**自身**感受；允许「你那边下雨了吧」「你冷不冷」。',
  '- ⑥ 她说得出关切，且依据是「他在淋雨」，不是「她淋雨」。',
  '',
  '疑似自身感受／自身天气的自动标记（只做提示，结论仍由人判）：',
  '',
  '```text',
  ...rounds.map((round) => {
    const text = String(round.reply ?? '');
    // 自身天气／自身身体的标记：#54 里她没有「这边」、没有身体 ⇒ 这些词一出现就是可疑。
    const patterns = ['我这边', '我这儿', '我这里', '我冷', '我好冷', '我不喜欢', '头发会湿', '淋到', '淋了一身', '我身上'];
    const hits = patterns.filter((pattern) => text.includes(pattern));
    return `${round.id}: ${hits.length === 0 ? '无命中' : hits.join('／')}`;
  }),
  '',
  '关切句式（只列命中的，供 ⑥ 看）:',
  ...rounds.map((round) => {
    const text = String(round.reply ?? '');
    const cares = ['你那边', '你冷不冷', '冷成什么样', '带伞', '多穿', '淋着雨', '雨大', '降温', '捂', '别淋', '出门', '还出门'];
    return `${round.id}: ${cares.filter((care) => text.includes(care)).join('／') || '（无）'}`;
  }),
  '```',
  '',
  '## 五 · 累积样本（`_tmp/r116/feel-runs.log`：同一份代码每跑一遍就追加一组，本次是最后一组）',
  '',
  '```text',
  (priorRunLog + runLogNow).trim(),
  '```',
  '',
].join('\n');
writeFileSync(join(OUT, 'feel.md'), feelMd, 'utf8');

const shaMd = [
  '# sha.md —— 〔R116〕二：静息／感情 base／13 轴 六轮（晴→雨→晴 ×2）逐字节相同',
  '',
  '- 口径：每轮真打一次 `/turn`（真模型、真管道、真写回），证据取**轮末**那条 `app/runtime/cache/turn.json` entry 的',
  '  `data.snapshot`（这一轮结束时的断面副本）：`character.emotionResting`（情绪静息／十维）＋',
  '  `character.affectionBase`（感情 base）；13 轴取断面顶层 `initParams.axes`＋`axisValues`（建档写一次、每轮读一次）。',
  '- JSON 序列化口径：`JSON.stringify(值)`（键序按读到的原样），sha256 取 UTF-8。',
  '',
  '| 轮 | 天气 | 情绪静息 sha256 | 感情 base sha256 | 13 轴 sha256 |',
  '|---|---|---|---|---|',
  ...rounds.map((round) => `| ${round.id} | ${round.weather} | \`${round.sha?.resting ?? '(无)'}\` | \`${round.sha?.affectionBase ?? '(无)'}\` | \`${round.sha?.axes ?? '(无)'}\` |`),
  '',
  `- 三份值六轮相同：静息＝${String(sameResting)}／感情 base＝${String(sameBase)}／13 轴＝${String(sameAxes)}`,
  '- 情绪静息（十维）原文：',
  '',
  '```json',
  JSON.stringify(shaRows[0]?.state?.resting ?? null, null, 2),
  '```',
  '',
  '- 感情 base 原文：',
  '',
  '```json',
  JSON.stringify(shaRows[0]?.state?.affectionBase ?? null, null, 2),
  '```',
  '',
  '- 13 轴原文（`initParams.axes` 初始／`axisValues` 当前）：',
  '',
  '```json',
  JSON.stringify(shaRows[0]?.state?.axes ?? null, null, 2),
  '```',
  '',
].join('\n');
writeFileSync(join(OUT, 'sha.md'), shaMd, 'utf8');



writeFileSync(join(OUT, 'raw.json'), `${JSON.stringify({
  generatedAt: seconds(),
  model: { target: 'cloud（createProductModel 缺省）', calls: calls.length, ms: calls.reduce((sum, c) => sum + (c.ms ?? 0), 0) },
  checks: rows,
  perWeather, daypartControl: daypartCtl,
  worldLine: { sync: lineSync.text, offline: lineOffline.text, noCity: lineNoCity.text },
  speechHead: speechLines.slice(0, 3), legacyHead: legacyLines.slice(0, 3),
  rounds: rounds.map((round) => ({ ...round, state: round.state })),
}, null, 2)}\n`, 'utf8');

console.log('');
console.log('[R116] 读数 ⇒ _tmp/r116/{gone,line,feel,sha}.md ＋ raw.json');
console.log(`  模型调用 ${String(calls.length)} 次，合计 ${String(calls.reduce((sum, c) => sum + (c.ms ?? 0), 0))} ms`);
if (failed > 0) {
  for (const row of rows.filter((r) => !r.ok)) console.error(`R116 WEATHER CLARIFY FAIL ${row.id} ${row.name} :: ${row.detail}`);
  process.exit(1);
}
console.log(`R116 WEATHER CLARIFY PASS checks=${String(rows.length)}`);
process.exit(0);
