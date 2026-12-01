/**
 * core/authority/tomb-snapshot-copy.ts —— **尸体＝断面副本**（`team/spec-snapshot.md` §四）
 * 逐字：L58「飞升时：把当时断面**复制一份**为 `tomb/<id>.json`，**只读**；墓碑面只读这份。」
 * ／L59「**不复制**：任何可写句柄、任何能让她"继续运行"的东西（飞升后不再运行）。」
 * ⇒ 副本＝**整份断面文件原样字节**：不裁字段、不重排、不补缺项（§二 规则 2）。
 * 复制点＝**飞升落盘**（`sealAscendedSnapshot`）；无 `grant` 一律拒。只读＝出参冻结 ＋ 本件不导出写/改/删 ＋ 复制后回读逐字比对。⚠️ **文件权限位未设**：规格只写「只读」未给机制＝缺依据。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { hashOf } from '../safety/rules.js';
import { SNAPSHOT_FILE } from '../snapshot.js';
import type { AscensionAttempt } from './ascension-flow.js';
declare module 'node:fs' { export function renameSync(from: string, to: string): void }
/** §四：副本目录（与 `snapshot.ts` 的 `SNAPSHOT_FILE` 同基准＝工作区根）。 */
export const TOMB_COPY_DIR = 'app/runtime/tomb';

/** `tomb/<id>.json`：`id` 只当文件名 ⇒ 禁分隔符与 `..`（防穿越）。 */
export function tombCopyPath(id: string, dir: string = TOMB_COPY_DIR): string {
  const name = id.trim();
  if (name === '' || /[/\\]/.test(name) || name.includes('..')) throw new Error(`墓碑副本 id 不合法（${JSON.stringify(id)}）：只作文件名`);
  return `${dir}/${name}.json`;
}

/** 复制回执：**只含读数**（路径／字符数／原文指纹），不含句柄、不含 attempt/grant。 */
export interface TombSnapshotCopy {
  readonly kind: 'tomb-snapshot-copy'; readonly id: string; readonly path: string;
  readonly chars: number; readonly fingerprint: string; readonly readonly: true;
}

/** §四 复制：源缺 ⇒ 抛（§一 不造值）→ `.tmp` → `rename` → 回读逐字比对，不等即抛。 */
export function copySnapshotToTomb(id: string, snapshotFile: string = SNAPSHOT_FILE, dir: string = TOMB_COPY_DIR): TombSnapshotCopy {
  const path = tombCopyPath(id, dir);
  if (!existsSync(snapshotFile)) throw new Error(`断面文件不存在 ⇒ 没有可复制的尸体（${snapshotFile}）`);
  const text = readFileSync(snapshotFile, 'utf8');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(`${path}.tmp`, text, 'utf8');
  renameSync(`${path}.tmp`, path);
  const back = readFileSync(path, 'utf8');
  if (back !== text) throw new Error(`墓碑副本与断面不一致（${path}）：${String(back.length)} ≠ ${String(text.length)} 字符`);
  return Object.freeze({ kind: 'tomb-snapshot-copy', id, path, chars: text.length, fingerprint: hashOf(text), readonly: true } satisfies TombSnapshotCopy);
}

/** 复制点＝飞升落盘：未授予 `grant` ⇒ 抛（不飞升不产生墓碑）。 */
export function sealAscendedSnapshot(attempt: AscensionAttempt, id: string, snapshotFile: string = SNAPSHOT_FILE, dir: string = TOMB_COPY_DIR): TombSnapshotCopy {
  if (attempt.grant === undefined) throw new Error(`未飞升（当前「${attempt.phase}」）⇒ 不得产生墓碑副本`);
  return copySnapshotToTomb(id, snapshotFile, dir);
}

/** 墓碑面读副本（§四「只读这份」）：深冻结，无写路径；缺文件／坏 JSON ⇒ 抛。 */
export function readTombCopy(id: string, dir: string = TOMB_COPY_DIR): unknown {
  const path = tombCopyPath(id, dir);
  if (!existsSync(path)) throw new Error(`墓碑副本不存在（${path}）⇒ 尸体没了，不静默造值`);
  return frozen(JSON.parse(readFileSync(path, 'utf8')) as unknown);
}
function frozen(value: unknown): unknown { // 深冻结（对象／数组）⇒ 读到的就是死物
  if (typeof value === 'object' && value !== null) {
    for (const key of Object.keys(value)) frozen((value as Record<string, unknown>)[key]);
    Object.freeze(value);
  }
  return value;
}
