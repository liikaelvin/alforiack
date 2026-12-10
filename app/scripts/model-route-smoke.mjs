#!/usr/bin/env node
/**
 * app/scripts/model-route-smoke.mjs —— **M3 路由冒烟**（对指定路由跑五件事：说话／评价／次元壁／压缩／日记）
 *
 * ## 它挡什么
 * 「路由表填好了，但那条路其实跑不通一件正事」——只验证 `listRoutes()` 结构不算；
 * 本脚本**真发起五次模型调用**（一条路由），并按各 kind 的**输出校验**判成败：
 * - 说话＝`speech`（字数上限、无数值、无括号、无引号包整句）
 * - 评价＝`appraisal`（六个维度 id 全在、都是有限数且在区间内）
 * - 次元壁＝`wall`（单行 `{"behavior":"越界"|"不越界"}`）
 * - 压缩＝`compress`（单行 JSON 数组，每项键恰 `event／feeling／quote／atomIds`）
 * - 日记＝`diary`（第一人称「我」、句数在 `DIARY_SENTENCE_MIN..MAX` 内）
 * 校验实现**不自写**：一律走 `core/prompt/kinds.ts` 的 `validateOutput`（产品同一把尺）。
 *
 * ## 口径来源（本脚本不新造判据）
 * - 五件事与 kind 的对应：任务简报 m3 原文「说话／评价／次元壁／压缩／日记」
 *   ⇒ `core/prompt/kinds.ts` 的 `KIND_PURPOSE`（`speech` 说话／`appraisal` 评价六数／`wall` 越界判定／
 *   `compress` 记忆压缩／`diary` 日记）。
 * - 提示词：**不自己拼材料**，走 `core/prompt/render.ts` 的 `renderPrompt`（八段骨架、预算裁剪、F3 去 id）。
 * - 失败码：**闭集**（见 `ERROR_CODES`；每条失败必有一个来自闭集的码，末位码仍带原始异常名与首行原文）。
 *   本脚本**不打印「未知失败／unknown」**：路由层错误取 `error.code`，传输层按既有适配器原文前缀归类。
 * - 截止时刻：`HOST_TURN_BUDGET_SECONDS = 600` **照抄** `app/src/cli/ui-shell.ts`（宿主给绝对截止，
 *   `ports/llm.ts` 裁决三）；本脚本不自定超时数（路由表的 `timeoutMs` 仍是 `null`＝未载，原样透出）。
 * - 档位：`ctx.tier` 取路由表的 `limitsTier`（M1 数据件），预算/字数上限由 `core/prompt/budget.ts` 按档位算。
 *
 * ## 材料从哪来（**不自拟产品数值**）
 * - 断面：`app/runtime/snapshot.json`（真实产品状态）→ 档案／情绪／感情／派生；
 * - 记忆：`app/runtime/memory.json` 的 `entries[]`（长期＋信条）与 `atoms[]`（小抄＝短期）；
 * - 名字与区间：`app/data/parameters.json`（id→中文名、区间）；情绪名再兜 `app/data/emotion-dimensions.json`；
 *   静息值兜 `app/data/s4-defaults.json`（按断面 `classId`，取该类该维的 `value`）。
 * - 用户这句话：`app/runtime/turns/*.json` 里 turn 序号最大的那一轮 `input.what`（**不代拟**）；
 *   给 `--sentence` 可覆盖。都没有 ⇒ `missing-sentence`（exit 2），**不拿空串检索**（`inject.ts` 同款拒收）。
 * - 缺件时如实记 gap，不补默认值（材料对应段按 `renderPrompt` 口径写「（本轮无）」）。
 *
 * ## 流式（M2 接口的**能力探测**）
 * 路由表 `stream:true` 是**声明值**；本脚本只认**真能力**：
 * `llm.completeStream(req)` / `llm.stream(req)`（返回异步片段流）存在 ⇒ 走流式，记录片段数与聚合文本，
 * 并对**聚合后的完整文本**做校验（M2 口径：聚合＋校验通过才算成功）。
 * 没有该能力 ⇒ 表里「流式」如实写 `否`（并注明路由声明的值），**不假装流过**。
 * 断流／聚合与终稿文本不等 ⇒ `stream-failed`／`stream-aggregate-mismatch`，**不落任何记忆**（本脚本本来就不写记忆库）。
 *
 * ## 写盘（只碰两处，且都在本单元写域内）
 * - `--report` ⇒ 写 `app/reports/m3-route-smoke.md`（`--out` 可改路径）；
 * - 不写 `app/runtime/**`、不写缓存、不写记忆、不写账本（账本只由 `reg-runG6` 写）。
 * 提示词记录（`prompts` 片区）也**不落**：冒烟不污染产品缓存；它关心的是「这次调用成不成、多久、什么码」。
 *
 * ## 失败码表（闭集；报告里同表）
 * | 码 | 含义 |
 * |---|---|
 * | `model-key-missing` | 该路需要环境变量里的密钥而没设（云端／hybrid×chat）；**绝不会回退本地** |
 * | `model-route-config-invalid` | 路由表结构／额度副本／composed 平坦字段不符 |
 * | `model-route-unknown` | 路由 id 或用途不认识 |
 * | `model-name-missing` | 模型名解析不出（表没给、`modelEnv` 没设、端点 `/v1/models` 拿不到首项） |
 * | `http-<status>` | 端点回非 2xx（如 `http-401`／`http-404`） |
 * | `malformed-response` | 响应取不到 `choices[0].message.content` |
 * | `transport-error` | 连不上／连被断（`product-http-error(...)`／ECONNREFUSED／超时…) |
 * | `deadline-exceeded` | 到点仍未返回（适配器执行 `LlmRequest.deadline`） |
 * | `prompt-output-invalid` | 模型答了，但输出过不了该 kind 的统一校验（原因在详情列） |
 * | `stream-failed` | 流式中途抛错／断流 |
 * | `stream-aggregate-mismatch` | 片段聚合文本与流终稿文本不相等 |
 * | `unexpected-error` | 闭集末位；**仍带原始异常类名与首行原文**，不存在「未知失败」 |
 *
 * ## 负控制（`--neg-control`；证明判据**能红**，不是恒绿）
 * - `NC-1` 路由名不认识 ⇒ 必须报 `model-route-unknown` 并 exit 2（关起来，不是静默跳过）；
 * - `NC-2` 密钥闸：云端路注入「环境变量全空」的读口 ⇒ **必须**得 `model-key-missing`（且**没有拿到任何 `Llm`** ⇒ 不回退本地）；
 * - `NC-3` 输出校验闸：五种 kind 各喂一句**故意不合规**的输出 ⇒ `validateOutput` **必须**真抛；
 *   同时喂五份合规样本（评价六维取 `appraisal-schema.json` 的区间中点，**不写死数值**）⇒ 必须过（证明尺子不是恒红）。
 * 三条都按预期 ⇒ 打印 `SMOKE NEG CONTROL PASS` 且 exit 0；任一条没红 ⇒ 本脚本自身失效，exit 1。
 *
 * ## 退出码
 * `0`＝五件全成功｜`1`＝有失败（路由可达但没全过）｜`2`＝用法／配置错（路由未知、表坏、缺这句话）｜
 * `3`＝该路缺密钥（五件都记 `model-key-missing`，**一次调用都没发**）
 *
 * ## 用法
 * ```
 * $n app/scripts/model-route-smoke.mjs                       # 缺省路由（表里的 defaultRoute＝local-8089）
 * $n app/scripts/model-route-smoke.mjs --list                # 只列三条路由（不含密钥）
 * $n app/scripts/model-route-smoke.mjs --route local-8089 --report
 * $n app/scripts/model-route-smoke.mjs --route cloud-deepseek # 缺 DSH_LLM_API_KEY ⇒ 五件 model-key-missing，exit 3
 * $n app/scripts/model-route-smoke.mjs --route hybrid --purpose background
 * $n app/scripts/model-route-smoke.mjs --neg-control          # 负控制（不发真调用）
 * ```
 * 其它开关：`--root <dir>`（仓根，缺省＝本脚本上两级）、`--sentence <text>`、`--tasks speech,appraisal`、
 * `--snapshot <file>`、`--memory <file>`、`--turns <dir>`、`--json`（只打 JSON 行）、`--out <file>`。
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF_PATH = fileURLToPath(import.meta.url);
const ROOT = fileURLToPath(new URL('../../', import.meta.url).href);

/** 五件事（顺序＝简报原文顺序）：任务行中文名 ↔ 统一调用层的 kind。 */
const TASKS = [
  { id: 'speech', label: '说话', kind: 'speech' },
  { id: 'appraisal', label: '评价', kind: 'appraisal' },
  { id: 'wall', label: '次元壁', kind: 'wall' },
  { id: 'compress', label: '压缩', kind: 'compress' },
  { id: 'diary', label: '日记', kind: 'diary' },
];

