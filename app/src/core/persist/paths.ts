/**
 * core/persist/paths.ts —— **产品运行态的路径／形状常量**（纯字符串与纯函数，**零 I/O**）
 *
 * 〔deps-fix〕这些常量原来散在 `adapters/{turn-assembly,draft-store,memory-store}.ts` 里，core 侧
 * （`core/init/{init-product-memory,init-snapshot-complete,snapshot-selfcheck}.ts`、`core/pipeline.ts`）
 * 为了拿常量被迫反向 import 适配层。常量不含 I/O ⇒ 按「纯常量搬到 core 侧、adapters 反向引用 core」
 * 处置：本件是**唯一事实源**，三个适配件改为 `export {...} from` 本件（既有 import 路径与值不变）。
 *
 * 纪律：
 * - 本件**不读盘、不写盘、不取路径探测**；`siblingPath` 只做字符串推导（与旧实现逐字相同：断面路径
 *   无目录 ⇒ 抛，不猜「当前目录」）。
 * - 数值／字符串**一个都不改**：`app/runtime/memory.json`／`app/runtime/turns`／`dead-archive.json`／
 *   `memory-library.json`／`memory-library/v1` 逐字沿用原落点。
 */

/** 产品读口（记忆库）：`app/runtime/memory.json`（`core/pipeline.ts` 的读侧材料同一路径）。 */
export const RUNTIME_MEMORY_FILE = 'app/runtime/memory.json';
/** 回合留档目录：`app/runtime/turns`（`appendAtoms`／`writeTurnContext` 的落点）。 */
export const RUNTIME_TURNS_DIR = 'app/runtime/turns';

/** `T4`：死档案与初始记忆的落点＝**与断面同目录的兄弟文件**（团队构造；调用方可显式覆盖）。 */
export const DEAD_ARCHIVE_NAME = 'dead-archive.json';
export const MEMORY_LIBRARY_NAME = 'memory-library.json';

/** 记忆库文件的 `schema`（读写口共用；旧位置 `adapters/memory-store.ts` 一字未改地转发）。 */
export const MEMORY_LIBRARY_SCHEMA = 'memory-library/v1';

/** 兄弟路径：`<断面目录>/<name>`；断面路径无目录 ⇒ 抛（不猜「当前目录」）。 */
export function siblingPath(snapshotPath: string, name: string): string {
  const cut = Math.max(snapshotPath.lastIndexOf('/'), snapshotPath.lastIndexOf('\\'));
  if (cut <= 0) throw new Error(`断面路径无目录（${snapshotPath}）：${name} 的落点无从推导，请显式给路径`);
  return `${snapshotPath.slice(0, cut)}/${name}`;
}
