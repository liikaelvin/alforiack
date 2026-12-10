/**
 * `ui-api-prompt-log.ts` —— **提示词里的对话日志块**（取料 ＋ 组装，排版在 core 纯函数里）。
 */

import { daypartKeyOf } from '../core/subconscious/daypart.js';
import { readdirSync, readFileSync } from 'node:fs';
import { stderr } from 'node:process';
import { readChatLines } from './chat-log-wire.js';
// 〔日志块〕提示词里的对话日志（纯函数在 core；本层只负责取料与格式化时刻）。
//   〔摘要行／断裂行／folded〕取料口与排版的分工见 `buildPromptLogBlock`（本件里的唯一组装点）：
//   断裂行算术＝`fillGaps`、窗口＝`windowedLogOf`（〔memory-v2〕7 天滚动且先切窗后补断行），都在 core（纯函数），本层只搬数据。
import { actionLabelsOf, assertDaypartNameOfKey, daypartLabelOfKey, LOG_RECALL_LINES, TAMPERED_MEMORY_PREFIX } from '../core/prompt/log-block.js';
import { readTopicStore, TOPIC_STORE_FILE } from './topic-store-file.js';
import { CHAT_LOG_FILE } from './chat-log-wire.js';
import { join } from 'node:path';

/** `buildPromptLogBlock` 的入参：产品路径只给 `nowSeconds`，两个 `file` 只给自验／夹具换盘用。 */
export interface PromptLogBlockInput {
  /** 当前时刻（epoch 秒）：当前时段的时段键由它算（不另读钟）。 */
  readonly nowSeconds: number;
  /** 聊天记录文件（缺省＝`chat-log-wire.ts:CHAT_LOG_FILE`，即 `app/runtime/chat-log.json`）。 */
  readonly chatFile?: string;
  /** 话题库文件（缺省＝`topic-store-file.ts:TOPIC_STORE_FILE`，与数据件 `app/data/topic-store-file.json:file` 同值）。 */
  readonly topicStoreFile?: string;
  /** 读失败时的可见落点（缺省静默；调用方可传 stderr）。 */
  readonly log?: (message: string) => void;
  /** 当前轮次（给了就在记忆区最后一行标出来；不给 ⇒ 不标）。 */
  readonly turn?: number;
  /** 剧本目录（缺省 `app/runtime/records`）：块头右半边的动作从这里的 `角色[工作：…]` 行推导。 */
  readonly recordsDir?: string;
  /**
   * 〔所有者 2026-12-05〕**最后一条消息标注当前用户信息**：
   * 例 `（现在跟你说话的人：阿明）`；不知道名字就写「还没告诉你名字」。给了才印。
   */
  readonly userLine?: string;
}

/** 块条目里最新的 `at`（无条目／坏条目 ⇒ 0；只读，不猜）。 */
function entryAtOf(block: Record<string, unknown>): number {
  const entries = Array.isArray(block['entries']) ? block['entries'] : [];
  return Math.max(0, ...entries.map((entry) => {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return 0;
    const n = (entry as Record<string, unknown>)['at'];
    return typeof n === 'number' && Number.isFinite(n) ? n : 0;
  }));
}

/** 剧本行（`records/YYYY-MM-DD.md` 的 `角色[工作：…]`）⇒ 每个时段她做过的事（只收聊天与工具动作）。 */
function actionsBySegOf(input: PromptLogBlockInput): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  const dir = input.recordsDir ?? 'app/runtime/records';
  try {
    for (const name of readdirSync(dir)) {
      if (!/^\d{4}-\d{2}-\d{2}\.md$/u.test(name)) continue;
      for (const rawLine of readFileSync(join(dir, name), 'utf8').split(/\r?\n/u)) {
        const line = rawLine.trim();
        if (line === '') continue;
        const match = /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\s+(.*)$/u.exec(line);
        if (match === null) continue;
        const stamp = new Date(`${match[1].replace(' ', 'T')}+08:00`).getTime();
        if (!Number.isFinite(stamp)) continue;
        const seg = daypartKeyOf(Math.floor(stamp / 1000)).key;
        const body = match[2] ?? '';
        const set = out.get(seg) ?? new Set<string>();
        if (body.startsWith('用户：') || body.startsWith('角色：')) set.add('聊天');
        const work = /^角色\[工作：([^\]]+)\]/u.exec(body);
        if (work !== null) {
          /* 工具标识 → 她做过的事：**规则只在一处**（`actionLabelsOf`），这里不再重复一套映射。 */
          for (const label of actionLabelsOf([work[1] ?? ''], false)) set.add(label);
        }
        if (set.size > 0) out.set(seg, set);
      }
    }
  } catch { /* 剧本目录不在 ⇒ 只剩聊天（不编动作） */ }
  return out;
}

