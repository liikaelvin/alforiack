/**
 * core/pipeline-readside.ts —— **读侧材料总装**（每轮一次）：记忆库＋小抄＋信条＋涌现／认知 → 一份 `MemoryMaterial`。
 *
 * 〔H268〕默认不装配（`deps.assembleMemoryMaterial === true` 才组）；库坏 ⇒ 抛，缺 ⇒ `null`（不编内容）。
 */

import { existsSync, readFileSync } from 'node:fs';
import { assembleMemoryMaterial } from './memory/inject.js';
import type { LibraryEntryView, MemoryMaterial, RecentSlip } from './memory/inject.js';
import { buildCognitionMaterial } from './cognition/material.js';
import type { EmergentMaterial } from './subconscious/emergent-material.js';
import { RUNTIME_MEMORY_FILE } from './persist/paths.js';
import type { PipelineCognitionDeps, PipelineDeps } from './pipeline-types-input.js';

/** 读侧材料的两条**产品路径**（`RUNTIME_MEMORY_FILE` 的唯一事实源是 `core/persist/paths.ts`，与
 *  `adapters/turn-assembly.ts` 转发的是同一个值；只给自跑换路径才覆盖）。 */

export const READ_SIDE_MEMORY_FILE = RUNTIME_MEMORY_FILE;
export const BACKGROUND_TRIGGERS_FILE = 'app/data/background-triggers.json';
/** 读一个 JSON 文件：缺 ⇒ `undefined`（不是错误）；坏 ⇒ 点名抛（不静默当空库）。 */
export const jsonFileIfExists = (file: string): unknown => {
  if (!existsSync(file)) return undefined;
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')); }
  catch (error) { throw new Error(`读侧材料：${file} 不是合法 JSON（${error instanceof Error ? error.message : String(error)}）`); }
};
/** 记忆库里的一张小抄 → `RecentSlip`（三格缺一给 `null`，由 `inject.ts` 点名抛，不代拟）。 */
export const slipOfAtom = (atom: Record<string, unknown>): RecentSlip => ({
  id: typeof atom['id'] === 'string' || typeof atom['id'] === 'number' ? String(atom['id']) : null,
  when: typeof atom['when'] === 'number' ? atom['when'] : null,
  what: typeof atom['what'] === 'string' ? atom['what'] : null,
});
/**
 * **读侧总装（每轮一次）**：记忆库 → 一份 `MemoryMaterial`（三段：最近／命中／信条）。
 * 库文件不在／句子为空 ⇒ `null`（**不编内容**、不拿空串检索）；库坏 ⇒ 抛。式子在 `core/memory/inject.ts`，本件不重写。
 * 第 4 参 `currentArousal`＝本轮 `s3` 现算出的 `emo_arousal`（**她此刻的唤醒**）：只喂给初始种子条目
 * 「第一次被想起时才算」的情绪指纹（`初始化清单.md` §5.2；见 `memory/inject.ts:seedCellsOf`）。
 * 缺 ⇒ 与改前逐字相同（种子照旧判「缺 weight」、照旧点名）。
 * 〔H90·rw〕第 5 参 `emergent`＝潜意识层的涌现材料（**对话侧**，见 `subconscious/emergent-material.ts`）：
 * 原样进 `MemoryMaterial.emergent`（**不并入检索命中、不计入 1200 字口径**、不改 `zeroHit`）。
 * 〔H94·cw2〕第 6 参 `cognition`＝认知层注入（`PipelineCognitionDeps`）：用它＋**本轮这份 `entries`** 现搭一个只读视图
 * （只有 `get`／`ids`，不新增第二个记忆读口），产出一段**材料**进 `MemoryMaterial.cognition`（同样不计入 1200 字口径）。
 * 注入漏了写状态／槽位非法／原文空串 ⇒ `core/cognition/material.ts` 抛并点名（本件不兜底）；不给 ⇒ `null`。
 */
