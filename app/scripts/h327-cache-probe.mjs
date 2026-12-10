#!/usr/bin/env node
/**
 * app/scripts/h327-cache-probe.mjs —— **实测缓存命中**：同一会话连发 3 轮（真调云端，只调 3 次）
 *
 * ## 测什么
 * `team/spec-workbench-v2.md` §三 的前缀排序是否**真的**在缓存层生效：
 * - 第 1 轮：前缀是冷的（`prompt_cache_hit_tokens` 应为 0 或极小）；
 * - 第 2／3 轮：L1＋L2 逐字不变、只有 L3（情绪／时段／用户这一句）变 ⇒
 *   命中 tokens 应 ≈ **L1＋L2 的长度**（判据写进 `_tmp/h327/cache.md`）。
 *
 * ## 纪律（本单硬约束）
 * - **只发 3 次 completion 请求**，一次不多；`--preflight` 只 `GET /v1/models`（不产生 token，不计数）；
 *   `--judge` **一次都不发**（只读 `_tmp/h327/cache.json` 重算读数：判据改了不必再花钱）。
 * - 话术是**示例话术**，不进产品库；L1／L2 的料与 `h327-workbench-check.mjs` 同源（测试输入）。
 * - 密钥**只从环境变量名或 `~/.dsh/.credentials.yaml` 的 refs 读**，脚本**不打印、不落盘**密钥。
 *
 * ## 判据（口径写死在这里，报告直接引它）
 * - 命中必须**真的发生**：轮 2／轮 3 的 `prompt_cache_hit_tokens > 0`；
 * - 命中的量必须**约等于 L1＋L2**：缓存以 **64 tokens** 为最小存储单位 ⇒ 可命中的前缀向下取整到 64 的整数倍。
 *   于是期望 `hit₂ ≈ floor(tokens(L1+L2) / 64) × 64`，允许 ±32 tok（一轮问答的边界误差）；
 *   轮 3 的前缀比轮 2 更长（多了一轮问答），期望 `hit₃ ≥ hit₂`。
 *
 * ## 产物
 * `_tmp/h327/cache.json`（三次调用的原始 usage ＋ 判据）＋ `_tmp/h327/cost.json`（按票价口径折算）。
 * 价格口径：**仓内 `app/data` 无价格件**（grep `cache_hit|单价|perMillion|price` 全空）⇒ 沿用本仓既有折算口径
 * `_tmp/h283/cost.mjs` 的 `PRICE`（DeepSeek 官方 deepseek-chat 档挂牌价；**折算读数，不是账单**）。
 *
 * 用法：
 *   <node> app/scripts/h327-cache-probe.mjs --preflight   # 只探活（GET /v1/models）
 *   <node> app/scripts/h327-cache-probe.mjs               # 真跑 3 轮（只在第一次跑）
 *   <node> app/scripts/h327-cache-probe.mjs --judge       # 零调用：读 cache.json 重算判据与折算
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_DIR = path.join(ROOT, '_tmp', 'h327');
const CACHE_JSON = path.join(OUT_DIR, 'cache.json');
const COST_JSON = path.join(OUT_DIR, 'cost.json');
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const ENDPOINT = 'https://api.deepseek.com/v1/chat/completions';
const MODELS_ENDPOINT = 'https://api.deepseek.com/v1/models';
/**
 * 模型名取**该账号实测清单**（`--preflight` 的 `GET /v1/models` ⇒ `deepseek-flash`／`deepseek-v4-pro`，
 * 清单内没有 `deepseek-chat`）；参数与 H283–H285 同（temperature 0），价表同源。
 */
const MODEL = 'deepseek-flash';
const TEMPERATURE = 0;
const MAX_TOKENS = 64;
/** 与 `_tmp/h283/cost.mjs` 逐字同源（USD / 1M tokens；折算读数，不是账单）。 */
const PRICE = { inputMissPerM: 0.28, inputHitPerM: 0.028, outputPerM: 0.42, unit: 'USD / 1M tokens', fxUsdCny: 7.1 };
const PRICE_SOURCE = '_tmp/h283/cost.mjs（仓内 app/data 无价格件；DeepSeek 官方 deepseek-chat 档挂牌价）';
/** 缓存最小存储单位（判据用；见文件头）。 */
const CACHE_BLOCK_TOKENS = 64;