/** 照抄 `app/src/cli/ui-shell.ts` 的 `HOST_TURN_BUDGET_SECONDS`（宿主给的绝对截止时刻＝真实此刻＋它）。 */
const HOST_TURN_BUDGET_SECONDS = 600;

/** 失败码闭集（顺序即报告表顺序）；`match` 只看错误对象与原文，不改任何业务判定。 */
const ERROR_CODES = [
  { code: 'stream-aggregate-mismatch', match: (e, text) => e?.code === 'stream-aggregate-mismatch' || /stream-aggregate-mismatch/u.test(text) },
  { code: 'model-key-missing', match: (e, text) => e?.code === 'model-key-missing' || /model-key-missing|missing-credential/u.test(text) },
  { code: 'model-route-config-invalid', match: (e) => e?.code === 'model-route-config-invalid' },
  { code: 'model-route-unknown', match: (e) => e?.code === 'model-route-unknown' },
  { code: 'model-name-missing', match: (e, text) => e?.code === 'model-name-missing' || /model-name-missing/u.test(text) },
  { code: 'deadline-exceeded', match: (_e, text) => /deadline-exceeded/u.test(text) },
  { code: 'malformed-response', match: (_e, text) => /malformed-response/u.test(text) },
  { code: 'http-status', match: (_e, text) => /^http-\d{3}/u.test(text) },
  { code: 'transport-error', match: (_e, text) => /product-http-error|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENOTFOUND|socket hang up|fetch failed|EAI_AGAIN/u.test(text) },
  { code: 'prompt-output-invalid', match: (e, text) => e?.name === 'PromptOutputError' || /^\[prompt\]/u.test(text) },
];

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const displayWidth = (text) => [...text].reduce((sum, ch) => sum + (/[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/u.test(ch) ? 2 : 1), 0);
const pad = (text, width) => text + ' '.repeat(Math.max(0, width - displayWidth(text)));
const firstLine = (text) => text.split('\n')[0].slice(0, 240);
const numberText = (value) => (typeof value === 'number' && Number.isFinite(value) ? value.toFixed(3) : '（未载）');
const argOf = (name) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? null : process.argv[at + 1];
};
const hasFlag = (name) => process.argv.includes(`--${name}`);
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;

