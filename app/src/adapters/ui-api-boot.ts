/**
 * adapters/ui-api-boot.ts —— **启动界面**（补演／复苏／跳过）的**唯一落点**（T7）
 *
 * ## 本件只做界面，不做判定
 * 「满 5 天 ⇒ 入睡」「补演分两段」「复苏是否冲击」是 `core/hibernate.ts`（T6）与 `core/lifecycle.ts`（T2）的判定；
 * 本件只吃它们给的**事实**（`BootFacts`：还在不在冬眠、补演走到哪一段、冬眠多久、她留下的告别），
 * 翻成**一个界面状态机**＋一页 HTML＋三条 `GET` 路由。
 *
 * ## 状态机（4 态；「跳过」是**边**，不是态）
 * ```
 *   idle ──有补演欠账──▶ catchup ──补齐──▶ revive ──▶ chat
 *     └────没有补演/复苏────▶ chat            （hibernating=false 时不经 revive）
 *   catchup ──跳过──▶ chat   ／  revive ──跳过──▶ chat
 * ```
 * - `idle`：**核心还没说"事实就绪"**（`factsReady` 不是 `true`）⇒ 只说「检查中」，不猜、不显示时长（fail-closed）。
 * - `catchup`：补演进行中（他／睡着两段）⇒ **进度**＋**入睡那句**。
 * - `revive`：补演补齐且**仍在冬眠标记下**⇒ **入睡那句＋复苏那句**（时长由核心给）。
 * - `chat`：进聊天。跳过后也是 `chat`，但**欠账照旧带出**（`skipBoot().debt`）；进 `chat` ⇒ **启动块整块退场**
 *   （`<section id="boot">` 带 `hidden`）＋聊天区去 `hidden`——服务端 `bootSectionHtml` 与页内 `paint()` **两处**都做。
 *
 * ## 成品 vs 模板
 * 世界句**只有填好的**才当成品（`filled:true`）；`filled:false`（核心没给时长）**不冒充成品**：
 * 渲染成 `data-dsh-boot-template="1"` 的模板块，旁边写明「占位未填、本件不编示例数」（服务端与页内同口径）。
 *
 * ## 数值纪律（本件**一个数都不造**）
 * - 5 天／3 天／10 分钟等阈值**不在本件**：住在 `app/data/lifecycle-params.json`（T6 建）。
 * - 冬眠时长由核心给；**没给就如实 `filled:false`**（不补 0、不改句）。
 * - 进度＝`done/total`；**段数未知 ⇒ `progress:null`**（页面写「进度未定」）。
 *
 * ## 写入口纪律
 * 三条路由**全是 `GET`**：`/boot`（页）／`/boot/state`（读数）／`/boot/skip`（跳过）。服务端写入口仍**恰 5 条**
 * （`WRITE_ACTIONS` 未动）；**跳过不写盘**——欠账不归本件清，只把「还没走的段」原样交回（T8：别拿它去清欠账）。
 * ⚠️ **未决**：跳过会改本进程内存态却是 `GET`；本件只做到「不是服务端写入口」，语义上仍是一次状态变更（见报告未决项）。
 *
 * ## 要在分派表里注册什么（T8 做，本件不碰 `core/main.ts`）
 * 1. `buildBootRoutes({ facts, onSkip, nextPollMs? })` → 挂进 `buildAllRoutes`（上述三条 `GET`）。
 * 2. `facts` 从 `core/lifecycle.ts` ＋ `core/hibernate.ts` 取（本件不读盘、不读参数文件），**必须含 `factsReady:true`**。
 * 3. 信号：本件**不消费也不产出信号**（启动界面是一页，不是信号）。
 */

import type { ServiceRoute } from './local-service.js';

/** 页面路由（原样发回 HTML；`raw:true`）。 */
export const BOOT_PATH = '/boot';
/** 读数路由（只读；页面轮转它推进度）。 */
export const BOOT_STATE_PATH = '/boot/state';
/** 跳过（**`GET`**：不是服务端写入口；**不写盘**）。 */
export const BOOT_SKIP_PATH = '/boot/skip';

