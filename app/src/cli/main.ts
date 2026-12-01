/**
 * cli/main.ts —— **极简 CLI 宿主**(适配层)
 *
 * 出处:`team/spec-stage1.md` §1(宿主形态:**纯 CLI**;凭证来源:**环境变量**;
 * 核心语言:TypeScript)、§3(最小新增②:极简 CLI 宿主,适配层)。
 *
 * ★ **单进程、零 spawn、零真实定时器**(R-005 / R4):本文件只用 `node:process`
 *   的两个内置对象与 `node:fs`,不起任何子进程,也不读真实时间。
 *
 * ★ **`F`：接统一模型路**（`adapters/model-route.ts`）：`--model local|cloud`（**缺省＝local**），
 *   启动**探活**（本地 `/health`、云端 `/v1/models`）；不可达／缺端点／缺凭证 ⇒ 报错写清缺什么，**绝不退回 stub**。
 *   ★ **`F1` 订正**：原「`--model stub` 仍可用（测试用）」**已取消** —— 桩不得进产品路径；给 `--model stub` ⇒
 *   `resolveModelKind` 直接报错（退出 3）。桩只许出现在负控制脚本 `app/scripts/f1-stub-negcontrol.mjs`。
 *   端点／模型名／凭证变量名由宿主给（`--endpoint`／`--model-name`／环境变量），本文件不发明端点。
 *
 * 用法见 USAGE。退出码:0 成功 · 2 用法错 · 3 模型路不可用(取值未知／探活失败) · 4 输入/组装错 · 1 其它。
 *
 * ## `p2`／`C1`（R-031：改前 → 改后；**产品入口接 main；`C1` 起与 HTTP 入口共用同一套装配**）
 * - **改前**：一句话进来后，**入口里直连** `runSnapshotTurn`＋`composeReplyFromReadings`（信号队列一件没用）。
 * - **`p2` 改后**：入口把这句话翻成 `user.said` **入队** ⇒ `core/main.ts` 的 `pump()` 抽干 ⇒ 登记在 main 上的模块
 *   `turn` 处理并交 patch（落 `app/runtime/cache/turn.json`）⇒ 入口从片区读回本轮产物，**断面仍由入口写盘**。
 *   三行信号日志（入队／逐条处理／泵完）打在标准输出，`trigger` 里带外部事件原名 `user.said`。
 * - **`C1` 改后**：装配从裸 `createMain`＋手写模块，换成 `adapters/ui-api-wired.ts:createSignalBridge`
 *   （内部＝**`createWiredMain`**）——与 HTTP 入口（`/turn`、`/app/open` 等）**同一套装配**；世界消息的出话体
 *   也由本入口注入（`turnBody`，那句话由世界说）。**旧路（没产出就直连 pipeline）已删**：装配没产出＝退出码 4。
 * - **不改的**：打印行与退出码；`--record` 的字段（数据改从片区取回，字段名与语义一字未动）。
 */

import { argv, env, exit, stderr, stdout } from 'node:process';
import { readFileSync } from 'node:fs';

import { createFixedClock, timestampFromEpochSeconds } from '../adapters/fixed-clock.js';
import { readArchiveFile, readStateFile } from '../adapters/file-inputs.js';
import { writeRecordFile } from '../adapters/record-file.js';
// `F1`：本入口**不再引桩**（桩只许出现在负控制脚本里）。
// `F`：统一模型路（local／cloud 同一端口）＋启动探活；不可达即报，**不退 stub**。
import { createHostHttpGet, createHostHttpPost } from '../adapters/http-post.js';
import { createModelRoute, probeModelRoute, resolveModelKind } from '../adapters/model-route.js';
import type { ModelKind, ModelRouteConfig } from '../adapters/model-route.js';
import type { Llm } from '../ports/llm.js';
import type { LlmRequest } from '../types/llm.js';
import type { LlmMessage } from '../types/llm.js';
import { buildTurnFeed } from '../adapters/turn-feed.js';
// `U5`：入口接**公共编排** `runPipeline`（1→16 段）；段输入由 `--pipeline` 直通，缺项不补。
import { clearedState, deliverPending, pipelineReading, queueOpenings, readPipelineBlocks, settleAtEntry, withSettleState } from '../adapters/entry-pipeline.js';
// `w-entry`：判断出「开口」之后，逐条候选调一次推理式提示词（只有这一刻调模型）。
import { generateOpenings } from '../adapters/proactive-open.js';
// `w-entry`：结算状态随断面落盘（同一份断面、同一个写口）。
import { PROACTIVE_MEMORY_FILE } from '../adapters/proactive-refresh.js';
import { SNAPSHOT_FILE, writeSnapshot } from '../core/snapshot.js';
import type { Snapshot } from '../core/snapshot.js';
// `C1`：入口→**信号**→`createWiredMain(...).pump()`（**唯一**一条路；旧路「没产出就直连 pipeline」已删）。
import { TURN_PARTITION, MAIN_CACHE_ROOT, createSignalBridge, signalForEvent } from '../adapters/ui-api-wired.js';
// `T4`：初始化「确认」＝**三样一起写**（死档案＋初始记忆＋26 值）；CLI 只调用既有 `confirmDraft`（不新增写入口）。
import { confirmDraft, siblingPath, DEAD_ARCHIVE_NAME, MEMORY_LIBRARY_NAME } from '../adapters/draft-store.js';
// `snap-wire`（§五）：入口接**断面**——回合开始读 `app/runtime/snapshot.json` 作输入，回合结束把 `readings` 写回同一文件。
import { runSnapshotTurn } from '../adapters/snapshot-entry.js';
import { createSemanticFilterFromModel } from '../core/protection/dimension-wall.js';
// `U4-b`：出话改由**新链**（`runPipeline` 的读数 → 一次模型调用）——旧链 `runTurn` 只留作 `--legacy-turn` 对照。
import { composeReplyFromReadings } from '../core/reply.js';
import type { ReplyComposition } from '../core/reply.js';
import { runTurn } from '../core/turn.js';
import { DEFAULT_CONSTRAINT } from '../core/injection.js';
// `U2`：统一调用层的装配侧接线（模型名／毫秒源／记录写口的唯一来源；本件只把入口已有的值递进去）。
import { promptEnvOf } from '../adapters/prompt-env.js';

