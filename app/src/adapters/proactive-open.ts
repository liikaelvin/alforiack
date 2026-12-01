/**
 * adapters/proactive-open.ts —— **「真开口」那一刻的一次模型调用**（推理式提示词 · 逐条一句）
 *
 * 分工：`adapters/entry-pipeline.ts` 的**结算与判断不调模型**（纯算）；只有判断出了「开口」之后，
 * 本件才把**一条候选**（`core/proactive.ts` 给的 `memoryId`＋队位）交给**同一个推理器提示词**
 * （`core/inference-prompt.ts`：AI 与角色分离，材料第三人称），拿回**她当时会说的那一句**。
 * 口径：`team/spec-refresh.md` §5 ⑥「开口内容在交付时再生成」／`team/spec-proactive.md` §7「开口内容仍走推理式提示词，
 * 动机字段＝主动提起」。
 * 数值纪律：本件**不含任何数值、不补默认值**；材料只取断面与记忆原文（缺原文 ⇒ 如实写「原文缺」，不编）。
 */
import { existsSync, readFileSync } from 'node:fs';

import { assembleInferencePrompt } from '../core/inference-prompt.js';
import { AUTHORITATIVE_IDS } from '../core/id-authority.js';
import type { ThoughtCandidate } from '../core/proactive.js';
import type { Snapshot } from '../core/snapshot.js';
import type { Llm } from '../ports/llm.js';
import type { LlmRequest } from '../types/llm.js';
import type { Timestamp } from '../types/time.js';
import { MEMORY_ROWS_KEYS } from './proactive-refresh.js';

/** 生成一次所需的材料：档案（第三人称原文）＋断面＋截止时刻＋记忆库文件＋**开口的真实时刻**。 */
export interface OpeningMaterials {
  readonly persona: string; readonly snapshot: Snapshot; readonly deadline: Timestamp;
  readonly memoryFile: string; readonly at: number;
}
/** 生成出来的一条：`at`＝开口的真实时刻（＝判断那一刻，不用候选的排队偏移，免得把未来时刻写成已发生）。 */
export interface OpeningLine { readonly at: number; readonly text: string; readonly memoryId: string }

/** 输出约束（照 `core/inference-prompt.ts` 的『输出』段口径，只改「说的是什么」）。 */
const OPENING_CONSTRAINT = '只输出她自主行动说出的那一句台词（不要解释、不要旁白、不要加引号、不要写「她」、不要写时间）。';

/** 记忆原文表（`id → text`）；缺文件／坏 JSON／条目数组键都不在 ⇒ 抛（不静默当空库）。 */
export function readMemoryTexts(file: string): ReadonlyMap<string, string> {
  if (!existsSync(file)) throw new Error(`开口材料缺记忆库（不补默认值）：${file}`);
  const raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as Record<string, unknown>;
  // `R3`：**产品口的条目键是 `entries`**（`app/data/memory-schema.json` 的 `file` 指向本件）；旧形状叫 `memories`。
  // 改前只读 `memories` ⇒ 真盘读不到一条，真开口的每条料都退成「原文缺」（缺陷与 `proactive-refresh.ts` 同源）。
  // 两个键都认（与 `proactive-refresh.ts:MEMORY_ROWS_KEYS` 同一清单），**都缺即抛**——不静默当空库。
  const key = MEMORY_ROWS_KEYS.find((name) => Array.isArray(raw[name]));
  if (key === undefined) {
    throw new Error(`开口材料读不到记忆条目数组（${file} 的键＝${Object.keys(raw).join('／')}；认 ${MEMORY_ROWS_KEYS.join('／')}）：不静默当空库`);
  }
  const rows = raw[key] as readonly unknown[];
  const out = new Map<string, string>();
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue;
    const { id, text, quote } = row as { id?: unknown; text?: unknown; quote?: unknown };
    const body = typeof text === 'string' && text.trim() !== ''
      ? text
      : typeof quote === 'string' ? quote : null;
    if (typeof id === 'string' && body !== null) out.set(id, body);
  }
  return out;
}

/** 权威 id → 中文名（`id-authority.ts` 是唯一集中映射；未登记 id 原样用 id，不猜名字）。 */
const NAME_OF: ReadonlyMap<string, string> = new Map(AUTHORITATIVE_IDS.map((entry) => [entry.id, entry.name]));
const labelOf = (id: string): string => NAME_OF.get(id) ?? id;
// E（2026-10-23 任务 `e`）：断面 `character.emotion` 的键是维 id（`emo_*`）——旧形态 `emo_joy=0.55`
// 把 id 直接喂进 `assembleInferencePrompt`；改为中文维名，材料里不出现 id。
const renderNumbers = (values: Readonly<Record<string, number>> | undefined): string | undefined => {
  const rows = Object.entries(values ?? {}).filter(([, value]) => typeof value === 'number');
  return rows.length === 0 ? undefined : rows.map(([key, value]) => `${labelOf(key)}=${String(value)}`).join('｜');
};

/** **逐条**生成一句话：每条候选**一次**模型调用（条数＝判断给的一批候选数，本件不增删）。 */
export async function generateOpenings(
  candidates: readonly ThoughtCandidate[], materials: OpeningMaterials, llm: Llm,
): Promise<readonly OpeningLine[]> {
  if (materials.persona.trim() === '') throw new Error('开口缺档案：persona 为空（不代人设）');
  const texts = readMemoryTexts(materials.memoryFile);
  const emotion = renderNumbers(materials.snapshot.character.emotion);
  const derived = renderNumbers(materials.snapshot.character.derived);
  const world = materials.snapshot.world.section;
  const lines: OpeningLine[] = [];
  for (const candidate of candidates) {
    const material = `${candidate.memoryId}（${candidate.kind === 'faded' ? '记忆已经淡了' : '刚刚不久前说过的'}）：${texts.get(candidate.memoryId) ?? '原文缺'}`;
    const sentence = '（此刻没有人对她说话。她想起了下面这条，想自主行动说一句。动机：主动提起。）';
    const system = assembleInferencePrompt({
      persona: materials.persona,
      ...(emotion === undefined ? {} : { emotion }),
      ...(derived === undefined ? {} : { derived }),
      ...(world === undefined ? {} : { world }),
      memory: material, sentence, constraint: OPENING_CONSTRAINT,
    });
    const request: LlmRequest = { system, messages: [{ role: 'user', content: sentence }], deadline: materials.deadline };
    lines.push({ at: materials.at, text: await llm.complete(request), memoryId: candidate.memoryId });
  }
  return lines;
}