/**
 * 〔memory-v2·C1 修复〕**V2 块优先的日志块**：库里有 `blocks[]` 时，不再绕回旧
 * `pegs/unpegged/tooGenericPool` 的摘要（样本里 summary 为空会误判成「想不起来了」）。
 *
 * 只做两件事：
 * - 块头：`label｜level｜N 条`（同 level 只取最新一块，避免跨级重复占 token）；
 * - 当前时段原文：chat-log 里与 now 同一 daypart 的行。
 * 折叠区只给块头，正文仍需检索；这与 memory-v2 的展示口径一致。
 */
export function v2LogBlockOf(input: PromptLogBlockInput, store: ReturnType<typeof readTopicStore>['store'], rows: ReturnType<typeof readChatLines>['lines'], startedAtText: string): string | null {
  const raw = (store as unknown as Record<string, unknown>)['blocks'];
  const blocks = Array.isArray(raw)
    ? raw.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object' && !Array.isArray(item))
    : [];
  /* 〔2026-12-09 修〕**没有块链也要给「未整理原文」**：改前 blocks 为空就整块不出现，
   * 于是新建档（还没整理过）的每一轮她**看不到任何对话历史** —— 真机现象：同一句开场白反复出现、
   * 追问往事答不出、偶尔整轮空台词。现在只是没有「块头」那几行，正文（当前原文镜像）照给。 */

  // 折叠＝有块落在最近 7 天窗口之外；只给一句“有记忆被折叠”，不再逐块摆块头。
  const windowStart = input.nowSeconds - 7 * 86400;
  const hasFolded = blocks.some((block) => entryAtOf(block) > 0 && entryAtOf(block) < windowStart);
  /* 没有块 ⇒ 全部聊天行都算「未整理」（lastAt=0），正文从第一条顺到现在。 */
  const lastAt = blocks.length === 0 ? 0 : Math.max(0, ...blocks.map((block) => entryAtOf(block)));

  const nowKey = daypartKeyOf(input.nowSeconds).key;

  /* 〔所有者 2026-12-05〕**块头＝区块天头上的代码输出格式**：`时段 ｜ 她做过的事`。
   * 右半边只收「聊天／写日记／写便签／询问 DSH 专家」；整理者与改认知这类内部动作**不进块头**。
   * 动作来源＝**剧本行**（`records/YYYY-MM-DD.md` 里的 `角色[工作：…]`）——真库的块没有 `types` 字段。 */
  const actionsBySeg = actionsBySegOf(input);
  /* 〔篡改即崩〕块的时段名必须在档位表里（表外的只可能是有人改了记忆）——不兜底、不跳过。 */
  for (const block of blocks) {
    const seg = typeof block['seg'] === 'string' ? block['seg'] : '';
    /* 只有「时段」块的段键带时段名；天／周／月／年块的键是日期或周期（没有时段名）。 */
    if (block['level'] === '时段') assertDaypartNameOfKey(seg, '块');
  }
  const ordered = [...blocks].sort((a, b) => entryAtOf(a) - entryAtOf(b));
  const blockLines: string[] = [];
  for (const block of ordered) {
    const seg = typeof block['seg'] === 'string' ? block['seg'] : '';
    const tools = Array.isArray(block['types']) ? block['types'].filter((t): t is string => typeof t === 'string') : [];
    /* 那个时段有没有聊天行：按 chat-log 的时段键对（不猜、不按块内容反推） */
    const hasChat = rows.some((row) => daypartKeyOf(row.at).key === seg) || (actionsBySeg.get(seg)?.has('聊天') ?? false);
    const fromRecords = [...(actionsBySeg.get(seg) ?? [])].filter((label) => label !== '聊天');
    const actions = [...new Set([...actionLabelsOf(tools, hasChat), ...fromRecords])];
    if (actions.length === 0) continue; // 只有内部动作的块：不印（它不是"她做过的事"）
    const label = daypartLabelOfKey(seg).label;
    blockLines.push(`${label} ｜ ${actions.join(' · ')}`);
  }

  /* 未整理：lastAt 之后的原文，**每段带时段头**，时间自然顺到现在 */
  const untidied = rows.filter((row) => row.at > lastAt);
  const currentLines: string[] = [];
  let lastKey = '';
  for (const row of untidied) {
    const key = daypartKeyOf(row.at).key;
    if (key !== lastKey) { currentLines.push(daypartLabelOfKey(key).label); lastKey = key; }
    currentLines.push(`${row.who === 'her' ? '她' : '你'}：${row.text}`);
  }

  const lines: string[] = [`对话开始于[${startedAtText}]`];
  if (hasFolded) lines.push('', ...LOG_RECALL_LINES);
  if (blockLines.length > 0) lines.push('', ...blockLines);
  if (currentLines.length > 0) lines.push('', ...currentLines);
  if (input.turn !== undefined) lines.push('', `（当前轮次：第 ${String(input.turn)} 轮）`);
  if (input.userLine !== undefined && input.userLine !== '') lines.push('', input.userLine);
  return lines.join('\n');
}
/**
 *
 * ## 取料口（设计 `docs/proposal/prompt-log.md` §四·3「摘要行来源与取料口」的落地选择）
 * - **已整理时段**＝话题库（`app/runtime/topic-store.json`）：桩结点 `pegs[].entries`、
 *   未成条池 `unpegged.items`、太泛池 `tooGenericPool.items` **三池同形**（`segmentId`／`summary`／`at`），
 *   三条都读（摘要落在哪个池都是「还活着的摘要」；池里没有的，就是真没了 ⇒ 到时候靠时间差出断裂行）。
 * - **时段键是推导的**（库里没有这个字段，只有 `at`）：
 *   ① 先在 `rawRecords` 里按 `segmentId` 取该段**最早一句对话的时刻**（`sentences[].t`，epoch 秒）——
 *      这是「那段对话发生在什么时候」的唯一一手事实，`daypartKeyOf(t)` 直接给时段键；
 *   ② 该段没有原始记录（旧库／句子没带 `t`）⇒ 退回条目自带的 `at`（**整理时刻**，epoch 毫秒 ÷1000）；
 *      这一档只保证「大致那一天」，注释在此点明**是推导**，不是库里的字段。
 * - **当前时段**＝聊天记录里与 `nowSeconds` 同一个时段键的那些行（原文，不摘要）。
 *
 * ## 组装（三件纯函数都在 core）
 * `fillGaps`（断裂行算术：相邻存活记录之间差出整日 ⇒ `summary:null`）→ `foldToWindow`
 * （超过 16 行 ⇒ 折走最老的，`folded:true`）→ `buildPromptLog`（排版）。
 *
 * ## 纪律
 * - **读不到就整块不出现**（返回 `null`）：不编摘要、不摆空串、不打死这一轮（`/turn` 照常说话）；
 * - **无墓碑、不新增存储**：只读两个既有文件，断裂行全靠时间差算；
 * - **忘记必须明说**：没摘要的时段摆「想不起来了。」（`gapLineOf`），不许留空、不许编。
 */