const USAGE = `极简 CLI 宿主(阶段 1:一句话进来 → 注入 → 一次模型调用 → 一句话出去)

用法:
  node app/dist/cli/main.js --archive <档案.json> --state <状态.json> \\
       --input "<一句话>" --now <epoch秒> --deadline <epoch秒> \\
       [--constraint "<约束>"] [--model local|cloud] [--endpoint <url>] [--model-name <名>] \\
       [--record <记录.json>] [--print-injection] [--legacy-turn]

参数:
  --archive <path>   档案(人设)文件,JSON:{"persona": "..."}
  --state <path>     状态文件,JSON:{"expression": {...}, "emotion": {...}}
                     ★ expression 进注入(有效);emotion 不进注入(无效)
  --input <text>     进来的那一句话
  --now <epoch秒>    宿主给定时钟读数(固定时钟,**不读真实时间**)
  --clock <t>        本轮的钟:epoch 秒,或相对 --now 的 +<数><d|h|m|s>(如 --clock +3d 快进三天;给了它可省 --now)
                     只解析调用方给的数,仍不读真实时钟
  --deadline <epoch秒> 宿主给定截止时刻(绝对时刻;超时秒数文档未载 ⇒ 无默认值)
  --constraint <text> 同一约束(默认:只输出台词 —— 出处 team/spec-stage1.md §2)
  --model <name>     local|cloud（**缺省＝local**）。两条都走统一模型路并在启动时探活，
                    不可达／缺端点／缺凭证 ⇒ 报错退出 3，**不退回 stub**。stub 已取消：桩只许出现在
                    负控制脚本(app/scripts/f1-stub-negcontrol.mjs)，本入口给 --model stub ⇒ 退出 3
  --endpoint <url>   端点（省缺＝环境变量 DSH_API_MODEL_URL）
  --model-name <名>  模型名（省缺＝环境变量 DSH_API_MODEL_NAME；云端凭证变量名＝DSH_API_MODEL_KEY_ENV，缺省 DSH_API_MODEL_KEY）
  --record <path>    写证据记录(A/B 可用;C 不可用 —— spec §2 判定 D)
  --print-injection  把完整注入内容打到标准输出(便于逐字 diff)
  --world-seed <s>   世界种子(初始化清单.md L78「用户填,或随机」;不给 ⇒ 世界步不跑)
                     世界两维从 --state 文件里的 world 块读回;天气权重缺省＝资产常数表
  --window-rounds <n> 窗口轮数 N(参数清单.md L167 只给 20–30 区间,值由调用方定;不给 ⇒ 窗口步不跑)
  --window-hours <n>  窗口小时上限(已载默认 24)
  --pipeline <path>  公共编排 runPipeline 的段输入(JSON 对象;键＝core/pipeline.ts 的段专用字段)。
                     只搬不算；不给的键 ⇒ 该段记 missing 并写明缺什么(不补默认值)
  --legacy-turn      出话改回**旧链** runTurn（默认＝新链 composeReplyFromReadings；只作对照基线）
  --snapshot <path>  断面文件（省缺＝app/runtime/snapshot.json；回合开始读它作输入、结束把 readings 写回它）
                     情绪静息值/区间只从断面读（classId＋preset-gen/v2 的 26 值＋3 待定；缺 classId ⇒ 报错并要求重新初始化）
  --init-confirm [<草稿.json>]  初始化「确认」：三样一起写（死档案＋初始记忆＋26 值）；省缺草稿＝断面同目录 draft.json。
                     已确认过（死档案已在盘上）再按 ⇒ 抛错（不可改）。只调用既有 confirmDraft，不新增写入口
  --help             打印本用法

退出码:0 成功 · 2 用法错 · 3 模型不支持 · 4 输入/组装错 · 1 其它错误`;

/** 带退出码的用法错误。 */
class CliError extends Error {
  readonly exitCode: number;
  constructor(exitCode: number, message: string) {
    super(message);
    this.exitCode = exitCode;
  }
}

/** `p2`：一轮**模块交回的数据**（＝缓存片区 `turn` 的条目 `data`；全部 JSON 可存）。 */
interface CliTurnBundle {
  readonly responseText: string;
  /** 读数行（`--- readings ---` 起的那几行；格式与改前逐字相同）。 */
  readonly lines: readonly string[];
  /** 本轮的**下一份断面**（已盖结算状态）。**写盘由入口做**，模块不碰盘。 */
  readonly settleSnapshot: Snapshot;
  /** `--print-injection` 要打的那份注入全文（无请求 ⇒ `null`）。 */
  readonly printInjectionText: string | null;
  /** `--record` 要的几样（数据在模块里算好，入口原样落盘）。 */
  readonly record: {
    readonly replySource: string;
    readonly nowEpochSeconds: number;
    readonly budgetSeconds: number | null;
    readonly injection: Readonly<Record<string, unknown>>;
    readonly requestSent: { readonly system: string; readonly messages: readonly LlmMessage[]; readonly deadlineEpochSeconds: number } | null;
  };
}

