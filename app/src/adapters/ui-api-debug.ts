/**
 * adapters/ui-api-debug.ts —— **开发者调试页的 HTML 渲染**（`impl-debug` 第一批：概览＋单模块）
 *
 * ## 边界（照 `app/reports/task-debug-design.md` §1／§4 第 1 批）
 * - **不加任何路由**（`buildAllRoutes` 与 `WRITE_ACTIONS` 一字不动 ⇒ 写入口仍恰 5 条、免鉴权仍恰 2 条）；
 * - 只把**既有 GET 路由**读到的值渲染成一页（**只读**，页内无写按钮）；
 * - **每项一句话**：说明文本来自 `ui-api-debug-dict.ts`（逐条带「文件＋行号」出处）；
 * - 缺项一律**显式写「未定／读不到＋原因」**（`ui-api-world.ts` L20–L29 的 `stored/source/reason` 形状）。
 * - 最小 HTML：**不做配色／动效**（沿用 `ui-api.ts` L224 口径）。
 */

import {
  EMOTION_DICT,
  MEMORY_DICT,
  MISSDEBUG_DICT,
  OVERVIEW_DICT,
  PAGE_TITLE,
  PARAM_DICT,
  RECORD_BOUNDARY_NOTE,
  RECORD_EVENT_DICT,
  RECORD_SOURCE_NOTE,
  RECORD_TRACE_DICT,
  RECORD_USAGE_DICT,
  WORLD_DICT,
  type DebugDictEntry,
} from './ui-api-debug-dict.js';
import { recordFields, type DebugRecordsRead } from './ui-api-debug-records.js';
import { CHARACTER_SECTIONS, WORLD_FIELDS, type Snapshot } from '../core/snapshot.js';

/** 页面输入（全部由调用方从**既有只读路由**取来；本文件不取数、不发请求）。 */
export interface DebugPageInput {
  /** 取数时刻（Epoch 秒；调用方给的固定时钟读数——**与既有读数同名**）。 */
  readonly epochSeconds: number;
  /** 数据来源＝实际发过的只读请求（逐条 `GET path → status`）。 */
  readonly fetches: readonly string[];
  /** `GET /present/self` */
  readonly present: { readonly expression: unknown; readonly labels: unknown; readonly trace: unknown; readonly installed: unknown } | null;
  /** `GET /state/self`（**读不到就 null**，写「读不到」）。 */
  readonly state: { readonly note?: string; readonly path?: string; readonly state?: unknown } | null;
  /** `GET /init/radar` */
  readonly radar: { readonly total?: unknown; readonly bands?: readonly unknown[]; readonly gaps?: readonly unknown[]; readonly enums?: readonly unknown[] } | null;
  /** `GET /init/world` */
  readonly world: { readonly stored?: unknown; readonly world?: unknown; readonly source?: unknown; readonly reason?: unknown } | null;
  /** `GET /self/memory` */
  readonly memory: { readonly count?: unknown; readonly entries?: readonly unknown[]; readonly thresholdKind?: unknown; readonly sourceNote?: unknown } | null;
  /** `GET /self/relation` */
  readonly relation: { readonly status?: unknown; readonly currentStage?: unknown; readonly reason?: unknown; readonly gap?: unknown } | null;
  /**
   * **L3 原始记录层（第二批）**：盘上原始记录的**只读**读回（`ui-api-debug-records.ts` 收集）。
   * 不传／`stored:false` ⇒ 页面如实写「未落盘／读不到＋原因」，**不发明记录**。
   */
  readonly records?: DebugRecordsRead;
  /** **当前断面（`snap-debug`）**：§三 第 4 个消费者；只接受调用方已读好的结果，本文件不读盘。 */
  readonly snapshot?: DebugSnapshotRead;
}

/** 断面读回：读到 ⇒ `snapshot`；读不到（坏 JSON／坏 schema）⇒ `reason`。缺文件由 `readSnapshot` 给初始断面，不是错误。 */
export interface DebugSnapshotRead { readonly path: string; readonly snapshot?: Snapshot; readonly reason?: string }

