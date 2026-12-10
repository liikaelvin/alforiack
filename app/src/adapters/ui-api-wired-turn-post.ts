/**
 * adapters/ui-api-wired-turn-post.ts —— 「回合之后」两个后台信号的磁盘形状与读写：
 * `turn.post` 的边界件（整理写到哪／缺口／待并进断面的补丁）＋ `creed.post` 的待处理标记。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：常量／形状／读标记／进度读数（写由模块经 `main.io` 收口）。
 */

import { existsSync, readFileSync } from 'node:fs';
/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔调用链·turn.post〕**「回合之后」那一拍：把整理挪出 `/turn` 的等待路径**
 *
 * ## 病根
 * `runTurnRound` 里「时段收尾整理（跨段那轮实测 ~120s）＋ 整理后信念链」排在 `return` **之前**
 * ⇒ 用户得等它跑完才拿到回复（实测 `roundTrip=119971ms`，`docs/plan-call-chain.md`）。
 *
 * ## 改法（v2：**后台泵**，见 `docs/plan-call-chain.md` v2 §2.3–2.4）
 * - `/turn` 出话＋断面落盘＋聊天记录完成后就返回；
 * - 返回之后入口调 `startBackgroundPostTurn(...)`：整理进 **main 的后台队列**（`enqueueBackground`）＋
 *   `setImmediate` 起 **`pumpBackground`**，**不 await** ⇒ 整理不占这一轮的等待路径；
 * - 后台泵**不推游标**、不参与重放判定；后台只写自己的文件（话题库／池／`state/tidy-boundary.json`），
 *   断面仍只有前台一个写者（前台下一轮读边界件，并进那一轮唯一一次 snapshot 写）。
 *
 * ## v1 为什么不成立（已推翻，留档）
 * v1 把排期存在本层进程内待办表里，由**下一次 `/turn` 开跑前** `await main.pump()` 跑掉 ⇒
 * 用户第二轮替上一轮买单：实测第 2 轮 `total=184331ms`，其中 `tidy=157719ms`。
 *
 * ## 为什么 v2 不需要那张进程内表
 * 每次 HTTP 请求都**新建**一套 `createSignalBridge`（main 的内存队列随请求结束而消失），
 * 所以 v2 把「排期 → 信号 → 后台泵」三件事都放在**同一个请求的闭包里**（`bridge.main` 仍活着，
 * 后台泵跑完才释放）—— 跨请求不需要任何共享台账。
 *
 * ## 边界
 * 只有 `/turn` 那条桥登记并起后台泵（整理那一拍要用入口的配置：模型口／断面路径／会话档案）。
 * 其它路由（`/tick`／`/app/open`／`/app/close`）不登记 `turn.post`（不假装能跑）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** `turn.post` 的片区名（与信号同 id：模块只写自己的片区）。 */
export const TURN_POST_PARTITION = 'turn.post';

/**
 * 〔双泵·单写者〕**后台边界件**：`state/tidy-boundary.json`（产品运行目录是 `product/` ⇒ 真落
 * `product/state/tidy-boundary.json`；与 `product/state/logs`／`window-url.txt` 同一层）。
 *
 * 为什么要有这个文件：整理挪到后台之后，后台**不能再写断面**（断面只有前台一个写者）。
 * 后台把自己的结果（上次整理到哪／这次的缺口／要并进断面的那点东西）写进这里；
 * 前台下一轮开头读一次，并进那一轮唯一一次 snapshot 写。
 *
 * 形状（`TidyBoundaryRecord`）：
 * ```json
 * { "schema": "tidy-boundary/1", "at": 1764…000, "atEpochSeconds": 1764…, "daypartKey": "2026-…-#深夜",
 *   "gap": "时段收尾失败：…" | null,
 *   "patch": { "character": { "lastTidyAt": …, "lastTidyGap": … } } }
 * ```
 */
export const TIDY_BOUNDARY_FILE = 'state/tidy-boundary.json';
/** 边界件的 schema（坏形状**抛**，不静默当「没有边界」）。 */
export const TIDY_BOUNDARY_SCHEMA = 'tidy-boundary/1';