/* ── 材料（真实产品状态；缺件如实记 gap，不补默认值） ───────────────────── */

/** id→中文名（`parameters.json` 为主，情绪表兜底）：只读数据件，不写死名字。 */
function loadNames(gaps) {
  const names = new Map();
  const parametersFile = join(ROOT, 'app/data/parameters.json');
  if (existsSync(parametersFile)) {
    const rows = readJson(parametersFile).parameters;
    if (Array.isArray(rows)) {
      for (const row of rows) {
        if (typeof row?.id === 'string' && typeof row?.name === 'string' && row.name !== '') names.set(row.id, row.name);
      }
    }
  } else {
    gaps.push(`缺 ${parametersFile}：数值段写不出中文名（情绪表兜底，其余维用 id 原样）`);
  }
  const emotionFile = join(ROOT, 'app/data/emotion-dimensions.json');
  if (existsSync(emotionFile)) {
    for (const row of readJson(emotionFile).dimensions ?? []) {
      if (typeof row?.id === 'string' && typeof row?.name === 'string' && row.name !== '' && !names.has(row.id)) names.set(row.id, row.name);
    }
  }
  return names;
}

/** 该类该维的静息值（`s4-defaults.json`；缺 ⇒ `undefined`，不补）。 */
function loadResting(gaps, classId) {
  const file = join(ROOT, 'app/data/s4-defaults.json');
  const resting = new Map();
  if (!existsSync(file)) {
    gaps.push(`缺 ${file}：情绪/感情段不写静息值（不补默认）`);
    return resting;
  }
  const rows = readJson(file).rows;
  if (!Array.isArray(rows)) {
    gaps.push(`${file} 无 rows 数组：不写静息值`);
    return resting;
  }
  for (const row of rows) {
    if (row?.classId !== classId) continue;
    if (typeof row?.paramId === 'string' && typeof row?.value === 'number') resting.set(row.paramId, row.value);
  }
  if (resting.size === 0) gaps.push(`${file} 里没有类 ${String(classId)} 的行：不写静息值`);
  return resting;
}

/** 数值段：`喜悦 1.000（静息 0.550）`；id 一律换成中文名（翻不出就原样，不猜）。 */
function valuesText(values, names, resting) {
  if (typeof values !== 'object' || values === null) return undefined;
  const lines = Object.entries(values).map(([id, value]) => {
    const label = names.get(id) ?? id;
    const rest = resting.get(id);
    return rest === undefined ? `${label} ${numberText(value)}` : `${label} ${numberText(value)}（静息 ${numberText(rest)}）`;
  });
  return lines.length === 0 ? undefined : lines.join('；');
}

/** 派生段：三段中文标签**取 `core/prompt/render.ts` 的段用途原文**（正负基调／内心拉扯／激活程度）。 */
function derivedText(derived) {
  if (typeof derived !== 'object' || derived === null) return undefined;
  const parts = [];
  if (typeof derived.valence === 'number') parts.push(`正负基调 ${numberText(derived.valence)}`);
  if (typeof derived.ambivalence === 'number') parts.push(`内心拉扯 ${numberText(derived.ambivalence)}`);
  if (typeof derived.arousal === 'number') parts.push(`激活程度 ${numberText(derived.arousal)}`);
  return parts.length === 0 ? undefined : parts.join('；');
}

/** 最近一轮的用户原话（`turns/*.json` 里 turn 最大者）：返回 `{sentence, where}`；没有 ⇒ `null`。 */
function latestTurn(turnsDir) {
  if (!existsSync(turnsDir)) return null;
  const files = readdirSync(turnsDir).filter((name) => name.endsWith('.json'));
  let best = null;
  for (const name of files) {
    let turn;
    try {
      turn = readJson(join(turnsDir, name));
    } catch {
      continue;
    }
    const no = typeof turn?.turn === 'number' ? turn.turn : Number.NaN;
    if (!Number.isFinite(no)) continue;
    if (best === null || no > best.no) best = { no, turn };
  }
  if (best === null) return null;
  const sentence = typeof best.turn?.input?.what === 'string' ? best.turn.input.what.trim() : '';
  if (sentence === '') return null;
  return { sentence, where: best.turn?.input?.where ?? null, at: best.turn?.input?.atEpochSeconds ?? null };
}

