/**
 * core/main-wired-register.ts —— `createWiredMain` 的**登记清单**：按 T1 §7 的顺序把
 * 生命周期（支持库扩展点）／休眠／世界对话／自主行动／日记／8 段链／入口模块／时间步逐条 push 进 `specs`，
 * 并逐条登记进 main；每条的 note 就是 `wiring()` 上读得到的那一句话。
 */
import { hibernateModule, WORLD_REPLY_SIGNAL } from './hibernate.js';
import { DIARY_TRIGGER_MODULE_ID, createDiaryTriggerModule, type DiaryTriggerOptions } from './diary/trigger.js';
import { SUPPORT_BINDINGS, registerSupportEntries } from './support-dispatch.js';
import { SUPPORT_ACTIONS } from './support-catalog.js';
import type { Main } from './main-types.js';
import type { TriggerModuleReport, TriggerModuleSpec } from './main-trigger-types.js';
import type { TriggerWiringOptions } from './main-trigger-options.js';
import type { WiredGlue, WiredMainDeps } from './main-wired.js';
import { selfActModule } from './main-self-act.js';
import { worldDialogueModule, DIALOGUE_MODULE_ID } from './main-dialogue-module.js';
import { TIME_STEP_MISSING_INPUTS, timeStepModule } from './main-time-step.js';
import { wireTriggerModule } from './main-trigger-wire.js';

/** 一整套待登记模块＋note 表＋扩展点登记结果。 */
export interface WiredSpecs {
  readonly specs: TriggerModuleSpec[];
  readonly notes: Map<string, string>;
  readonly support: ReturnType<typeof registerSupportEntries>;
}

/** 按原顺序建 `specs`：扩展点条目 → hibernate → dialogue → self-act → diary → 8 段 → extra → time-step。 */
export function buildWiredSpecs(deps: WiredMainDeps, options: TriggerWiringOptions, main: Main, glue: WiredGlue): WiredSpecs {
  const specs: TriggerModuleSpec[] = [];
  const notes = new Map<string, string>();
  // 〔TASK-SUPPORT-GAPS·H1〕登记走支持库扩展点（目录 S07＋SUPPORT_BINDINGS）；报告面仍由 specs 现算，不另造第二张表。
  const support = registerSupportEntries(main, SUPPORT_BINDINGS, SUPPORT_ACTIONS, options);
  specs.push(...support.active.map((b) => { notes.set(b.id, b.note ?? ''); return { id: b.module.id, on: [...b.module.on], requires: [...b.module.requires], provides: [...b.module.provides], handle: b.module.handle }; }));
  addHibernateSpec(options, specs, notes);
  addDialogueSpec(options, specs, notes);
  addSelfActSpec(options, specs, notes);
  addDiarySpec(options, specs, notes);
  addTurnChainSpecs(deps, specs, notes, glue);
  addExtraSpecs(options, specs, notes);
  addTimeStepSpec(deps, specs, notes, glue);
  return { specs, notes, support };
}

/** `hibernate`（T6）：缺省挂；两个注入缝原样转发，没给就按 T6 的口径记 `undetermined`。 */
function addHibernateSpec(options: TriggerWiringOptions, specs: TriggerModuleSpec[], notes: Map<string, string>): void {
  if (options.hibernate === false) return;
  const config = options.hibernate === undefined ? {} : options.hibernate;
  const module = hibernateModule(config);
  specs.push({ id: module.id, on: [...module.on], requires: [...module.requires], provides: [...module.provides], handle: module.handle });
  notes.set(module.id, `T6：按触发器名监听 app.open／app.close；回溯入睡＋补演＋两条世界提示。注入缝 driftStep=${config.driftStep === undefined ? '未给（补演 wait 段记 undetermined）' : '已给'}／shockJudge=${config.shockJudge === undefined ? '未给（复苏冲击记 undetermined）' : '已给'}。`);
}

/** `R2`：世界消息的对话模块——登记归产品装配（本函数）；出话体由入口注入。 */
function addDialogueSpec(options: TriggerWiringOptions, specs: TriggerModuleSpec[], notes: Map<string, string>): void {
  if (options.dialogue === false) return;
  if (options.dialogue === undefined) {
    throw new Error(`createWiredMain 缺世界消息对话模块的出话体（triggers.dialogue.compose）：${WORLD_REPLY_SIGNAL} 进链后没人出话（要显式关掉请给 triggers.dialogue=false）`);
  }
  const module = worldDialogueModule({ compose: options.dialogue.compose });
  specs.push(module);
  notes.set(module.id, `R2：世界消息的对话模块（on:['${WORLD_REPLY_SIGNAL}']）——入参经 dialogueRequestOf 归一（与 user.said 逐字段同形），交出话体产回应文本并写片区 ${DIALOGUE_MODULE_ID}；不产话、不调模型。`);
}