/** 页面标记（机检用：启动块上有它）。 */
export const BOOT_MARKER = 'data-dsh-boot-screen="1"';

/** 四条态的名字（**逐字**；机检核这四串都在）。 */
export const BOOT_PHASES = ['idle', 'catchup', 'revive', 'chat'] as const;
export type BootPhase = (typeof BOOT_PHASES)[number];

/** **入睡那句**（固定文本，口径所载；界面照抄，不一字改）。 */
export const WORLD_LINE_HIBERNATE =
  '世界检测到用户已连续 5 天未连接，连接判定为中断。系统即将执行强制冬眠。入睡之前，你可以选择留下几句话作为告别。';

/** **复苏那句**（固定文本，口径所载）；`{年}`／`{天}` 由核心给的时长替换，没给则原样留占位（本件不编时长）。 */
export const WORLD_LINE_REVIVE =
  '世界检测到用户连接已恢复。本次冬眠时长：{年} 年 {天} 天。系统确认执行复苏程序。你可以睁开眼了。';

/** 一句世界提示的渲染结果。 */
export interface BootWorldLine {
  /** `hibernate`＝入睡那句；`revive`＝复苏那句。 */
  readonly id: 'hibernate' | 'revive';
  /** 实际显示文本（复苏那句替换过时长；**没给时长 ⇒ 仍是占位原文**）。 */
  readonly text: string;
  /** 占位是否都已替换（入睡那句恒 `true`）。 */
  readonly filled: boolean;
}

/** 补演的一段（他／睡着）。**段数与标签由核心给**，本件不造。 */
export interface BootStep {
  readonly id: string;
  readonly label: string;
  readonly done: boolean;
}

/** **核心注入的事实**（本件不产生、不读盘、不补默认值；每个字段缺省都有明白含义）。 */
export interface BootFacts {
  /** **事实就绪**：核心读完盘／回溯完了才置 `true`；不是 `true` ⇒ 页面停在 `idle`（fail-closed，不冒充已进聊天）。 */
  readonly factsReady?: boolean;
  /** 断面 `hibernating` 标记（T6 落）。`false`／缺 ⇒ 不显示复苏段（**不等于"没睡过"**，只表示当前没有冬眠标记）。 */
  readonly hibernating?: boolean;
  /** 冬眠时长（复苏那句要）。**缺 ⇒ 复苏那句 `filled:false`**（本件不换算、不补 0）。 */
  readonly hibernatedFor?: { readonly years: number; readonly days: number };
  /** 补演分段（他／睡着）。**缺 ⇒ 补演未定**（`progress:null`），页面不编段。 */
  readonly catchUp?: { readonly steps: readonly BootStep[]; readonly gapDays?: number };
  /** 她入睡时留下的告别（核心给；缺 ⇒ 页面不显示告别区）。 */
  readonly farewell?: string;
  /** 复苏是否冲击（**由当时数值自然判定**，结论由核心给；本件只显示）。 */
  readonly revivalShock?: string;
  /** 已跳过的痕迹（核心记；**非空 ⇒ 直接进聊天**，重启后不重复显示启动界面）。 */
  readonly skippedAt?: string | null;
}

/** 界面态（页面／读数只认这些字段）。 */
export interface BootState {
  readonly phase: BootPhase;
  readonly steps: readonly BootStep[];
  readonly doneCount: number;
  /** 段数（核心给的）。`0`＝核心没给分段。 */
  readonly totalCount: number;
  /** `done/total`（0..1）；**`null` ＝ 进度未定**（没有分段，不写 0%）。 */
  readonly progress: number | null;
  /** 超出补演上限的天数（核心给；缺 ⇒ `null`）。 */
  readonly gapDays: number | null;
  readonly worldLines: readonly BootWorldLine[];
  readonly farewell: string | null;
  readonly revivalShock: string | null;
  /** 是否给「跳过」按钮（`chat`／`idle` 态不给）。`note`＝这一态怎么来的（诊断用，页面也显示）。 */
  readonly skipOffered: boolean;
  readonly note: string;
}