/** 一次 JSON 往返（缓存条目本来就是 JSON；入口从片区读回的产物由此与模块交的 patch **同一形状**）。 */
const roundTrip = (value: unknown): unknown => JSON.parse(JSON.stringify(value)) as unknown;

interface Options {
  readonly archive: string;
  readonly state: string;
  readonly input: string;
  readonly now: number;
  /** `--clock`：本轮的钟（epoch 秒，或相对 `--now` 的 `+<数><d|h|m|s>`）；给了它 `--now` 可省。 */
  readonly clock: string | undefined;
  readonly deadline: number;
  readonly constraint: string;
  readonly model: string;
  /** `--endpoint`：模型端点（省缺＝环境变量 `DSH_API_MODEL_URL`；本文件不发明端点）。 */
  readonly endpoint: string | undefined;
  /** `--model-name`：模型名（省缺＝环境变量 `DSH_API_MODEL_NAME`）。 */
  readonly modelName: string | undefined;
  readonly record: string | undefined;
  readonly printInjection: boolean;
  readonly worldSeed: string | undefined;
  readonly windowRounds: number | undefined;
  readonly windowHours: number | undefined;
  /** `--pipeline`：段输入 JSON 文件（可缺省；缺省 ⇒ 1→16 段全部如实记 missing 的原因）。 */
  readonly pipeline: string | undefined;
  /** `--legacy-turn`：出话改回旧链 `runTurn`（默认＝新链；本开关只作切换前后对照）。 */
  readonly legacyTurn: boolean;
  /** `--snapshot <path>`：断面文件（省缺＝§一 的 `app/runtime/snapshot.json`；只给调试／自跑换路径用）。 */
  readonly snapshot: string | undefined;
  readonly help: boolean;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 〔H62·两入口传参处〕读一份档案**文档原样**（JSON 解析，不做形状假设、不补字段）。
 *
 * 为什么要单独读一遍：`readArchiveFile`（`adapters/file-inputs.ts:130`）的契约只有 `{persona: string}`，
 * 那是**旧链**（`runTurn`）与自主行动（`generateOpenings`）要的形状。**新链**（`core/reply.ts:313`
 * → `derive/live-persona.ts:personaOfArchive`）要的是档案文档本身：六字段（`fields` 或扁平 6 键）
 * 或 9 区块（`blocks`）。改前这里把 `{persona}` 直接交给 `composeReplyFromReadings` ⇒ 现算人设那一步
 * 恒判「档案既没有六字段也没有区块」⇒ **CLI 入口在任何档案下都出不了话**（HTTP 入口给的是
 * `/init/archive` 的原文档，所以没暴露）。
 * 本函数只把**同一份文件**再原样读一遍交上去：不补字段、不改形状、不放宽守卫——
 * 真缺项时 `personaOfArchive` 照旧点名抛（守卫那条路一字未动）。
 */
function readArchiveDocument(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
}

/** 断面某段里**是数**的键（只用来报「递了几维」，不取值、不改值）。 */
function numbersOf(v: unknown): Record<string, number> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === 'number')) as Record<string, number>;
}