export function buildPromptLogBlock(input: PromptLogBlockInput): string | null {
  try {
    const rows = readChatLines(input.chatFile === undefined ? { limit: 200 } : { file: input.chatFile, limit: 200 }).lines;
    const first = rows[0];
    // 没有聊天记录 ⇒ 这块不出现（新档案；不是空串、不占位）。
    if (first === undefined) return null;
    const at = new Date(first.at * 1000);
    const two = (n: number): string => (n < 10 ? `0${String(n)}` : String(n));
    const startedAtText = `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())} ${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`;
    const nowKey = daypartKeyOf(input.nowSeconds).key;
    const currentLabel = daypartLabelOfKey(nowKey).label;
    const currentLines = rows
      .filter((row) => daypartKeyOf(row.at).key === nowKey)
      .map((row) => `${row.who === 'her' ? '她' : '你'}：${row.text}`);

    // ① 段 → 该段最早一句对话的时刻（epoch 秒；推导见上面「时段键是推导的」①）
    const store = readTopicStore(input.topicStoreFile ?? TOPIC_STORE_FILE).store;
    // 〔memory-v2·C1 修复〕有 V2 块 ⇒ 直接走块头＋当前原文；不再把空摘要误判成断裂行。
    /* 〔杀旧链·所有者 2026-12-05〕**只有块链一条路**：没有块就没有记忆区这一块。
     * 旧的「摘要行／pegs／断裂行算术／窗口折叠」（buildPromptLog 那条）整条删掉——
     * 它会在有块时也静默参与（摘要为空就判「想不起来了」），是最典型的"偷偷用旧链"。 */
    const v2Block = v2LogBlockOf(input, store, rows, startedAtText);
    if (v2Block !== null) return v2Block;
    input.log?.('[prompt-log] 没有块链（blocks 为空）⇒ 记忆区这一块不出现（不走旧的摘要/断裂行那条）');
    return null;
  } catch (error) {
    /* 〔篡改即崩〕记忆里的时段名不在档位表 ⇒ 抛出去（这一轮失败），**不许**吞成「这块不出现」。 */
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes(TAMPERED_MEMORY_PREFIX)) throw error;
    // 读不到（聊天记录没了／话题库坏了／桩表找不到）⇒ 这一块整体不出现：不编、不顶空串进提示词。
    // 但缺口必须可见：调用方给了 log 就留一行（默认仍静默，保持旧行为）。
    input.log?.(`[prompt-log] 日志块读失败：${message}`);
    return null;
  }
}
