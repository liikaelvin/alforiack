/**
 * adapters/ui-api-all.ts —— **唯一权威"服务组合"**（`task-159`）
 *
 * ## 为什么要有这个文件
 * `task-159` 撞出一个**产品级组合缺陷**：**各启动器挂载的路由集不一致** ⇒
 * 同一份客户端在不同"服务组合"下会 **404**（实测：`/self/diary` 在漏挂 self 组的服务上返回
 * `404 未暴露的路径`），而当时的机检**只读声明、不发真实请求**，看不出来。
 * ⇒ 从此**起服务一律用本文件的 `buildAllRoutes`**，**不再各自拼盘子**。
 *
 * ## 五组（缺一不可是口径，不是建议）
 * | 组 | 构造器 | 说明 |
 * |---|---|---|
 * | ui | `buildUiRoutes` | 只读呈现与初始化状态申报（`/present/self`、`/plugins`、`/init/*`…） |
 * | write | `buildWriteRoutes` | 初始化四步 ＋ 对话一轮（**服务端写入口恰 5 条**） |
 * | self | `buildSelfRoutes` | 她自己的东西（`/self/diary`、`/self/memory`、`/self/relation`） |
 * | pair | `buildPairRoutes` | 配对信息（`/pair/qr`；**只读、未鉴权**） |
 * | mobile | `buildMobileRoutes` | 手机页（`/mobile`；**只读、未鉴权**） |
 *
 * **免鉴权集恰为** `['GET /pair/qr', 'GET /mobile']`（Lead 已批准；**再加第三条必须走裁定**）。
 * **不改任何既有接口语义**：本文件只做**组合**。
 *
 * ## `p2`（R-031：改前 → 改后；**产品入口接 main**）
 * - **改前**：组合里**没有**生命周期事件的落点 ⇒ `app.open`／`app.close`／`tick` 在服务上**无一入口**。
 * - **改后**：多挂一组 `buildSignalRoutes`（三条 `GET`：`/app/open`／`/app/close`／`/tick`（外部路由名，沿用旧契约；
 *   〔H39·FA〕语义是「心跳档一拍」，代码内一律叫 `beat`）），只把请求翻成**信号**
 *   交给 `core/main.ts` 的 `pump()`。**是 `GET`、不加写入口**（`WRITE_ACTIONS` 一字未动）、**免鉴权集不变**
 *   （两条仍是 `['GET /pair/qr', 'GET /mobile']`；这三条要鉴权）。
 * - **五组读数不变**：`ui8/write5/self3/pair1/mobile1` 不含这一组，`ROUTE_GROUPS` 仍是五组。
 */

