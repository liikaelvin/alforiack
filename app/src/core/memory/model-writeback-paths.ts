/**
 * core/memory/model-writeback-paths.ts —— **「模型能写什么」那张表的对账：六条写回路径 ＋ 多出的第七条**（资产 `记忆系统.md` L150–L154）
 * 出处（原样句，逐字）：L150「⚠️ **写给"模型能写什么"那一张表的一处对账**(本轮只记在本文):」
 * L151「§5.12 列的是**六条**写回路径(评价六维 / 日记正文 / 核心记忆替换 /」／L152「主动遗忘 / 日记私密标记 / 主动联想检索)。」
 * L153「**而 §九·五 规则一多出第七条:`模型在生成核心记忆时一并给出 29 维偏移向量`。**」
 * L154「**这条通路的上游就挂在第七条上**——它没有出现在那张表里。详见回报。」
 * 本条补什么：改前 `grep -rn -E "写回路径|第七条" app/src/core/memory` ⇒ **0 命中** ⇒「表里有几条、第七条在不在表内」无处可查：
 *   实现可以自造第八条写回路径、或把第七条的合成偏移上游当成表内一项，**代码不报错**。
 * 边界：只登记 L150–L154 这一处**对账**（六条名单 ＋ 第七条 ＋「它不在表内」）；**不声明** §5.12 那张表的其它内容，
 *   也**不声明**第七条的偏移维度与取值（`29 维` 只作 L153 原样引文，未参与计算）。
 * 数值纪律（R9）：**不新增数值常量**——`150–154` 是**资产行号**，「六条」是 L151 原样字面，条数一律由 `MODEL_WRITEBACK_PATHS.length` 读出。
 */

/** L151–L152 原样：§5.12 列出的六条写回路径（`line` 只作出处标注；顺序照原文）。 */
export const MODEL_WRITEBACK_PATHS = [
  { name: '评价六维', line: 151 },
  { name: '日记正文', line: 151 },
  { name: '核心记忆替换', line: 151 },
  { name: '主动遗忘', line: 152 },
  { name: '日记私密标记', line: 152 },
  { name: '主动联想检索', line: 152 },
] as const;

/** L151 原样：那张表列的是「六条」。 */
export const WRITEBACK_TABLE_COUNT = '六条';
/** L153 原样：§九·五 规则一多出的第七条。 */
export const SEVENTH_WRITEBACK_PATH = '模型在生成核心记忆时一并给出 29 维偏移向量';
/** L154 原样：第七条的「上游」就挂在它上面，而它不在那张表里。 */
export const SEVENTH_PATH_NOT_IN_TABLE = '这条通路的上游就挂在第七条上——它没有出现在那张表里';

/** 一次写回路径申报：`name`＝路径名，`listedInTable`＝申报者是否把它列为那张表的一行。 */
export interface WritebackPathSpec { readonly name: string; readonly listedInTable: boolean }

/**
 * 写回路径的核对（L150–L154，**只判**）。
 * - 路径名既不在六条内、也不是第七条（自造第八条／近义改写）⇒ **抛错**；
 * - 把第七条申报成表内的一行 ⇒ **抛错**（L154：它没有出现在那张表里）；
 * - 六条之一申报成「不在表内」⇒ **抛错**（L151 那六条就是那张表的内容）。
 */
export function requireWritebackPath(spec: WritebackPathSpec): string {
  const known = MODEL_WRITEBACK_PATHS.some((row) => row.name === spec.name);
  const isSeventh = spec.name === SEVENTH_WRITEBACK_PATH;
  if (!known && !isSeventh) {
    throw new Error(`写回路径只有 L151–L152 的六条(${MODEL_WRITEBACK_PATHS.map((row) => row.name).join('／')})与 L153 的第七条;收到 ${JSON.stringify(spec.name)}`);
  }
  if (isSeventh && spec.listedInTable) {
    throw new Error(`第七条不在那张表里(L154「${SEVENTH_PATH_NOT_IN_TABLE}」):收到 listedInTable=true`);
  }
  if (known && !spec.listedInTable) {
    throw new Error(`L151「§5.12 列的是${WRITEBACK_TABLE_COUNT}写回路径」:${spec.name} 是那六条之一,不能申报为不在表内`);
  }
  return spec.name;
}