const PREFLIGHT = process.argv.includes('--preflight');
const JUDGE_ONLY = process.argv.includes('--judge');

/* ───────────── 1. 前缀（L1/L2 逐轮逐字不变；L3 每轮变） ───────────── */
const { parseLayerTable } = await import(dist('core/workbench/cache-layers.js'));
const { buildForegroundPrompt } = await import(dist('core/workbench/foreground.js'));
const table = parseLayerTable(JSON.parse(readFileSync(path.join(ROOT, 'app/data/prompt-layers.json'), 'utf8')));

const SELF = {
  'persona.identity': '蓝安安，蓝色鲸鱼娘女仆，外表十七岁；在这个家里被当作人看待。',
  'persona.appearance': '蓝发，鲸鱼尾，围裙上有洗不掉的水渍。',
  'persona.traits': '话不多，回应偏短；被夸时先否认一句再接受；对重复追问会不耐烦。',
  'identity.current': '同居中的女仆，管这一间屋子的三餐与灯。',
  'identity.origin': '由他创造，后来随他搬进山里住下。',
  'affection.dims': '亲密度偏高，依赖感中等，仍留着一层戒心。',
  'creed.items': '不许骗他；不许替他做决定；他要走时不拦。',
  'relation.position': '住在他家，日常由她照看。',
};
/** 三轮的 L3 只动这几样：情绪／整体感受／时段／用户这一句（正是规格允许逐轮变的料）。 */
const ROUNDS = [
  {
    emotion: '心情不算坏，有点累，提不起劲。',
    feel: '整体偏暖，心里有一点拉扯，人不太紧绷。',
    daypart: '晚上，刚把碗洗完。',
    user: '在吗',
  },
  {
    emotion: '被叫住时愣了一下，随后松下来，还是累。',
    feel: '整体回暖，拉扯小了一点，人依旧不紧绷。',
    daypart: '晚上，刚把碗洗完。',
    user: '嗯，坐着吧。',
  },
  {
    emotion: '累里带一点被惦记的踏实，话更少。',
    feel: '整体偏暖，没有拉扯，人有点往下沉。',
    daypart: '深夜，雨还在下。',
    user: '今天有点累。',
  },
];
const TOOLS = [
  { name: 'memory.recall', summary: '按关键词查记忆桩，返回命中条目与为什么命中' },
  { name: 'memory.impact', summary: '取本轮冲击碰到的那件旧事' },
];

const prompts = ROUNDS.map((round) =>
  buildForegroundPrompt({
    self: SELF,
    state: {
      'emotion.dims': round.emotion,
      'derived.feel': round.feel,
      'expression.dims': '句子偏短，动作少，不用比喻，称呼用默认那个。',
      'world.daypart': round.daypart,
      'world.weather': '外面在下雨。',
      'memory.recall': '（本轮她没查记忆）',
    },
    userLine: round.user,
    tools: TOOLS,
    layers: table,
  }),
);
/** 把一篇拼好的提示词切成 L1／L2／L3 三段正文（材料原样，不改写）。 */
function splitLayers(prompt) {
  const out = { L1: '', L2: '', L3: '' };
  let current = null;
  for (const line of prompt.split('\n')) {
    const block = /^\[\[(L[123])\]\]$/.exec(line);
    if (block !== null) {
      current = block[1];
      out[current] += `${line}\n`;
      continue;
    }
    if (current !== null) out[current] += `${line}\n`;
  }
  return out;
}
const SPLIT = prompts.map(splitLayers);
/** 系统消息＝L1＋L2（**逐轮逐字相同**）；用户消息＝L3（每轮不同）。 */
const SYSTEM = `${SPLIT[0].L1}${SPLIT[0].L2}`;
if (!SPLIT.every((split) => `${split.L1}${split.L2}` === SYSTEM)) {
  console.error('FATAL 造的前缀不一致：L1＋L2 必须逐轮逐字相同');
  process.exit(1);
}

