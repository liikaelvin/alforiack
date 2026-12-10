/**
 * core/diary/emotion-backdrop.ts —— §9.7 **情感底色**:按书写时的情绪**分流**(不是二选一)
 *
 * 出处(原样句):`日记系统.md` L555「## 9.7 情感底色:不是二选一」/ L557「写完日记,她是**平静下来**、
 * 还是**更清晰 / 更强烈**?」/ L563 表行「| **高唤醒负面**(愤怒、恐惧) | **唤醒下降** → 平静 | 宣泄 |」/
 * L564 表行「| **低唤醒负面 / 混合情绪** | 情绪更**清晰**(维度更明确) | 整理 |」/
 * L565 表行「| **正面情绪** | 略微**加强**(被记录下来更确凿) | 确认 |」。
 * 三态:设计片 `design-code-diary.md` 记「**未见**:设计件 L255 自认「**这是本模块与情绪系统之间唯一没接上的线**」」。
 * ⚠️ **几类映射到几条分支**由 `rows` 给(本文件不落条数常量),「唤醒下降」一类**取值不在本件**。
 */

/** L563–L565 表的三列:`tone`(书写时的情绪)／`after`(写完之后)／`mechanism`(机制)。 */
export interface BackdropRule {
  readonly tone: string;
  readonly after: string;
  readonly mechanism: string;
}

/** 书写时的情绪(十维名),用作 `BackdropRule.tone` 的**词表**;**顺序取自情绪十维既有名单**。
 *  〔R05〕**口径对齐 v4**：情绪十维现为 喜悦／悲伤／接纳／厌恶／恐惧／愤怒／惊讶／**舒缓**／趋近／疏离——
 *  旧表里的「期待」（`emo_anticipation`）已随所有者定稿摘除、换成「舒缓」（`emo_relief`）；
 *  这里只改**词表口径**，不新增情绪名、不改任何分流规则（`rows` 由调用方给）。 */
export const WRITING_TONE_NAMES: readonly string[] = [
  '喜悦', '悲伤', '接纳', '厌恶', '恐惧', '愤怒', '惊讶', '舒缓', '趋近', '疏离',
];

export function assertBackdropTable(rows: readonly BackdropRule[]): readonly BackdropRule[] {
  if (rows.length === 0) throw new Error('分流表为空 —— L561「答案是两种都有,取决于她写的是什么情绪」');
  for (const row of rows) {
    if (!WRITING_TONE_NAMES.includes(row.tone)) {
      throw new Error(`分流表的「${row.tone}」不在书写时情绪词表内(L563–L565 三行)⇒ 不发明情绪名`);
    }
    if (row.after.trim() === '' || row.mechanism.trim() === '') {
      throw new Error(`「${row.tone}」那一行缺「写完之后」或「机制」—— L563–L565 每行三列齐全`);
    }
  }
  for (const dup of rows.filter((r, i) => rows.findIndex((x) => x.tone === r.tone) !== i).map((r) => r.tone)) {
    throw new Error(`书写时情绪「${dup}」在分流表里出现多次 ⇒ 「取决于她写的是什么情绪」落不实(L561)`);
  }
  return rows;
}

/** 分流的结果面:**只允许**表里的三条机制(宣泄／整理／确认),别的名字一律拒。 */
export function backdropFor(tone: string, rows: readonly BackdropRule[]): BackdropRule {
  const table = assertBackdropTable(rows);
  const hit = table.find((row) => row.tone === tone);
  if (hit === undefined) throw new Error(`书写时情绪「${tone}」不在分流表内 ⇒ 不推定(L561)`);
  return hit;
}
