/**
 * core/memory/system-position.ts —— **§一 系统定位：记忆系统不决定她说什么；记忆库三性（可检索／可遗忘／可巩固）**
 * （资产 `记忆系统.md` L115–L126）
 *
 * ## 出处（原样句）
 * L117「三个系统回答三个问题:」；L121「| 情绪系统 | 她**此刻**是什么情绪 |」；L122「| 感情系统 | 她对这段关系的**长期状态** |」；
 * L123「| **记忆系统** | 她**记得什么**,以及这些记忆**如何影响她的现在** |」；L125「**记忆系统不直接决定她说什么。**」；
 * L126「它维护一个**可检索、可遗忘、可巩固**的记忆库,供情绪系统和模型推演读取。」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "系统定位|不直接决定|可检索|可巩固" app/src/core/memory` ⇒ **0 命中** ⇒
 * 定位句与库三性无处可查：记忆层被当成「决定表达」的一层、或库只剩「可存」一性，**代码不报错**。
 * 现在两函数**只判**——不接表达层、不建库 ⇒ **不是写入口**。
 *
 * ## 数值纪律（R9）：本文件**不含数值常量**；`121/122/123` 只是资产行号标注。
 */

/** L117＋L121–L123：三个系统各回答什么（`line` 只作出处标注）。 */
export const SYSTEM_ROLES = [
  { system: '情绪系统', answers: '她此刻是什么情绪', line: 121 },
  { system: '感情系统', answers: '她对这段关系的长期状态', line: 122 },
  { system: '记忆系统', answers: '她记得什么,以及这些记忆如何影响她的现在', line: 123 },
] as const;

/** L125 原样句（记忆不决定表达）。 */
export const MEMORY_NOT_SPEECH_DECIDER = '记忆系统不直接决定她说什么';
/** L126 原样句（库三性 ＋ 读者）。 */
export const MEMORY_LIBRARY_QUALITIES = '可检索、可遗忘、可巩固';
export const MEMORY_LIBRARY_READERS = '供情绪系统和模型推演读取';
/** 三性的运行时留档（逐字取自 L126）。 */
export const MEMORY_LIBRARY_PROPERTIES = ['可检索', '可遗忘', '可巩固'] as const;

/** 一次「谁决定表达」的申报：`layer`＝层名，`decidesSpeech`＝是否自称决定她说什么。 */
export interface SpeechRoleSpec { readonly layer: string; readonly decidesSpeech: boolean }
/** 一次库性质的申报：`property`＝哪一性，`landed`＝该性是否真有落点。 */
export interface LibraryQualitySpec { readonly property: string; readonly landed: boolean }

/**
 * 「记忆不直接决定她说什么」（L125，**只判**）。
 * - `decidesSpeech === true` ⇒ **抛错**（记忆只供推演读取，L126）；
 * - `layer` 空 ⇒ **抛错**（层名缺则无从对账）。
 */
export function requireNotSpeechDecider(spec: SpeechRoleSpec): string {
  if (typeof spec.layer !== 'string' || spec.layer.trim() === '') throw new Error('申报层名不得为空(L125:空则无从判断谁决定表达)');
  if (spec.decidesSpeech) throw new Error(`${MEMORY_NOT_SPEECH_DECIDER}(L125):${JSON.stringify(spec.layer)} 自称决定表达`);
  return MEMORY_NOT_SPEECH_DECIDER;
}

/**
 * 记忆库三性逐条核对（L126，**只判**）。
 * - 不在三性内（第四性／近义变体）⇒ **抛错**；
 * - 申报「未落点」⇒ **抛错**（L653–L655 的「没有消费者的量就是装饰」同理）。
 */
export function requireLibraryQuality(spec: LibraryQualitySpec): string {
  if (!(MEMORY_LIBRARY_PROPERTIES as readonly string[]).includes(spec.property)) {
    throw new Error(`记忆库只有三性(${MEMORY_LIBRARY_QUALITIES},L126);收到 ${JSON.stringify(spec.property)}`);
  }
  if (!spec.landed) throw new Error(`记忆库的「${spec.property}」未落点(L126):该性只是装饰,不许只登记不落`);
  return spec.property;
}