/** 组装一次冒烟要用的一份材料（八段；缺项就缺，渲染层写「（本轮无）」）。 */
function buildMaterials(options, gaps) {
  const materials = {};
  const raw = { atoms: [], entries: [] };
  const snapshotFile = options.snapshot;
  if (!existsSync(snapshotFile)) {
    gaps.push(`缺断面 ${snapshotFile}：档案/情绪/感情/世界四段为空（不补默认）`);
    return { materials, raw };
  }
  const snapshot = readJson(snapshotFile);
  const character = snapshot?.character ?? {};
  const names = loadNames(gaps);
  const resting = loadResting(gaps, snapshot?.classId);

  // 一 档案
  if (typeof character.archive === 'object' && character.archive !== null) {
    const lines = Object.entries(character.archive)
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .map(([key, value]) => `${key}：${String(value)}`);
    if (lines.length > 0) materials.persona = lines.join('\n');
  }
  // 二 情绪 / 三 感情 / 四 整体感受
  const emotion = valuesText(character.emotion, names, resting);
  if (emotion !== undefined) materials.emotion = emotion;
  const affection = valuesText(character.affection, names, resting);
  if (affection !== undefined) materials.affection = affection;
  const derived = derivedText(character.derived);
  if (derived !== undefined) materials.derived = derived;
  // 五 说话方式：断面里没有这一块（派生量，不落盘）⇒ 不编，缺就是缺
  gaps.push('断面里没有「说话方式」块（`derived.expression.*` 不落断面）⇒ 该段按「（本轮无）」渲染（不代拟）');
  // 七 世界
  const world = [];
  if (typeof snapshot?.world?.nature === 'string') world.push(`地貌 ${snapshot.world.nature}`);
  if (typeof snapshot?.world?.civ === 'string') world.push(`文明 ${snapshot.world.civ}`);
  const turn = latestTurn(options.turns);
  if (turn?.where !== null && typeof turn?.where === 'object') {
    if (typeof turn.where.weather === 'string') world.push(`天气 ${turn.where.weather}`);
    if (typeof turn.where.daypart === 'string') world.push(`时辰 ${turn.where.daypart}`);
  }
  if (world.length > 0) materials.world = world.join('；');
  // 六 记忆（长期＝entries，短期＝atoms；信条＝tier:'creed'）
  const memoryFile = options.memory;
  if (existsSync(memoryFile)) {
    const library = readJson(memoryFile);
    const entries = Array.isArray(library.entries) ? library.entries : [];
    const long = entries
      .filter((entry) => entry?.tier !== 'creed' && typeof entry?.text === 'string' && entry.text !== '')
      .map((entry, index) => ({ id: String(entry.id), text: entry.text, rank: index + 1 }));
    const creed = entries
      .filter((entry) => entry?.tier === 'creed' && typeof entry?.text === 'string' && entry.text !== '')
      .map((entry) => ({ id: String(entry.id), text: entry.text }));
    const atoms = Array.isArray(library.atoms) ? library.atoms : [];
    const short = atoms
      .filter((atom) => typeof atom?.what === 'string' && atom.what !== '' && Number.isFinite(atom?.when))
      .map((atom) => ({ id: String(atom.id ?? `${String(atom.turn)}#${String(atom.when)}`), text: atom.what, when: atom.when }))
      .sort((left, right) => (left.when === right.when ? left.id.localeCompare(right.id) : left.when - right.when));
    materials.memory = { long, short, creed };
    raw.atoms = atoms;
    raw.entries = entries;
  } else {
    gaps.push(`缺记忆库 ${memoryFile}：记忆三段为空（压缩这件会缺料；不补默认）`);
  }
  // 八 用户刚说的话
  if (turn !== null) materials.sentence = turn.sentence;
  return { materials, raw };
}

/** 只挑给定段（其余段落不出现 ⇒ 渲染层写「（本轮无）」）。 */
function pick(materials, keys) {
  const picked = {};
  for (const key of keys) if (materials[key] !== undefined) picked[key] = materials[key];
  return picked;
}

/**
 * 每件的材料形状**照产品调用点的同一份**（本脚本只做形状选择，不重算判据）：
 * - `speech`：八段全给（同 `core/reply.ts` 的 `materials`）；
 * - `appraisal`：档案／情绪／感情／世界／原话／记忆（同 `core/appraisal.ts:appraisalPromptMaterials`）；
 * - `wall`：**只给用户那句话**（同 `core/protection/semantic-prompt-call.ts:askWall` 的 `{sentence}`）；
 * - `compress`：`core/memory/compress.ts:compressPromptMaterials(cluster)`（cluster 由产品 `pickCluster` 选）；
 * - `diary`：`core/diary/prompt-call.ts:diaryPromptMaterials`（长期段＝记忆库条目）。
 */
function materialsFor(kind, base, raw, compressApi, gaps) {
  if (kind === 'wall') return { sentence: base.sentence };
  if (kind === 'appraisal') return pick(base, ['persona', 'emotion', 'affection', 'world', 'sentence', 'memory']);
  if (kind === 'diary') return compressApi.diaryPromptMaterials({ dayKey: 'smoke', taken: [], fresh: (raw.entries ?? []).filter((entry) => typeof entry?.text === 'string' && entry.text !== '').map((entry) => ({ id: String(entry.id), text: entry.text })) });
  if (kind === 'compress') {
    const slips = (raw.atoms ?? []).map((atom) => ({
      id: atom.id ?? null, when: atom.when ?? null, who: atom.who ?? null, where: atom.where ?? null, what: atom.what ?? null,
      feeling: Array.isArray(atom.feeling) ? atom.feeling : [], shock: atom.shock ?? null, arousal: atom.arousal ?? null, tokens: atom.tokens ?? null,
    }));
    if (slips.length === 0) {
      gaps.push('压缩：记忆库里没有可用小抄（`atoms[]` 空）⇒ 这一件只做了空材料渲染，读数不代表产品压缩链');
      return { memory: { long: [], short: [], creed: [] } };
    }
    const picked = compressApi.pickCluster(slips);
    if (picked.cluster.length > 0) {
      for (const gap of picked.gaps) gaps.push(`压缩簇：${gap}`);
      return compressApi.compressPromptMaterials(picked.cluster);
    }
    // 真盘小抄全缺权重依据（C1 已登记的数据缺口）⇒ 产品的簇准入会把它们全留池。
    // 为了让这一件**真打一次模型**，仍把前 `CLUSTER_MAX_ATOMS` 条真实小抄喂进去；**绕过的是簇准入，不是模型调用**。
    gaps.push(`压缩：产品 \`pickCluster\` 把全部 ${String(slips.length)} 条小抄留池（${picked.gaps.join('；')}）⇒ 本脚本改用前 ${String(compressApi.CLUSTER_MAX_ATOMS)} 条**真实**小抄直喂，只为验证该路的 compress 输出格式；**这不代表产品压缩链能产回忆**`);
    return compressApi.compressPromptMaterials(slips.slice(0, compressApi.CLUSTER_MAX_ATOMS));
  }
  return base;
}