/** 后台写、前台读的那一份边界件的形状（`patch` 是「要并进断面的补丁」）。 */
export interface TidyBoundaryRecord {
  readonly schema: typeof TIDY_BOUNDARY_SCHEMA;
  /** 上次整理成功的时刻（epoch 毫秒）；一次都没整理过 ⇒ `0`。 */
  readonly at: number;
  /** 同上（epoch 秒）。 */
  readonly atEpochSeconds: number;
  /** 上次整理成功的时段键（幂等键）；一次都没整理过 ⇒ `''`。 */
  readonly daypartKey: string;
  /** 最近一次整理的失败／跳过原因（`null`＝没有缺口）。 */
  readonly gap: string | null;
  /** 待并进断面的补丁（前台下一轮并进那一轮唯一一次 snapshot 写）。 */
  readonly patch: Record<string, unknown>;
}

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔creed.post〕**信念链的待处理标记**（`state/creed-pending.json`）
 *
 * ## 为什么要有这个文件
 * 信念链（征兆→推荐→选举→计票→升核心→成长）原来**跟着整理那一拍**跑（`postTurnWork` 的 ④）。
 * 它一轮要花好几次模型调用、还要跑完整条链，跟整理挤在同一拍里 ⇒ 一拍到底跑多久全看信念链。
 * 现在拆开：整理**只置标记**（哪些桩要跑、跑它们要哪几格输入），信念链有自己的后台信号
 * `creed.post`，**每拍最多取 1 个桩**跑完整链，跑完把该桩挪进 `done`。
 *
 * ## 形状（`CreedPendingRecord`）
 * ```json
 * { "schema": "creed-pending/1", "at": 1764…000,
 *   "pegs": ["m-x"], "done": [], "gap": null,
 *   "pending": [{ "peg": "m-x", "at": 1764…000, "budgetSeconds": 60,
 *                 "pushes": {...}, "initParams": {...}, "baseBefore": {...} }] }
 * ```
 * - `pegs`：**登记过的桩**（按登记顺序去重，累计）；`done`：已跑完的桩；`pending`：还没跑的（每项带齐
 *   那一拍才有的输入——`pushes`／`initParams`／`baseBefore` 是**整理那一拍**的读数，跨拍不会再有）；
 * - `at`：这份标记最后一次**登记**的时刻（epoch 毫秒）；
 * - `gap`：最近一次 creed 拍的失败／跳过原文（`null`＝没有缺口）。
 *
 * ## 写口
 * 写仍走 `main.io.writeText('state', …)`（模块经 `SignalModulePorts.writeCreedPending` 拿到；
 * 与 `writeTidyBoundary` 同一种后接手法：内存里转交，**不新开写入口**、`WRITE_ACTIONS` 仍恰 5 条）。
 * 文件落在既有 `state/` 目录（产品运行目录是 `product/` ⇒ 真落 `product/state/creed-pending.json`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 〔creed.post〕待处理标记的落点（与 `state/tidy-boundary.json` 同一层、同一个 `state` 类写口）。 */
export const CREED_PENDING_FILE = 'state/creed-pending.json';
/** 标记的 schema（坏形状**抛**，不静默当「没有待处理」）。 */
export const CREED_PENDING_SCHEMA = 'creed-pending/1';
/** `creed.post` 的片区名（与信号同 id：模块只写自己的片区）。 */
export const CREED_POST_PARTITION = 'creed.post';

/** 〔creed.post〕一个待处理的桩（**输入随标记带走**：整理那一拍才有的读数，下一拍不再重算）。 */
export interface CreedPendingItem {
  readonly peg: string;
  /** 登记时刻（epoch 毫秒＝整理那一拍的时刻；只作读数与留档）。 */
  readonly at: number;
  /** 宿主给那一轮的预算（秒）——creed 拍换算成**自己这一拍**的绝对截止时刻。 */
  readonly budgetSeconds: number;
  /** 这一桩的推动量（`TurnPostPlan.pushes` 原样；`null`＝登记时没有）。 */
  readonly pushes: Record<string, unknown> | null;
  /** 断面 `initParams` 那三格（`affectionBase`／`axes`／`axisValues`；`null`＝登记时没有）。 */
  readonly initParams: Record<string, unknown> | null;
  /** 回合开始时断面里的基座块（R68 的写前对账要用；`null`＝登记时没有）。 */
  readonly baseBefore: Record<string, unknown> | null;
}

/** 〔creed.post〕标记的磁盘形状（见上面注释）。 */
export interface CreedPendingRecord {
  readonly schema: typeof CREED_PENDING_SCHEMA;
  readonly at: number;
  readonly pegs: readonly string[];
  readonly done: readonly string[];
  readonly pending: readonly CreedPendingItem[];
  readonly gap: string | null;
}

/** 标记文件的读写读数（`/turn` 的 `creedProgress` 一格用它算）。 */
export interface CreedPendingProgress {
  /** 登记过的桩数（累计）。 */
  readonly pegs: number;
  /** 已跑完的桩数。 */
  readonly done: number;
  /** 还没跑的桩数（`0` ⇒ 后台 creed 拍什么都不做：一次模型请求都不发）。 */
  readonly pending: number;
}

