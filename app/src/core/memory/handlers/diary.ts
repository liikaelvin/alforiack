/**
 * core/memory/handlers/diary.ts —— **日记**模块的 `handle` 形态（D1：只包一层）
 *
 * ## 包了什么
 * 既有 `core/memory/diary-write.ts` 里**判**与**拼条目**两段：
 * - `diaryVerdict(raw)`：空／句数不在界内／第一人称错 ⇒ `ok:false` ＋ 逐条 `gaps`（**不合规就记缺口**，不静默）；
 * - `diaryWhat(text)`：摘要＝正文第一句（该件自己的口径，本件不另立规则）。
 * **落盘不在这里**：写 `memory.json`／`diary/<日>.md` 归持久层（`writeDiary` 之外的写入口不在本单）。
 *
 * ## 读盘／写盘
 * **0**（两个都没有）。模型原文由 main 注入（`signal.payload.modelOutput`）。
 *
 * ## 编排
 * 不 emits：段间跳转归 main 的分派（A3）。
 */
import { diaryVerdict, diaryWhat } from '../diary-write.js';
import type { HandlerContext, HandlerOutput, RegisteredModule } from '../../main.js';
import type { SignalId } from '../../events.js';
import { requireField } from '../../numeric/handlers/payload.js';

/** 模块 id＝它的缓存片区名。 */
export const DIARY_MODULE_ID = 'diary';
/** 只监听段 13（`PIPE_SEGMENTS` 的「日记」）。 */
export const DIARY_SIGNALS: readonly SignalId[] = ['s13.diary'];

/** 日记：模型原文 → 判定 ＋ 摘要（**不写盘**：写交持久层）。 */
export async function handleDiary(context: HandlerContext): Promise<HandlerOutput> {
  const { signal } = context;
  if (!DIARY_SIGNALS.includes(signal.id)) {
    throw new Error(`${DIARY_MODULE_ID}：只处理 ${DIARY_SIGNALS.join('／')}，收到「${signal.id}」（不自认信号）`);
  }
  const raw = requireField(signal.payload, 'modelOutput', DIARY_MODULE_ID);
  if (typeof raw !== 'string') throw new Error(`${DIARY_MODULE_ID}：modelOutput 必须是字符串（收到 ${typeof raw}）`);
  const verdict = diaryVerdict(raw);
  return {
    patch: [{
      owner: DIARY_MODULE_ID,
      data: {
        'diary.verdict': { ok: verdict.ok, text: verdict.text, sentenceCount: verdict.sentenceCount, gaps: [...verdict.gaps] },
        'diary.what': verdict.ok ? diaryWhat(verdict.text) : null,
      },
    }],
    emits: [],
  };
}

/** 契约（`requires`／`provides` 是结构标签；值域归 A1）。 */
export const diaryModule: RegisteredModule = {
  id: DIARY_MODULE_ID,
  on: DIARY_SIGNALS,
  requires: ['diary.modelOutput'],
  provides: ['diary.verdict', 'diary.what'],
  handle: handleDiary,
};