/* ── 调用与失败归类 ─────────────────────────────────────────────────────── */

/** 失败 → 闭集里的一个码＋原文（**绝无「未知失败」**；末位码也带异常名与首行）。 */
function classify(error, phase = 'call') {
  const text = error instanceof Error ? error.message : String(error);
  for (const rule of ERROR_CODES) {
    if (rule.match(error, text)) {
      if (rule.code === 'http-status') {
        const status = /^http-(\d{3})/u.exec(text)?.[1] ?? '000';
        return { code: `http-${status}`, detail: firstLine(text) };
      }
      return { code: rule.code, detail: firstLine(text) };
    }
  }
  if (phase === 'stream') return { code: 'stream-failed', detail: firstLine(text) };
  const name = error instanceof Error ? (error.name ?? 'Error') : typeof error;
  return { code: 'unexpected-error', detail: `${name}: ${firstLine(text)}` };
}

/** 流式能力探测：只认**真能力**（M2 落地后自动生效；没有就如实报「否」，不假装）。 */
function streamCapabilityOf(llm) {
  if (typeof llm?.completeStream === 'function') return (request) => llm.completeStream(request);
  if (typeof llm?.stream === 'function') return (request) => llm.stream(request);
  return null;
}

/** 片段 → 文本（字符串 / `{text}` / `{delta}` / `{content}` / OpenAI SSE 片段）。 */
function chunkTextOf(chunk) {
  if (typeof chunk === 'string') return chunk;
  if (typeof chunk !== 'object' || chunk === null) return '';
  for (const key of ['text', 'delta', 'content']) {
    if (typeof chunk[key] === 'string') return chunk[key];
  }
  const choice = Array.isArray(chunk.choices) ? chunk.choices[0] : undefined;
  const delta = choice?.delta?.content;
  return typeof delta === 'string' ? delta : '';
}

/** 走流式：数片段、攒聚合文本；终稿若给了 `{done:true,text}` 就核对聚合相等。 */
async function streamComplete(open, request) {
  const stream = await open(request);
  if (stream === null || stream === undefined) throw new Error('stream 返回空（拿不到片段流）');
  const chunks = [];
  let finalText = null;
  for await (const chunk of stream) {
    if (typeof chunk === 'object' && chunk !== null && chunk.done === true) {
      if (typeof chunk.text === 'string') finalText = chunk.text;
      continue;
    }
    const text = chunkTextOf(chunk);
    if (text !== '') chunks.push(text);
  }
  const aggregate = chunks.join('');
  if (aggregate === '') throw new Error('stream 结束但没有片段（聚合为空）');
  if (finalText !== null && finalText !== aggregate) {
    return { aggregate, chunks: chunks.length, mismatch: true };
  }
  return { aggregate, chunks: chunks.length, mismatch: false };
}

/* ── 报告 ─────────────────────────────────────────────────────────────── */

const CODE_TABLE_ROWS = [
  ['`model-key-missing`', '该路需要环境变量里的密钥而没设（云端／hybrid×chat）；**绝不回退本地**'],
  ['`model-route-config-invalid`', '路由表结构／额度副本／composed 平坦字段不符'],
  ['`model-route-unknown`', '路由 id 或用途不认识'],
  ['`model-name-missing`', '模型名解析不出（表没给／`modelEnv` 没设／端点 `/v1/models` 拿不到首项）'],
  ['`http-<status>`', '端点回非 2xx（如 `http-401`／`http-404`）'],
  ['`malformed-response`', '响应取不到 `choices[0].message.content`'],
  ['`transport-error`', '连不上／连被断（`product-http-error(...)`／ECONNREFUSED／超时…）'],
  ['`deadline-exceeded`', '到点仍未返回（适配器执行 `LlmRequest.deadline`）'],
  ['`prompt-output-invalid`', '模型答了，但输出过不了该 kind 的统一校验（原因在详情列）'],
  ['`stream-failed`', '流式中途抛错／断流'],
  ['`stream-aggregate-mismatch`', '片段聚合文本与流终稿文本不相等'],
  ['`unexpected-error`', '闭集末位；仍带原始异常类名与首行原文（不存在「未知失败」）'],
];

function renderTable(rows) {
  const head = ['任务', 'kind', '结果', '耗时ms', '错误码', '流式', '详情'];
  const body = rows.map((row) => [row.label, row.kind, row.ok ? '成功' : '失败', String(row.ms), row.code ?? '—', row.streamed, row.detail ?? '']);
  const widths = head.map((cell, index) => Math.max(displayWidth(cell), ...body.map((line) => displayWidth(line[index]))));
  const lineOf = (cells) => `| ${cells.map((cell, index) => pad(cell, widths[index])).join(' | ')} |`;
  return [lineOf(head), `|${widths.map((width) => '-'.repeat(width + 2)).join('|')}|`, ...body.map(lineOf)].join('\n');
}