/** `self-act`（T5）：**不给就不挂**（要的 config／断面／话题都是调用方口径）。 */
function addSelfActSpec(options: TriggerWiringOptions, specs: TriggerModuleSpec[], notes: Map<string, string>): void {
  if (options.selfAct !== undefined && options.selfAct !== false) {
    const module = selfActModule(options.selfAct);
    specs.push(module);
    notes.set(module.id, 'T5：app.open 起算冷却（口径 0.7）＋ s7.affection 后判是否开口；开口则 emits intent（折到 turn.open，名字进 payload.event）。');
  }
}

/** `F2`：日记的触发＋登记——缺省挂（`app.open` 上每次都落一条 `kind=diary`；无欠账不写）。 */
function addDiarySpec(options: TriggerWiringOptions, specs: TriggerModuleSpec[], notes: Map<string, string>): void {
  if (options.diary === false) return;
  const config: DiaryTriggerOptions = options.diary === undefined ? {} : options.diary;
  const module = createDiaryTriggerModule(config);
  specs.push(module);
  const cut = config.dayCut === undefined || config.dayCut === null
    ? '读 app/data/refresh-config.json 的 dayCut（严格读，缺字段即抛）'
    : `注入（offsetHours=${String(config.dayCut.offsetHours)}／splitHour=${String(config.dayCut.splitHour)}）`;
  const writer = config.writeDiary === undefined || config.writeDiary === null
    ? '未注入（欠账只登记不写，理由写进 reason）'
    : '已注入';
  notes.set(module.id, `F2：app.open 上判「日切欠账＋空闲≥3 分钟」→ 补写一天；**无论写没写都往片区 ${DIARY_TRIGGER_MODULE_ID} 落一条 kind=diary**（ok／skipped＋reason）。日切口径=${cut}；写入体=${writer}。`);
}

/** `S1`：8 段各自是一个模块——登记在 `diary` 之后、入口 `turn`（`options.extra`）之前。 */
function addTurnChainSpecs(deps: WiredMainDeps, specs: TriggerModuleSpec[], notes: Map<string, string>, glue: WiredGlue): void {
  for (const spec of glue.createTurnChainSpecs(deps.turnChain ?? {})) {
    specs.push(spec);
    notes.set(spec.id, spec.id === glue.turnChainGuardId
      ? 'S1：链尾守卫——核对本条信号（user.said）上 8 段的片区记录是否齐全；缺谁报谁（注销任一段必红）。'
      : 'S1：设计 8 段之一（wall／appraisal／emotion／affection／expression／speech／turn-write／memory-write）；只做自己那段，经片区交接；上游缺记录 ⇒ 报上游模块名。');
  }
}

/** 入口自己的模块（例：`turn`）；本层只按名字接线，不替它判。 */
function addExtraSpecs(options: TriggerWiringOptions, specs: TriggerModuleSpec[], notes: Map<string, string>): void {
  for (const extra of options.extra ?? []) {
    specs.push(extra);
    notes.set(extra.id, '入口给的模块（本层只按名字接线，不替它判）。');
  }
}

/**
 * `X3`（`M11`）：`s14.time` 必须有人在听——没有实现体也要在场并如实报「本拍没做事」，不许静默空转。
 * 〔H42·V4〕注入了 `deps.timeStep` 端口 ⇒ 登记实现体（`heartbeat-beat`）；同一信号只留一个监听者。
 */
function addTimeStepSpec(deps: WiredMainDeps, specs: TriggerModuleSpec[], notes: Map<string, string>, glue: WiredGlue): void {
  const injected = deps.timeStep;
  const module = injected === undefined ? timeStepModule() : glue.createHeartbeatBeatSpec(injected);
  specs.push(module);
  notes.set(module.id, injected === undefined
    ? `X3（M11）：\`s14.time\` 的时间步监听者；**本层无实现体**（缺 ${String(TIME_STEP_MISSING_INPUTS.length)} 类入参）⇒ 每拍落一条 \`status=unimplemented\` 的回执，不静默空转。`
    : 'H42·V4：`s14.time` 的时间步监听者是**实现体**（心跳档一拍：结算 → 判断 → 有 proactive_cross 才开口 → 甲案交付 → 断面经 main.io 写回）；端口由装配注入，整拍在 pump 里跑、有 seq。');
}

/** 逐条登记进 main（扩展点已登记的按模块 id 跳过；报告面仍逐条留一行）。 */
export function registerWiredSpecs(main: Main, support: WiredSpecs['support'], specs: readonly TriggerModuleSpec[], notes: Map<string, string>): TriggerModuleReport[] {
  const registered: TriggerModuleReport[] = [];
  for (const spec of specs) {
    const wired = wireTriggerModule(spec);
    if (!support.active.some((b) => b.module.id === spec.id)) main.register(wired);
    registered.push({ id: spec.id, listens: [...spec.on], carriers: [...wired.on], note: notes.get(spec.id) ?? '' });
  }
  return registered;
}