/** 跳过的结果：**新态 ＋ 原样交回的欠账**（本件不清欠账）。 */
export interface BootSkipResult {
  readonly state: BootState;
  /** 还没走的段（id）；**跳过之后照旧在这里**。`catchUpComplete:false` ＝"跳过时还欠着"。 */
  readonly debt: {
    readonly steps: readonly string[];
    readonly gapDays: number | null;
    readonly catchUpComplete: boolean;
  };
}

/** 复苏那句按时长替换；没给时长 ⇒ 原样留占位（`filled:false`）。 */
export function reviveLineText(duration?: { readonly years: number; readonly days: number }): BootWorldLine {
  if (duration === undefined) return { id: 'revive', text: WORLD_LINE_REVIVE, filled: false };
  const { years, days } = duration;
  if (!Number.isFinite(years) || !Number.isFinite(days)) throw new Error(`冬眠时长必须为有限数：${JSON.stringify(duration)}（不补默认值）`);
  return { id: 'revive', text: WORLD_LINE_REVIVE.replace('{年}', String(years)).replace('{天}', String(days)), filled: true };
}

/** 入睡那句（恒 `filled:true`：无占位）。 */
export const hibernateLine = (): BootWorldLine => ({ id: 'hibernate', text: WORLD_LINE_HIBERNATE, filled: true });

/**
 * **事实 → 界面态**（纯函数；不读盘、不读钟、不造数）。
 * 优先级：`skippedAt` 有值 ⇒ `chat`；`factsReady` 不是 `true` ⇒ `idle`；否则看补演补齐没有，再看有没有冬眠标记。
 */
export function bootStateOf(facts: BootFacts): BootState {
  const steps = facts.catchUp?.steps ?? [];
  const totalCount = steps.length;
  const doneCount = steps.filter((step) => step.done).length;
  const complete: boolean | null = totalCount === 0 ? null : doneCount === totalCount;
  const hibernating = facts.hibernating === true;
  const build = (phase: BootPhase, note: string): BootState => {
    const worldLines: BootWorldLine[] = [];
    if (phase === 'catchup') worldLines.push(hibernateLine());
    if (phase === 'revive') worldLines.push(hibernateLine(), reviveLineText(facts.hibernatedFor));
    return {
      phase, steps, doneCount, totalCount, worldLines,
      progress: complete === null ? null : doneCount / totalCount,
      gapDays: facts.catchUp?.gapDays ?? null,
      farewell: facts.farewell ?? null,
      revivalShock: facts.revivalShock ?? null,
      skipOffered: phase === 'catchup' || phase === 'revive',
      note,
    };
  };
  if (facts.skippedAt !== undefined && facts.skippedAt !== null && facts.skippedAt !== '') {
    return build('chat', `已跳过（${facts.skippedAt}）⇒ 直接进聊天；欠账未清`);
  }
  if (facts.factsReady !== true) return { ...build('idle', '事实未就绪（核心未置 factsReady）⇒ 停在检查中：不显示时长、不冒充已进聊天'), worldLines: [] };
  if (complete === null) {
    return hibernating
      ? build('revive', '核心未给补演分段 ⇒ 补演未定（不编段、不写 0%），直接到复苏')
      : build('chat', '没有补演欠账、也没有冬眠标记 ⇒ 直接进聊天（不显示启动界面）');
  }
  if (complete === false) return build('catchup', `补演进行中（${doneCount}/${totalCount} 段）`);
  return hibernating ? build('revive', '补演已补齐且断面仍是冬眠 ⇒ 显示复苏那句') : build('chat', '补演已补齐、无冬眠标记 ⇒ 直接进聊天');
}

/**
 * **跳过**：任何态 ⇒ `chat`；**欠账原样带回**（`debt`）。
 * **本函数不写盘、不改核心状态**：调用方若拿 `debt` 去清欠账，那是调用方的错（本件只交不判）。
 */
