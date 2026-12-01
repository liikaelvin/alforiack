/**
 * adapters/source-lines.ts —— **来源行号解析**（B-42 抽出，`init-profile.ts` 的 `functionLineOf` 现在走这里）
 *
 * ## 挡什么
 * R37 起，`/init/profile` 的每条读数都带「函数 ＋ 文件 ＋ **行号**」，行号**不写死**：按源码里的签名串现查。
 * 那套做法只在开发期成立 —— **成品不含 `app/src`**，运行时现读源码 ⇒ `ENOENT` ⇒ 建档第 ② 步
 * （`POST /init/profile`）在成品里必崩。这里把「行号从哪来」拆成三步，且**任何一步都给得出结论**：
 * ```
 * ① 源码文件在      ⇒ 现读现查（开发期「改代码即跟随」不变；行号与改前逐字相同）
 * ② 源码不在 ⇒ 读   app/data/source-lines.json（`app/scripts/gen-source-lines.mjs` 打包前现算、随 data 进成品）
 * ③ 两处都没有      ⇒ line:null ＋ why（`产品版无源码且无清单`）；**不编行号、不 0 顶**
 * ```
 * 清单缺席（被删／没打进成品）**不是崩溃**：路由照常 200，只是行号如实给 `null` ＋ 原因。
 *
 * ## 清单的形状（生成器与读取方同一份约定）
 * ```json
 * {
 *   "generatedAt": "<ISO>", "source": "脚本现算",
 *   "app/src/core/init/preset-gen.ts": { "export function restingOf": 213, ... }
 * }
 * ```
 * 顶层只有 `generatedAt`／`source` 两个**元字段**，其余键就是文件路径（与运行时用的相对路径逐字相同）。
 * 读清单时元字段跳过、**非正整数一律不信**（行号必须是正整数，否则当「没登记」）。
 *
 * ## 判据
 * - **S1 开发期优先源码**：源码在 ⇒ 只按源码算（清单再新也不看它，免得成品清单改写开发期读数）。
 * - **S2 源码在但签名串没有** ⇒ 抛（与改前同一行为：开发期签名被改名要当轮红，不许悄悄退回清单）。
 * - **S3 清单缺件／坏 JSON／那条没登记** ⇒ 不抛、不编：`line:null` ＋ 对应 `why`。
 * - **S4 缓存**：同一 `(file, needle)` 只解析一次（与改前同一份 `lineCache`）。
 *
 * ## 不做什么
 * 不写盘、不改源码、不读 `~/.dsh`、不起服务；清单的**生成**归 `app/scripts/gen-source-lines.mjs`，本件只读。
 */
import { readFileSync } from 'node:fs';

/** 行号清单落点（相对工作区根；生成器 `app/scripts/gen-source-lines.mjs` 写同一路径）。 */
export const SOURCE_LINES_FILE = 'app/data/source-lines.json';

/** 源码不在、清单也不在 ⇒ 行号 `null` 的原因（brief B-42 逐字）。 */
export const LINE_WHY_NO_SOURCE = '产品版无源码且无清单';
/** 清单在，但这条签名串没登记（或登记的不是正整数）⇒ 行号 `null` 的原因（不编行号）。 */
export const LINE_WHY_NOT_LISTED = '产品版无源码，清单里也没登记这一条签名串（不编行号）';

/** 一条来源行号：`line` 为 `null` 时 `why` 说明为什么；`from` 标明这条是现查源码还是从清单来的。 */
export interface SourceLine {
  readonly line: number | null;
  readonly from: '源码' | '清单' | null;
  readonly why?: string;
}

/**
 * `SourceLine` **摊平进读数**后的那几格（`init-profile.ts` 的 `lineFieldsOf` 就返回它）。
 * `lineWhy` 只在 `line === null` 时出现；`lineFrom` 只在**来自清单**时出现
 * ⇒ 开发期（源码现查）响应里一个新字段都不多，与改前逐字相同。
 */
export interface LineFields {
  readonly line: number | null;
  readonly lineWhy?: string;
  readonly lineFrom?: '清单';
}

/** 清单：`{ "<file>": { "<needle>": <line> } }`（元字段已剔除）。 */
export type SourceLineManifest = Readonly<Record<string, Readonly<Record<string, number>>>>;

const lineCache = new Map<string, SourceLine>();
let manifestCache: SourceLineManifest | null | undefined;

/** 读文件；不在／读不了 ⇒ `null`（**不抛**：源码缺席是成品的正常状态，不是故障）。 */
function readIfExists(file: string): string | null {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

/**
 * 行号清单；清单文件不在／不是合法 JSON／顶层不是对象 ⇒ `null`（调用方按「没有清单」处理）。
 * 只认**正整数**行号：其余条目当没登记（宁可 `null`，不拿坏数顶）。
 */
export function sourceLineManifest(): SourceLineManifest | null {
  if (manifestCache !== undefined) return manifestCache;
  const text = readIfExists(SOURCE_LINES_FILE);
  if (text === null) {
    manifestCache = null;
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/u, ''));
  } catch {
    manifestCache = null;
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    manifestCache = null;
    return null;
  }
  const files: Record<string, Record<string, number>> = {};
  for (const [file, rows] of Object.entries(parsed as Record<string, unknown>)) {
    if (file === 'generatedAt' || file === 'source') continue;
    if (typeof rows !== 'object' || rows === null || Array.isArray(rows)) continue;
    const lines: Record<string, number> = {};
    for (const [needle, value] of Object.entries(rows as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isInteger(value) && value > 0) lines[needle] = value;
    }
    files[file] = lines;
  }
  manifestCache = files;
  return files;
}

/**
 * `file` 里 `needle` 第一次出现的**行号**（1 起；公式与改前逐字相同：`text.slice(0, at).split('\n').length`）。
 * - 源码在 ⇒ 现查（签名串不在 ⇒ **抛**，开发期改名不许悄悄换成清单里的旧行号）；
 * - 源码不在 ⇒ 查清单（清单不在／没登记 ⇒ `line:null` ＋ `why`）。
 */
export function functionLineOf(file: string, needle: string): SourceLine {
  const key = `${file}::${needle}`;
  const hit = lineCache.get(key);
  if (hit !== undefined) return hit;
  const text = readIfExists(file);
  let result: SourceLine;
  if (text !== null) {
    const at = text.indexOf(needle);
    if (at < 0) throw new Error(`[init-profile] 来源行号查不到：${file} 里没有「${needle}」（读数不许凭空写行号）`);
    result = { line: text.slice(0, at).split('\n').length, from: '源码' };
  } else {
    const manifest = sourceLineManifest();
    if (manifest === null) result = { line: null, from: null, why: LINE_WHY_NO_SOURCE };
    else {
      const listed = manifest[file]?.[needle];
      result = listed === undefined ? { line: null, from: null, why: LINE_WHY_NOT_LISTED } : { line: listed, from: '清单' };
    }
  }
  lineCache.set(key, result);
  return result;
}