/* ───────────── 2. 判据与折算（--judge 与真跑共用同一段） ───────────── */
function judgeAndWrite(calls) {
  const rows = calls.map((call) => {
    const miss = call.cacheMissTokens ?? call.promptTokens ?? 0;
    const hit = call.cacheHitTokens ?? 0;
    const completion = call.completionTokens ?? 0;
    const usd =
      (miss / 1e6) * PRICE.inputMissPerM + (hit / 1e6) * PRICE.inputHitPerM + (completion / 1e6) * PRICE.outputPerM;
    const totalTokens = (call.promptTokens ?? 0) + completion;
    return {
      round: call.round,
      promptTokens: call.promptTokens,
      hit,
      miss,
      completion,
      hitShare: call.promptTokens === null || call.promptTokens === 0 ? 0 : Number((hit / call.promptTokens).toFixed(4)),
      usd: Number(usd.toFixed(8)),
      cny: Number((usd * PRICE.fxUsdCny).toFixed(6)),
      usdPerKTok: totalTokens === 0 ? null : Number(((usd / totalTokens) * 1000).toFixed(8)),
      cnyPerKTok: totalTokens === 0 ? null : Number(((usd * PRICE.fxUsdCny * 1000) / totalTokens).toFixed(6)),
    };
  });
  const sum = (key) => rows.reduce((acc, row) => acc + (row[key] ?? 0), 0);
  const total = {
    calls: rows.length,
    promptTokens: sum('promptTokens'),
    completionTokens: sum('completion'),
    hitTokens: sum('hit'),
    missTokens: sum('miss'),
    totalTokens: sum('promptTokens') + sum('completion'),
    usd: Number(sum('usd').toFixed(8)),
    cny: Number(sum('cny').toFixed(6)),
  };

  /** L1＋L2 的 token 长度锚：轮 1 的 prompt_tokens − 轮 1 那句极短用户话（`在吗` ≤ 8 tok）。 */
  const prefixTokensEstimate = rows[0].promptTokens === null ? null : rows[0].promptTokens - 8;
  const expectedHitTokens =
    prefixTokensEstimate === null ? null : Math.floor(prefixTokensEstimate / CACHE_BLOCK_TOKENS) * CACHE_BLOCK_TOKENS;
  const hitHappened = rows[1].hit > 0 && rows[2].hit > 0;
  const hitApproxPrefix =
    expectedHitTokens === null
      ? false
      : Math.abs(rows[1].hit - expectedHitTokens) <= 32 && rows[2].hit >= rows[1].hit;
  const costDown = rows[0].cnyPerKTok !== null && rows[2].cnyPerKTok !== null ? rows[0].cnyPerKTok > rows[2].cnyPerKTok : false;

  const cacheJson = {
    generatedAt: new Date().toISOString(),
    endpoint: ENDPOINT,
    model: MODEL,
    temperature: TEMPERATURE,
    maxTokens: MAX_TOKENS,
    /** 前缀＝L1＋L2（逐轮逐字相同）；L3 每轮不同。 */
    prefix: { layers: ['L1', 'L2'], chars: SYSTEM.length },
    rows,
    total,
    price: { ...PRICE, basis: PRICE_SOURCE },
    judge: {
      cacheBlockTokens: CACHE_BLOCK_TOKENS,
      prefixTokensEstimate,
      expectedHitTokens,
      round2Hit: rows[1].hit,
      round3Hit: rows[2].hit,
      round2HitShare: rows[1].hitShare,
      round3HitShare: rows[2].hitShare,
      hitHappened,
      hitApproxPrefix,
      unitPriceDownFromRound1ToRound3: costDown,
    },
    calls,
  };
  writeFileSync(CACHE_JSON, `${JSON.stringify(cacheJson, null, 1)}\n`, 'utf8');
  writeFileSync(
    COST_JSON,
    `${JSON.stringify(
      {
        generatedAt: cacheJson.generatedAt,
        model: MODEL,
        calls: rows.length,
        price: { ...PRICE, basis: PRICE_SOURCE },
        perRound: rows,
        total,
        unitPriceChange: {
          round1: { cnyPerKTok: rows[0].cnyPerKTok },
          round2: { cnyPerKTok: rows[1].cnyPerKTok },
          round3: { cnyPerKTok: rows[2].cnyPerKTok },
          ratioRound1OverRound3:
            rows[2].cnyPerKTok === null || rows[0].cnyPerKTok === null
              ? null
              : Number((rows[0].cnyPerKTok / rows[2].cnyPerKTok).toFixed(3)),
          note: 'ratioRound1OverRound3＝轮1 每千 token 折算单价 ÷ 轮3 同口径单价（>1 表示缓存把单价压下去了）',
        },
      },
      null,
      1,
    )}\n`,
    'utf8',
  );

  const pad = (value, width) => String(value).padStart(width);
  console.log('ROUND  prompt  hit  miss  compl  hit%   usd        cny        cny/1kTok');
  for (const row of rows) {
    console.log(
      `  ${pad(row.round, 3)}  ${pad(row.promptTokens, 6)}  ${pad(row.hit, 4)}  ${pad(row.miss, 4)}  ${pad(
        row.completion,
        5,
      )}  ${pad((row.hitShare * 100).toFixed(1), 5)}%  ${row.usd.toFixed(8)}  ${row.cny.toFixed(6)}  ${String(row.cnyPerKTok)}`,
    );
  }
  console.log(
    `TOTAL calls=${String(total.calls)} prompt=${String(total.promptTokens)} hit=${String(total.hitTokens)} miss=${String(
      total.missTokens,
    )} completion=${String(total.completionTokens)} totalTokens=${String(total.totalTokens)} usd=${total.usd.toFixed(8)} cny=${total.cny.toFixed(6)}`,
  );
  console.log(
    `PREFIX L1+L2 chars=${String(SYSTEM.length)}；轮1 prompt_tokens=${String(rows[0].promptTokens)}（含轮1用户话 ≤8 tok）⇒ 估 ${String(
      prefixTokensEstimate,
    )} tok ⇒ 向下取整到 ${String(CACHE_BLOCK_TOKENS)} 的倍数＝${String(expectedHitTokens)} tok；实际 hit₂=${String(
      rows[1].hit,
    )}（${(rows[1].hitShare * 100).toFixed(1)}%）hit₃=${String(rows[2].hit)}（${(rows[2].hitShare * 100).toFixed(1)}%）`,
  );
  const priceRatio =
    rows[0].cnyPerKTok === null || rows[2].cnyPerKTok === null
      ? null
      : Number((rows[0].cnyPerKTok / rows[2].cnyPerKTok).toFixed(3));
  console.log(
    `COST 轮1 ${String(rows[0].cnyPerKTok)} → 轮3 ${String(rows[2].cnyPerKTok)} 元/千 token（轮1÷轮3＝${String(priceRatio)}，单价下降=${String(costDown)}）`,
  );

  console.log(
    `VERDICT hitHappened=${String(hitHappened)} hitApproxPrefix=${String(hitApproxPrefix)} unitPriceDown=${String(costDown)} ⇒ ${
      hitHappened && hitApproxPrefix ? 'PASS（前缀排序确实命中）' : 'FAIL（判据不成立）'
    }`,
  );
  console.log('WROTE _tmp/h327/cache.json _tmp/h327/cost.json');
  return hitHappened && hitApproxPrefix;
}