/** 极简参数解析:`--k v` 与布尔 `--k`。 */
function parseRaw(args: readonly string[]): Record<string, string | true> {
  const out: Record<string, string | true> = {};
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (!token.startsWith('--')) {
      throw new CliError(2, `无法识别的参数:${token}`);
    }
    const key = token.slice(2);
    const next = args[i + 1];
    if (next === undefined || next.startsWith('--')) {
      out[key] = true;
    } else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function needString(raw: Record<string, string | true>, key: string): string {
  const value = raw[key];
  if (typeof value !== 'string') {
    throw new CliError(2, `缺少参数 --${key}(见 --help)`);
  }
  return value;
}

function needEpochSeconds(raw: Record<string, string | true>, key: string): number {
  const text = needString(raw, key);
  const value = Number(text);
  if (!Number.isFinite(value)) {
    throw new CliError(2, `--${key} 必须是数值(epoch 秒),收到:${text}`);
  }
  return value;
}

/** 可选数值参数(`--window-rounds` 等):没给 ⇒ `undefined`;给了不是数 ⇒ 用法错。 */
function optionalNumber(raw: Record<string, string | true>, key: string): number | undefined {
  const value = raw[key];
  if (value === undefined) return undefined;
  if (value === true) throw new CliError(2, `--${key} 缺少数值(见 --help)`);
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new CliError(2, `--${key} 必须是数值,收到:${value}`);
  return parsed;
}

/** `--clock`：绝对 epoch 秒，或相对 `--now` 的 `+<数><d|h|m|s>`（只换算调用方给的数，不读真实时钟）。 */
function clockSeconds(now: number, text: string | undefined): number {
  if (text === undefined) return now;
  const relative = /^\+(\d+(?:\.\d+)?)([dhms])$/u.exec(text);
  if (relative !== null) {
    const unit = { d: 86_400, h: 3_600, m: 60, s: 1 }[relative[2] as 'd' | 'h' | 'm' | 's'];
    return now + Number(relative[1]) * unit;
  }
  const absolute = Number(text);
  if (!Number.isFinite(absolute)) throw new CliError(2, `--clock 必须是 epoch 秒或 +<数><d|h|m|s>,收到:${text}`);
  return absolute;
}

function parseOptions(args: readonly string[]): Options {
  const raw = parseRaw(args);
  if (raw['help'] === true) {
    return {
      archive: '',
      state: '',
      input: '',
      now: 0,
      clock: undefined,
      deadline: 0,
      constraint: '',
      model: 'local',
      endpoint: undefined,
      modelName: undefined,
      record: undefined,
      printInjection: false,
      worldSeed: undefined,
      windowRounds: undefined,
      windowHours: undefined,
      pipeline: undefined,
      legacyTurn: false,
      snapshot: undefined,
      help: true,
    };
  }
  // `X1` 单：`--class`（按类查 S4 表给静息/区间）已删——情绪静息值只有 `preset-gen:restingOf` 一条来路、断面是唯一事实源。
  // 开关留在参数表里就会被当成「还能用」⇒ 这里按用法错退出（退出码 2），不静默忽略、不悄悄换一套静息值。
  if (Object.keys(raw).some((key) => key === 'class' || key.startsWith('class='))) throw new CliError(2, '--class 已删除（X1 单实现：情绪静息值只由 preset-gen:restingOf 给，断面 classId＋预设是唯一事实源）：去掉该开关后重跑（见 --help）');
  if (raw['clock'] === true) throw new CliError(2, '--clock 缺少数值(--clock <epoch秒> 或 +3d;见 --help)');
  if (raw['now'] === true) throw new CliError(2, '--now 缺少数值(见 --help)');
  const clock = typeof raw['clock'] === 'string' ? raw['clock'] : undefined;
  const now = typeof raw['now'] === 'string' ? needEpochSeconds(raw, 'now') : 0;
  if (clock === undefined && typeof raw['now'] !== 'string') throw new CliError(2, '缺少参数 --now(或用 --clock 给同一读数;见 --help)');
  return {
    archive: needString(raw, 'archive'),
    state: needString(raw, 'state'),
    input: needString(raw, 'input'),
    now,
    clock,
    deadline: needEpochSeconds(raw, 'deadline'),
    constraint: typeof raw['constraint'] === 'string' ? raw['constraint'] : DEFAULT_CONSTRAINT,
    model: typeof raw['model'] === 'string' ? raw['model'] : 'local',
    endpoint: typeof raw['endpoint'] === 'string' ? raw['endpoint'] : undefined,
    modelName: typeof raw['model-name'] === 'string' ? raw['model-name'] : undefined,
    record: typeof raw['record'] === 'string' ? raw['record'] : undefined,
    printInjection: raw['print-injection'] === true,
    worldSeed: typeof raw['world-seed'] === 'string' ? raw['world-seed'] : undefined,
    windowRounds: optionalNumber(raw, 'window-rounds'),
    windowHours: optionalNumber(raw, 'window-hours'),
    pipeline: typeof raw['pipeline'] === 'string' ? raw['pipeline'] : undefined,
    legacyTurn: raw['legacy-turn'] === true,
    snapshot: typeof raw['snapshot'] === 'string' ? raw['snapshot'] : undefined,
    help: false,
  };
}

/** `--init-confirm`（T4）：把「确认」这一次**三样一起写**跑一次，逐样回报落点与读数。
 *  草稿省缺＝断面同目录 `draft.json`；死档案／记忆库＝断面同目录的兄弟文件（`siblingPath`，团队构造）。 */
function confirmAtCli(raw: Record<string, string | true>): number {
  const snapshotPath = typeof raw['snapshot'] === 'string' ? raw['snapshot'] : SNAPSHOT_FILE;
  const draftPath = typeof raw['init-confirm'] === 'string' ? raw['init-confirm'] : siblingPath(snapshotPath, 'draft.json');
  const done = confirmDraft(draftPath, snapshotPath);
  stdout.write(`--- 确认（三样一起写）---\n`);
  stdout.write(`① 死档案=${done.archive.path}｜${String(done.archive.fields)} 项｜persona ${String(done.archive.personaChars)} 字（确认后不可改）\n`);
  stdout.write(`② 初始记忆=${done.memories.path}｜事件 ${String(done.memories.events)} 条｜新写 ${String(done.memories.added)}／并写 ${String(done.memories.merged)}｜残留段 ${String(done.memories.leftovers.length)}\n`);
  for (const line of done.memories.leftovers) stdout.write(`   残留（四要素不齐，未成事件）：${line}\n`);
  stdout.write(`③ 断面=${done.path}｜classId=${done.classId}｜${done.version}｜26 值 ${String(done.values)} 项｜待定 ${done.pending.join('／')}｜情绪 ${String(done.emotionDims)} 维（待定 ${done.emotionPending.join('／') || '无'}）\n`);
  stdout.write(`落点名：死档案=${DEAD_ARCHIVE_NAME}｜记忆=${MEMORY_LIBRARY_NAME}｜草稿=${draftPath}\n`);
  return 0;
}

/** 云端凭证变量的缺省名（与 `cli/model-turn.ts` 同一字面量；只给名字，不读密钥本身）。 */
const CLOUD_CREDENTIAL_ENV_DEFAULT = 'DSH_API_MODEL_KEY';

/** 记下真正发出去的请求（真模型不自带 `received`；记录用这个壳，不改模型本身）。 */
function recorder(model: Llm): { readonly llm: Llm; readonly received: LlmRequest[] } {
  const received: LlmRequest[] = [];
  return { received, llm: { complete: async (request) => { received.push(request); return model.complete(request); } } };
}

/** **`F` 选路**：走统一模型路并**启动探活**——不可达／缺端点／缺凭证 ⇒ 报错写清缺什么，**绝不退化成 stub**。
 *  ★ `F1`：桩分支已删（`--model stub` ⇒ `resolveModelKind` 抛 ⇒ 退出 3）。 */
async function resolveModel(opts: Options): Promise<{ readonly kind: ModelKind; readonly llm: Llm; readonly modelName: string }> {
  let kind: ModelKind;
  try { kind = resolveModelKind(opts.model); }
  catch (error) { throw new CliError(3, `--model 取值不可用：${describe(error)}`); }
  const url = opts.endpoint ?? env['DSH_API_MODEL_URL'] ?? '';
  const model = opts.modelName ?? env['DSH_API_MODEL_NAME'] ?? '';
  if (url === '') throw new CliError(3, `${kind} 路缺端点／端口：给 --endpoint 或环境变量 DSH_API_MODEL_URL`);
  if (model === '') throw new CliError(3, `${kind} 路缺模型名：给 --model-name 或环境变量 DSH_API_MODEL_NAME`);
  const credentialEnvName = env['DSH_API_MODEL_KEY_ENV'] ?? CLOUD_CREDENTIAL_ENV_DEFAULT;
  const config: ModelRouteConfig = {
    url, model, ...(kind === 'cloud' ? { credentialEnvName } : {}),
    httpPost: createHostHttpPost(), httpGet: createHostHttpGet(),
    nowMilliseconds: () => opts.now * 1000, readEnv: (name) => env[name],
  };
  // ★ **启动探活**（建路之前）：不可达／缺凭证 ⇒ 可见失败（不退回 stub）。
  try { await probeModelRoute(kind, config); }
  catch (error) { throw new CliError(3, `启动探活失败（${kind} 路）：${describe(error)}`); }
  const llm = createModelRoute(kind, config);
  stdout.write(`[cli] 模型路=${kind}｜端点=${url}｜模型=${model}｜探活=通过\n`);
  return { kind, llm, modelName: model };
}

async function main(): Promise<number> {
  const args = argv.slice(2);
  // 初始化「确认」是**独立一条路**（不需要 --archive／--state／--input）：命中即走，不解析回合参数。
  if (args.some((token) => token === '--init-confirm' || token.startsWith('--init-confirm='))) {
    try { return confirmAtCli(parseRaw(args)); }
    catch (error) { throw new CliError(4, `确认失败（三样一起写，未封存失败即抛）：${describe(error)}`); }
  }
  const opts = parseOptions(args);
  if (opts.help) {
    stdout.write(`${USAGE}\n`);
    return 0;
  }

  // `F`：选路＋启动探活都在这里做完；不可达即报（退出 3），**不退回 stub**。
  const routed = await resolveModel(opts);

  let archive;
  let state;
  /** 〔H62〕新链出话要的**档案文档**（六字段／9 区块）；`archive` 仍是 `{persona}` 的旧契约形状。 */
  let archiveDocument: unknown;
  try {
    archive = readArchiveFile(opts.archive);
    state = readStateFile(opts.state);
    archiveDocument = readArchiveDocument(opts.archive);
  } catch (error) {
    throw new CliError(4, `输入文件错:${describe(error)}`);
  }
  const now = clockSeconds(opts.now, opts.clock);
  const clock = createFixedClock(now);
  const turnRec = recorder(routed.llm);
  // ★ **U2 统一调用层接线（§3.6）**：模型名＝探活通过的那一个（`--model-name`／`DSH_API_MODEL_NAME`，本入口已有的读点）；
  //   毫秒源＝本入口既有的钟桥 `now * 1000`（与 `cli/model-turn.ts` 的 `ClockSource→MillisecondSource` 同形，**不另读真实时间**）；
  //   记录落 `MAIN_CACHE_ROOT` 的 `prompts` 片区（与 `/turn` 那一路同一个根）。
  //   模型名为空 ⇒ `null`（不编名字 ⇒ 六处各自原路照旧）。
  //   ★ `F1`：桩分支已删 ⇒ 这里恒按真模型路接统一层（不再有「stub 路不接」的分叉）。
  const promptEnv = promptEnvOf({
    model: routed.modelName, tier: routed.kind, cacheRoot: MAIN_CACHE_ROOT, nowMilliseconds: () => now * 1000,
  });

  // ★ **`w-entry`**：回合开始前先做**结算 → 判断 → 甲案交付**三步（`team/spec-refresh.md` §2／§3）：
  //   ① `settle(断面, now)` 得区间内回放出来的事件；② `shouldInitiate` 得候选；③ 把队列按**真实时间戳**
  //   **先于本轮回复**交付并清空。**①②不调模型**（纯算）；只有判断出「开口」那一刻才逐条调一次（`generateOpenings`）。
  const wired = settleAtEntry({ clock, ...(opts.snapshot === undefined ? {} : { snapshotFile: opts.snapshot }) });
  const openingRec = recorder(routed.llm);
  const openings = wired.open
    ? await generateOpenings(wired.decision.candidates, {
      persona: archive.persona, snapshot: wired.before, deadline: timestampFromEpochSeconds(opts.deadline),
      memoryFile: PROACTIVE_MEMORY_FILE, at: now,
    }, openingRec.llm)
    : [];
  const queued = queueOpenings(wired.pending, openings);
  const delivery = deliverPending(queued);
  stdout.write(`--- 结算/判断 ---\n${wired.reason}\n`);
  stdout.write(`--- 待交付（甲案·按真实时间戳·与 /turn 同形 pendingEvents）${String(delivery.length)} 条 ---\n`);
  // `w-deliver`：一行一条，**格式固定**＝`<at 秒>｜<ISO>｜memoryId=<id|未载>｜<text>`；字段就是 `/turn` 响应里 `pendingEvents` 的那三样。
  for (const item of delivery) stdout.write(`${String(item.at)}｜${new Date(item.at * 1000).toISOString()}｜memoryId=${item.memoryId ?? '未载'}｜${item.text}\n`);
  stdout.write(`开口=模型调用 ${String(openingRec.received.length)} 次（结算／判断 0 次）\n`);

  /** 一轮的**算**：喂真值 → 1→16 段 → 出话 → 读数行 → 结算后的断面；**不写盘**（落盘由本入口做）。
   *  `C1`：这一段**只由统一装配**（`createWiredMain`）里登记的模块 `turn` 调（入口把请求翻成 `user.said` 再 `pump()`）；
   *  同一份实现也当**世界消息的出话体**（`sentence` 由世界说）。 */
  const turnBody = async (sentence: string): Promise<CliTurnBundle> => {
    // ★ **甲案 S4**：入口喂真值（世界两维＝状态文件读回；种子／窗口轮数＝命令行；情绪逐维＝状态文件）。
    //   不给 `--world-seed`／`--window-rounds` ⇒ 两样都不喂 ⇒ 与改前逐字相同。
    const feed = buildTurnFeed({
      statePath: opts.state,
      // 〔R58〕断面文件（窗口边界＝未整理段，边界格 `character.lastTidyAt` 在这份件里，不在状态文件里）。
      snapshotPath: opts.snapshot ?? SNAPSHOT_FILE,
      state,
      atEpochSeconds: now,
      ...(opts.worldSeed === undefined ? {} : { world: { seed: opts.worldSeed } }),
      ...(opts.windowRounds === undefined ? {} : { window: { windowRounds: opts.windowRounds, ...(opts.windowHours === undefined ? {} : { windowHours: opts.windowHours }) } }),
    });

    const turnInput = {
      archive,
      state,
      sentence,
      constraint: opts.constraint,
      deadline: timestampFromEpochSeconds(opts.deadline),
      ...(feed.world === undefined ? {} : { world: feed.world }),
      ...(feed.window === undefined ? {} : { window: feed.window }),
    };
    // ★ **本单（U4-b）入口切换**：先**实跑公共编排** `runPipeline` 的 1→16 段（世界／窗口沿用上面已喂的真值；
    //   其余段输入由 `--pipeline <文件>` 直通，不给 ⇒ 该段记 missing 并写明缺什么，不补默认值），
    //   再让**新链** `composeReplyFromReadings` 用它的读数**出话**。默认路径**不调**旧链 `runTurn`。
    const blocks = opts.pipeline === undefined ? {} : readPipelineBlocks(JSON.parse(readFileSync(opts.pipeline, 'utf8').replace(/^\uFEFF/u, '')) as unknown);
    const pipeline = await runSnapshotTurn(
      // 段 15 的语义判据＝同一份模型端口（与 `runTurn` 的缺省接法同源）。
      // **U2**：第 3 参＝统一调用层接线（记录 + 预算 + 校验）；`promptEnv=null`（模型名为空）⇒ 不传，原路照旧。
      {
        clock,
        semantic: createSemanticFilterFromModel(turnRec.llm, opts.deadline, promptEnv ?? undefined),
        ...(opts.snapshot === undefined ? {} : { snapshotFile: opts.snapshot }),
        // **U2**：段 5 的评价调用也走统一层（`deps.appraisal` 是既有槽位，端口＋接线一并给）。
        ...(promptEnv === null ? {} : { appraisal: { llm: turnRec.llm, prompts: promptEnv } }),
        // `w1`／**U2**：写侧总装的 `deadline` 由**宿主**给（`--deadline` 就是宿主给的绝对时刻；本入口不发明预算）——
        // 缺它，压缩这一步在产品路里恒为「本轮不压」（既有状态），压缩的模型调用就永远进不了统一层。
        writeSide: { deadline: opts.deadline },
      },
      // `feed`：递参只从断面读（`X1` 单：`--class` 已删，旧「按类查 S4 表」路在参数解析处即按用法错退出，不再传到这里）。
      { ...turnInput, ...blocks },
    );
    // 旧链：**只在 `--legacy-turn` 下运行**（保留作切换前后对照；不再决定默认输出）。
    const legacy = opts.legacyTurn ? await runTurn({ llm: turnRec.llm, clock }, turnInput) : undefined;
    // 新链的模型端口：单独的记录壳 —— 它收到的请求＝本轮真正出话的那次请求（`--record` 照此取证）。
    const replyRec = recorder(routed.llm);
    let reply: ReplyComposition;
    // 读侧材料：**跑管道时组好的那同一份**（`PipelineResult.memoryMaterial`）——评价（s5）与说话吃同一个对象。
    // **无材料时显式传 `null`**（不静默走旧路；旧路只在 `--legacy-turn` 对照里出现）。
    const memoryMaterial = pipeline.result.memoryMaterial;
    try {
      reply = legacy === undefined
        ? await composeReplyFromReadings(pipeline.result.readings, replyRec.llm, { archive: archiveDocument, sentence, constraint: opts.constraint }, { memoryMaterial, ...(promptEnv === null ? {} : { prompts: promptEnv }) })
        : { text: legacy.response, request: legacy.request, refusal: legacy.refusal !== null, used: ['旧链 runTurn'], gaps: [] };
    } catch (error) {
      // 缺依据 ⇒ **不出话**（不静默回落到旧链；对照请显式加 `--legacy-turn`）。
      throw new CliError(4, `新链出话失败（缺依据 ⇒ 不出话；旧链对照请加 --legacy-turn）：${describe(error)}`);
    }
    // 读数（喂了没喂 ＋ 新链段读数）：`--- readings ---` 之下几行，便于逐字比对改前／改后。
    const lines: string[] = [];
    const reading = pipelineReading(pipeline.result);
    const wallReading = pipeline.result.readings['s15'];
    const wallLine = wallReading?.status === 'produced'
      ? ((wallReading.value as { readonly refused?: boolean }).refused === true ? '拒绝（模型端口答不出语义参数 ⇒ fail-closed）' : '放行')
      : `缺依据：${wallReading?.status === 'missing' ? wallReading.missing.join('；') : '无读数'}`;
    const worldReading = pipeline.result.readings['s12'];
    const worldValue = worldReading?.status === 'produced'
      ? (worldReading.value as { readonly nature: string; readonly civ: string; readonly weather: string; readonly daypart: string })
      : undefined;
    const worldLine = worldValue === undefined
      ? `未产出（${worldReading?.status === 'missing' ? worldReading.missing.join('；') : '无读数'}）`
      : `${worldValue.nature}／${worldValue.civ}／天气=${worldValue.weather}／时段=${worldValue.daypart}`;
    lines.push('--- readings ---', `次元壁=${wallLine}`);
    // `snap-wire`：本轮的断面（读的／写回的同一文件；`turn`＋1、`at`＝时钟）。
    lines.push(`断面=${pipeline.write.path}｜回合=${String(pipeline.before.turn)}→${String(pipeline.after.turn)}｜at=${String(pipeline.after.at === null ? 'null' : pipeline.after.at.epochSeconds)}｜gaps=${String(pipeline.after.gaps.length)}`);
    // `f2`：回合总装读数（小抄 id／记忆库 atoms 数／回合缓存文件／冲击与唤醒的写回值）。
    if (pipeline.turnAtom !== undefined) lines.push(`小抄=${pipeline.turnAtom.atom.id}｜atoms 总数=${String(pipeline.turnAtom.atomsTotal)}｜回合缓存=${pipeline.turnAtom.turnPath}｜shock=${JSON.stringify(pipeline.turnAtom.atom.shock)}｜arousal=${String(pipeline.turnAtom.atom.arousal ?? 'null')}`);
    lines.push(`世界=${worldLine}｜喂=${String(feed.readings.world.fed)}｜缺=${String(feed.readings.world.reason ?? '无')}`);
    // `runPipeline` 的 1→16 段里没有「窗口」段 ⇒ 这里只报喂没喂，不冒一个窗口读数。
    lines.push(`窗口=喂=${String(feed.readings.window.fed)}｜缺=${String(feed.readings.window.reason ?? '无')}｜本编排无窗口段`);
    lines.push(`出话=${legacy === undefined ? '新链 composeReplyFromReadings' : '旧链 runTurn(--legacy-turn)'}｜used=${reply.used.length === 0 ? '无' : reply.used.join('/')}｜gaps=${String(reply.gaps.length)}`);
    // `feed`：递参读数——**这轮的值从哪来**（`X1` 单：`--class` 已删，只有断面一条来路）、递了哪几项、缺哪项（缺项逐条原样打印，不填默认）。
    const fed = pipeline.snapshot.emotion;
    const feedSource = pipeline.preset === undefined
      ? '断面预设未读到（错误路径：旧「按类查表」路已删，X1 单实现）'
      : `断面 classId=${pipeline.preset.classId}｜${pipeline.preset.version}｜待定 ${String(pipeline.preset.pending.length)} 项`;
    lines.push(`--- 递参(断面→管道)--- 来源=${feedSource}｜情绪参数=${fed === undefined ? '未递（缺项见下）' : `静息/区间/衰减率/β/k 已递（β=${String(fed.beta)}／k=${String(fed.gain)}）`}｜断面 emotion ${String(Object.keys(numbersOf(pipeline.before.character.emotion)).length)} 维`);
    for (const gap of pipeline.feedGaps) lines.push(`递参缺：${gap}`);
    // `U5` 段读数：每段一行「段号 有产／缺依据（缺什么）」——实跑计数直接从这里数。
    lines.push(`--- pipeline(1→16)--- 有产 ${String(reading.produced)}/${String(reading.total)} 段`);
    for (const segment of reading.segments) {
      lines.push(`${segment.segment} ${segment.status === 'produced' ? '有产' : `缺依据：${segment.missing.join('；')}`}`);
    }

    // ★ **`w-entry` 收尾**：把结算状态（`lastRefreshAt` ＋ **已清空**的队列）盖回**同一份断面**——
    //   交付已经在上面完成；落盘仍走既有 `writeSnapshot`（不新增写入口），由入口在分支之后统一写。
    const settleAfter = withSettleState(pipeline.after, clearedState({ ...wired.state, pendingEvents: queued }));
    const request = reply.request;
    return {
      responseText: reply.text,
      lines,
      settleSnapshot: settleAfter,
      printInjectionText: request?.system ?? null,
      record: {
        replySource: legacy === undefined ? '新链 composeReplyFromReadings' : '旧链 runTurn(--legacy-turn)',
        nowEpochSeconds: legacy === undefined ? now : legacy.startedAt.epochSeconds,
        budgetSeconds: legacy === undefined ? null : legacy.budget.seconds,
        // 新链**不拆断面**（`core/reply.ts`：`assembleInjection` 的产物全文即 `request.system`）⇒ 只给全文，不冒断面名。
        injection: legacy === undefined
          ? { text: request?.system ?? '', sections: null, sectionsNote: '新链不拆断面：system 全文即注入；被拒时无请求' }
          : { archive: legacy.injection.sections.archive, expression: legacy.injection.sections.expression, constraint: legacy.injection.sections.constraint, excluded: legacy.injection.excluded, text: legacy.injection.text },
        requestSent: request === null ? null : { system: request.system, messages: request.messages, deadlineEpochSeconds: request.deadline.epochSeconds },
      },
    };
  };

  // ── `C1`：**只走统一装配**（`user.said` 入队 → `createWiredMain` 的 `pump()` → 模块 `turn` 处理 → 交 patch 落片区） ──
  // 与 HTTP 入口（`adapters/ui-api.ts:turnHandler`）用的是**同一个** `createSignalBridge`；旧路「没产出就直连 pipeline」已删。
  // 〔H62〕**保险库的钥不由入口给**：初始化件（`app/runtime/.vault/vault-init.log`）由建档那一步
  //   （`POST /init/confirm`）写好，`createSignalBridge` 只收落点目录常量 ⇒ 这里**不加任何参数**。
  //   `--state` 仍照旧用于读状态、喂世界两维（`:359-360`／`:402`），只是**不再参与派钥**。
  const bridge = createSignalBridge({
    clock,
    log: (line) => { stdout.write(`${line}\n`); },
    // 世界消息的出话体：与这一轮**同一个实现**（`turnBody`：世界那句走同一条 1→16 段 → 出话），只是这句话由世界说。
    // 截止时刻用宿主经 `--deadline` 给的绝对时刻（本件不自造预算）；`used`／`gaps` 不从 CLI 的打印行里反推（不编）。
    dialogue: async ({ request }) => ({ text: (await turnBody(request.sentence)).responseText }),
    module: { id: TURN_PARTITION, on: [signalForEvent('user.said')], run: async () => roundTrip(await turnBody(opts.input)) as Record<string, unknown> },
  });
  const run = await bridge.run({ event: 'user.said', payload: { sentence: opts.input, deadlineEpochSeconds: opts.deadline } });
  // 旧路已删：装配没产出＝这次没跑成（退出码 4；不静默回退第二条路）。
  if (run.data === null) throw new CliError(4, `统一装配没产出本轮产物（${run.error ?? `片区 ${TURN_PARTITION} 无条目`}）`);
  const bundle = run.data as unknown as CliTurnBundle;
  stdout.write(`${bundle.responseText}\n`);
  for (const line of bundle.lines) stdout.write(`${line}\n`);
  if (opts.printInjection) {
    stdout.write(`--- injection(逐字)---\n${bundle.printInjectionText ?? '（本轮无模型请求：被拒或不许出话）'}\n--- end injection ---\n`);
  }

  const settleWrite = writeSnapshot(bundle.settleSnapshot, opts.snapshot ?? SNAPSHOT_FILE);
  stdout.write(`结算状态=lastRefreshAt ${String(wired.state.lastRefreshAt)}｜待交付 ${String(queued.length)}→0｜写回=${settleWrite.path}\n`);

  if (opts.record !== undefined) {
    // `F1`：本入口已无桩路 ⇒ 记录只可能来自真模型路；「桩证明」字样与其字段（`stubReceived`）一并撤掉，
    //       可证性交核验方判（本文件不作断言）。
    // `p2`：记录里的这几样（本轮真正出话的请求／旧链断面／时刻）随 patch 从缓存片区回来（`bundle.record`）。
    writeRecordFile(opts.record, {
      recordVersion: 1,
      replySource: bundle.record.replySource,
      evidenceSource: {
        A: 'proven-by-request —— 两次运行(仅状态文件不同)的 injection.text / requestSent.system 可逐字 diff',
        B: 'proven-by-request —— requestSent 取自本轮真正发出去的请求（入口记录壳，不是 core 的自述）',
        C: 'NOT-proven —— C(回答差异)必须由真实模型的输出证明',
        D: `本记录来自真模型路(${routed.kind}):A、B、C 的可证性由核验方判,本文件不作断言。`,
      },
      model: { kind: routed.kind },
      inputs: {
        archivePath: opts.archive,
        statePath: opts.state,
        sentence: opts.input,
        constraint: opts.constraint,
      },
      clock: {
        nowEpochSeconds: bundle.record.nowEpochSeconds,
        deadlineEpochSeconds: opts.deadline,
        ...(bundle.record.budgetSeconds === null ? {} : { budgetSeconds: bundle.record.budgetSeconds }),
      },
      injection: bundle.record.injection,
      requestSentToModel: bundle.record.requestSent,
      response: bundle.responseText,
    });
  }

  return 0;
}

try {
  exit(await main());
} catch (error) {
  if (error instanceof CliError) {
    stderr.write(`[cli] ${error.message}\n`);
    exit(error.exitCode);
  }
  stderr.write(`[cli] 未预期错误:${describe(error)}\n`);
  exit(1);
}

