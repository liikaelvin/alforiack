/**
 * core/diary/diary-shape.ts —— **日记正文的形状判据**（标题／列表／围栏）
 *
 * ## 为什么要单独一件（D3 记下的真实原因）
 * 改前这一组判据在 `./prompt-call.ts` 里，而 `core/memory/diary-write.ts` **静态 import** 了 `prompt-call.ts`；
 * 同时 `core/prompt/kinds.ts` 又静态 import 了 `memory/diary-write.ts` 的三个常量（`DIARY_SELF` 等，用在模块顶层的
 * 模板串里）⇒ 三条边凑成一个**初始化环**：
 * `memory/diary-write → diary/prompt-call → prompt/index → prompt/kinds → memory/diary-write`。
 * 环的结果是**加载次序敏感**：先加载 `diary-write` 的那条路（如 `core/memory/handlers/index.js`）会在
 * `kinds.js` 顶层读到尚未初始化的 `DIARY_SELF` ⇒ `ReferenceError: Cannot access 'DIARY_SELF' before initialization`。
 * 实测：`node -e "await import('./app/dist/core/memory/handlers/index.js')"` 改前即崩（**与本单改动无关的既有缺陷**），
 * 而 `import('./app/dist/core/prompt/index.js')` 先跑则正常。
 *
 * 修法（**只动一条边**）：把形状判据挪到这个**零依赖叶子件**（本件不 import 任何东西），
 * `./prompt-call.ts` 原样再导出（符号路径与语义一字不变），`memory/diary-write.ts` 改从这里静态取；
 * 它对 `prompt-call.ts` 的另一个依赖（`composeDiaryWithPrompt`）改为**调用时动态 import** ⇒ 环断掉。
 * 判法本身**一字未改**（D2 的原文逐条搬过来，不新增不删除判据）。
 *
 * 口径原文＝`core/prompt/kinds.ts` 的 `DIARY_OUTPUT`「只输出日记正文：不要标题、不要列表、不要解释」；
 * 统一层的 `validateDiary` 只判「句数 3–5」与「第一人称」，**没判标题／列表** ⇒ 这一条在这里补（不改 kinds.ts 一字）。
 * **判法＝团队构造**（只是文字形态，不含任何阈值数字）：行首 `#`＝标题；行首 `-`／`*`／`+`／`•`／`1.`／`1、`＝列表；
 * 含 ``` 围栏＝代码块（非正文）。
 */

export const DIARY_HEADING_LINE = /^\s{0,3}#{1,6}\s/u;
export const DIARY_LIST_LINE = /^\s*(?:[-*+•]|\d+[.)、])\s+/u;

/** 正文形状不合规处（空数组＝合形状）。只报**形态**，不判字数。 */
export function diaryShapeGaps(text: string): readonly string[] {
  const gaps: string[] = [];
  if (text.includes('```')) gaps.push('正文含代码块围栏（```）⇒ 不是日记正文');
  const lines = text.split(/\r?\n/u);
  const heading = lines.findIndex((line) => DIARY_HEADING_LINE.test(line));
  if (heading >= 0) gaps.push(`第 ${String(heading + 1)} 行是标题（行首 #）：${JSON.stringify((lines[heading] ?? '').trim())}`);
  const listed = lines.findIndex((line) => DIARY_LIST_LINE.test(line));
  if (listed >= 0) gaps.push(`第 ${String(listed + 1)} 行是列表项：${JSON.stringify((lines[listed] ?? '').trim())}`);
  return gaps;
}
