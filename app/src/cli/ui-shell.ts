#!/usr/bin/env node
/**
 * cli/ui-shell.ts —— **PC 端本地窗口壳（甲）** ＋ 全链路 smoke（`task-112`）
 *
 * ## 它是什么
 * **壳**＝本进程内的一个**本地会话**：**PC 端也走本机服务**（`127.0.0.1`＋token，**不另开直连**）；
 * 它把「建档 → 编译 → 看雷达图 → 同意/重来」这条**唯一路径**跑一遍，并产出一份
 * **确认页快照**（**图＋数据＋描述**）＋一份**窗口视图 HTML**（**不做美化**）。
 *
 * ## `task-164` 追加（R-031：改前 → 改后）
 * - **改前**：壳的页上**没有世界输入**（`env_nature`／`env_civ` **0 命中**）；四步只是**文字**（没有
 *   **步骤锚**可机检）；重来入口在页上**没有**（只有 `/init/restart` 的 smoke 调用）。
 * - **改后**：① 页上补 **S1b 世界·场景**（自然 4 选 1 ＋ 人文 4 选 1 ＋ 可选描述；**两维强制必选、
 *   无默认值**），并**实跑** core 校验把"缺一维 ⇒ 拒绝"写成**可见读数**；② 页上补 **C7 四步锚**
 *   （`data-dsh-step="1".."4"`）；③ 页上补 **`重来` 入口**（确认后拒绝，码 `frozen-cannot-restart`）。
 * - **只读查看类与初始化步骤**：页上"随便看"**另起一段**（不是四步之一）。
 *
 * ## `task-172`／`task-177` 追加（R-031：改前 → 改后）
 * - **改前**：世界两维**挑完就丢**（内存会话都没有）。
 * - **`task-172` 改后**：两维落进会话承载 `InitSession.world`（`GET /init/world` 读回、确认时回显）。
 * - **`task-177` 改后**：`POST /init/confirm` 那一刻把两维**落进既有 `statePath`**（顶层键 `world`）
 *   ⇒ **重启后仍读得回**（证据在 `check-init-world.mjs` 的**真重启子进程**，本壳只留痕）。
 *   **不新增写入口**（仍恰 5 条）、**不新建状态文件**、**不参与任何计算**（不改产物指纹）。
 *
 * ## 写入口（②「无越权入口」的落点）
 * 界面暴露的写动作**只有**：`POST /init/archive`（写档案）／`POST /init/confirm`（确认）＝**既定两个**；
 * 另有**初始化内部步骤** `POST /init/compile`／`POST /init/restart`（不新增业务写入面）与 `POST /turn`（对话一轮）。
 * **其它写入口＝0**。
 *
 * 用法：`node app/dist/cli/ui-shell.js --out-dir <dir> [--port N]`
 * 退出码：0 成功 · 2 用法错 · 4 链路失败。
 *
 * ## `F1` 清桩（R-031：改前 → 改后）
 * - **改前**：`:52` 引桩定义件（`adapters/` 下的那份）、`:116` `llm: 桩工厂()` ⇒ 本壳（产品面）**加载期即拉桩**，
 *   `/turn` 由桩作答（桩文本 `[STUB·非模型回答] …`）；`/turn` 的截止时刻＝固定钟 `NOW`（桩从不检查它，故一直没暴露）。
 * - **改后**：`llm: createProductModel(...)`——真模型口（懒代理 `http://127.0.0.1:8089`，见 `cli/product-model.ts`），
 *   构造时不发请求、第一次 `complete()` 才连；**桩不在这条路上**。`/turn` 的截止时刻改由**宿主（本壳）按真实墙钟给**
 *   （`HOST_TURN_BUDGET_SECONDS`），否则真模型口的截止检查会在发起前就判「已过期」。
 * - **不改的**：页／读数／留档字段、写入口清单、世界两维与四步顺序一字未动。
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { createHostHttpGet, createHostHttpPost } from '../adapters/http-post.js';
import { startLocalService } from '../adapters/local-service.js';
import { READ_ACTIONS, WRITE_ACTIONS, type InitSession } from '../adapters/ui-api.js';
import { buildAllRoutes } from '../adapters/ui-api-all.js';
// `task-164`：世界·场景（S1b）的表单片段与 C7 四步标题 —— **与手机页共用同一份**（单一真相源）。
import { initStepHeading, worldSectionHtml } from '../adapters/ui-api-mobile.js';
import {
  INIT_STEP_LABELS,
  WORLD_CIV_TYPES,
  WORLD_NATURE_TYPES,
  WORLD_REQUIRED_BY_OWNER,
  validateWorld,
} from '../core/compile/world.js';
// `F1`：产品路径不留桩 —— 换真模型口（懒代理本地模型；桩只在负控制脚本 `app/scripts/f1-stub-negcontrol.mjs`）。
import { createProductModel } from './product-model.js';
// 〔R23〕**启动时记一条模型配置读数**（实际 baseUrl／model／来源 env|profile|抛错）：只读 DSH 配置，不写它。
import { writeDshModelReading } from '../adapters/model/dsh-config.js';
// `rate-wire`：**「打开软件」＝三个事件之一** —— 起服务之前用当时的钟算一次主动表达率并写回断面（不调模型）。
import { refreshProactive } from '../adapters/proactive-refresh.js';
// `fix-lines`（400 行红线）：**窗口视图 HTML 的拼装**搬到 `cli/ui-shell-view.ts`（同目录，纯函数）。
import { renderViewHtml } from './ui-shell-view.js';
import type { ViewInput, RequiredItem } from './ui-shell-view.js';
// `fix-lines`（400 行红线）：**世界块（`world`）的形状与文案**搬到 `cli/ui-shell-world.ts`（同目录，纯函数）。
import { buildWorldView } from './ui-shell-world.js';
// `fix-lines`（400 行红线）：**V1–V8 必答项 ＋ `confirmPage`／`readings` 的组装**搬到 `cli/ui-shell-readings.ts`（同目录，纯函数）。
import { buildReadings, resultOf } from './ui-shell-readings.js';
import type { ReadingsInput } from './ui-shell-readings.js';
// `fix-lines`（400 行红线）：**两段 smoke 的判据**（四步／她自己的东西）搬到 `cli/ui-shell-smoke.ts`（同目录，纯函数）。
import { buildSmoke2, buildSmoke3 } from './ui-shell-smoke.js';
// `fix-lines`（400 行红线）：**「她自己的东西」的呈现配置/文案**搬到 `cli/ui-shell-self.ts`（同目录，纯函数）。
import { buildSelfConfig } from './ui-shell-self.js';
import type { Stage5Record } from './ui-shell-self.js';import { createPluginHost } from '../core/plugin/index.js';
// 〔H39·FC〕**装配自检**：`/turn` 的状态文件读点（`adapters/ui-api.ts` 的 `readStateFile(config.statePath)`）
// 在缺文件时会把整轮打成 `stopped='error'` 且游标不前移（审计 `h39-C.md:35` ①-1 的 seq=60 读数）
// ⇒ 起服务之前把「装配要交出去的 statePath 在不在」核一遍。本件**只核不造**
// （`app/runtime/state.json` 的缺件不属本单写域，见 `h39-C.md:63` 第 9 项）。
import { assertStatePathExists } from './state-path-check.js';
import type { ClockSource } from '../ports/clock.js';
import type { ExtractionRecord, ParameterSpec } from '../types/evidence.js';

const USAGE = '用法: ui-shell --out-dir <dir> [--port N]';
const PAIRING_CODE = 'pair-ui-shell';
const SESSION_TOKEN = 'sess-ui-shell';
/** 测试输入（固定时钟；不是产品数值）。 */
const NOW = 1759005000;
/** `/turn` 的**宿主预算**（秒）：宿主（本壳）给的绝对截止时刻＝真实此刻＋它。
 *  ★ 仓库内**无产品数值依据**（「不得发明默认步长」针对产品侧；本处由宿主给，属**团队构造**）——
 *    与 `_tmp/real1/run-real1.mjs` 的宿主截止口径同值（`now+600`）。见 `app/reports/f1-stub-clean.md` 未决项。 */