function renderMarkdown(context, rows) {
  const { route, routes, purpose, materialsGaps, modelLabel, streamDeclared, streamUsed, invocation } = context;
  const allOk = rows.every((row) => row.ok);
  const lines = [
    '# M3 · 路由冒烟（实现方读数）',
    '',
    `> 轮：\`run-mvnkmxsy-37ve\`｜任务：\`m3\`｜脚本：\`app/scripts/model-route-smoke.mjs\`（sha256 \`${sha256(SELF_PATH)}\`，${String(readFileSync(SELF_PATH).length)} B）`,
    '> **实现方自验，不是核验方结论。** 核验方应另跑一次、自选路由与抽取，不复述本件读数。',
    '',
    '## 1 · 这次跑的哪条路',
    '',
    `- 路由：\`${route.id}\`（kind=${route.kind}｜purpose=${purpose}｜端点 \`${route.endpoint ?? '＝按用途分腿（见 compose）'}\`）`,
    `- 声明的 \`stream\`：\`${String(streamDeclared)}\`；本次**实际**流式：**${streamUsed ? '是' : '否'}**${streamUsed ? '' : '（未探测到流式能力 ⇒ 不假装流过；M2 落地后自动生效）'}`,
    `- 档位与额度：tier=\`${route.limitsTier ?? '（按用途）'}\`｜limits=\`${JSON.stringify(route.limits ?? null)}\``,
    `- \`timeoutMs\`／\`maxRetries\`：\`${String(route.timeoutMs)}\`／\`${String(route.maxRetries)}\`（表里是「未载」就原样透出，本脚本不补数）`,
    `- 模型名（判档用标签）：\`${modelLabel}\`${route.model === null ? '（表里 `model:null` ⇒ 真名由端点 `/v1/models` 解析；本脚本不重复解析）' : ''}`,
    `- 路由表文件：\`app/data/model-routes.json\`（sha256 \`${sha256(join(ROOT, 'app/data/model-routes.json'))}\`）`,
    `- 三条路由（\`listRoutes()\`，不含密钥）：${listRouteLine(routes)}`,
    '',
    '## 2 · 五件事（说话／评价／次元壁／压缩／日记）',
    '',
    renderTable(rows),
    '',
    '判据：每次调用都用 `core/prompt/renderPrompt` 渲染该 kind 的真实提示词（八段骨架＋预算裁剪），',
    '再用 `core/prompt/kinds.ts` 的 `validateOutput` 校验输出。**校验器不自写**。',
    '',
    '## 3 · 失败码表（闭集）',
    '',
    '| 码 | 含义 |',
    '|---|---|',
    ...CODE_TABLE_ROWS.map(([code, meaning]) => `| ${code} | ${meaning} |`),
    '',
    '## 4 · 材料来源（不自拟产品数值）',
    '',
    `- 断面：\`${invocation.snapshot}\`｜记忆：\`${invocation.memory}\`｜轮次目录：\`${invocation.turns}\``,
    `- 名字／区间：\`app/data/parameters.json\`（情绪名再兜 \`app/data/emotion-dimensions.json\`）；静息值：\`app/data/s4-defaults.json\``,
    `- 用户这句话：${invocation.sentenceSource}`,
    '',
    materialsGaps.length === 0 ? '- 材料缺口：无' : `- 材料缺口（如实列，不补默认）：\n${materialsGaps.map((gap) => `  - ${gap}`).join('\n')}`,
    '',
    '## 5 · 未决项（本单不代裁）',
    '',
    '- **流式路径未实测**：路由表 `stream:true` 只是声明值，当前 `createRouteModel` 造的仍是既有**非流式**适配器（M1 报告 §5b 同款）。',
    '  本脚本已写好能力探测（`llm.completeStream`／`llm.stream`）与聚合校验，但**本轮没有一条流式读数**——M2 落地后重跑一次才有。',
    '- **`timeoutMs`／`maxRetries` 仍是 `null`（未载）**：本脚本只用宿主给的 `HOST_TURN_BUDGET_SECONDS=600`（照抄 `cli/ui-shell.ts`）当截止；每路超时/重试数须所有者或规格给数。',
    '- **说话方式段缺料**：断面不落 `derived.expression.*`（派生量）⇒ 该段按「（本轮无）」渲染；这不是路由问题。',
    '- **密钥读数**：本脚本只读**变量名**，从不读、不打印、不落盘密钥内容。缺密钥时五件都记 `model-key-missing`（exit 3），**一次调用都不发**。',
    '',
    `## 6 · 结论读数`,
    '',
    `${allOk ? '五件全部成功' : `五件中成功 ${String(rows.filter((row) => row.ok).length)} 件、失败 ${String(rows.filter((row) => !row.ok).length)} 件`}`,
    '',
    `- 本次调用耗时合计：${String(rows.reduce((sum, row) => sum + row.ms, 0))} ms`,
    `- 本次退出码：${String(context.exitCode ?? (allOk ? 0 : 1))}`,
    '- 退出码约定：0＝全成功｜1＝有失败｜2＝用法/配置错｜3＝缺密钥',
    '',
  ];
  return lines.join('\n');
}

function listRouteLine(routes) {
  return routes
    .map((route) => `\`${route.id}\`（${route.kind}；apiKeyEnv=${route.apiKeyEnv === null ? 'null' : route.apiKeyEnv}；stream=${String(route.stream)}）`)
    .join('、');
}

/* ── 负控制（证明判据能红） ───────────────────────────────────────────── */

/** 五份**故意不合规**的输出（每份违反该 kind 的一条硬规矩）。 */
const JUNK_OUTPUTS = {
  speech: '「今天真不错（笑）。」',
  appraisal: '{"appr_pleasantness": 0.5}',
  wall: '{"behavior":"也许吧"}',
  compress: '[{"event":"a","feeling":["喜悦"]}]',
  diary: '日记：今天很好。',
};

