/**
 * core/world/world-boundary.ts —— **世界与角色完全分开／两个方向都不直连／世界自身的写入来自墙外**
 * 依据（`世界系统.md`，逐字，落为纯文本＝去 Markdown 强调记号）：
 * L11「世界系统与角色应该完全分开。」；L12「它能做的只有一件事:提供大环境。」；
 * L16「世界系统不做 | 世界系统只做」表；L18–L22 左列五行；L27–L29 出／入两句 ＋「可查的一条断言」；
 * L40「两头都不直连。耦合只发生在感知层。」；L45–L50「两条写入路径」表两行；L52「两条都不经她,也不被她经历」。
 * 零 import；零数值；本件只落**结构**，不含任何量、频次、阈值。
 */

export const SEPARATION_RULE = '世界系统与角色应该完全分开。';
export const ONLY_JOB_RULE = '它能做的只有一件事:提供大环境。';
/** L18–L22 左列五行（世界系统**不**做）。 */
export const NO_READ_LIST = ['不读情绪', '不读感情', '不读记忆', '不知道角色是谁', '没有一条路径通向角色'] as const;
export const DIRECTION_RULES = ['出——世界没有一条边通向角色。', '入——角色也没有一条边通向世界。'] as const;
export const CHECKABLE_ASSERTION = '所以"世界与角色完全分开"是可查的一条断言,不是一句定位。';
export const COUPLING_RULE = '两头都不直连。耦合只发生在感知层。';

export type WritePath = { readonly name: string; readonly writes: string; readonly source: string };
/** L49–L50 「两条写入路径」，同序（L45 明写条数＝两条）。 */
export const WRITE_PATHS: readonly WritePath[] = [
  { name: '次元壁交互', writes: '世界状态(增减物品 / 投喂 / 触碰事件)', source: '§3.2 · §九' },
  { name: '管理员动作', writes: '世界状态(与档案、记忆同属一条通道)', source: '[刺激与接口](刺激与接口.md) §5.1' },
];
export const WRITE_BYPASS_RULE = '两条都不经她,也不被她经历';
export type WritePathName = (typeof WRITE_PATHS)[number]['name'];

/** 表外写入路径 ⇒ 真抛（L45–L50 只列两条）。与 `modulation-paths.ts` 的 `pathOf`（通路表）不同名。 */
export function writePathOf(name: string): WritePath {
  const hit = WRITE_PATHS.find((row) => row.name === name);
  if (hit === undefined) throw new Error(`表外写入路径「${name}」:世界自身只有两条写入路径(世界系统.md L45–L50)`);
  return hit;
}

/** 写入须「不经她」（L52）⇒ 自陈「经她」/「被她经历」⇒ 真抛。 */
export function assertWriteBypassesHer(claim: string): void {
  const residue = claim.replaceAll('不经她', '').replaceAll('不被她经历', '');
  if (residue.includes('经她') || residue.includes('被她经历')) {
    throw new Error('两条都不经她,也不被她经历(世界系统.md L52):世界自身的写入不得经过角色');
  }
}

/** 读侧边界：情绪／感情／记忆 与五行同名者 ⇒ 真抛（L18–L22 左列）。 */
export function assertNoCharacterStateRead(kind: string): void {
  const banned = ['情绪', '感情', '记忆', ...NO_READ_LIST];
  if (banned.includes(kind)) throw new Error(`世界不读「${kind}」(世界系统.md L18–L22):世界系统只维护大环境`);
}

/** 边守卫：世界与角色之间无直连边，唯一耦合点＝感知层（L27–L29／L40）⇒ 直连 ⇒ 真抛。 */
export function assertNoDirectEdge(from: string, to: string, via: string): void {
  const ends = (side: string): boolean => side === '世界系统' || side === '角色';
  if (ends(from) && ends(to) && from !== to && via !== '感知层') {
    throw new Error('世界与角色之间没有直连边:耦合只发生在感知层(世界系统.md L27–L29／L40)');
  }
}
