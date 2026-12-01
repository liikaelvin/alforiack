/**
 * adapters/vault-init-store.ts —— **保险库初始化件的读写口**（fs 适配；形状与判定在 `core/init/vault-init.ts`）（H62）
 *
 * ## 谁写
 * `POST /init/confirm`（建档那一次）：种子**已解析并落盘之后**调 {@link initializeVaultAtConfirm} ⇒
 * 目录（`mkdirSync`）＋ 初始化件（`.tmp` → `rename` → **回读逐字校验**）一起落定。**不新增写入口**
 * （写入口仍是那 5 条 `WRITE_ACTIONS` 之一）。会话里没有世界 ⇒ 调用方**不调**本件（不造种子、不写件）。
 *
 * ## 谁读
 * `adapters/diary-vault.ts` 的 `append`：每写一条备份取一次钥（**不在进程里缓存**）。
 * 缺件／坏件／schema 不符／钥长度不对 ⇒ `VaultNotInitializedError`（**真抛**，点名文件与「先完成建档」）。
 * 本层**不吞**、不修、不重建（重建＝换钥＝旧密文全废）。
 *
 * ## 为什么原子写
 * 半写的初始化件会被下一次启动当成「坏件」⇒ 具名抛（可诊断）；若允许「坏件就重写一个」，等于**悄悄换钥**，
 * 旧备份全部解不开却没人知道。⇒ 照本仓既有先例（`adapters/draft-store.ts:167-176`、`core/snapshot.ts`）：
 * `.tmp` → `rename` → 回读逐字校验。
 *
 * ⚠️ 本层**不读状态文件**、**不读环境变量**、**不派生钥**（派生点唯一在 `core/init/vault-init.ts`）。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import {
  VAULT_HEX_CHARS,
  VaultInitWriteError,
  VaultNotInitializedError,
  buildVaultInitRecord,
  parseVaultInitRecord,
  sha256HexOfText,
  vaultInitPath,
  vaultInitRecordLine,
  type VaultInitRecord,
} from '../core/init/vault-init.js';

// `renameSync` 的声明照既有先例就地补（`adapters/draft-store.ts:33`、`adapters/state-bootstrap.ts:32` 同一手法），
// 不改公共 d.ts（`adapters/node-builtins.d.ts` 是别人的写域）。
declare module 'node:fs' { export function renameSync(from: string, to: string): void }

/** 建档那一刻写初始化件的入参（种子**必须**是已经落进状态文件的那个值）。 */
export interface VaultInitInput {
  /** 保险库落点目录（装配侧常量；本层不自定位、不拿默认目录顶）。 */
  readonly dir: string;
  /** 建档时那份状态文件（只作对账记录，运行时不读它）。 */
  readonly statePath: string;
  /** **已落盘**的世界种子（空串 ⇒ 抛；本层不抽随机、不兜底）。 */
  readonly seed: string;
  /** 建档那一刻的 epoch 秒（调用方给；本层不自造时刻）。 */
  readonly at: number;
}

/** 初始化件落定后的读数（进 `/init/confirm` 响应；也给报告当证据）。 */
export interface VaultInitReading {
  readonly initialized: true;
  /** 初始化件路径。 */
  readonly path: string;
  /** 建档时刻（epoch 秒，与件内 `at` 同一值）。 */
  readonly at: number;
  /** 种子指纹（与件内 `seedSha256` 同一值；**不是**种子原文）。 */
  readonly seedSha256: string;
  /** 钥的指纹＝`sha256_hex(keyHex)`（对 64 位十六进制文本再哈希一次，**不可逆出钥**；核验方可独立复算）。 */
  readonly keySha256: string;
  /** 钥字节数（AES-256 的算法参数：32）。 */
  readonly keyBytes: number;
  /** 件内 `keySource` 原样回显。 */
  readonly keySource: string;
}

function readingOf(record: VaultInitRecord, path: string): VaultInitReading {
  return {
    initialized: true,
    path,
    at: record.at,
    seedSha256: record.seedSha256,
    keySha256: sha256HexOfText(record.keyHex),
    keyBytes: record.keyHex.length / 2,
    keySource: record.keySource,
  };
}

/**
 * **建档那一步**：把「目录＋密码派生结果」落成低层初始化件，并回读逐字校验。
 * - 目录不在 ⇒ `mkdirSync(recursive)`；
 * - 写：`.tmp` → `rename` → 回读（文本与刚写的那一行**逐字相等**、且能按 schema 解析回来）；
 * - 任一步失败 ⇒ `VaultInitWriteError`（真抛；不重建、不换钥、不降级）。
 */
export function initializeVaultAtConfirm(input: VaultInitInput): VaultInitReading {
  const dir = input.dir;
  if (dir === undefined || dir.trim() === '') {
    throw new Error('[vault-init] 缺注入保险库落点目录（dir）：落点由装配侧给（本层不自定位、不拿默认目录顶）');
  }
  const record = buildVaultInitRecord({ seed: input.seed, statePath: input.statePath, at: input.at });
  const line = vaultInitRecordLine(record);
  const file = vaultInitPath(dir);
  const tmp = `${file}.tmp`;
  try {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(tmp, line, 'utf8');
    renameSync(tmp, file);
  } catch (error) {
    throw new VaultInitWriteError(file, error instanceof Error ? error.message : String(error), error);
  }
  let back: string;
  try {
    back = readFileSync(file, 'utf8');
  } catch (error) {
    throw new VaultInitWriteError(file, `写后回读失败：${error instanceof Error ? error.message : String(error)}`, error);
  }
  if (back !== line) {
    throw new VaultInitWriteError(file, `写后回读与写入不逐字相等（写 ${line.length} 字符／读 ${back.length} 字符）`, null);
  }
  // 回读文本还要能按 schema 解析回来（防止「写得进去、读不回来」这种半件）。
  parseVaultInitRecord(back, file, dir);
  return readingOf(record, file);
}

/**
 * **写备份那一刻取钥**：读初始化件（**每写一条取一次，不缓存**）。
 * 缺件／坏件 ⇒ `VaultNotInitializedError`（**真抛**；不回退读状态文件、不默认钥、不降级明文）。
 */
export function readVaultInitRecord(dir: string | undefined): VaultInitRecord {
  if (dir === undefined || dir.trim() === '') {
    throw new VaultNotInitializedError(null, null, '没有给保险库落点目录（装配侧须给 dir）');
  }
  const file = vaultInitPath(dir);
  if (!existsSync(file)) {
    throw new VaultNotInitializedError(dir, file, '初始化件不在（＝建档那一步没跑过，或件被移走了：只有 POST /init/confirm 会写它）');
  }
  let raw: string;
  try {
    raw = readFileSync(file, 'utf8');
  } catch (error) {
    throw new VaultNotInitializedError(dir, file, `初始化件读不出来：${error instanceof Error ? error.message : String(error)}`);
  }
  const record = parseVaultInitRecord(raw, file, dir);
  // 钥长度是算法参数（AES-256 ⇒ 32 字节），不是可调项：不符就是坏件。
  if (record.keyHex.length !== VAULT_HEX_CHARS) {
    throw new VaultNotInitializedError(dir, file, `初始化件里的钥不是 ${VAULT_HEX_CHARS / 2} 字节（AES-256 要 32 字节）`);
  }
  return record;
}
