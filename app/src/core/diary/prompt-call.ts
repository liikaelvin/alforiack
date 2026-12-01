/**
 * core/diary/prompt-call.ts —— **日记的模型调用（U2：走统一调用层）**
 *
 * ## 口径
 * - 《提示词口径（原规格文件已删，以此处与 kinds.ts 为准）》 §3.6：「凡调用模型的地方，一律经过统一层」；`kind='diary'`＝**日记**（3–5 句第一人称）。
 * - 提示词由 `core/prompt/render.ts` 拼（固定八段骨架＋缺段「（本轮无）」＋只裁长期/短期）；
 *   本件**只给结构化材料**，不拼任何提示词字符串；输出校验（3–5 句／第一人称）由统一层做，
 *   不合规 ⇒ `callModel` 抛 `PromptCallError`（点名 kind，原文已落记录），**不静默重试**。
 * - 记录（恰九键）落缓存 `prompts` 片区，`kind='diary'`。
 *
 * ## D2（本单补的形状判据）
 * 统一层 `validateDiary` 只判「句数 3–5」与「第一人称」；「无标题／无列表／无代码块」这一条原样挂在
 * kinds.ts 的 `DIARY_OUTPUT` 要求里却**没人判** ⇒ 本件补 `diaryShapeGaps`／`assertDiaryShape`：
 * 不合规即**抛 `PromptCallError`（点名 kind=diary）**，**不裁掉坏行充数、不把半成品交给写入链**。
 * `core/memory/diary-write.ts:diaryVerdict`（改前原路）复用同一个 `diaryShapeGaps`，两条路只有一份判法。
 *
 * ## 迁移边界（照实登记）
 * 产品里那条日记写入链在 `core/memory/diary-write.ts:writeDiary`（它的模型口是 `DiaryModel.complete(prompt)`，
 * 给了 `prompts` 接线就走本件）。**路由不在本件判**：`env.llm` 由装配侧按 `app/data/model-routes.json`
 * 造（`adapters/model/routes.ts:createRouteModel`），本件不认识本地／云端。
 *
 * ## 素材从哪来
 * `taken`（当天被取进材料的记忆）＋`fresh`（当天新增的回忆）＝**长期段**的逐条材料（按入参顺序给名次）；
 * 短期段空（日记不读小抄）。八段里其余段按骨架写「（本轮无）」——不是本件删段。
 */
import { PromptCallError, callModel, fixedMaterials, renderPrompt } from '../prompt/index.js';
import type { MaterialItem, ModelTier, PromptMaterialsSource, PromptRecord, PromptRecordWriter } from '../prompt/index.js';
import type { Llm } from '../../ports/llm.js';
import type { Timestamp } from '../../types/time.js';
import type { MillisecondSource } from '../../types/model-wiring.js';
import { diaryShapeGaps } from './diary-shape.js';

/** 一条来源记忆（**结构等价于** `memory/diary-write.ts` 的 `DiarySource`；本目录禁止 import `../memory/**`，
 *  故在此声明形状而**不建依赖边**）。 */
export interface DiarySourceText { readonly id: string; readonly text: string }

/** 统一调用层接线（六处迁移点各写一份等价形状）。 */
export interface DiaryPromptEnv {
  readonly llm: Llm; readonly model: string; readonly tier?: ModelTier; readonly replyCapChars?: number;
  readonly clock: MillisecondSource; readonly writer: PromptRecordWriter; readonly deadline: Timestamp;
  /** 材料来源口（§3.6 hard 1「只给 cache 与 kind」）：给了 ⇒ 材料由它供（`cache.materials(kind, ctx)`）；
   *  不给 ⇒ 用本件的 `diaryPromptMaterials` 兜（装配侧接线前唯一可用来源）。 */
  readonly cache?: PromptMaterialsSource;
}

/** 一次日记生成的材料（只给料：日期＋当天那批记忆）。 */
export interface DiaryPromptInput {
  readonly dayKey: string;
  readonly taken: readonly DiarySourceText[];
  readonly fresh: readonly DiarySourceText[];
}

/** 材料 → 八段骨架的结构化输入（长期段按入参顺序，名次从 1 起）。 */
export function diaryPromptMaterials(input: DiaryPromptInput): { readonly memory: { readonly long: readonly MaterialItem[]; readonly short: readonly MaterialItem[]; readonly creed: readonly MaterialItem[] } } {
  const rows = [...input.taken, ...input.fresh].filter((row) => row.text.trim() !== '');
  const long = rows.map((row, index) => ({ id: row.id, text: `- ${row.text.trim()}`, rank: index + 1 }));
  return { memory: { long, short: [], creed: [] } };
}

