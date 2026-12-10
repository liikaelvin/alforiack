/**
 * core/init/idempotency.ts —— **初始化幂等保护**（C1）
 *
 * 依据：`app/reports/d6-init-audit.md` §5／§7 —— 初始化全链（11 步／20 处调用）里只有**三处没有重算入口**：
 * ① **死档案封存**（`adapters/draft-store.ts` 的 WORM 闸，也是现存的「是否已初始化」唯一信号）；
 * ② **出生基线 `turns/0000.json`**（`core/trace-store.ts:writeBirthBaseline`，**覆盖写、无守卫**，d6 §7 逐字：「覆盖写、无守卫」）；
 * ③ **记忆库 `memory.json`**（`adapters/memory-store.ts:writeMemoryEntries`，按 id **合并**写 ⇒ 再跑一次会静默改动既有条目）。
 *
 * 硬口径（本单）：
 * - 三者**已存在 ⇒ 明确拒绝并给原因**（不静默覆盖、不静默合并、不「先备份再写」顶替拒绝）；
 * - 本件**只读**：只做 `existsSync` 判定与文案，不写任何文件、不删任何文件、不改任何数据；
 * - 拒绝是**整体**的：三处里任一处在盘上，抛 `InitAlreadyDoneError`，消息里逐条点名**全部**在盘者；
 * - 本件不判「断面是否存在」（那是入口脚本级守卫，`app/scripts/init-first.mjs` 的 `--reset-snapshot`），
 *   也不判 `prose`／表单等语义（那些由被调模块各自主抛）。
 */
import { existsSync } from 'node:fs';

import { birthTurnPath } from '../trace-store.js';

/** 三件不可逆物的 id（文案与自测按 id 取值，不按数组下标）。 */
export type InitArtifactId = 'dead-archive' | 'birth-turn' | 'memory-library';

/** 一件不可逆物的盘上读数（`exists` **只由 `existsSync` 决定**，不看任何函数返回值）。 */
export interface InitArtifact {
  readonly id: InitArtifactId;
  readonly label: string;
  readonly path: string;
  /** 为什么「已在」就不能再跑（逐条给因，不写「已存在」了事）。 */
  readonly why: string;
  readonly exists: boolean;
}

/** 初始化落点（三件不可逆物的路径；`turnsDir` 由调用方给，缺省口径在 `cli/init-first.ts`）。 */
export interface InitArtifactPaths {
  readonly archivePath: string;
  readonly memoryPath: string;
  readonly turnsDir: string;
}

/** 三件的「已在」语义（逐条给因；不在本件写「无损失」之类判断）。 */
const WHY: Readonly<Record<InitArtifactId, string>> = {
  'dead-archive': '死档案＝封存件（WORM）：确认时最后写、写后不可改；再写一律拒绝（`draft-store.ts` 的死档案闸）',
  'birth-turn': '出生基线 `0000.json`＝`turn=0` 那一轮（「第一回合之前」的唯一记录）：写入口是覆盖写、无守卫 ⇒ 再跑会把已有第 0 轮改成新内容',
  'memory-library': '记忆库按 id **合并**写：再跑一次会改动既有条目（静默合并≠幂等：旧条目被新散文覆盖）',
};

/** 路径表 ⇒ 三件读数（顺序固定：死档案 → 出生基线 → 记忆库）。 */
export function initArtifactsOf(paths: InitArtifactPaths): readonly InitArtifact[] {
  return [
    { id: 'dead-archive', label: '死档案', path: paths.archivePath, why: WHY['dead-archive'], exists: existsSync(paths.archivePath) },
    { id: 'birth-turn', label: '出生基线 turns/0000.json', path: birthTurnPath(paths.turnsDir), why: WHY['birth-turn'], exists: existsSync(birthTurnPath(paths.turnsDir)) },
    { id: 'memory-library', label: '记忆库 memory.json', path: paths.memoryPath, why: WHY['memory-library'], exists: existsSync(paths.memoryPath) },
  ];
}

/** 在盘的那几件（空数组＝三件都不在，初始化可以开始）。 */
export function occupiedInitArtifacts(paths: InitArtifactPaths): readonly InitArtifact[] {
  return initArtifactsOf(paths).filter((artifact) => artifact.exists);
}

/** 幂等拒绝（`Error` 子类：调用方可按类型分流；消息里逐条列在盘者＋路径＋原因）。 */
export class InitAlreadyDoneError extends Error {
  readonly artifacts: readonly InitArtifact[];
  constructor(artifacts: readonly InitArtifact[]) {
    super([
      `初始化已发生（幂等保护）：${String(artifacts.length)} 件不可逆物已在盘上 ⇒ 拒绝重复初始化（不静默覆盖／不静默合并）`,
      ...artifacts.map((artifact, index) => `  ${String(index + 1)}. ${artifact.label}：${artifact.path} —— ${artifact.why}`),
      '确要重来：换新落点（另给 --out／--archive／--memory／--turns-dir），或由人显式清盘后重跑；本链不代做删除。',
    ].join('\n'));
    this.name = 'InitAlreadyDoneError';
    this.artifacts = artifacts;
  }
}

/**
 * **开跑前的幂等断言**：三件任一已在 ⇒ 抛 `InitAlreadyDoneError`（一条消息点名全部在盘者）。
 * 通过 ⇒ 返回三件读数（含 `exists=false` 的三条），供调用方回执。
 */
export function assertInitFresh(paths: InitArtifactPaths): { readonly artifacts: readonly InitArtifact[] } {
  const occupied = occupiedInitArtifacts(paths);
  if (occupied.length > 0) throw new InitAlreadyDoneError(occupied);
  return { artifacts: initArtifactsOf(paths) };
}

/**
 * **写出生基线前的就地断言**（`turns/0000.json` 只能写一次）：
 * 开跑前查过一次，但真正落盘在链尾 ⇒ 落盘前再查一次，缩小「中途被别人写了」的窗口；
 * 已在 ⇒ 抛（同一条原因文案），**不覆盖**。
 */
export function assertBirthTurnFree(turnsDir: string): string {
  const path = birthTurnPath(turnsDir);
  if (existsSync(path)) throw new InitAlreadyDoneError([{ id: 'birth-turn', label: '出生基线 turns/0000.json', path, why: WHY['birth-turn'], exists: true }]);
  return path;
}