const HOST_TURN_BUDGET_SECONDS = 600;
/** 宿主给的绝对截止时刻（真实墙钟）：真模型口的截止检查与 `/turn` 的预算都按它判。 */
const hostDeadlineSeconds = (): number => Math.floor(Date.now() / 1000) + HOST_TURN_BUDGET_SECONDS;

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const outIndex = argv.indexOf('--out-dir');
  const outDir = outIndex === -1 ? undefined : argv[outIndex + 1];
  if (outDir === undefined || outDir.startsWith('--')) throw new CliError(2, '缺少必填参数 --out-dir');
  const portIndex = argv.indexOf('--port');
  const port = portIndex === -1 ? 0 : Number(argv[portIndex + 1]);
  mkdirSync(outDir, { recursive: true });

  const archiveSample = JSON.parse(readFileSync('app/data/archive.sample.json', 'utf8')) as { blocks: Record<string, unknown> };
  const extraction = JSON.parse(readFileSync('app/data/extraction.sample-recorded.json', 'utf8')) as ExtractionRecord;
  const parametersRaw = JSON.parse(readFileSync('app/data/parameters.json', 'utf8')) as { parameters: readonly ParameterSpec[] };

  const session: InitSession = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const clock: ClockSource = { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) };
  const host = createPluginHost({ nowEpochSeconds: () => NOW });
  host.mount({ id: 'demo-ui-plugin', declaredLayer: '记忆层', unloadPath: 'plugins/demo-ui-plugin', note: '团队构造·演示插件' }, (surface) => `${surface}\n[plugin:demo-ui-plugin]`, 'test-core-hash');

  const config = {
    host,
    statePath: 'app/selfcheck/fixtures/state-a.json',
    irreversibleNotice: {
      text: '确认后不可改：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口',
      frozenFile: 'team/spec-ui.md',
      frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
    },
    extraction,
    registry: parametersRaw.parameters,
    independentSetCount: 32,
    session,
    // `F1`：真模型口（懒建；本壳只在 `/turn` 那一步真调）。桩不在这条路上。
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock,
  };

  // ── 她的三件只读呈现（`task-122`）：日记＝既有留档；记忆库无留档 ⇒ 空库＋如实来源；关系阶段如实"判不了"。
  // `fix-lines`（400 行红线）：这份配置的**形状与文案**在 `cli/ui-shell-self.ts`；`recentLimit: 5` 原样随行。
  const stage5 = JSON.parse(readFileSync('app/data/stage5-run-a.json', 'utf8')) as Stage5Record;
  const selfConfig = buildSelfConfig(stage5, NOW); refreshProactive('app-open', { clock }); // rate-wire：「打开软件」事件（不调模型、无定时器）

  // 〔H39·FC〕**起服务之前的状态文件自检**（`h39-C.md:39` 第 1 项）：读点＝`/turn` 的 `readStateFile(config.statePath)`。
  // 缺文件时的代价是整轮 `stopped='error'` ＋ 游标不前移（`h39-C.md:35` 的 seq=60 读数）⇒ 在装配处当场拦，
  // 报错点名「先 `/init/confirm` 或指到已有状态件」。**本件不造文件**（缺件不属本单写域）。
  assertStatePathExists(config.statePath, 'cli/ui-shell');
  // 〔R23〕**启动读数**：模型配置实际从哪来（env／profile／抛错）。只记一行，不阻断启动——
  // 真调用时若读不到仍会由 `adapters/model/dsh-config.ts` 抛错（可见失败，不回退 8089）。
  writeDshModelReading((line) => { stdout.write(line); });
  const service = await startLocalService({
    host: '127.0.0.1',
    port: Number.isFinite(port) ? port : 0,
    sessionToken: SESSION_TOKEN,
    pairingCode: PAIRING_CODE,
    // `task-159`：**唯一权威组合**（ui／write／self／pair／mobile 五组一次挂齐；不再各自拼盘子）
    // 〔H74〕`weatherRealityEnabled`：**产品入口**开启现实同步（`/app/open` 响应多一块 `weatherReality`：
    //   `source`／`observedAt`／`weather`／`temperatureC`／`location`）。门禁自搓配置不给这格 ⇒ 不触网。
    // 〔H76〕`weatherSync`：**用户开关**（默认开，见 `adapters/ui-api-wx.ts` 的 `WEATHER_SYNC_DEFAULT`）。
    //   产品入口显式写 `true`＝现行为；用户关掉 ⇒ 该格改 `false`（块照出、零外网、`source=推算`）。
    routes: buildAllRoutes({ ...config, ...selfConfig, serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1', weatherRealityEnabled: true, weatherSync: true }),
  });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const httpGet = createHostHttpGet();
  const httpPost = createHostHttpPost();
  const token = SESSION_TOKEN;

  // 两个 HTTP 帮手（**行为不变**：同一个 `httpGet`／`httpPost` ＋ 同一个 `safeJson`）。
  const get = async (path: string): Promise<{ status: number; body: unknown }> => { const response = await httpGet(`${base}${path}`, { authorization: `Bearer ${token}` }); return { status: response.status, body: safeJson(response.body) }; };
  const post = async (path: string, body: unknown): Promise<{ status: number; body: unknown }> => { const response = await httpPost({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body) }); return { status: response.status, body: safeJson(response.body) }; };

  // ── smoke：启动壳 → 握手 → 建档 → 编译 → 雷达图 → 确认
  const handshake = await httpPost({ url: `${base}/handshake`, headers: { 'content-type': 'application/json', 'x-pairing-code': PAIRING_CODE }, body: '{}' });
  const smokeSteps: { step: string; status: number }[] = [{ step: 'handshake', status: handshake.status }];
  const archiveWrite = await post('/init/archive', { blocks: archiveSample.blocks });
  smokeSteps.push({ step: 'archive', status: archiveWrite.status });
  // ★ `task-172`：**世界两维真的落进会话了吗**（实跑，不是只写在页上）——
  //   ① 缺一维 ⇒ 服务端**可见拒绝**（非 200 ＋ 可读原因）；② 两维齐 ⇒ 落会话；
  //   ③ `GET /init/world` **读回**；④ 确认时回显。**全程不参与任何计算**（编译在下面单独一步）。
  const worldRefused = await post('/init/archive', { blocks: archiveSample.blocks, world: { nature: null, civ: WORLD_CIV_TYPES[0] ?? '', description: '' } });
  const worldMissingCivRefused = await post('/init/archive', { blocks: archiveSample.blocks, world: { nature: WORLD_NATURE_TYPES[0] ?? '', civ: null, description: '' } });
  const naturalFirst = WORLD_NATURE_TYPES[3] ?? '';
  const civFirst = WORLD_CIV_TYPES[2] ?? '';
  const worldWrite = await post('/init/archive', { blocks: archiveSample.blocks, world: { nature: naturalFirst, civ: civFirst, description: '（PC 壳示例描述）' } });
  const worldReadBack = await get('/init/world');
  // ⚠️ 不能用文件后面才声明的 `resultOf()`（TDZ）⇒ 就地取一层 `result`
  const worldReadBackValue = ((worldReadBack.body as { result?: { world?: unknown } } | undefined)?.result?.world ?? null) as { nature?: string; civ?: string; description?: string } | null;
  const compiled = await post('/init/compile', {});
  smokeSteps.push({ step: 'compile', status: compiled.status });
  const radar = await get('/init/radar');
  smokeSteps.push({ step: 'radar', status: radar.status });
  const typeStatus = await get('/init/type');
  const conversion = await get('/init/conversion');
  const compose = await get('/init/compose');
  const notice = await get('/init/irreversible-notice');
  const self = await get('/present/self');
  const plugins = await get('/plugins');
  const stateRead = await get(`/state/self?path=${encodeURIComponent('app/data/role-state.snapshot.json')}`);
  const confirmed = await post('/init/confirm', { atEpochSeconds: NOW });
  // ★ `task-177`：**确认那一刻世界两维落盘了吗**（实跑）——① 确认响应里的**落盘证据**（既有文件的哪个键
  //   ＋ 写完立刻回读是否逐字相等）；② 确认后再读一次 `GET /init/world`。⚠️ 这一读**同进程仍有内存会话**
  //   ⇒ **不能**单独证明持久化："换一个进程仍读得回"由 `check-init-world.mjs` 的**真重启子进程**核。
  const worldPersistedAtConfirm = ((confirmed.body as { result?: { worldPersisted?: unknown } } | undefined)?.result?.worldPersisted ?? null) as unknown;
  const worldReRead = await get('/init/world');
  const worldReReadResult = ((worldReRead.body as { result?: { stored?: boolean; source?: string; world?: { nature?: string; civ?: string } } } | undefined)?.result ?? null) as { stored?: boolean; source?: string; world?: { nature?: string; civ?: string } } | null;
  smokeSteps.push({ step: 'confirm', status: confirmed.status });
  // 重来（确认后 ⇒ 必须被拒；这是"冻结"的读数）
  const restartAfterConfirm = await post('/init/restart', {});
  // ②③（`task-114`）：对话一轮 → 呈现她 → 装了什么看得见（**四步 smoke**：握手→对话→呈现→清单）
  // `fix-lines`（400 行红线）：两段 smoke 的**判据**在 `cli/ui-shell-smoke.ts`；这里只喂**实跑状态码**。
  const turn = await post('/turn', { sentence: '今天过得怎么样？', deadlineEpochSeconds: hostDeadlineSeconds() }); // ★ 截止时刻由宿主给（真模型：必须是**真实此刻之后**的绝对时刻；固定钟 NOW 只用于读面）
  const present = await get('/present/self');
  const pluginsAgain = await get('/plugins');
  const smoke2 = buildSmoke2({ handshake: handshake.status, turn: turn.status, present: present.status, plugins: pluginsAgain.status });

  // ③（`task-122`）「她自己的东西」：日记／长期记忆／关系阶段（**三步 smoke，全 GET**）
  const diary = await get('/self/diary');
  const memory = await get('/self/memory');
  const relation = await get('/self/relation');
  const smoke3 = buildSmoke3({ diary: diary.status, memory: memory.status, relation: relation.status });

  // V1–V8 逐条读数 ＋ 留档里的 `confirmPage`／`readings` —— 组装口径在 `cli/ui-shell-readings.ts`（`fix-lines`：400 行红线）。
  const readingsInput: ReadingsInput = {
    archiveWrite,
    compiled,
    radar,
    typeStatus,
    conversion,
    compose,
    notice,
    self,
    plugins,
    stateRead,
    confirmed,
    restartAfterConfirm,
    turn,
    compileFingerprint: session.compileFingerprint,
  };
  const body = (r: { body: unknown }): Record<string, unknown> => ((r.body as { result?: unknown })?.result ?? {}) as Record<string, unknown>;
  const radarResult = body(radar);
  const noticeResult = body(notice);

  // V1–V8 逐条读数（**确认页必须给足信息**）
  const requiredItems: readonly RequiredItem[] = [
    { id: 'V1', what: '档案区块齐备性结果', reading: body(archiveWrite)['archiveCheck'] ?? null },
    { id: 'V2', what: '编译成功/失败（可读原因）', reading: { status: compiled.status === 200 ? 'ok' : 'failed', fingerprint: body(compiled)['fingerprint'] ?? null } },
    { id: 'V3', what: '类型判定 或「判不了＋缺什么」', reading: body(typeStatus) },
    { id: 'V4', what: '参数表默认值（31 项；或"表未落地"）', reading: radarResult['data'] ?? null },
    { id: 'V5', what: '换算"做了／未做"', reading: body(conversion) },
    { id: 'V6', what: '合成初值＋越界/钳制标识', reading: body(compose) },
    { id: 'V7', what: '项数一致性与产物指纹', reading: { compileFingerprint: session.compileFingerprint, outputKeys: body(compiled)['outputKeys'] ?? null, outputBytes: body(compiled)['outputBytes'] ?? null } },
    { id: 'V8', what: '「确认后不可改」的不可逆提示', reading: noticeResult['text'] ?? null },
  ];
  const requiredPresent = requiredItems.filter((item) => item.reading !== null && item.reading !== undefined && JSON.stringify(item.reading) !== '{}' && JSON.stringify(item.reading) !== 'null').length;

  // ── `task-164` 世界·场景（S1b）与 C7 四步：**实跑** core 校验（缺任一维 ⇒ 拒绝；两维齐 ⇒ 通过）──
  const firstNature = WORLD_NATURE_TYPES[0] ?? '';
  const firstCiv = WORLD_CIV_TYPES[0] ?? '';
  const worldMissingBoth = validateWorld({ nature: null, civ: null, description: '' });
  const worldMissingNature = validateWorld({ nature: null, civ: firstCiv, description: '' });
  const worldMissingCiv = validateWorld({ nature: firstNature, civ: null, description: '' });
  const worldComplete = validateWorld({ nature: firstNature, civ: firstCiv, description: '（示例描述）' });
  const worldRefusals = [
    { case: '两维都没挑', code: worldMissingBoth.code, missing: worldMissingBoth.missing, ok: worldMissingBoth.ok, message: worldMissingBoth.message },
    { case: '只缺自然环境', code: worldMissingNature.code, missing: worldMissingNature.missing, ok: worldMissingNature.ok, message: worldMissingNature.message },
    { case: '只缺人文环境', code: worldMissingCiv.code, missing: worldMissingCiv.missing, ok: worldMissingCiv.ok, message: worldMissingCiv.message },
  ];
  const worldSection = worldSectionHtml();
  // `fix-lines`（400 行红线）：`world` 块的**形状与文案**搬到 `cli/ui-shell-world.ts`；这里只喂**实跑读数**。
  const world = buildWorldView({
    natureTypes0: naturalFirst,
    civTypes0: civFirst,
    refusals: [
      { case: '两维都没挑', validation: worldMissingBoth },
      { case: '只缺自然环境', validation: worldMissingNature },
      { case: '只缺人文环境', validation: worldMissingCiv },
    ],
    complete: worldComplete,
    section: { length: worldSection.length },
    write: worldWrite,
    refused: worldRefused,
    refusedMissingCiv: worldMissingCivRefused,
    readBack: worldReadBack,
    readBackNature: worldReadBackValue?.nature,
    readBackCiv: worldReadBackValue?.civ,
    readBackDescription: worldReadBackValue?.description,
    persistedAtConfirm: worldPersistedAtConfirm,
    reRead: worldReRead,
    reReadResult: worldReReadResult,
    echoAtConfirm: ((confirmed.body as { result?: { world?: unknown } } | undefined)?.result?.world ?? null) as unknown,
  });

  // ★ 【impl-ui · 改动①】界面四类（C3）：**类别名照抄** `team/spec-ui.md` §2.2 表（L53–L56，转述件）；
  //   `landsOn`＝该类在**代码侧的既有落点**（逐条给出，不自拟新面）。需求出处＝`gap-ui-surface.md` L19（U-02）。
  const UI_FOUR_CATEGORIES = [
    { key: '一', name: '对话', content: '界面上＝唯一的日常交互面', landsOn: 'POST /turn（只呈现她的回答）' },
    { key: '二', name: '创造角色', content: '＝初始化界面：写档案 → 编译 → 看雷达图 → 同意／重来', landsOn: '本页四步（data-dsh-step="1".."4"）' },
    { key: '三', name: '她自己的东西', content: '＝日记（可读）、长期记忆（可读，不可改）、关系阶段', landsOn: 'GET /self/diary｜GET /self/memory｜GET /self/relation' },
    { key: '四', name: '可选装的', content: '＝功能模块挂上来的面', landsOn: 'GET /plugins（装了什么看得见）' },
  ] as const;
  /** 装了什么（**读回失败如实写「(读不到)」**，不发明条目）。 */
  const pluginsBody = resultOf(pluginsAgain);
  const installedList = pluginsAgain.status === 200 && Array.isArray(pluginsBody['list']) ? (pluginsBody['list'] as readonly Record<string, unknown>[]) : null;

  // **窗口视图**（最小 HTML；不做美化/无样式表）
  const viewInput: ViewInput = {
    worldSection,
    worldMissingBoth,
    worldMissingNature,
    worldMissingCiv,
    worldComplete,
    worldWriteStatus: worldWrite.status,
    worldRefusedStatus: worldRefused.status,
    worldMissingCivRefusedStatus: worldMissingCivRefused.status,
    worldNatureReadBack: worldReadBackValue?.nature,
    worldCivReadBack: worldReadBackValue?.civ,
    // ⚠️ 原文本行内联用了 `confirmed`（**文件后面才声明的 `resultOf()` 不能用**，TDZ；`confirmed` 在上面 ⇒ 就地取）。
    worldNatureAtConfirm: ((confirmed.body as { result?: { world?: { nature?: string } } } | undefined)?.result?.world?.nature),
    compiledFingerprint: resultOf(compiled)['fingerprint'],
    radarResult: resultOf(radar),
    requiredItems,
    noticeText: resultOf(notice)['text'],
    restartAfterConfirmCode: (restartAfterConfirm.body as { result?: { code?: string } })?.result?.code ?? null,
    pluginsStatus: pluginsAgain.status,
    installedList,
    categories: UI_FOUR_CATEGORIES,
  };
  const viewHtml = renderViewHtml(viewInput);
  writeFileSync(join(outDir, 'ui-shell-view.html'), viewHtml, 'utf8');

  const smoke = { steps: smokeSteps, allOk: smokeSteps.every((s) => s.status === 200) };

  await service.close();

  writeRecordFile(join(outDir, 'ui-shell-session.json'), {
    structureNote: '**task-112／task-114／task-122／task-164 PC 端本地窗口壳**：走本机服务（127.0.0.1＋token）；路径＝**四步（照 C7：写档案（角色＋世界）→ 编译 → 看雷达图 → 同意／重来）**；**并接上对话一轮／呈现她／装了什么看得见／她自己的东西（日记·记忆·关系阶段）**。**不做美化**。',
    smoke,
    smoke2,
    smoke3,
    /** `task-164`：**世界·场景（S1b）** 的形态与**实跑读数**（两维强制必选、无默认值；缺一维 ⇒ 拒绝）。 */
    world,
    /** `task-164`：**初始化四步**的顺序读数（**照 C7 冻结文本**；机检按出现顺序核）。 */
    initSteps: {
      note: '四步顺序＝照 `team/spec-ui.md` §3 C7（**冻结件 `T-236`**，本单不碰该文件）',
      labels: INIT_STEP_LABELS,
      markers: ['data-dsh-step="1"', 'data-dsh-step="2"', 'data-dsh-step="3"', 'data-dsh-step="4"'],
      viewHtmlBytes: viewHtml.length,
      /** **只读查看类与初始化步骤结构分开**（页上"随便看"是**另一段**，不是四步之一）。 */
      readOnlySectionSeparate: viewHtml.includes('<h2>随便看'),
      /** **重来入口**：`/init/restart`（确认前可重来；**确认后拒绝**且**拒绝可见**）。 */
      restart: {
        entry: 'POST /init/restart',
        inPage: viewHtml.includes('/init/restart'),
        beforeConfirm: 'allowed',
        afterConfirmCode: (restartAfterConfirm.body as { result?: { code?: string } })?.result?.code ?? null,
        afterConfirmVisible: (restartAfterConfirm.body as { result?: { code?: string; note?: string } })?.result?.code === 'frozen-cannot-restart',
      },
    },
    /** **她自己的东西**（`task-122`）：三件**只读**；**每个面 `writes=[]`**。 */
    selfViews: {
      diary: { note: '日记（可读）：最近若干条＋时间', status: diary.status, view: resultOf(diary), writes: [] },
      memory: { note: '长期记忆（可读、不可改）：条目与既有字段（强度/激活）', status: memory.status, view: resultOf(memory), writes: [] },
      relation: { note: '关系阶段：**数值未定 ⇒ 如实"判不了"**（Q-011／G-012）', status: relation.status, view: resultOf(relation), writes: [] },
    },
    conversation: { note: '对话一轮（**只呈现回答**；界面无"操作她"的入口）', sentence: '今天过得怎么样？', status: turn.status, response: resultOf(turn)['response'] ?? null, injectionKeys: resultOf(turn)['injectionKeys'] ?? null },
    presentSurface: {
      note: 'C1「她此刻的样子」＝**只读**：表达断面＋痕迹＋当前装着的模块（**不做时间线回看**，OQ-1=A）',
      status: present.status,
      expression: resultOf(present)['expression'] ?? null,
      labels: resultOf(present)['labels'] ?? null,
      trace: resultOf(present)['trace'] ?? null,
      installed: resultOf(present)['installed'] ?? null,
      /** **呈现面里的写入口＝0**（③ 的读数） */
      writes: [],
    },
    pluginsView: {
      note: 'D2「装了什么看得见」＝逐项**名称＋是否启用**（可含版本号；**不展示插件内部细节**）',
      status: pluginsAgain.status,
      list: resultOf(pluginsAgain)['list'] ?? null,
      /** 【impl-ui · 改动②】这条读数**页上也看得见**（改前：只在 JSON 里，页面 HTML 无该段）。 */
      renderedInViewHtml: viewHtml.includes('装了什么看得见（D2／U-07'),
    },
    /** 【impl-ui · 改动①】C3 四类（**只读呈现**；页面锚 `data-dsh-category` 逐条对应）。 */
    uiFourCategories: {
      note: '类别名照抄 `team/spec-ui.md` §2.2（L53–L56，**转述件**）；`landsOn`＝该类在代码侧的**既有**落点（不自拟新面）',
      items: UI_FOUR_CATEGORIES,
      markersPresent: UI_FOUR_CATEGORIES.every((item) => viewHtml.includes(`data-dsh-category="${item.key}"`)),
    },
    service: { listen: service.address(), tokenKind: 'Bearer' },
    actions: {
      reads: READ_ACTIONS,
      writes: WRITE_ACTIONS,
      /** 既定两个动作（**初始化：写档案／确认**）＋（**对话一轮**） */
      established: ['POST /init/archive', 'POST /init/confirm', 'POST /turn'],
      /** 初始化内部步骤（编译／重来；**不新增业务写入面**） */
      initInternal: ['POST /init/compile', 'POST /init/restart'],
      /** **其它写入口**（期望 **0**） */
      otherWrites: WRITE_ACTIONS.filter((action) => !['POST /init/archive', 'POST /init/confirm', 'POST /turn', 'POST /init/compile', 'POST /init/restart'].includes(action)),
    },
    requiredItems,
    requiredPresent,
    // `fix-lines`（400 行红线）：`confirmPage` ＋ `readings` 两块的组装搬到 `cli/ui-shell-readings.ts`。
    ...buildReadings({ ...readingsInput, confirmedAtEpochSeconds: session.confirmedAtEpochSeconds }),
    viewHtmlBytes: viewHtml.length,
  });

  stdout.write(
    `[ui-shell] smoke=${String(smoke.allOk)};步骤=${smokeSteps.map((s) => `${s.step}:${String(s.status)}`).join(',')};` +
      `写入口=${String(WRITE_ACTIONS.length)}(其它=${String(WRITE_ACTIONS.length - 5)});V1–V8 在场=${String(requiredPresent)}/8;` +
      `确认后重来=${String((restartAfterConfirm.body as { result?: { code?: string } })?.result?.code ?? '?')};对话=${String(turn.status)};` +
      `她自己的东西=${smoke3.steps.map((s) => `${s.step}:${String(s.status)}`).join(',')}(writes=0);` +
      `世界两维=必选(拒绝码 ${worldRefusals.map((item) => String(item.code)).join('/')};两维齐=${String(worldComplete.ok)});` +
      `世界接线=落会话${String(world.wiredIntoSession)}/读回 ${String(world.readBack.nature ?? '(空)')}×${String(world.readBack.civ ?? '(空)')}/写 status=${String(world.carry.writeStatus)}` +
      `;四步=${INIT_STEP_LABELS.length}\n`,
  );
  exit(smoke.allOk && smoke2.allOk && smoke3.allOk ? 0 : 4);
} catch (error) {
  const code = error instanceof CliError ? error.code : 4;
  stderr.write(`[ui-shell] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(code);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