/* ── D2：正文**形状**判据（标题／列表／围栏）─────────────────────────────────
 * 口径原文＝`kinds.ts` 的 `DIARY_OUTPUT`「只输出日记正文：不要标题、不要列表、不要解释」；
 * 但统一层的 `validateDiary` 只判「句数 3–5」与「第一人称」，**没判标题／列表** ⇒ 本件补这一条（不改 kinds.ts 一字）。
 * **判法＝团队构造**（只是文字形态，不含任何阈值数字）：行首 `#`＝标题；行首 `-`／`*`／`+`／`•`／`1.`／`1、`＝列表；
 * 含 ``` 围栏＝代码块（非正文）。句数／第一人称仍由统一层判（本件不复制那两个数）。
 *
 * **D3 起判法本体在 `./diary-shape.ts`**（零依赖叶子件；原因＝初始化环，见该文件头），本件**原样再导出**：
 * 符号路径与语义一字不变，写入链（`memory/diary-write.ts`）与产品侧都仍可按旧路径 import。
 */
export { DIARY_HEADING_LINE, DIARY_LIST_LINE, diaryShapeGaps } from './diary-shape.js';

/** 正文形状不合规 ⇒ 抛（点名 kind；**不静默重试、不裁掉坏行充数**）。 */
export function assertDiaryShape(text: string, where: string): void {
  const gaps = diaryShapeGaps(text);
  if (gaps.length > 0) throw new PromptCallError(`[prompt] diary 输出不合规（${where}）：${gaps.join('；')}`);
}

/** 一次日记生成的产出：正文（已过统一层校验＋形状判据）＋送模型的那一份 system（排查用）。 */
export interface DiaryPromptResult { readonly text: string; readonly system: string }

/**
 * 写一天的日记（经统一调用层）。`dayKey` 只用于调用方留痕（骨架里没有日期段——八段是固定件，
 * 补一段「今天是」属改骨架，本单不做）。
 *
 * **记录落盘顺序**（RULES §11「显示可以早，落盘必须晚且完整」）：句数／第一人称由统一层判、形状判据在本件判，
 * 两道都过才算合规 ⇒ 本件把记录**先缓存、后落**：形状不合规时同一条记录改判 `ok:false`（`error`＝形状判据原文，
 * `raw` 原文照留），不留一条「正文被拒、记录却绿」的自相矛盾。调用失败时统一层已落 `ok:false`，照原样落出。
 */
export async function composeDiaryWithPrompt(env: DiaryPromptEnv, input: DiaryPromptInput): Promise<DiaryPromptResult> {
  const rendered = renderPrompt(env.cache ?? fixedMaterials(diaryPromptMaterials(input)), 'diary', {
    model: env.model,
    ...(env.tier === undefined ? {} : { tier: env.tier }),
    ...(env.replyCapChars === undefined ? {} : { replyCapChars: env.replyCapChars }),
  });
  const pending: { readonly record: PromptRecord; readonly at: number }[] = [];
  const buffer: PromptRecordWriter = (record, at) => { pending.push({ record, at }); };
  const flush = (): void => { for (const row of pending) env.writer(row.record, row.at); pending.length = 0; };

  let call;
  try {
    call = await callModel('diary', rendered, { llm: env.llm, clock: env.clock, writer: buffer, deadline: env.deadline });
  } catch (error) { flush(); throw error; } // 统一层已判红（ok:false）⇒ 记录原样落出

  // D2：句数／第一人称已由统一层判过；这一道判「标题／列表／围栏」——不合规即抛，半成品不许落到写入链。
  const gaps = diaryShapeGaps(call.text);
  if (gaps.length > 0) {
    const error = `正文形状不合规：${gaps.join('；')}`;
    pending.splice(0, pending.length, ...pending.map((row) => ({ record: Object.freeze({ ...row.record, ok: false, error }), at: row.at })));
    flush();
    throw new PromptCallError(`[prompt] diary 输出不合规（kind=diary，model=${env.model}；raw 原文已落记录）：${gaps.join('；')}`);
  }
  flush();
  return { text: call.text, system: rendered.system };
}