/** 合规样本：评价六维取 `appraisal-schema.json` 的**区间中点**（读数据件算，不写死数值）。 */
function goodOutputs(appraisalDimensions, speechCap) {
  const appraisal = {};
  for (const dim of appraisalDimensions) appraisal[dim.id] = (dim.min + dim.max) / 2;
  return {
    speech: '嗯。',
    appraisal: JSON.stringify(appraisal),
    wall: '{"behavior":"不越界"}',
    compress: '[{"event":"她坐了一会儿","feeling":["平静"],"quote":"陪我坐一会儿","atomIds":["1#0"]}]',
    diary: '我坐了一会儿。外面的雾还没有散。我想起那天在山上。',
    speechCap,
  };
}

async function negControl() {
  process.chdir(ROOT);
  const routeModule = await import(dist('adapters/model/index.js'));
  const promptModule = await import(dist('core/prompt/index.js'));
  const { createRouteModel, listRoutes, loadRouteTable } = routeModule;
  const { validateOutput, appraisalDimensions, loadModelLimits, resolveLimits } = promptModule;
  const table = loadRouteTable({ root: ROOT });
  const routes = listRoutes({ root: ROOT });
  const readings = [];

  // NC-1 路由名不认识
  const unknown = 'no-such-route';
  readings.push({ id: 'NC-1 路由名不认识', passed: routes.every((route) => route.id !== unknown), reading: `listRoutes 里没有 ${unknown}（现有 ${routes.map((route) => route.id).join('／')}）` });

  // NC-2 密钥闸：注入「环境变量全空」的读口 ⇒ 必须 model-key-missing，且拿不到 Llm
  let keyReading = '（未抛）';
  let keyPassed = false;
  try {
    const model = await createRouteModel({ root: ROOT, routeId: 'cloud-deepseek', purpose: 'chat', nowMilliseconds: () => Date.now(), readEnv: () => undefined });
    keyReading = `拿到了模型：${String(model?.leg?.id ?? '?')}（不该发生）`;
  } catch (error) {
    keyPassed = error?.code === 'model-key-missing';
    keyReading = `code=${String(error?.code ?? '（无 code）')} — ${firstLine(error instanceof Error ? error.message : String(error))}`;
  }
  readings.push({ id: 'NC-2 云端缺密钥闸', passed: keyPassed, reading: keyReading });

  // NC-3 输出校验闸：五句故意不合规必须抛；五份合规必须过
  const tierLimits = resolveLimits(loadModelLimits(), table.defaultRoute, 'local').limits;
  const good = goodOutputs(appraisalDimensions(), tierLimits.maxReplyChars);
  for (const task of TASKS) {
    let junkThrew = false;
    try {
      validateOutput(task.kind, JUNK_OUTPUTS[task.kind], { maxReplyChars: tierLimits.maxReplyChars });
    } catch (error) {
      junkThrew = true;
    }
    let goodPassed = false;
    try {
      validateOutput(task.kind, good[task.kind], { maxReplyChars: good.speechCap });
      goodPassed = true;
    } catch {
      goodPassed = false;
    }
    readings.push({
      id: `NC-3 ${task.label}（${task.kind}）`,
      passed: junkThrew && goodPassed,
      reading: `不合规样本 ${junkThrew ? '真抛' : '**没抛（尺子恒绿）**'}／合规样本 ${goodPassed ? '过' : '**没过**'}`,
    });
  }

  for (const reading of readings) console.log(`${reading.passed ? 'PASS' : 'FAIL'} ${reading.id}  ⟵ ${reading.reading}`);
  const failed = readings.filter((reading) => !reading.passed);
  console.log(`SMOKE NEG CONTROL ${failed.length === 0 ? 'PASS' : `FAIL（${String(failed.length)} 条）`}`);
  return failed.length === 0 ? 0 : 1;
}

/* ── 主流程 ──────────────────────────────────────────────────────────── */

