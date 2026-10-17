/**
 * core/diary/dialogue-signals.ts —— 【未见211·日记(第五组)】D10 重读的边／D11 §5 与对话的关系／D12 §9.5 重复与密度
 * （**不改 `library.ts` 一行**：该件 375 行，接 `check-code-health` 的单文件 ≤400 行红线）
 * ⚠️ D12 的「反复」「激增」**量未载**(`日记系统.md` L528 的「连续五天」在引号里＝举例句)⇒ 阈值由**调用方**给，本件不设默认值。
 * ⚠️ 纯函数：无路由、无写盘、零 `Date.now()` ⇒ **不新增写入口**(仍恰 5 条)。
 */
/** **D10 · 重读**(`日记系统.md` L290「她可以重读自己的日记。重读会:」)：L292「1. **刷新**该日记的激活值」／
 * L293「2. **可能触发新的情绪反应**(现在看当时的事,感受不同了)」／L294「3. **可能触发对某段记忆的重新评价**」。
 * ★ L299–301「"**可能触发对某段记忆的重新评价**"**没有单独机制**」(由新情绪走**评价通路**间接实现)＋L302
 * 「**所以它不是一条"日记 → 记忆"的写边**:日记**不写记忆碎片的分数**」⇒ 第 2／3 条是「**可能**」⇒ 不触发**不算**违例。 */
export interface DiaryRereadEffects {
  readonly refreshActivation: boolean; readonly newEmotionReaction: boolean; readonly reEvaluation: boolean;
  /** 重读试图写下的**记忆碎片分数**(L302–303)⇒ 非空即拒。 */ readonly memoryScoreWrites: readonly string[];
}
export function rereadPathVerdict(effects: DiaryRereadEffects): { readonly code: string; readonly reason: string } {
  if (effects.memoryScoreWrites.length > 0) {
    throw new Error('重读不是一条「日记 → 记忆」的写边 —— L302:日记**不写记忆碎片的分数**(L303「只有检索改变分数」)');
  }
  if (effects.reEvaluation && !effects.newEmotionReaction) {
    throw new Error('L299–301:「重新评价」**没有单独机制**,只能由重读触发的新情绪间接实现 ⇒ 无新情绪即无这条路');
  }
  return { code: 'reread-via-retrieval', reason: '重读走的是**检索**(L304–305)⇒ 可刷新激活值,而这仍然不是"日记写记忆"' };
}
/** **D11 · §5 与对话的关系**：L313「日记是她的私人空间。她**不会主动**把日记内容拿给 用户 看。除非:」⇒ 例外**只此三条**：
 * L315「- 用户 明确要求看某篇日记」／L316「- **她主动选择分享**」／L317「- 日记内容通过记忆系统被间接检索到(**但她有权说"这个不想说"**)」；L319「## 5.2 影响对话的三条路径」＋L323–325 表行「**自我认知**」「**情感底色**」「**主动提及**」。 */
export const DIALOGUE_DISPLAY_REASONS: readonly string[] = ['用户 明确要求看某篇日记', '她主动选择分享', '日记内容通过记忆系统被间接检索到'];
export const DIALOGUE_INFLUENCE_PATHS: readonly string[] = ['自我认知', '情感底色', '主动提及'];
export interface DiaryInfluencePath { readonly path: string; readonly mechanism: string }
export function assertDisplayReason(reason: string): string {
  if (!DIALOGUE_DISPLAY_REASONS.includes(reason)) throw new Error(`「${reason}」不在 L315–317 三条例外内 ⇒ 日记不主动展示(L313):未载即拒`);
  return reason;
}
export function assertInfluencePaths(rows: readonly DiaryInfluencePath[]): readonly DiaryInfluencePath[] {
  const got = rows.map((row) => row.path).sort().join('/');
  if (got !== [...DIALOGUE_INFLUENCE_PATHS].sort().join('/')) {
    throw new Error(`影响对话的路径**恰三条**(L319「## 5.2 影响对话的三条路径」／L323–325)⇒ 实为 ${got}`);
  }
  if (rows.some((row) => row.mechanism.trim() === '')) throw new Error('L321–325 表每行两列(路径|机制)⇒ 缺机制不成立');
  return rows;
}
/** **D12 · §9.5 重复与密度是有信息的**：L521「## 9.5 重复与密度是有信息的」；L525「**同一主题被反复书写**」⇒「喂给记忆系统
 * 作为**巩固信号**;或作为**冲击**的候选」；L526「**书写密度**(某段时期篇数/长度激增)」⇒「作为**情绪状态的旁证**」。 */
export interface DiarySignalThresholds { readonly repeatCount: number; readonly densityRatio: number }
export interface DiaryThemeTally { readonly theme: string; readonly count: number }
export interface DiaryDensityWindow { readonly label: string; readonly entries: number; readonly baselineEntries: number }
export interface DiarySignals {
  /** L525「同一主题被反复书写」⇒ 喂给记忆系统作「巩固信号」或「冲击」候选(选哪一支由下游定)。 */ readonly repeatedThemes: readonly string[];
  /** L526「书写密度(某段时期篇数/长度激增)」⇒「情绪状态的旁证」。 */ readonly emotionEvidence: readonly string[];
}
export function repeatDensitySignals(themes: readonly DiaryThemeTally[], windows: readonly DiaryDensityWindow[], thresholds: DiarySignalThresholds): DiarySignals {
  if (!Number.isFinite(thresholds.repeatCount) || thresholds.repeatCount <= 0
    || !Number.isFinite(thresholds.densityRatio) || thresholds.densityRatio <= 0) {
    throw new Error('「反复书写」与「密度激增」的量未载(L525–526 只给形状)⇒ 阈值由调用方给,本件不设默认值');
  }
  return { repeatedThemes: themes.filter((t) => t.count >= thresholds.repeatCount).map((t) => t.theme),
    emotionEvidence: windows.filter((w) => w.baselineEntries > 0 && w.entries / w.baselineEntries >= thresholds.densityRatio).map((w) => w.label) };
}
