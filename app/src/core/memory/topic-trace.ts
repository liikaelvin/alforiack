/**
 * core/memory/topic-trace.ts —— 〔H286〕**话题线的遍历**（岔口／汇合之后，一条链能从头走到尾）
 *
 * ## 口径（所有者裁定，H286 简报逐字）
 * 「允许拆分或者合并。但是我们只看后来的，不管从前的。就像是铁轨的岔路口或者合并。
 * 记下合并或者分岔口就行，保证一条链能从头到尾。」「归入话题线不在乎隔了多长时间。唯一的限制是遗忘。」
 *
 * ## 做什么
 * 话题线在 H286 起是一张**有向无环图**：旧线不变，新线带两个指针
 * ```
 * branchFrom: { lineId, afterEntryId }            岔口：这条线从那一条的某一段之后分出来
 * mergeFrom:  [ { lineId, afterEntryId }, … ]     汇合：这条线由 ≥2 条线各自某一段之后汇成（≥2 源）
 * ```
 * `traceLine(lines, lineId)` 从一条线出发：
 * 1. **反向回溯**：沿 `branchFrom`／`mergeFrom` 一路往回，直到没有指针的线（＝起点）；
 * 2. **正向路径**：把回溯到的各段按「先发生的在前」排好，并给出逐段展开的入口；
 * 3. **截断口径**：每段只保留到「被下一跳指到的那一段」为止（含它）——链后面接上的部分不算这一段的；
 * 4. **岔口／汇合点**：逐条列出来源线与 `afterEntryId`。
 *
 * ## 纪律
 * - **只读纯函数**：不读时钟／环境／文件／随机；入参不动，返回冻结新对象。
 * - **悬空指针／成环一律抛**（`[memory] …`）：坏链不许悄悄变成一条短链；写入口的校验
 *   （`topic-agent.ts` ② 与 `normalizeLines`）已先拦一次，本件是第二道。
 * - **时间不进判据**：本件不比较 `at`，也不看「隔了多久」；只按指针走。
 * - `afterEntryId` ＝该段落在那条线上的 entry 的 `eventId`（线的段身份就用对话段号，不另造编号）。
 */

import type { TopicLine, TopicLineEntry, TopicLineRef } from './topic-agent.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 形状
// ─────────────────────────────────────────────────────────────────────────────

/** 链上的一个入口（entry）：它属于哪条线、是哪一段。 */
export interface TopicTraceEntry {
  readonly lineId: string;
  readonly lineName: string;
  readonly entryId: string;
  readonly summary: string;
  /** epoch 毫秒（只作读数，不参与遍历判定）。 */
  readonly at: number;
}

/** 链上的一段（一条线在链里出现的那一截）。 */
export interface TopicTraceSegment {
  readonly lineId: string;
  readonly name: string;
  readonly entries: readonly TopicTraceEntry[];
  /** 这一段被下一跳截断的位置（含这一段；链的末端为 null）。 */
  readonly cutAfterEntryId: string | null;
}

/** 岔口／汇合点：`fromLineId` 的 `afterEntryId` 之后接上 `toLineId`。 */
export interface TopicTraceLink {
  readonly kind: 'branch' | 'merge';
  readonly toLineId: string;
  readonly fromLineId: string;
  readonly afterEntryId: string;
}