export function readSideMaterialOf(sentence: string, now: number, files: PipelineDeps['readSide'], currentArousal?: number, emergent?: EmergentMaterial | null, cognition?: PipelineCognitionDeps): MemoryMaterial | null {
  const file = files?.memoryFile ?? READ_SIDE_MEMORY_FILE;
  const raw = jsonFileIfExists(file);
  if (raw === undefined || sentence.trim() === '') return null;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`读侧材料：${file} 不是 JSON 对象`);
  const bag = raw as Record<string, unknown>;
  const rows = (key: string): readonly Record<string, unknown>[] => Array.isArray(bag[key]) ? (bag[key] as readonly Record<string, unknown>[]) : [];
  const entriesRaw = rows('entries');
  // `C1`（压缩执行层的**下游**）：压缩落库的回忆是 **§2.2 的 12 格**（`event`／`quote`／…），**没有 `text` 格**；
  // 旧条目（`mem-seed-*`）才有 `text`。改前这里硬要 `text` ⇒ **第一次压缩成功后，下一轮 `/turn` 当场 500**
  // （`读侧材料：…entries 里有条目缺 id／text（不代拟）`），破的正是「压了之后还能接着说话」。
  // 本处只做**字段名翻译**（`text ?? event`，同 `adapters/memory-store.ts` 的旧形状映射口径：只翻名、不造值）：
  // 两格都缺才点名抛。`event` 是 §2.2 里「发生了什么」那一格，不是本件现编的内容。
  const textOfEntry = (entry: Record<string, unknown>): string | null => {
    const text = entry['text'], event = entry['event'];
    if (typeof text === 'string' && text !== '') return text;
    if (typeof event === 'string' && event !== '') return event;
    return null;
  };
  const entries = entriesRaw.map((entry) => {
    const text = textOfEntry(entry);
    if (typeof entry['id'] !== 'string' || entry['id'] === '' || text === null) throw new Error(`读侧材料：${file} 的 entries 里有条目缺 id／text（也不带 §2.2 的 event ⇒ 不代拟）`);
    return { ...entry, text } as unknown as LibraryEntryView;
  });
  // 信条＝`tier:'creed'` 的条目（M-03：信条走信条段，不进检索池）；冲突状态库内暂无落点 ⇒ 本件不传（不猜测）。
  const creeds = entries.filter((entry) => entry.tier === 'creed').map((entry) => ({ id: entry.id, text: entry.text }));
  // 〔H94·cw2〕认知材料：**只读**视图（`get`／`ids`，签名上没有写入口）建在本轮这份 entries 上——
  // 不另读一次记忆库、不新增记忆读口。空集 ⇒ `null`（本轮没有这段材料，不写占位）。
  const cognitionText = cognition === undefined ? null : buildCognitionMaterial({
    state: cognition.state,
    ...(cognition.slots === undefined ? {} : { slots: cognition.slots }),
    view: {
      get: (memoryId: string) => {
        const hit = entries.find((entry) => entry.id === memoryId);
        return hit === undefined ? null : { id: hit.id, text: hit.text };
      },
      ids: () => entries.map((entry) => entry.id),
    },
  });
  const triggersBag = jsonFileIfExists(files?.backgroundTriggersFile ?? BACKGROUND_TRIGGERS_FILE);
  const triggers = typeof triggersBag === 'object' && triggersBag !== null && Array.isArray((triggersBag as Record<string, unknown>)['triggers'])
    ? ((triggersBag as Record<string, unknown>)['triggers'] as readonly unknown[]).filter((word): word is string => typeof word === 'string') : undefined;
  return assembleMemoryMaterial({
    sentence, now, entries, slips: rows('atoms').map(slipOfAtom), creeds,
    ...(triggers === undefined ? {} : { backgroundTriggers: triggers }),
    ...(currentArousal === undefined ? {} : { currentArousal }),
    ...(emergent === null || emergent === undefined ? {} : { emergent: emergent.text }),
    ...(cognitionText === null ? {} : { cognition: cognitionText.text }),
  }).material;
}