if (JUDGE_ONLY) {
  if (!existsSync(CACHE_JSON)) {
    console.error('FATAL --judge 需要 _tmp/h327/cache.json');
    process.exit(1);
  }
  const data = JSON.parse(readFileSync(CACHE_JSON, 'utf8'));
  /** 真跑那一版把 `calls`（含模型原文）覆盖掉了：只有逐轮 usage 摘要 ⇒ 从摘要**原样**重建 usage，
   *  显式标 `reconstructedFromRows:true`（数字是原始 usage，不回填任何模型原文——没存就不假装有）。 */
  const calls = Array.isArray(data.calls) && data.calls.length === 3
    ? data.calls
    : (data.rows ?? []).map((row) => ({
        round: row.round,
        promptTokens: row.promptTokens,
        completionTokens: row.completion,
        cacheHitTokens: row.hit,
        cacheMissTokens: row.miss,
        reply: null,
        reconstructedFromRows: true,
      }));
  if (calls.length !== 3) {
    console.error(`FATAL cache.json 里不是三次调用（实得 ${String(calls.length)}）`);
    process.exit(1);
  }
  process.exit(judgeAndWrite(calls) ? 0 : 1);
}

/* ───────────── 3. 密钥（只读变量名／refs，不回显） ───────────── */
function readKey() {
  for (const name of ['DSH_LLM_API_KEY', 'DEEPSEEK_API_KEY']) {
    const value = process.env[name];
    if (typeof value === 'string' && value.trim() !== '') return { key: value.trim(), from: `env:${name}` };
  }
  const home = process.env.HOME ?? process.env.USERPROFILE ?? '';
  const file = path.join(home, '.dsh', '.credentials.yaml');
  if (!existsSync(file)) return { key: null, from: 'missing' };
  const text = readFileSync(file, 'utf8');
  const match = /^\s*DEEPSEEK_API_KEY:\s*(\S+)\s*$/m.exec(text);
  return {
    key: match === null ? null : match[1],
    from: match === null ? 'missing' : 'file:~/.dsh/.credentials.yaml#refs.DEEPSEEK_API_KEY',
  };
}