import { buildWriteRoutes, buildUiRoutes, buildSelfRoutes, buildSignalRoutes, createSignalBridge, defaultSignalLog, worldDialogueComposeOf, turnForOpenAi, type UiWriteApiConfig, type SelfViewConfig } from './ui-api.js';
// 〔R24〕OpenAI 兼容端点（`GET /v1/models`／`POST /v1/chat/completions`）：内部只包既有链（`turnForOpenAi`）。
import { buildOpenAiRoutes } from './openai-api.js';
// 〔H74〕现实同步读数口（天气取自现实／断网回退）。只在产品入口开启，见 `AllRoutesConfig.weatherRealityEnabled`。
import { createWeatherRealityReadout } from './ui-api-wx.js';
import { buildPairRoutes, type PairRouteConfig } from './ui-api-pair.js';
import { buildMobileRoutes, type MobilePageConfig } from './ui-api-mobile.js';
import { buildProactiveRoutes } from './ui-api-proactive.js';
import { buildHeartbeatRoutes, type HeartbeatRunInput } from './ui-api-heartbeat.js';
// 〔H42·V4〕心跳一拍的 main 端模块 id（回执片区名；本件只用它做**读回**，不 import 模块实现）。
import { HEARTBEAT_BEAT_MODULE_ID } from '../core/modules/heartbeat-beat.js';
// `B`：**启动界面三条 `GET`**（`/boot`／`/boot/state`／`/boot/skip`）——A 单 §3 实测"常量在用、路由表里没有"
//   ⇒ 本单把它们挂进**唯一权威组合**。事实来源＝`./ui-api-boot-facts.ts`（读既有 `hibernate` 缓存片区），
//   调用方也可用 `bootFacts` 覆盖（自测／换数据源）。
import { buildBootRoutes, type BootFacts } from './ui-api-boot.js';
import { bootFactsOfHibernate } from './ui-api-boot-facts.js';
// 〔R37〕**建档案页的三条后端 ＋ 一条只读查回**（人格侧写／长文渲染／确认落库）。
//   写入口纪律：`WRITE_ACTIONS` 一字未动（仍恰 5 条），新增的三条写路由登记在 `ui-api-r37.ts:R37_WRITE_ACTIONS`。
import { buildR37Routes } from './ui-api-r37.js';
import { buildCognitionRoutes } from './cognition-api.js';
// 〔B-24〕**`GET /absence/traces`**：「你不在的时候」痕迹（`DECISIONS #61`／`#63`／`#66`）。
//   只读：动作记录（`memory.json:entries[]` 的 `kind:'action'`）＋轮档里 `origin:'idle'` 的对话；
//   日记内容永不出现（读侧根本没有那条路）。写侧＝`adapters/absence-wire.ts:appendAbsenceAction`（不是路由）。
import { buildAbsenceRoutes } from './ui-api-absence.js';
// 〔UI-逻辑〕**`GET /chat/log`**：聊天记录回放（一档案一份 `app/runtime/chat-log.json`）。
//   只读（`WRITE_ACTIONS` 一字未动）；写入点在既有的 `POST /turn` 内部（`chat-log-wire.ts:appendChatLines`）。
import { buildChatLogRoutes } from './ui-api-chat-log.js';
// 〔量速·可见〕**`GET /turn/state`**：这一轮做到哪一步（只读、进程内）。
import { buildTurnEventRoutes, buildTurnStateRoutes } from './turn-progress.js';
import { MAIN_CACHE_ROOT } from './ui-api-wired.js';
// 〔B-19〕本进程那只钟的登记口（`buildAllRoutes` 是「有钟的那条装配」⇒ 由它登记 `config.clock`）。
import { installClockSource } from '../core/clock-holder.js';
import { readSnapshotRaw, SNAPSHOT_FILE } from '../core/snapshot.js';
import { buildRequestRoutes, createProductRequestDispatcher } from './request-route.js';
import { personaOfArchive } from '../core/derive/live-persona.js';
import type { ServiceRoute } from './local-service.js';

/** 组合所需的全部配置（＝五组配置的并集 ＋ 两条只读事件口）。
 *  `w-hb` **补**一个**可选**字段 `persona`：心跳那一路「真开口」要人设原文。**`X4` 起不再是断点**：
 *  不给 ⇒ `buildAllRoutes` 用 `personaProviderOf(snapshotPath ?? SNAPSHOT_FILE)` 从断面档案现算
 *  （`derive/live-persona.ts`）；现算不出来 ⇒ 心跳回显式注记「缺档案 persona ⇒ 不开口（不代人设）」。 */