/**
 * **行内标记渲染**（`**强调**` → `<strong>`，`` `代码` `` → `<code>`）。
 * ⚠️ 说明文本是**照抄设计文档的**，里面带 markdown 记号；直接写进 HTML 会露出 `**`
 * ⇒ **只做这两种记号的内联转换**（不引 markdown 库、不改文本本身）。
 */
function inline(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/gu, '<strong>$1</strong>')
    .replace(/`([^`]+)`/gu, '<code>$1</code>');
}

/** 读数单元格里的**记号收敛**：`**`／`` ` `` 是给 markdown 看的，**页里一律去掉**（读数字面值不改）。 */
function plain(text: string): string {
  return text.replace(/\*\*/gu, '').replace(/`/gu, '');
}

/** 一行的 HTML：说明 ＋ 出处 ＋ 只读标（**只读标是设计 §3 的固定标**）。 */
function dictRow(entry: DebugDictEntry, value: string): string {
  const [key, label, note, source, readOnly] = entry;
  return `<tr><td><code>${escapeHtml(key)}</code></td><td>${escapeHtml(label)}</td><td>${inline(note)}${readOnly ? ' <strong>[只读]</strong>' : ''}</td><td>${escapeHtml(source)}</td><td><code>${escapeHtml(plain(value))}</code></td></tr>`;
}

/** 一个段落的 HTML：标题 ＋ 若干行。 */
function section(id: string, title: string, rows: readonly DebugDictEntry[], values: Readonly<Record<string, string>>): string {
  return `\n<h3 id="${escapeHtml(id)}">${escapeHtml(title)}</h3>\n<table border="1" cellspacing="0" cellpadding="4">\n<tr><th>键</th><th>名</th><th>是什么｜从哪来｜单位</th><th>出处</th><th>本机读数</th></tr>\n${rows.map((row) => dictRow(row, values[row[0]] ?? '(未取到)')).join('\n')}\n</table>\n`;
}

/** 把任意读数压成一行短文本（**不改写内容**；读不到 ⇒ 如实写；超上限 ⇒ **明写截断**）。 */
function show(value: unknown, missing = '(读不到)'): string {
  if (value === undefined) return missing;
  if (value === null) return missing;
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  if (text === undefined) return missing;
  const limit = 600;
  return text.length > limit ? `${plain(text.slice(0, limit))}…（截断：原长 ${String(text.length)} 字符）` : plain(text);
}

/** L2 概览页顶部的**导航**（四个模块锚 ＋ 原始记录说明）。 */
function nav(): string {
  return ['<p><strong>模块</strong>：', '<a href="#params">参数三桶</a> · ', '<a href="#emotion">情绪十维</a> · ', '<a href="#memory">记忆曲线</a> · ', '<a href="#world">世界两维与转移</a></p>'].join('');
}

/** 渲染整页（**纯函数**：同一输入 ⇒ 同一 HTML）。 */
export function renderDebugPage(input: DebugPageInput): string {
  const present = input.present;
  const worldState = input.world?.world as { nature?: unknown; civ?: unknown } | null | undefined;
  const stateValue = input.state?.state as { emotion?: unknown } | null | undefined;
  const overload: Readonly<Record<string, string>> = {
    expression: show(present?.expression),
    labels: show(present?.labels),
    trace: show(present?.trace),
    installed: show(present?.installed),
    env_nature: show(worldState?.nature, '未定（读不到）'),
    env_civ: show(worldState?.civ, '未定（读不到）'),
    currentStage: `${show(input.relation?.status)}／${show(input.relation?.reason)}／gap=${show(input.relation?.gap)}`,
  };
  return [
    '<!doctype html><meta charset="utf-8">',
    `<title>${escapeHtml(PAGE_TITLE)}</title>`,
    `<h1>${escapeHtml(PAGE_TITLE)}</h1>`,
    `<p>取数时刻（Epoch 秒）＝<code>${String(input.epochSeconds)}</code>；取数＝<code>${escapeHtml(input.fetches.join(' ; '))}</code></p>`,
    `<p>${inline('数据来源两类：**接口取值**＝下列 GET 实发请求的应答（谁读的就是谁）；**代码直读**＝从**代码常量**读来的计数（如三桶项数）——后者不经接口、**逐项已在「出处」列写明**。')}${inline('**本页不含写入口**。')}</p>`,
    nav(),
    '\n<h2>L1 概览 · 她此刻</h2>',
    section('overview', '她此刻（读不到 ⇒ 如实写；未定 ≠ 0）', OVERVIEW_DICT, overload),
    `<p>状态快照：<code>${escapeHtml(show(input.state?.path ?? input.state?.note))}</code> ⇒ <code>${escapeHtml(show(input.state?.state, '未定（快照件里没有／读不到）'))}</code></p>`,
    renderSnapshotSection(input.snapshot),
    '\n<h2>L2 模块</h2>',
    section('params', '参数三桶（区间／带、缺口、枚举）', PARAM_DICT, {
      bands: `${String((input.radar?.bands ?? []).length)} 项（**代码直读** PARAM_RANGE_BANDS）`,
      gaps: `${String((input.radar?.gaps ?? []).length)} 项（**代码直读** PARAM_RANGE_GAPS）`,
      enums: `${String((input.radar?.enums ?? []).length)} 项（**代码直读** PARAM_RANGE_ENUMS）`,
      total: show(input.radar?.total),
      basisKind: 'documented-direction／external-norm-band／team-constructed（照 PARAM_RANGE_BASIS_KINDS）',
    }),
    section('emotion', '情绪十维（静息值／衰减速率／当前值）', EMOTION_DICT, {
      resting: `${String((input.radar?.bands ?? []).length)} 项区间（**计数**；逐项区间见「参数三桶」段）`,
      decay: '逐维点值＝仅内存（未落地）',
      emotion: show(stateValue?.emotion, '未定（快照件里没有 emotion 键 ⇒ 读不到）'),
      emotionSource: `${show(input.state?.path)}（快照里是「placeholder」占位键 ⇒ **不是真十维**）`,
    }),
    section('memory', '记忆曲线（激活值／半衰期／阈值）', MEMORY_DICT, {
      activationNow: `${String(((input.memory?.entries ?? []) as readonly unknown[]).length)} 条（逐条见下）`,
      halfLifeHours: '未载（走夹具／调用方传入；**本页不发明值**）',
      retrievalThreshold: '未载（走夹具／调用方传入；**本页不发明值**）',
      thresholdKind: show(input.memory?.thresholdKind),
      curve: '资产 4 点（照抄；**未参与本页计算**）',
    }),
    `<p>记忆库来源：<code>${inline(show(input.memory?.sourceNote))}</code></p>`,
    memoryTable((input.memory?.entries ?? []) as readonly { id?: unknown; activationNow?: unknown }[]),
    section('world', '世界两维与转移', WORLD_DICT, {
      dims: show(worldState?.nature, '未定（读不到）'),
      weather: '只在资产（代码无内置默认权重）',
      transition: '未实现（现 `world.ts` L57：每格独立抽取）',
    }),
    `<p>世界读回：stored=<code>${escapeHtml(show(input.world?.stored))}</code>；source=<code>${escapeHtml(show(input.world?.source))}</code>；reason=<code>${escapeHtml(show(input.world?.reason, '（无）'))}</code></p>`,
    '\n<h2>L3 原始记录（只读；每项一句说明）</h2>',
    `<p>${inline(RECORD_BOUNDARY_NOTE)}</p>`,
    `<p>${inline(RECORD_SOURCE_NOTE)}收集：stored=<code>${escapeHtml(show(input.records?.stored, '未收集'))}</code>；来源路径=<code>${escapeHtml(show(input.records?.sourcePath, '未给'))}</code>；原因=<code>${escapeHtml(show(input.records?.reason, '（无）'))}</code>；记录数=<code>${String((input.records?.records ?? []).length)}</code></p>`,
    recordsBody(input.records),
    '\n<h2>调试页·未见三条（只读面；每项一句说明＋出处）</h2>',
    `<p>${inline('本段**只登记、只呈报**：三项都不取值、不判对错（判对错是核验方的事）；每条出处指向的必须是**原句所在行**。')}</p>`,
    section('missdebug', '三条未见面（引用校准 · 路径引用 · 字段位点）', MISSDEBUG_DICT, {
      modelError: 'expression｜原报 L138 ⇒ 该行原样文本＝`/**`（JSDoc 首行）｜订正为 L139–L141 契约句＋L143 函数；currentStage｜原报 eight-steps.ts L167 ⇒ 该行原样文本＝`5: (state) => {`｜订正为 structure.ts L52 `export function ratchetStage`',
      fieldError: '原报路径＝`app/src/core/compile/activation.ts` ⇒ 按此路径**读不到文件**（本单实读：该目录下无 activation.ts）｜实读路径＝`app/src/core/memory/activation.ts`，L13–L14 半衰归位句、L20–L22 数值纪律句；**口径与数值一字未动**',
      routeError: '`recordFields` 摊平 18 项；`prompt` 落在第 12 项（L106），`parametersJson` 第 13 项（L107），`sourcePath` 第 18 项（L112）⇒ 与字典分表（RECORD_USAGE_DICT 内第 5 项）**键序不同位**；本页照实呈报，不重排',
    }),
    `\n<p><em>${inline('只读页：无按钮、无表单、无写入口；缺项一律显式写「未定／读不到＋原因」，**不把未定读成 0**。')}</em></p>`,
  ].join('\n');
}

/** 记忆逐条（只呈现既有条目与既有字段）。 */
function memoryTable(entries: readonly { id?: unknown; activationNow?: unknown }[]): string {
  if (entries.length === 0) return '<p>暂无条目（库为空或读不到 ⇒ 不自拟条目）。</p>';
  return `<table border="1" cellspacing="0" cellpadding="4"><tr><th>id</th><th>activationNow</th></tr>${entries.map((entry) => `<tr><td><code>${escapeHtml(show(entry.id))}</code></td><td><code>${escapeHtml(show(entry.activationNow))}</code></td></tr>`).join('')}</table>`;
}

/** **L3 一条记录**：三张表（事件日志／参数快照／可追溯 id），**每项一句说明＋出处**（第二批）。 */
function recordBlock(record: DebugRecordsRead['records'][number], turnIndex: number): string {
  const values: Record<string, string> = {};
  for (const [key, value] of recordFields(record, turnIndex)) values[key] = show(value, '未载（记录里没有这个键）');
  const head = `\n<h4>第 ${String(turnIndex)} 条 · <code>${escapeHtml(record.path)}</code></h4>`;
  return [
    head,
    section(`rec-event-${String(turnIndex)}`, '事件日志（时间／入口／模型／时长／原始应答／成败）', RECORD_EVENT_DICT, values),
    section(`rec-snapshot-${String(turnIndex)}`, '参数快照（提示指纹／系统指纹／用量／实际请求）', RECORD_USAGE_DICT, values),
    section(`rec-trace-${String(turnIndex)}`, '可追溯 id（文件名／轮次／产出者／读自哪里）', RECORD_TRACE_DICT, values),
  ].join('\n');
}

/** **L3 记录层正文**：读不到就只写原因（**不发明记录**）；读到就逐条渲染。 */
function recordsBody(records: DebugRecordsRead | undefined): string {
  if (records === undefined) return '<p>记录层：<strong>未收集</strong>（调用方未给记录来源 ⇒ 如实写，不发明）。</p>';
  if (!records.stored) return '<p>记录层：<strong>未落盘／读不到</strong> ⇒ 无记录可呈现（**不自拟示例记录**）。</p>';
  const rows = records.records.map((record, index) => recordBlock(record, index + 1));
  return `<p>共 <code>${String(records.records.length)}</code> 轮（按文件名倒序＝时间倒序；**本页不解析时间**）。</p>${rows.join('\n')}`;
}

/** 转义（只这几类；最小实现）。 */
function escapeHtml(text: string): string {
  return text.replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/"/gu, '&quot;');
}

/** §二 规则 4「断面**不含**：驱动表／判据库细节／隐私原文」⇒ 页面**不渲染**、只计个数；键名集团队构造、非穷举。 */
const NOT_SHOWABLE: readonly RegExp[] = [/^(drivers?|driverTable)$/iu, /^(payload|detail|details|detailPayload|criteria)$/iu, /^(raw|originalText|privateText)$/iu];
/** 缺项文案（§二 规则 2：**不补 0／默认值**）。 */
const MISSING_CELL = '缺（已记入 gaps；不补 0／默认值）';

/** 一格 → 若干行：对象按内键摊平（键名＝`<前缀>.<内键>`）；禁展示键**丢掉并计数**。 */
function snapshotRows(prefix: string, value: unknown, blocked: string[]): string[] {
  const cell = (key: string, v: unknown): string => `<tr><td><code>${escapeHtml(key)}</code></td><td>${escapeHtml(show(v, MISSING_CELL))}</td></tr>`;
  if (typeof value !== 'object' || value === null) return [cell(prefix, value)];
  const rows = Object.entries(value as Record<string, unknown>).flatMap(([key, inner]) => (NOT_SHOWABLE.some((re) => re.test(key)) ? (blocked.push(`${prefix}.${key}`), []) : [cell(`${prefix}.${key}`, inner)]));
  return rows.length === 0 ? [`<tr><td><code>${escapeHtml(prefix)}</code></td><td>空（这一段没有键；不补默认值）</td></tr>`] : rows;
}

/** 调试页「当前断面」块（§三 第 4 个消费者）：逐字段＋`at`／`turn`＋`gaps` 逐条；数据只来自 `readSnapshot` 的返回。 */
export function renderSnapshotSection(input: DebugSnapshotRead | undefined): string {
  const head = '\n<h2 id="snapshot">当前断面（唯一事实源：<code>app/runtime/snapshot.json</code>）</h2>';
  const note = `<p>${inline('本块**只读断面文件**（`team/spec-snapshot.md` §三 第 4 个消费者）：逐字段照 §二 v1；缺项**照 `gaps` 原样列，不补 0／默认值**（§二 规则 2）；§二 规则 4 的禁展示类不入页，只报「已挡」个数。')}</p>`;
  if (input === undefined) return `${head}\n${note}\n<p>断面：<strong>未收集</strong>（调用方未给断面路径 ⇒ 如实写，不发明）。</p>`;
  if (input.snapshot === undefined) return `${head}\n${note}\n<p>断面：<strong>读不到</strong>；路径＝<code>${escapeHtml(input.path)}</code>；原因＝<code>${escapeHtml(input.reason ?? '未给原因')}</code> ⇒ 不补 0、不补默认值。</p>`;
  const s = input.snapshot;
  const blocked: string[] = [];
  const rows = [...snapshotRows('schema', s.schema, blocked), ...snapshotRows('at', s.at === null ? undefined : s.at.epochSeconds, blocked), ...snapshotRows('turn', s.turn === null ? undefined : s.turn, blocked),
    ...CHARACTER_SECTIONS.flatMap((n) => snapshotRows(`character.${n}`, s.character[n], blocked)), ...WORLD_FIELDS.flatMap((f) => snapshotRows(`world.${f}`, s.world[f], blocked)), ...snapshotRows('gates.wall', s.gates.wall, blocked)];
  const gaps = s.gaps.length === 0 ? '<p><code>gaps</code>：无缺项。</p>' : `<p><code>gaps</code> 逐条（${String(s.gaps.length)} 条；原文照列，不读成 0）：</p><ul>${s.gaps.map((g) => `<li><code>${escapeHtml(g)}</code></li>`).join('')}</ul>`;
  return [`${head}\n${note}`, `<p>文件＝<code>${escapeHtml(input.path)}</code>；<code>at</code>＝<code>${escapeHtml(s.at === null ? '缺（已记入 gaps）' : `${String(s.at.epochSeconds)}（Epoch 秒）`)}</code>；<code>turn</code>＝<code>${escapeHtml(s.turn === null ? '缺（已记入 gaps）' : String(s.turn))}</code>；禁展示已挡＝<code>${String(blocked.length)}</code> 项</p>`,
    `<table border="1" cellspacing="0" cellpadding="4"><tr><th>断面字段（§二 顺序）</th><th>本机读数</th></tr>${rows.join('')}</table>`, gaps].join('\n');
}