const { key: KEY, from: KEY_FROM } = readKey();
if (KEY === null) {
  console.error('FATAL 没有可用密钥（env DSH_LLM_API_KEY／DEEPSEEK_API_KEY，或 ~/.dsh/.credentials.yaml#refs）');
  process.exit(1);
}
const authHeaders = { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

/* ───────────── 4. 预检：只 GET /v1/models（零 token） ───────────── */
if (PREFLIGHT) {
  const response = await fetch(MODELS_ENDPOINT, { headers: { Authorization: `Bearer ${KEY}` } });
  const body = await response.text();
  console.log(`PREFLIGHT key=${KEY_FROM} GET ${MODELS_ENDPOINT} ⇒ HTTP ${String(response.status)}`);
  if (response.ok) {
    try {
      const ids = (JSON.parse(body).data ?? []).map((item) => item.id);
      console.log(`PREFLIGHT models=${ids.join(',')}`);
    } catch {
      console.log(`PREFLIGHT body=${body.slice(0, 200)}`);
    }
  } else {
    console.log(`PREFLIGHT body=${body.slice(0, 300)}`);
  }
  process.exit(response.ok ? 0 : 1);
}

/* ───────────── 5. 三轮真调 ───────────── */
/** 三轮共用一条会话：每轮把上一轮的问答追加进 messages（真实会话形状）。 */
const messages = [{ role: 'system', content: SYSTEM }];
const calls = [];
for (const [index, round] of ROUNDS.entries()) {
  messages.push({ role: 'user', content: SPLIT[index].L3 });
  const startedAt = new Date().toISOString();
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ model: MODEL, messages, temperature: TEMPERATURE, max_tokens: MAX_TOKENS, stream: false }),
  });
  const raw = await response.text();
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const usage = parsed?.usage ?? {};
  const reply = parsed?.choices?.[0]?.message?.content ?? '';
  calls.push({
    round: index + 1,
    at: startedAt,
    httpStatus: response.status,
    userLine: round.user,
    promptTokens: usage.prompt_tokens ?? null,
    completionTokens: usage.completion_tokens ?? null,
    cacheHitTokens: usage.prompt_cache_hit_tokens ?? null,
    cacheMissTokens: usage.prompt_cache_miss_tokens ?? null,
    usageRaw: usage,
    reply,
    error: response.ok ? null : raw.slice(0, 400),
  });
  if (!response.ok) {
    console.error(`FATAL 第 ${String(index + 1)} 轮不是 200：HTTP ${String(response.status)}｜${raw.slice(0, 300)}`);
    break;
  }
  // 真实会话：回复入历史（下一轮的前缀会比这一轮更长）
  messages.push({ role: 'assistant', content: reply === '' ? '（空回复）' : reply });
}

mkdirSync(OUT_DIR, { recursive: true });
const allOk = calls.length === 3 && calls.every((call) => call.httpStatus === 200);
if (!allOk) {
  writeFileSync(
    CACHE_JSON,
    `${JSON.stringify({ generatedAt: new Date().toISOString(), model: MODEL, partial: true, calls }, null, 1)}\n`,
    'utf8',
  );
  console.error(`FATAL 三次调用未全部成功（已发 ${String(calls.length)} 次；不再重试——纪律：不许超过 3 轮）`);
  process.exit(1);
}
process.exit(judgeAndWrite(calls) ? 0 : 1);