export type AllRoutesConfig = UiWriteApiConfig &
  SelfViewConfig &
  Pick<PairRouteConfig, 'serviceId' | 'hosts' | 'hostsProvider' | 'handshakePath'> &
  Pick<MobilePageConfig, 'protocolVersion'> & {
    readonly persona?: () => string;
    /**
     * `B`：启动界面的**事实**来源（可选）。不给 ⇒ 读既有 `hibernate` 缓存片区
     * （`<cacheRoot ?? app/runtime/cache>/hibernate.json`，写者是 `core/hibernate.ts`）。
     * 给了就**整份照用**（自测／换数据源；本件不合并两份事实）。
     */
    readonly bootFacts?: () => BootFacts;
    /**
     * 〔R37〕建档案页那两个落点的**显式覆盖**（都可选）：
     * - 不给 ⇒ 记忆库＝产品读口 `app/runtime/memory.json`（`turn-assembly.ts:RUNTIME_MEMORY_FILE`）、
     *   认知层＝`app/runtime/cognition.json`；
     * - 门禁／自测指到 `_tmp/**` ⇒ 不碰真实运行态。
     */
    readonly memoryPath?: string;
    readonly cognitionPath?: string;
    /**
     * 〔R69〕认知层**副状态**落点（工作窗口＋便签；缺省＝`app/runtime/cognition-side.json`）。
     * 不给 ⇒ 走 `adapters/cognition-side-store.ts:cognitionSideFile()` 的缺省；给 ⇒ 让自测／门禁不碰真实运行态。
     */
    readonly sidePath?: string;
    /**
     * 〔H74〕**现实同步**是否接上（缺省＝不接）。
     * - 不给／`false` ⇒ `/app/open`／`/tick` 响应**逐字不变**（`app/scripts/check-routes.mjs` 自搓配置、
     *   不给这一格 ⇒ 门禁**不触网**）；
     * - `true` ⇒ 挂 `createWeatherRealityReadout({clock, cacheRoot, statePath})`（产品入口＝`cli/ui-shell.ts`）。
     * 这是**开关**不是数值：15 分钟与端点都在 `adapters/weather-reality.ts`（所有者裁定），本层不另定。
     */
    readonly weatherRealityEnabled?: boolean;
    /**
     * 〔H76〕**用户开关**：是否同步现实天气（缺省＝开，口径在 `adapters/ui-api-wx.ts` 的
     * `readWeatherSyncSetting`／`WEATHER_SYNC_DEFAULT`）。
     * - `false` ⇒ 读数块**照出**，但 `source='推算'`、IP／天气端点**零请求**（全走本地马尔可夫／种子）；
     * - 缺省／`true` ⇒ 现行为。
     * **与 {@link AllRoutesConfig.weatherRealityEnabled} 是两级门**：前者管「块挂不挂」，本格管「挂上后触不触网」。
     * 本层只转发，不做判定（判定只在 `ui-api-wx.ts` 一处）。
     * 〔R78〕同一格现已声明在 `UiApiConfig.weatherSync`（`/turn` 的抓取那一步也要看见它）；这里保留是为了
     * 不动 H76 的文档与调用方写法，类型逐字相同。
     */
    readonly weatherSync?: boolean;
    /**
     * 〔R24〕**OpenAI 兼容端点**的挂载配置（可选；不给 ⇒ 两条 `/v1/*` 路由**不挂**，既有组合逐字不变）。
     * - `modelId`：对外的模型 id（DSH provider 的 `models[].id`）；
     * - `deadlineSeconds`：**宿主给的**每轮预算（绝对截止时刻＝读钟＋它；产品侧不发明步长）；
     * - `ownedBy`：OpenAI `owned_by`（可选）。
     * 内部说话仍是**同一条链**：`turnForOpenAi`（＝`POST /turn` 的 `turnHandler`），本组合不新造逻辑。
     */
    readonly openAi?: { readonly modelId: string; readonly deadlineSeconds: number; readonly ownedBy?: string };
  };

/**
 * `X4`（总表 `M4`）：**默认 persona 取用口**——按断面 `character.archive`（六字段是输入／状态，瘦身后仍落盘）
 * 现算一次人设原文，算式只有 `core/derive/live-persona.ts:personaOfArchive` 一处（与 `/turn` 同一个出口）。
 *
 * - 现算不出来（断面缺／档案不是认得的形状）⇒ 返回 `''`：心跳那一路的既有**显式**注记
 *   「有穿越但缺档案 persona ⇒ 不开口（不代人设）」照旧生效。**不新增 500、不编人设**。
 * - 只在真开口那一刻被调（`adapters/ui-api-heartbeat.ts:beatDeps`）；不写盘、不缓存派生串。
 */