/** 一次遍历的完整结果。 */
export interface TopicLineTrace {
  readonly lineId: string;
  readonly name: string;
  /** 起点线的 id（汇合时按来源顺序给多个）。 */
  readonly origins: readonly string[];
  /** 正向路径：起点段 → … → 本条（每条线一段，按发生顺序）。 */
  readonly forwardPath: readonly TopicTraceSegment[];
  /** 反向路径：本条 → … → 起点段（＝`forwardPath` 倒过来，元素同源）。 */
  readonly backwardPath: readonly TopicTraceSegment[];
  /** 岔口／汇合点，按正向顺序。 */
  readonly links: readonly TopicTraceLink[];
  /** 正向逐段展开的入口（一条链从头到尾的顺序）。 */
  readonly steps: readonly TopicTraceEntry[];
  readonly start: TopicTraceEntry;
  readonly end: TopicTraceEntry;
  readonly entryCount: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// 遍历
// ─────────────────────────────────────────────────────────────────────────────

function entryView(line: TopicLine, entry: TopicLineEntry): TopicTraceEntry {
  return Object.freeze({
    lineId: line.id,
    lineName: line.name,
    entryId: entry.eventId,
    summary: entry.summary,
    at: entry.at,
  });
}

function ownSegment(line: TopicLine, cutAfterEntryId: string | null): TopicTraceSegment {
  return Object.freeze({
    lineId: line.id,
    name: line.name,
    entries: Object.freeze(line.entries.map((entry) => entryView(line, entry))),
    cutAfterEntryId,
  });
}

/** 把一段截到 `afterEntryId` 为止（含）；找不到就抛（悬空指针的第二道拦）。 */
function cutSegment(segment: TopicTraceSegment, ref: TopicLineRef): TopicTraceSegment {
  if (segment.lineId !== ref.lineId) {
    fail(`内部错误：段 ${segment.lineId} 与指针来源 ${ref.lineId} 不一致（${JSON.stringify(ref)}）`);
  }
  const at = segment.entries.findIndex((entry) => entry.entryId === ref.afterEntryId);
  if (at < 0) {
    fail(`指针指向 ${ref.lineId} 上不存在的段 ${JSON.stringify(ref.afterEntryId)}（该线段编号：${segment.entries.map((entry) => entry.entryId).join('／') || '空'}）`);
  }
  return Object.freeze({
    lineId: segment.lineId,
    name: segment.name,
    entries: Object.freeze(segment.entries.slice(0, at + 1)),
    cutAfterEntryId: ref.afterEntryId,
  });
}

/**
 * **遍历一条线**：反向回溯到起点，并给出正向路径。
 *
 * - 入参 `lines` 为话题库（本件只读）；`lineId` 必须存在，否则抛。
 * - 线上必须至少有一段；空线、悬空指针、指针成环一律抛。
 * - 同一条线在路径里出现两次（菱形）按两次算，各自按自己的截断点展开；成环则抛。
 */
export function traceLine(lines: readonly TopicLine[], lineId: string): TopicLineTrace {
  if (!Array.isArray(lines)) fail(`traceLine.lines 须为数组：${JSON.stringify(lines)}`);
  if (typeof lineId !== 'string' || lineId === '') fail(`traceLine.lineId 须为非空串：${JSON.stringify(lineId)}`);
  const byId = new Map<string, TopicLine>();
  for (const line of lines) {
    if (byId.has(line.id)) fail(`话题库里 id 重复：${JSON.stringify(line.id)}`);
    byId.set(line.id, line);
  }
  const target = byId.get(lineId);
  if (target === undefined) {
    fail(`traceLine：话题库里没有线 ${JSON.stringify(lineId)}（现有 ${String(lines.length)} 条：${lines.map((line) => line.id).join('／') || '空'}）`);
  }

  const links: TopicTraceLink[] = [];
  const origins: string[] = [];

  /** 回溯：返回这条线在正向路径里的各段（含它的全部祖先前缀）。`stack` 只用于成环检测。 */
  const build = (id: string, stack: readonly string[]): readonly TopicTraceSegment[] => {
    if (stack.includes(id)) {
      fail(`指针成环：${[...stack, id].join(' → ')}（岔口／汇合只能指回更早的线）`);
    }
    const line = byId.get(id);
    if (line === undefined) fail(`指针指向不存在的线：${JSON.stringify(id)}`);
    if (line.entries.length === 0) fail(`线 ${JSON.stringify(id)} 上没有任何段，无法成链`);
    const nextStack = Object.freeze([...stack, id]);

    const prefix: TopicTraceSegment[] = [];
    const branchFrom = line.branchFrom;
    const mergeFrom = line.mergeFrom;
    if (branchFrom !== undefined && mergeFrom !== undefined) {
      fail(`线 ${id} 同时带 branchFrom 与 mergeFrom：两种指针只能二选一`);
    }
    if (branchFrom !== undefined) {
      const parent = build(branchFrom.lineId, nextStack);
      const cut = cutSegment(parent[parent.length - 1], branchFrom);
      prefix.push(...parent.slice(0, -1), cut);
      links.push(Object.freeze({
        kind: 'branch' as const,
        toLineId: id,
        fromLineId: branchFrom.lineId,
        afterEntryId: branchFrom.afterEntryId,
      }));
    } else if (mergeFrom !== undefined) {
      if (mergeFrom.length < 2) fail(`线 ${id} 的 mergeFrom 只有 ${String(mergeFrom.length)} 个来源（汇合须 ≥2）`);
      const sourceIds = new Set<string>();
      for (const ref of mergeFrom) {
        if (sourceIds.has(ref.lineId)) fail(`线 ${id} 的 mergeFrom 重复给了同一条线 ${ref.lineId}`);
        sourceIds.add(ref.lineId);
        const parent = build(ref.lineId, nextStack);
        prefix.push(...parent.slice(0, -1), cutSegment(parent[parent.length - 1], ref));
        links.push(Object.freeze({
          kind: 'merge' as const,
          toLineId: id,
          fromLineId: ref.lineId,
          afterEntryId: ref.afterEntryId,
        }));
      }
    } else {
      origins.push(id);
    }
    return Object.freeze([...prefix, ownSegment(line, null)]);
  };

  const forwardPath = build(lineId, Object.freeze([]));
  const steps = forwardPath.flatMap((segment) => [...segment.entries]);
  if (steps.length === 0) fail(`traceLine：遍历 ${lineId} 得到空链`);
  const start = steps[0];
  const end = steps[steps.length - 1];
  return Object.freeze({
    lineId: target.id,
    name: target.name,
    origins: Object.freeze(origins),
    forwardPath,
    backwardPath: Object.freeze([...forwardPath].reverse()),
    links: Object.freeze(links),
    steps: Object.freeze(steps),
    start,
    end,
    entryCount: steps.length,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 呈现（demo 要「打印出一条完整的链」；纯字符串，不碰终端）
// ─────────────────────────────────────────────────────────────────────────────

/** 把一次遍历排成可打印的几行（起点 → 各段 → 目前到哪；岔口／汇合单独标）。 */
export function renderLineTrace(trace: TopicLineTrace): string {
  const out: string[] = [];
  // 单线链（源头就是它自己）不重复写两遍；汇合链把各源头写出来。
  const head = trace.origins.filter((id) => id !== trace.lineId);
  const toward = head.length === 0 ? `${trace.lineId}「${trace.name}」` : `${head.join(' ＋ ')} → ${trace.lineId}「${trace.name}」`;
  out.push(`链：${toward}（${String(trace.entryCount)} 段，${String(trace.forwardPath.length)} 截）`);
  for (const [index, segment] of trace.forwardPath.entries()) {
    const cut = segment.cutAfterEntryId === null ? '' : `（到 ${segment.cutAfterEntryId} 为止）`;
    out.push(`${String(index + 1)}. ${segment.lineId}「${segment.name}」${cut}`);
    for (const entry of segment.entries) out.push(`   - ${entry.entryId}：${entry.summary}`);
  }
  for (const link of trace.links) {
    const label = link.kind === 'branch' ? '岔口' : '汇合';
    out.push(`${label}：${link.fromLineId} 的 ${link.afterEntryId} 之后 → ${link.toLineId}`);
  }
  out.push(`起点：${trace.start.lineId} 的 ${trace.start.entryId}「${trace.start.summary}」`);
  out.push(`目前到：${trace.end.lineId} 的 ${trace.end.entryId}「${trace.end.summary}」`);
  return out.join('\n');
}