/**
 * **读待处理标记**（模块与 `/turn` 的读数共用）。
 *
 * - 文件不在 ⇒ `null`（一次都没登记过，**不是错误**）；
 * - 有文件但形状坏（schema 不符／字段类型不对）⇒ **抛**（坏标记不静默当「没有待处理」）。
 */
export function readCreedPending(file: string = CREED_PENDING_FILE): CreedPendingRecord | null {
  if (!existsSync(file)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`[creed.post] 标记件坏 JSON（${file}）：${(error as Error).message}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`[creed.post] 标记件不是 JSON 对象（${file}）：${JSON.stringify(parsed)}`);
  }
  const record = parsed as Record<string, unknown>;
  if (record['schema'] !== CREED_PENDING_SCHEMA) {
    throw new Error(`[creed.post] 标记件 schema 不对（${file}）：${JSON.stringify(record['schema'])}（应为 ${CREED_PENDING_SCHEMA}）`);
  }
  const at = record['at'];
  if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`[creed.post] 标记件 at 不是有限数（${file}）：${JSON.stringify(at)}`);
  const stringsOf = (key: 'pegs' | 'done'): readonly string[] => {
    const raw = record[key];
    if (!Array.isArray(raw)) throw new Error(`[creed.post] 标记件 ${key} 不是数组（${file}）：${JSON.stringify(raw)}`);
    raw.forEach((value, index) => {
      if (typeof value !== 'string' || value === '') throw new Error(`[creed.post] 标记件 ${key}[${String(index)}] 不是非空串（${file}）`);
    });
    return Object.freeze([...(raw as string[])]);
  };
  const rawPending = record['pending'];
  if (!Array.isArray(rawPending)) throw new Error(`[creed.post] 标记件 pending 不是数组（${file}）：${JSON.stringify(rawPending)}`);
  const pending = rawPending.map((raw: unknown, index: number): CreedPendingItem => {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`[creed.post] 标记件 pending[${String(index)}] 不是对象（${file}）`);
    const item = raw as Record<string, unknown>;
    if (typeof item['peg'] !== 'string' || item['peg'] === '') throw new Error(`[creed.post] 标记件 pending[${String(index)}].peg 不是非空串（${file}）`);
    if (typeof item['at'] !== 'number' || !Number.isFinite(item['at'])) throw new Error(`[creed.post] 标记件 pending[${String(index)}].at 不是有限数（${file}）`);
    if (typeof item['budgetSeconds'] !== 'number' || !Number.isFinite(item['budgetSeconds']) || item['budgetSeconds'] <= 0) {
      throw new Error(`[creed.post] 标记件 pending[${String(index)}].budgetSeconds 不是正数（${file}）`);
    }
    const objectOf = (key: 'pushes' | 'initParams' | 'baseBefore'): Record<string, unknown> | null => {
      const value = item[key];
      if (value === null || value === undefined) return null;
      if (typeof value !== 'object' || Array.isArray(value)) throw new Error(`[creed.post] 标记件 pending[${String(index)}].${key} 不是对象（${file}）`);
      return Object.freeze({ ...(value as Record<string, unknown>) });
    };
    return Object.freeze({
      peg: item['peg'],
      at: item['at'],
      budgetSeconds: item['budgetSeconds'],
      pushes: objectOf('pushes'),
      initParams: objectOf('initParams'),
      baseBefore: objectOf('baseBefore'),
    });
  });
  const gap = record['gap'];
  if (gap !== null && typeof gap !== 'string') throw new Error(`[creed.post] 标记件 gap 不是字符串也不是 null（${file}）：${JSON.stringify(gap)}`);
  return Object.freeze({
    schema: CREED_PENDING_SCHEMA,
    at,
    pegs: stringsOf('pegs'),
    done: stringsOf('done'),
    pending: Object.freeze(pending),
    gap: gap === null ? null : gap,
  });
}

/** 标记 → `/turn` 读数那一格（`{pegs, done, pending}`；文件不在 ⇒ 三个 0）。 */
export function creedPendingProgress(record: CreedPendingRecord | null): CreedPendingProgress {
  return Object.freeze({
    pegs: record === null ? 0 : record.pegs.length,
    done: record === null ? 0 : record.done.length,
    pending: record === null ? 0 : record.pending.length,
  });
}

/** 读标记的**待处理条数**（读不动 ⇒ `null`＋原因；给后台拍的循环判「还有没有活」用）。 */
export function creedPendingCountOf(log: (line: string) => void): number | null {
  try {
    const record = readCreedPending();
    return record === null ? 0 : record.pending.length;
  } catch (error) {
    log(`[creed.post] 标记件读不动 ⇒ 这一拍不跑信念链（不猜、不当作没有待处理）：${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