export function personaProviderOf(snapshotFile: string = SNAPSHOT_FILE): () => string {
  return () => {
    const raw = readSnapshotRaw(snapshotFile);
    if (raw === null) return '';
    const character = raw['character'];
    const archive = typeof character === 'object' && character !== null && !Array.isArray(character)
      ? (character as Record<string, unknown>)['archive']
      : undefined;
    try { return personaOfArchive(archive).persona; } catch { return ''; }
  };
}

/** 〔请求协议〕一个进程一个调度器（单队列＋幂等＋审计）：路由与出话前的依赖等待共用同一实例。 */
function requestDispatcherOf(config: AllRoutesConfig) {
  return createProductRequestDispatcher({
    clock: config.clock,
    ...(config.snapshotPath === undefined ? {} : { snapshotPath: config.snapshotPath }),
    ...(config.cacheRoot === undefined ? {} : { cacheRoot: config.cacheRoot }),
  });
}

/** **唯一权威组合**：五组一次性挂齐（顺序固定，便于读数比对）。 */
export function buildAllRoutes(config: AllRoutesConfig): readonly ServiceRoute[] {
  const serviceId = config.serviceId; const protocolVersion = config.protocolVersion;
  /**
   * 〔B-19·**装配根因修复**〕`config.clock` **就是**本进程那只钟，进本件的第一件事就是把它**登记**到
   * `core/clock-holder.ts`——与 `createMain` 登记的是**同一个实例**（`ui-api-wired.ts:1143` 的
   * `createWiredMain({ clock: config.clock })`），故重复登记幂等、`replaces` 不涨。
   *
   * 为什么根因在这一格、不在某个检查脚本：`clock-holder` 有没有钟，改前**只由「建没建 main」决定**——
   * 而 main 在装配里是**懒建**的（`createSignalBridge` 起第一条信号才建）。于是「手上有 `config.clock`、
   * 但那一刻还没建 main」的调用方（门禁 `check-routes`／`check-snapshot`／`smoke-chain`，以及任何先起
   * 服务再敲 `/init/archive → /init/confirm` 的脚本）都会撞上 `[clock-holder] … 本进程没有登记时钟`。
   * 本件是**唯一权威组合**（起服务一律走它）⇒ 在这里登记，等于「有钟的那条装配」自动覆盖全部消费者；
   * `check-routes.mjs` 一字未改（它第 420 行调的就是本函数）。
   * 不新造钟、不兜底：登记的就是 `config.clock`（`UiWriteApiConfig.clock` 是**必填** `ClockSource`）。
   */
  installClockSource(config.clock, 'buildAllRoutes');
  // `X4`（总表 `M10`）：**缓存根一处定默认**。改前各消费点各自 `?? MAIN_CACHE_ROOT`
  // （`ui-api.ts:498/583`、本件 `:90`、`ui-api-wired.ts:178`）⇒ 写法并存：生命周期口转发、proactive／heartbeat 口不转发。
  // 现在本件把**同一个根**分派给每组（`all.cacheRoot` 恒为定值），下游不再各自兜默认。
  const cacheRoot = config.cacheRoot ?? MAIN_CACHE_ROOT;
  const all: AllRoutesConfig = { ...config, cacheRoot, requestDispatcher: requestDispatcherOf(config) };
  // `X4`（总表 `M9`）：断面路径**原样转发**——改前 `/proactive`／`/heartbeat` 只拿 `clock`，
  // 只能读全局默认断面（`M1` 修好后无法用不同断面自测）。`snapshotPath` 是装配配置里既有的那一个键（不新增 API 面）。
  const snapshotFile = config.snapshotPath;
  // `X4`（总表 `M4`）：`persona` 由装配**从档案取**；调用方显式给了就用调用方的（注入优先）。
  const persona = config.persona ?? personaProviderOf(snapshotFile ?? SNAPSHOT_FILE);
  return [
    ...buildUiRoutes(all),
    ...buildRequestRoutes({ clock: all.clock, cacheRoot, ...(snapshotFile === undefined ? {} : { snapshotPath: snapshotFile }) }),
    // 〔R37〕建档案页的后端（`GET/POST /init/profile`｜`POST /init/render`｜`POST /init/render/confirm`｜`GET /init/render/state`）。
    //   模型口＝装配里**同一个** `llm`（产品入口是 `createProductModel`：端点／模型名运行时经 DSH 配置取）；
    //   时钟＝装配里**同一个** `clock`。落点都走既有写口（`memory-store.writeMemoryEntries`／`cognition.writeCognitionUnique`）。
    ...buildR37Routes({
      llm: all.llm,
      clock: all.clock,
      // 〔R50〕会话原样转发（**可选**）：`/init/profile` 当次算出的那一份存进 `session.initProfile`，
      //   确认那一刻落进断面 `initParams`（`core/init/init-params.ts`）。写配置里恒有 `session`、只读配置里可能没有。
      ...(all.session === undefined ? {} : { session: all.session }),
      ...(all.memoryPath === undefined ? {} : { memoryPath: all.memoryPath }),
      ...(all.cognitionPath === undefined ? {} : { cognitionPath: all.cognitionPath }),
    }),
    // `rate-wire`：**`GET /proactive`**（页面重新聚焦事件 ⇒ 刷新一次主动表达率）。
    // **不改五组语义、不加写入口**（它是 GET，`WRITE_ACTIONS` 一字未动）；只多挂一条只读刷新口。
    ...buildProactiveRoutes({ clock: all.clock, ...(snapshotFile === undefined ? {} : { snapshotFile }) }),
    // `w-hb`：**`GET /heartbeat`**（页面可见循环的**一拍**：结算 → 判断 → 有 `proactive_cross` 才开口）。
    // 与上面同形：**GET、不加写入口**（`WRITE_ACTIONS` 一字未动）；不可见时它在服务端直接回「不跳」。
    // 〔H42·V4〕**这一条已并进 main**（H39 只把它登记成 `SECOND_EXECUTOR_ROUTES` 常量 ⇒ 登记≠收归）：
    //   本路由只做「可见性闸 ＋ 把这一拍翻成 `s14.time` 信号」，处理由 `createSignalBridge(...).run` 的
    //   `enqueue`→`pump()` 派发给 main 端模块 `heartbeat-beat`（结算／开口／甲案交付／断面经 `main.io` 写回）。
    //   整拍因此有 `seq`；**没有第二条「入口自己结算」的路**（`runBeat` 是必填格，缺即建路由抛）。
    ...buildHeartbeatRoutes({
      clock: all.clock,
      ...(snapshotFile === undefined ? {} : { snapshotFile }),
      runBeat: (input: HeartbeatRunInput) => createSignalBridge({
        clock: all.clock,
        log: all.log ?? defaultSignalLog,
        dialogue: worldDialogueComposeOf(all),
        cacheRoot,
        readouts: [HEARTBEAT_BEAT_MODULE_ID],
        // 〔H42·V4〕把「一拍要有哪些能力」交给装配：人设现取（缺 ⇒ 如实不开口）、模型口原样转发。
        heartbeat: {
          ...(all.llm === undefined ? {} : { llm: all.llm }),
          persona,
          ...(snapshotFile === undefined ? {} : { snapshotFile }),
        },
      }).run({
        event: 'tick',
        payload: {
          at: input.at,
          trigger: input.trigger,
          ...(input.deadlineEpochSeconds === null ? {} : { deadlineEpochSeconds: input.deadlineEpochSeconds }),
        },
      }),
    }),
    ...buildWriteRoutes(all),
    // `C1`：**生命周期事件的入口**（`app.open`／`app.close`／`tick` ⇒ 信号 ⇒ `createWiredMain` 的 `pump()`）。
    // 与上面两条同形：**GET、不加写入口**；装配是 `/turn` 那**同一个** `createSignalBridge`
    //   （世界消息的出话体＝`worldDialogueComposeOf(config)`，与 `/turn` 同一条链）⇒ `world.said` 在这条入口上真有人接。
    // 〔H62〕保险库的钥来自**建档那一步**写的初始化件 ⇒ 生命周期路由**不再传状态文件路径**
    //（改前把 `statePath` 当保险库种子来源透传，H62 起那一格整条删除；各入口不各自派钥）。
    ...buildSignalRoutes({
      clock: all.clock,
      dialogue: worldDialogueComposeOf(all),
      cacheRoot,
      ...(all.log === undefined ? {} : { log: all.log }),
      // 〔H74〕现实同步**只在产品入口开启**（`weatherRealityEnabled:true`）；门禁自搓配置不给这格 ⇒ 不触网。
      // 〔H76〕`weatherSync` 只**转发**（缺省＝开，判定在 `ui-api-wx.ts`）：`false` ⇒ 块照出但零外网、`source=推算`。
      ...(all.weatherRealityEnabled === true
        ? {
          weatherReality: createWeatherRealityReadout({
            clock: all.clock,
            cacheRoot,
            statePath: all.statePath,
            ...(all.weatherSync === undefined ? {} : { weatherSync: all.weatherSync }),
          }),
        }
        : {}),
    }),
    ...buildSelfRoutes(all),
    ...buildPairRoutes({
      serviceId,
      hosts: all.hosts,
      handshakePath: all.handshakePath,
      protocolVersion,
      ...(all.hostsProvider === undefined ? {} : { hostsProvider: all.hostsProvider }),
    }),
    ...buildMobileRoutes({ serviceId, protocolVersion }),
    // `B`：**启动界面**三条 `GET`（`/boot` 页｜`/boot/state` 读数｜`/boot/skip` 跳过）。
    //   为什么挂在这里：A 单 §3 实测 `BOOT_PATH`／`BOOT_STATE_PATH`／`BOOT_SKIP_PATH` 三个常量**在用**（页面脚本
    //   里 `fetch('/boot/state')`／`fetch('/boot/skip')`），但 `buildBootRoutes` **零外部引用** ⇒ 页面一打就 404。
    //   **全是 `GET`**（`WRITE_ACTIONS` 一字未动，仍恰 5 条）；**免鉴权集不变**（这两条要 Bearer）；
    //   轮转间隔**不给常量**（`nextPollMs` 不传 ⇒ 读数里 `null`，页面不排下一拍——毫秒数文档未载）。
    ...buildBootRoutes({
      facts: all.bootFacts ?? (() => bootFactsOfHibernate(cacheRoot)),
    }),
    // 〔DECISIONS #81〕**认知层两条产品路由**：`GET /cognition/read?part=`（她读整份／只取一块）、
    //   `POST /cognition/note`（她写便签）。写工作窗口那条（`POST /hand/work`）随工作块删除。
    //   写入口纪律：`adapters/ui-api.ts:WRITE_ACTIONS` 一字未动（仍恰 5 条），写路由登记在
    //   `cognition-api.ts:COGNITION_WRITE_ACTIONS`（与 R37 同形）。
    ...buildCognitionRoutes({
      clock: all.clock,
      ...(all.cognitionPath === undefined ? {} : { cognitionPath: all.cognitionPath }),
      ...(all.sidePath === undefined ? {} : { sidePath: all.sidePath }),
    }),
    // 〔B-24〕**`GET /absence/traces`**：「你不在的时候」痕迹。
    //   - **只读**（`GET`，`WRITE_ACTIONS` 一字未动）；
    //   - 落点全部走产品既有件：记忆库＝`memoryPath` ?? `app/runtime/memory.json`、轮档＝`app/runtime/turns`、
    //     `lastSeenAt`＝`cacheRoot` 里的既有休眠片区；
    //   - 钟用装配里**同一个** `all.clock`（`to` 缺省才用），不另取系统钟。
    ...buildAbsenceRoutes({
      ...(all.memoryPath === undefined ? {} : { memoryFile: all.memoryPath }),
      cacheRoot,
      now: () => all.clock.now().epochSeconds,
    }),
    // 〔UI-逻辑〕**`GET /chat/log`**：这一档案里说过的话（他说的 ＋ 她说出来的）。
    //   - **只读**（`GET`，`WRITE_ACTIONS` 一字未动，仍恰 5 条）；文件不在 ⇒ `lines:[]`、200；
    //   - 与 `/absence/traces` 并行：那支是她独自待着的留痕，这支是一轮一轮的对话；页面按时刻并成一条流。
    ...buildChatLogRoutes(),
    // 〔量速·可见〕**`GET /turn/state`**：这一轮她现在做到哪一步（进程内只读，不落盘）。
    //   页面在等 `/turn` 回来的这几秒里轮询它，显示「她在想 / 她在记」，而不是只有一个「正在输入…」。
    ...buildTurnStateRoutes(),
    // 〔量速·可见〕**`GET /turn/events`**（只读 SSE）：阶段一变就推一帧，页面不必再轮询。
    ...buildTurnEventRoutes(),
    // 〔R24〕**OpenAI 兼容端点**（可选挂载）：`GET /v1/models`＋`POST /v1/chat/completions`。
    //   - 说话**不另写**：`turnForOpenAi(all, …)` 就是 `POST /turn` 的同一个 `turnHandler`（同一条 main 泵）；
    //   - **不新增免鉴权面**：两条都要 Bearer（`local-service.ts` 的 `UNAUTH_ROUTES` 一字未动）；
    //   - **不给 `openAi` 就不挂**：既有入口/门禁的路由表逐字不变（不发明模型 id、不发明预算）。
    ...(all.openAi === undefined
      ? []
      : buildOpenAiRoutes({
        modelId: all.openAi.modelId,
        deadlineSeconds: all.openAi.deadlineSeconds,
        ...(all.openAi.ownedBy === undefined ? {} : { ownedBy: all.openAi.ownedBy }),
        clock: all.clock,
        turn: (input) => turnForOpenAi(all, input),
      })),
  ];
}