export function skipBoot(facts: BootFacts): BootSkipResult {
  const before = bootStateOf(facts);
  const after = bootStateOf({ ...facts, skippedAt: facts.skippedAt ?? 'skipped-by-user' });
  return {
    state: { ...after, phase: 'chat', note: '用户跳过 ⇒ 直接进聊天；欠账未清（见 debt）', skipOffered: false },
    debt: {
      steps: before.steps.filter((step) => !step.done).map((step) => step.id),
      gapDays: before.gapDays,
      catchUpComplete: before.totalCount === 0 ? false : before.doneCount === before.totalCount,
    },
  };
}

/** 事实的**坏输入当场抛**（不静默当空：缺依据要看得见）。 */
export function assertBootFacts(facts: BootFacts): void {
  if (facts.hibernating !== undefined && typeof facts.hibernating !== 'boolean') {
    throw new Error(`hibernating 必须是布尔：${String(facts.hibernating)}`);
  }
  const steps = facts.catchUp?.steps;
  if (steps !== undefined) {
    const seen = new Set<string>();
    for (const step of steps) {
      if (typeof step.id !== 'string' || step.id === '') throw new Error('补演段缺 id（不补名）');
      if (seen.has(step.id)) throw new Error(`补演段 id 重复：${step.id}`);
      seen.add(step.id);
      if (typeof step.label !== 'string' || step.label === '') throw new Error(`补演段缺标签：${step.id}`);
      if (typeof step.done !== 'boolean') throw new Error(`补演段 done 必须是布尔：${step.id}`);
    }
  }
  const gap = facts.catchUp?.gapDays;
  if (gap !== undefined && (!Number.isFinite(gap) || gap < 0)) throw new Error(`gapDays 必须是非负有限数：${String(gap)}`);
  const dur = facts.hibernatedFor;
  if (dur !== undefined && (!Number.isFinite(dur.years) || !Number.isFinite(dur.days) || dur.years < 0 || dur.days < 0)) throw new Error(`冬眠时长必须是非负有限数：${JSON.stringify(dur)}`);
}

const escapeHtml = (text: string): string =>
  text.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/"/gu, '&quot;');

/** 一句世界提示的 HTML：`filled:true` ⇒ 成品；`filled:false` ⇒ **模板块**（不冒充成品）。 */
const renderWorldLine = (line: BootWorldLine): string => {
  const attrs = `data-dsh-boot-line="${line.id}" data-dsh-boot-line-filled="${line.filled ? '1' : '0'}"`;
  if (line.filled) return `<p class="world-line" ${attrs}>${escapeHtml(line.text)}</p>`;
  return `<div class="world-line template" ${attrs} data-dsh-boot-template="1"><p class="hint">模板（占位未填）：年／天由核心按断面给；本件不编示例数。</p><pre>${escapeHtml(line.text)}</pre></div>`;
};

const renderWorldLines = (state: BootState): string => state.worldLines.map(renderWorldLine).join('');

/** 静态块的可选项：`idSuffix` 在同一页放多个快照时**消歧 id**（运行期页不传）。 */
export interface BootSectionOptions {
  readonly idSuffix?: string;
}

