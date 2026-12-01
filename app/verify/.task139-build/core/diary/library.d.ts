/**
 * core/diary/library.ts —— **日记库**(三态 · 24h 触发 · 事后推断断档 · 补写留痕)
 *
 * 出处:`team/spec-stage5.md` §2.2(24h 触发)、§2.3(断档定义与可见性)、§4(日记不得写记忆)。
 *
 * ## 三条已载语义,逐条落位
 * 1. **三态**:每日条目**有且仅有** 有内容／空白日／断档 之一;
 * 2. **作者不同**:有内容与空白日＝**她写的**;断档＝**系统事后推断的**(`inferred=true`);
 * 3. **断档不能实时记录**:⇒ `trigger24h()` **只处理她来的日子**;
 *    **她没来的日子在触发时什么都不写**;断档**只能**由 `inferGaps()` 事后补出。
 *    (「她不在,系统也可能不在」——所以当时根本无法记录。)
 * 4. **补写后痕迹仍在**:`backfill()` 把状态改成「有内容」,但 **`trace` 保留**。
 *
 * ⚠️ **按日切分的时区口径未载(待回查确认)** ⇒ 由夹具声明偏移,本文件不设默认值。
 */
import type { DiaryEntry, DiarySummaryRow, DiaryTriggerRecord } from '../../types/memory.js';
/** 时区口径的桩标注。 */
export declare const TIMEZONE_SPLIT_STUB = "\u6869 \u00B7 \u65F6\u533A\u53E3\u5F84\u672A\u8F7D(\u5F85\u56DE\u67E5\u786E\u8BA4)\u21D2 \u7531\u5939\u5177\u58F0\u660E\u504F\u79FB";
/** 断档痕迹文本(**补写后保留**)。 */
export declare const GAP_TRACE = "\u65AD\u6863\u75D5\u8FF9:\u8BE5\u65E5\u5979\u6CA1\u6765,\u7531\u7CFB\u7EDF**\u4E8B\u540E\u63A8\u65AD**\u8865\u51FA(\u975E\u5B9E\u65F6\u8BB0\u5F55)";
/** 把 epoch 秒按**夹具声明的时区偏移**切成 `YYYY-MM-DD`。 */
export declare function dayKey(epochSeconds: number, offsetHours: number): string;
/** 两个日期字符串之间相差的天数(`a` → `b`)。 */
export declare function daysBetween(a: string, b: string): number;
/** 她来过的日子:24h 触发时写入「有内容」或「空白日」(**作者＝她**)。 */
export declare function writePresentDay(library: readonly DiaryEntry[], date: string, text: string): readonly DiaryEntry[];
/**
 * **24h 触发**:到点调用一次。
 * ★ **她没来的日子:什么都不写**(这就把「断档不能实时记录」写进了结构)。
 */
export declare function trigger24h(library: readonly DiaryEntry[], inputs: {
    readonly atEpochSeconds: number;
    readonly date: string;
    readonly sheCame: boolean;
    readonly text: string;
}): {
    readonly library: readonly DiaryEntry[];
    readonly record: DiaryTriggerRecord;
};
/**
 * **事后推断断档**:对**已过去且没有任何条目**的日子,补出第三态
 * (**作者＝系统**,`inferred=true`,带痕迹)。
 */
export declare function inferGaps(library: readonly DiaryEntry[], pastDates: readonly string[]): readonly DiaryEntry[];
/** **补写**:把断档日改成「有内容」,但 **`trace` 保留**(断档的证据仍在)。 */
export declare function backfill(library: readonly DiaryEntry[], date: string, text: string): readonly DiaryEntry[];
/** 逐日条目摘要(产出可见性用)。 */
export declare function diarySummary(library: readonly DiaryEntry[]): readonly DiarySummaryRow[];