/** 五组的**组名**（机检读数用；`DF-013` 逐组断言解析数 >0）。 */
export const ROUTE_GROUPS: readonly string[] = ['ui', 'write', 'self', 'pair', 'mobile'];

/**
 * 〔H39·FA·A①〕**main 之外的第二执行器清单**（〔H42·V4〕**已清空**）。
 *
 * 判据原文（`h39-A.md` A①）：触发器只有两类（外部／定时），且**都走 main 同一入口**；「有没有第三条不经过
 * main 的入口」是判据。
 *
 * 历史（H39）：`GET /heartbeat` 曾是唯一一条——不 `createSignalBridge`／不 `enqueue`／不 `pump`／整跳无 `seq`，
 * `settleAtEntry`（写断面 `character.proactive.settle`）＋`writeSnapshot`（断面落盘）＋开口那一次模型调用
 * 全在入口里做，因此这条数组里登记着 `'GET /heartbeat'`。**登记不等于收归**（`h39-V.md:19`）。
 *
 * 现在（H42·V4）：处理搬进 main 的模块层 `core/modules/heartbeat-beat.ts`（`s14.time` 的监听者，
 * 端口由 `createWiredMain({ timeStep })` 注入），`GET /heartbeat` 只负责可见性闸 ＋ 把请求翻成信号
 * （`enqueue`→`pump()`），整拍有 `seq`、断面经 `main.io.writeText('snapshot', …)` 落盘。
 * ⇒ 本清单**为空**；「已并入 main」这件事的可核读数是模块 id `heartbeat-beat` 与 `/heartbeat` 响应里的
 * `signal.path='wired-main:pump'` ＋ `signal.seq`（不是这条数组）。
 *
 * 其余两条候选仍不在此列，理由逐条（H42·V4 核过）：`GET /proactive` 是只读刷新（不写盘、无定时器）；
 * `body.legacyTurn` 是同一条 main 派发进来的旁路（`adapters/ui-api.ts` 的 `LEGACY_TURN_BYPASS`）。
 */
export const SECOND_EXECUTOR_ROUTES = [] as const;