/** 一段态的**初始静态块**（无脚本也看得见：两句话、进度、分段、跳过按钮）；`chat` 态启动块带 `hidden`。 */
export const bootSectionHtml = (state: BootState, options: BootSectionOptions = {}): string => {
  const id = (name: string): string => `${name}${options.idSuffix ?? ''}`;
  const percent = state.progress === null ? null : Math.round(state.progress * 100);
  const stepRows = state.steps.map((step) => `<li data-dsh-boot-step="${escapeHtml(step.id)}" data-dsh-boot-step-done="${step.done ? '1' : '0'}">${escapeHtml(step.label)}</li>`).join('');
  const farewell = state.farewell === null ? '' : `<p data-dsh-boot-farewell="1">她留下的告别：${escapeHtml(state.farewell)}</p>`;
  const shock = state.revivalShock === null ? '' : `<p data-dsh-boot-shock="1">复苏冲击：${escapeHtml(state.revivalShock)}</p>`;
  const skip = state.skipOffered ? `<button id="${id('skip')}" data-dsh-boot-skip="1">跳过（欠账保留）</button>` : '';
  const inChat = state.phase === 'chat';
  return [
    `<section id="${id('boot')}" ${BOOT_MARKER} data-dsh-boot-phase="${state.phase}"${inChat ? ' hidden' : ''}>`,
    `<p id="${id('phase')}">当前态：<strong>${state.phase}</strong></p>`,
    `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"${percent === null ? '' : ` aria-valuenow="${percent}"`}><div id="${id('fill')}" style="width:${percent === null ? 0 : percent}%"></div></div>`,
    `<p id="${id('prog')}">${percent === null ? '进度未定（核心未给补演分段）' : `进度 ${state.doneCount}/${state.totalCount}（${percent}%）`}</p>`,
    `<div id="${id('lines')}">`, renderWorldLines(state), '</div>',
    state.steps.length === 0 ? '' : `<ol id="${id('steps')}">${stepRows}</ol>`,
    farewell, shock,
    `<p id="${id('note')}">${escapeHtml(state.note)}</p>`,
    skip, '</section>',
    `<section id="${id('chat')}" data-dsh-boot-chat="1"${inChat ? '' : ' hidden'}><h2>聊天</h2><p>启动界面结束；这一页之后是聊天区。</p></section>`,
  ].join('\n');
};

/** 页内脚本（`paint` 与服务端 `bootSectionHtml` 同口径：`chat` ⇒ 启动块退场；未填句当模板块）。 */
const BOOT_SCRIPT = `
var token = null;
var m = /[?&]token=([^&]+)/.exec(window.location.search);
if (m !== null) { token = decodeURIComponent(m[1]); }
function headers() { return token === null ? {} : { authorization: "Bearer " + token }; }
function put(id, attr, value) { var el = document.getElementById(id); if (el !== null) { el.setAttribute(attr, value); } }
function show(id, visible) { var el = document.getElementById(id); if (el === null) { return; } if (visible) { el.removeAttribute("hidden"); } else { el.setAttribute("hidden", "hidden"); } }
function lineHtml(line) {
  var attrs = 'data-dsh-boot-line="' + line.id + '" data-dsh-boot-line-filled="' + (line.filled ? "1" : "0") + '"';
  if (line.filled) { return '<p class="world-line" ' + attrs + '>' + line.text + '</p>'; }
  return '<div class="world-line template" ' + attrs + ' data-dsh-boot-template="1"><p class="hint">模板（占位未填）：年／天由核心按断面给；本件不编示例数。</p><pre>' + line.text + '</pre></div>';
}
function fillOf(data) {
  var fill = document.getElementById("fill");
  var prog = document.getElementById("prog");
  var known = data !== null && typeof data.progress === "number";
  var pct = known ? Math.round(data.progress * 100) : 0;
  if (fill !== null) { fill.style.width = pct + "%"; }
  if (prog !== null) { prog.textContent = known ? "进度 " + data.doneCount + "/" + data.totalCount + "（" + pct + "%）" : "进度未定（核心未给补演分段）"; }
}
function paint(data) {
  var phase = data && data.phase ? data.phase : "idle";
  put("boot", "data-dsh-boot-phase", phase);
  var p = document.getElementById("phase");
  if (p !== null) { p.innerHTML = "当前态：<strong>" + phase + "</strong>"; }
  fillOf(data);
  var box = document.getElementById("lines");
  if (box !== null && data && data.worldLines) { box.innerHTML = data.worldLines.map(lineHtml).join(""); }
  var note = document.getElementById("note");
  if (note !== null && data && data.note) { note.textContent = data.note; }
  show("boot", phase !== "chat");
  show("chat", phase === "chat");
  show("skip", !!(data && data.skipOffered));
}
function poll() {
  if (token === null) { return; }
  fetch("/boot/state", { method: "GET", headers: headers() }).then(function (r) { return r.json(); }).then(function (body) {
    var data = body && body.result ? body.result : null;
    if (data === null) { return; }
    paint(data);
    if (data.phase !== "chat" && typeof data.nextPollMs === "number" && document.visibilityState === "visible") { window.setTimeout(poll, data.nextPollMs); }
  });
}
var skipButton = document.getElementById("skip");
if (skipButton !== null) {
  skipButton.addEventListener("click", function () {
    if (token === null) { return; }
    fetch("/boot/skip", { method: "GET", headers: headers() }).then(function (r) { return r.json(); }).then(function (body) {
      if (body && body.result && body.result.state) { paint(body.result.state); }
    });
  });
}
paint(window.__DSH_BOOT_STATE__ || null);
poll();`;

