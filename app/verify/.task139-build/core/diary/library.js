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
/** 时区口径的桩标注。 */
export const TIMEZONE_SPLIT_STUB = '桩 · 时区口径未载(待回查确认)⇒ 由夹具声明偏移';
/** 断档痕迹文本(**补写后保留**)。 */
export const GAP_TRACE = '断档痕迹:该日她没来,由系统**事后推断**补出(非实时记录)';
/** 把 epoch 秒按**夹具声明的时区偏移**切成 `YYYY-MM-DD`。 */
export function dayKey(epochSeconds, offsetHours) {
    const shifted = new Date((epochSeconds + offsetHours * 3600) * 1000);
    const year = shifted.getUTCFullYear();
    const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
    const day = String(shifted.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}
/** 两个日期字符串之间相差的天数(`a` → `b`)。 */
export function daysBetween(a, b) {
    const toMs = (date) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
    return Math.round((toMs(b) - toMs(a)) / 86_400_000);
}
/** 她来过的日子:24h 触发时写入「有内容」或「空白日」(**作者＝她**)。 */
export function writePresentDay(library, date, text) {
    if (library.some((entry) => entry.date === date)) {
        throw new Error(`${date} 已有条目 —— 每日条目有且仅有一条(不得重复写)`);
    }
    const state = text.trim() === '' ? '空白日' : '有内容';
    return [
        ...library,
        { date, state, author: '她', text, trace: '', inferred: false, backfilled: false },
    ];
}
/**
 * **24h 触发**:到点调用一次。
 * ★ **她没来的日子:什么都不写**(这就把「断档不能实时记录」写进了结构)。
 */
export function trigger24h(library, inputs) {
    const base = {
        atEpochSeconds: inputs.atEpochSeconds,
        date: inputs.date,
        fired: true,
        outcome: '无记录(她没来 ⇒ 不实时记录)',
    };
    if (!inputs.sheCame) {
        return { library, record: base };
    }
    const next = writePresentDay(library, inputs.date, inputs.text);
    const written = next[next.length - 1];
    return { library: next, record: { ...base, outcome: written.state } };
}
/**
 * **事后推断断档**:对**已过去且没有任何条目**的日子,补出第三态
 * (**作者＝系统**,`inferred=true`,带痕迹)。
 */
export function inferGaps(library, pastDates) {
    const existing = new Set(library.map((entry) => entry.date));
    const inferred = pastDates
        .filter((date) => !existing.has(date))
        .map((date) => ({
        date,
        state: '断档',
        author: '系统',
        text: '',
        trace: GAP_TRACE,
        inferred: true,
        backfilled: false,
    }));
    return [...library, ...inferred].sort((left, right) => left.date.localeCompare(right.date));
}
/** **补写**:把断档日改成「有内容」,但 **`trace` 保留**(断档的证据仍在)。 */
export function backfill(library, date, text) {
    const target = library.find((entry) => entry.date === date);
    if (target === undefined) {
        throw new Error(`${date} 没有条目,无法补写`);
    }
    const trace = target.trace === '' ? GAP_TRACE : target.trace;
    return library.map((entry) => entry.date === date
        ? { ...entry, state: '有内容', author: '她', text, trace, backfilled: true }
        : entry);
}
/** 逐日条目摘要(产出可见性用)。 */
export function diarySummary(library) {
    return [...library]
        .sort((left, right) => left.date.localeCompare(right.date))
        .map((entry) => ({
        date: entry.date,
        state: entry.state,
        author: entry.author,
        inferred: entry.inferred,
        backfilled: entry.backfilled,
        trace: entry.trace,
    }));
}