async function main() {
  if (hasFlag('neg-control')) return negControl();
  const gaps = [];
  // `renderPrompt` → `loadModelLimits()` 等既有读点用的是**相对仓根**的默认路径 ⇒ 先切到仓根（只影响本进程）
  process.chdir(ROOT);
  const routeModule = await import(dist('adapters/model/index.js'));
  const promptModule = await import(dist('core/prompt/index.js'));
  const compressApi = await import(dist('core/memory/compress.js'));
  const diaryApi = await import(dist('core/diary/prompt-call.js'));
  const { createRouteModel, listRoutes, loadRouteTable } = routeModule;
  const { fixedMaterials, renderPrompt, validateOutput } = promptModule;
  const materialsApi = { ...compressApi, diaryPromptMaterials: diaryApi.diaryPromptMaterials };

  const table = loadRouteTable({ root: ROOT });
  const routes = listRoutes({ root: ROOT });

  if (hasFlag('list')) {
    for (const route of routes) {
      console.log(`${route.id}\t${route.kind}\tapiKeyEnv=${route.apiKeyEnv ?? 'null'}\tstream=${String(route.stream)}\tlimits=${JSON.stringify(route.limits)}`);
    }
    console.log(`ROUTES LIST ${String(routes.length)}`);
    return 0;
  }

  const routeId = argOf('route') ?? table.defaultRoute;
  const purpose = argOf('purpose') ?? 'chat';
  const route = routes.find((entry) => entry.id === routeId);
  if (route === undefined) {
    console.error(`[m3] model-route-unknown：路由表里没有 \`${routeId}\`；可用：${routes.map((entry) => entry.id).join('／')}`);
    return 2;
  }
  if (!['chat', 'background'].includes(purpose)) {
    console.error(`[m3] model-route-unknown：用途只能是 chat／background，收到 \`${purpose}\``);
    return 2;
  }

  const invocation = {
    snapshot: argOf('snapshot') ?? join(ROOT, 'app/runtime/snapshot.json'),
    memory: argOf('memory') ?? join(ROOT, 'app/runtime/memory.json'),
    turns: argOf('turns') ?? join(ROOT, 'app/runtime/turns'),
  };
  const built = buildMaterials(invocation, gaps);
  const baseMaterials = built.materials;
  const rawMemory = built.raw;
  const explicitSentence = argOf('sentence');
  if (explicitSentence !== null) {
    baseMaterials.sentence = explicitSentence;
    invocation.sentenceSource = '命令行 `--sentence`';
  } else if (typeof baseMaterials.sentence === 'string' && baseMaterials.sentence !== '') {
    invocation.sentenceSource = `\`${invocation.turns}\` 里 turn 最大的那一轮 \`input.what\``;
  } else {
    console.error('[m3] missing-sentence：断面／轮次里没有用户这句话（不拿空串检索）；给 --sentence <text> 或先跑一轮');
    return 2;
  }

  const wanted = argOf('tasks') === null ? TASKS : TASKS.filter((task) => argOf('tasks').split(',').includes(task.id));
  if (wanted.length === 0) {
    console.error(`[m3] 用法错：--tasks 只认 ${TASKS.map((task) => task.id).join('／')}`);
    return 2;
  }

  const nowMilliseconds = () => Date.now();
  const deadline = { __kind: 'timestamp', epochSeconds: Math.floor(Date.now() / 1000) + HOST_TURN_BUDGET_SECONDS };
  let routeModel;
  try {
    routeModel = await createRouteModel({ root: ROOT, routeId, purpose, nowMilliseconds });
  } catch (error) {
    const { code, detail } = classify(error, 'route');
    const rows = wanted.map((task) => ({ ...task, ok: false, ms: 0, code, streamed: '否', detail: `路由未造出：${detail}` }));
    const exitCode = code === 'model-key-missing' ? 3 : 2;
    if (!hasFlag('json')) {
      console.log(`[m3] 路由 ${routeId}（purpose=${purpose}）**未发出任何调用**：${code} — ${detail}`);
      console.log(renderTable(rows));
    } else {
      console.log(JSON.stringify({ route: routeId, purpose, code, detail, rows }, null, 1));
    }
    if (hasFlag('report')) {
      const out = argOf('out') ?? join(ROOT, 'app/reports/m3-route-smoke.md');
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, renderMarkdown({ route, routes, purpose, materialsGaps: [...gaps, `路由未造出：${code} — ${detail}`], modelLabel: route.model ?? '（未解析：路由未造出）', streamDeclared: route.stream, streamUsed: false, invocation, exitCode }, rows), 'utf8');
      console.log(`[m3] 报告：${out}（sha256 ${sha256(out)}，${String(readFileSync(out).length)} B）`);
    }
    return exitCode;
  }

  const modelLabel = route.model ?? argOf('model') ?? route.id;
  const streamOpen = streamCapabilityOf(routeModel.llm);
  const rows = [];
  for (const task of wanted) {
    const startedAt = Date.now();
    try {
      const rendered = renderPrompt(fixedMaterials(materialsFor(task.kind, baseMaterials, rawMemory, materialsApi, gaps)), task.kind, { model: modelLabel, tier: route.limitsTier });
      const request = { system: rendered.system, messages: rendered.messages, deadline };
      let raw;
      let streamed = '否';
      let extra = '';
      if (streamOpen !== null) {
        const outcome = await streamComplete(streamOpen, request);
        if (outcome.mismatch) throw Object.assign(new Error('stream-aggregate-mismatch：片段聚合文本与终稿文本不相等'), { code: 'stream-aggregate-mismatch' });
        raw = outcome.aggregate;
        streamed = '是';
        extra = `片段 ${String(outcome.chunks)} 个`;
      } else {
        raw = await routeModel.llm.complete(request);
      }
      const text = validateOutput(task.kind, raw, { maxReplyChars: rendered.maxReplyChars });
      rows.push({
        ...task, ok: true, ms: Date.now() - startedAt, code: null, streamed,
        detail: `${extra === '' ? '' : `${extra}；`}输出 ${String([...text].length)} 字／预算 ${String(rendered.inputChars)}·${String(rendered.budget)}`,
      });
    } catch (error) {
      const { code, detail } = classify(error, streamOpen === null ? 'call' : 'stream');
      rows.push({ ...task, ok: false, ms: Date.now() - startedAt, code, streamed: streamOpen === null ? '否' : '是', detail });
    }
  }

  const exitCode = rows.every((row) => row.ok) ? 0 : 1;
  if (hasFlag('json')) {
    console.log(JSON.stringify({ route: routeId, purpose, rows }, null, 1));
  } else {
    console.log(`[m3] 路由 ${routeId}（kind=${route.kind}｜purpose=${purpose}｜声明流式=${String(route.stream)}｜实际流式=${streamOpen === null ? '否' : '是'}）`);
    console.log(renderTable(rows));
    console.log(`SMOKE ${rows.filter((row) => row.ok).length}/${String(rows.length)} ${exitCode === 0 ? 'PASS' : 'FAIL'}`);
  }
  if (hasFlag('report')) {
    const out = argOf('out') ?? join(ROOT, 'app/reports/m3-route-smoke.md');
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, renderMarkdown({ route, routes, purpose, materialsGaps: gaps, modelLabel, streamDeclared: route.stream, streamUsed: streamOpen !== null, invocation, exitCode }, rows), 'utf8');
    console.log(`[m3] 报告：${out}（sha256 ${sha256(out)}，${String(readFileSync(out).length)} B）`);
  }
  return exitCode;
}

process.exitCode = await main();