/**
 * **启动页**（`GET /boot`，`raw:true`）：页内**不写任何时长／阈值**——进度按 `done/total`，
 * 句子由 `BootState` 给；轮转间隔按读数里的 `nextPollMs`（本件不给毫秒常数，口径里没有这个数）。
 */
export function bootPageHtml(state: BootState): string {
  return [
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>她 · 启动</title>',
    '<style>body{font-family:system-ui,sans-serif;max-width:44rem;margin:2rem auto;padding:0 1rem}',
    '.bar{background:#eee;height:0.6rem;border-radius:0.3rem;overflow:hidden}',
    '#fill{background:#666;height:100%;transition:width .2s}',
    '.world-line{background:#f6f6f6;border-left:3px solid #888;padding:.5rem .75rem;margin:.5rem 0}',
    '.template{background:#fffbe6;border-left-color:#c9a227}.template pre{white-space:pre-wrap;margin:0}',
    '#chat[hidden],#skip[hidden],#boot[hidden]{display:none}</style></head><body>',
    '<h1>启动（补演／复苏）</h1>',
    bootSectionHtml(state),
    `<script>window.__DSH_BOOT_STATE__ = ${JSON.stringify(state).replace(/</gu, '\\u003c')};\n${BOOT_SCRIPT}</script>`,
    '</body></html>',
  ].join('\n');
}

/** 本地服务路由形状（**只引类型**；真值在 `local-service.ts`，本件不重复定义）。 */
export type { ServiceRoute } from './local-service.js';

/** 路由配置：**事实由调用方给**（本件不读盘、不读参数文件）。 */
export interface BootRouteConfig {
  /** 当前事实（每次请求取一次；T8 从 `core/lifecycle.ts`／`core/hibernate.ts` 取）。 */
  readonly facts: () => BootFacts;
  /** 跳过之后的一次性通知。**接成落盘写就是新写入口**（红线）⇒ 只能走既有保存路径或只活在内存。 */
  readonly onSkip?: (result: BootSkipResult) => void;
  /** 页面轮转的下一拍（毫秒）；**缺 ⇒ 读数里 `nextPollMs:null`**（页面不排下一拍，本件不造毫秒数）。 */
  readonly nextPollMs?: () => number | null;
}

const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

/** **三条 `GET`**：`/boot`（页）｜`/boot/state`（读数）｜`/boot/skip`（跳过）；跳过只在**本进程内存**生效，不落盘、不碰欠账。 */
export function buildBootRoutes(config: BootRouteConfig): readonly ServiceRoute[] {
  let skipped = false;
  const currentFacts = (): BootFacts => {
    const facts = config.facts();
    assertBootFacts(facts);
    return skipped ? { ...facts, skippedAt: facts.skippedAt ?? 'skipped-by-user' } : facts;
  };
  const view = (): unknown => {
    const state = bootStateOf(currentFacts());
    const next = config.nextPollMs?.() ?? null;
    return json({ ...state, nextPollMs: next });
  };
  return [
    {
      method: 'GET',
      path: BOOT_PATH,
      raw: true,
      contentType: 'text/html; charset=utf-8',
      handler: () => bootPageHtml(bootStateOf(currentFacts())),
    },
    { method: 'GET', path: BOOT_STATE_PATH, handler: () => view() },
    {
      method: 'GET',
      path: BOOT_SKIP_PATH,
      handler: () => {
        const result = skipBoot(currentFacts());
        skipped = true;
        config.onSkip?.(result);
        const next = config.nextPollMs?.() ?? null;
        return json({ ...result, state: { ...result.state, nextPollMs: next } });
      },
    },
  ];
}
