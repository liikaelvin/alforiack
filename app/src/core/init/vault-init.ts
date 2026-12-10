/**
 * core/init/vault-init.ts —— **日记保险库的初始化件**（低层，随建档写一次；纯逻辑，零 fs）（H62）
 *
 * ## 所有者裁定（H62，本件的口径来源）
 * 「日记备份属**软件低层**，跟**角色建档**一起初始化；运行时各入口不再各自传 statePath 派钥。」
 * ⇒ 保险库的「目录＋密钥派生」在建档那一次（`POST /init/confirm`）落定，落成**初始化件**；
 *   HTTP／CLI 两个入口一律**不再要 statePath**，写备份时**从初始化件取钥**。
 *
 * ## 初始化件（单行 JSON，落 `<dir>/vault-init.log`）
 * `{"schema":"diary-vault/init/1","at":<epoch秒>,"keySource":"world.seed/reverse/sha256",
 *   "keyHex":<64 hex>,"seedSha256":<64 hex>,"statePath":<建档时那份状态文件>}`
 * - `keyHex`：**这就是那把钥匙**（32 字节 AES-256）。它是建档那一刻**从世界种子派生**出来的，
 *   **不是**默认密钥、**不是**环境变量、**不是**调用方给的钥文件；仓内没有第二处派生点。
 * - `seedSha256`：对账指纹（证明这把钥来自哪个种子）；**不落种子原文**。
 * - `statePath`：**只作对账记录**（这一库属哪一份状态文件）；运行时**不读它、也不用它派钥**。
 * - 后缀取 `.log`：沿用 `adapters/diary-vault.ts` 的理由——`.gitignore` 只忽略 `*.log`，
 *   初始化件里**有密钥**，绝不能落进可提交面。
 *
 * ## 口径变更（逐字登记，见 `app/reports/h62-vault-init.md`）
 * - 改前（`adapters/diary-vault.ts` 文件头）：「**没有第二把钥匙**：无环境变量、无钥文件、无内置默认密钥、无兜底常量」
 *   ＋「每次 append 现读种子并现派生（不在进程里缓存）」。
 * - 改后：钥在**建档那一次**派生并落进软件低层的初始化件，运行时**从它取**；仍然**没有**环境变量、
 *   **没有**默认密钥、**没有**兜底派生，**派生点仍只有一处**（本文件 `deriveVaultKeyHexFromSeed`）。
 *   ⚠️ 与改前正典的差别只有一条：**钥会落盘一次**（落点是本件的初始化件，即「第二把钥匙」那句所指的东西）。
 *   这条是所有者裁定的直接后果（「初始化（目录＋密钥派生）、落定后可持续复用」），不是实现者自选。
 *
 * ## 冻结的派生式（核验方按此独立复算，公式一个字都不许动）
 * `keyHex = sha256_hex( [...seed].reverse().join('') )`（按**码点**倒序，utf8）⇒ 64 hex ⇒ 32 字节。
 *
 * ⚠️ 本件**零 fs**：读写初始化件在 `adapters/vault-init-store.ts`。
 */
import { createHash } from 'node:crypto';

/** 初始化件的 schema 版本（升格式时改这里；读侧按它判版本，不符即抛）。 */
export const VAULT_INIT_SCHEMA = 'diary-vault/init/1';
/** 初始化件的文件名（`.log` 后缀＝沿用 `.gitignore` 只忽略 `*.log` 的既有忽略面；件内有钥，不得可提交）。 */
export const VAULT_INIT_FILE_NAME = 'vault-init.log';
/** 钥来源的写法（对账用：说明这把钥是哪条式子派生的，不是同一个数的另一种记法）。 */
export const VAULT_KEY_SOURCE = 'world.seed/reverse/sha256';
/** sha256 的十六进制位数（**算法参数**：256 bit ⇒ 64 hex；不是本件自定的阈值）。 */
export const VAULT_HEX_CHARS = 64;

/** 一条初始化件（形状即落盘形状；键序不影响判定）。 */
export interface VaultInitRecord {
  readonly schema: string;
  /** 建档那一刻的 epoch 秒。 */
  readonly at: number;
  readonly keySource: string;
  /** **钥匙本身**（32 字节的 64 hex）。 */
  readonly keyHex: string;
  /** 种子的 sha256 指纹（对账用；不参与派生、不是种子原文）。 */
  readonly seedSha256: string;
  /** 建档时那份状态文件（**只作对账记录**：运行时不读它）。 */
  readonly statePath: string;
}

/**
 * **缺初始化件 / 初始化件坏了**：具名抛，点名文件与「先完成建档」。
 *
 * ⚠️ 这与被所有者作废的「缺**钥文件**即抛」不是同一件事：作废的是「调用方给的钥文件不在／格式不对 ⇒ 抛」
 * （那条路仓内已整条删除，无 env、无钥文件参数）；这里缺的是**软件建档那一步没跑过**。
 */
export class VaultNotInitializedError extends Error {
  /** 保险库落点目录（没给就是 `null`，不虚假填一个路径）。 */
  readonly dir: string | null;
  /** 初始化件路径（由 `dir` 推出；`dir` 没给就是 `null`）。 */
  readonly file: string | null;
  /** 具名原因（缺件／坏 JSON／schema 不符／字段非法／钥长度不对）。 */
  readonly reason: string;
  constructor(dir: string | null, file: string | null, reason: string) {
    super(
      `[diary-vault] 保险库还没初始化：${reason}`
        + `（初始化件＝${file === null ? '未定位（没给保险库落点目录）' : file}；`
        + '本件不读环境变量、不内置默认密钥、也不兜底派生 —— 先完成建档初始化，POST /init/confirm 会写它一次）',
    );
    this.name = 'VaultNotInitializedError';
    this.dir = dir;
    this.file = file;
    this.reason = reason;
  }
}

/** 初始化件**写失败**（权限／只读／回读不一致）：真抛，绝不「重建一个顶上」（那等于换钥）。 */
export class VaultInitWriteError extends Error {
  readonly file: string;
  readonly cause: unknown;
  constructor(file: string, reason: string, cause: unknown) {
    super(`[vault-init] 初始化件写失败（${file}）：${reason} —— 写不成就抛，不重建、不换钥、不降级`);
    this.name = 'VaultInitWriteError';
    this.file = file;
    this.cause = cause;
  }
}

/** 保险库初始化件的落点（只做字符串拼接，不做判断；与 `diary-vault.ts:vaultFilePath` 同一形）。 */
export function vaultInitPath(dir: string): string {
  return `${dir}/${VAULT_INIT_FILE_NAME}`;
}

/** 十六进制 → 字节（不引 `Buffer`：`tsconfig` 的 `types: []` 里没有 `@types/node`）。 */
export function bytesOfVaultKeyHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let index = 0; index < out.length; index += 1) {
    out[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return out;
}

/** 文本的 sha256 十六进制（对账指纹用；只用于**指纹**，不用它派生）。 */
export function sha256HexOfText(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/**
 * **世界种子 ⇒ 保险库密钥的十六进制**（仓内**唯一**派生点；导出只为让仪器／核验方能按同一式独立复算）。
 * 式子（冻结）：`keyHex = sha256_hex( [...seed].reverse().join('') )`（按**码点**倒序，utf8）。
 */
export function deriveVaultKeyHexFromSeed(seed: string): string {
  const reversed = [...seed].reverse().join('');
  return sha256HexOfText(reversed);
}

/** 同上的字节形（AES-256 要 32 字节；`bytesOfVaultKeyHex` 与 `toString('hex')` 互为逆）。 */
export function deriveVaultKeyFromSeed(seed: string): Uint8Array {
  return bytesOfVaultKeyHex(deriveVaultKeyHexFromSeed(seed));
}

/**
 * 造一条初始化件（**不落盘**；落盘在 `adapters/vault-init-store.ts`）。
 * - 种子空／全空白 ⇒ 抛（没有种子就没有钥，**不抽随机、不兜底**）；
 * - `at` 必须是有限数（建档那一刻的 epoch 秒由调用方给，本件不自造时刻）。
 */
export function buildVaultInitRecord(input: {
  readonly seed: string;
  readonly statePath: string;
  readonly at: number;
}): VaultInitRecord {
  if (input.seed.trim() === '') throw new Error('[vault-init] 种子是空串：没有世界种子就派不出钥（本件不抽随机、不兜底派生）');
  if (!Number.isFinite(input.at)) throw new Error(`[vault-init] 建档时刻不是有限数（at=${String(input.at)}）：初始化件要记它是哪一刻落定的`);
  return {
    schema: VAULT_INIT_SCHEMA,
    at: input.at,
    keySource: VAULT_KEY_SOURCE,
    keyHex: deriveVaultKeyHexFromSeed(input.seed),
    seedSha256: sha256HexOfText(input.seed),
    statePath: input.statePath,
  };
}

/** 一行初始化件文本（落盘/回读比对用的**唯一**写法：`JSON.stringify` ＋ 行尾 `\n`）。 */
export function vaultInitRecordLine(record: VaultInitRecord): string {
  return `${JSON.stringify(record)}\n`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const HEX_64 = /^[0-9a-f]{64}$/;

/**
 * 读回一条初始化件文本（**坏件必抛**，不猜、不修、不重建）。
 * 判定逐条：JSON 可解析 → 是对象 → `schema` 逐字相符 → `keyHex` 是 64 位小写 hex → `seedSha256` 同 →
 * `at` 是有限数 → `statePath` 是非空串。
 */
export function parseVaultInitRecord(raw: string, file: string | null, dir: string | null = null): VaultInitRecord {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.replace(/^\uFEFF/u, '').trim()) as unknown;
  } catch (error) {
    throw new VaultNotInitializedError(dir, file, `初始化件不是合法 JSON（${error instanceof Error ? error.message : String(error)}）`);
  }
  if (!isRecord(parsed)) throw new VaultNotInitializedError(dir, file, '初始化件不是 JSON 对象');
  if (parsed['schema'] !== VAULT_INIT_SCHEMA) {
    throw new VaultNotInitializedError(dir, file, `初始化件 schema 不是 ${VAULT_INIT_SCHEMA}（读到 ${JSON.stringify(parsed['schema'])}）`);
  }
  const keyHex = parsed['keyHex'];
  if (typeof keyHex !== 'string' || !HEX_64.test(keyHex)) {
    throw new VaultNotInitializedError(dir, file, `初始化件里的 keyHex 不是 ${VAULT_HEX_CHARS} 位小写 hex（读到 ${typeof keyHex === 'string' ? `${keyHex.length} 字符` : typeof keyHex}）`);
  }
  const seedSha256 = parsed['seedSha256'];
  if (typeof seedSha256 !== 'string' || !HEX_64.test(seedSha256)) {
    throw new VaultNotInitializedError(dir, file, `初始化件里的 seedSha256 不是 ${VAULT_HEX_CHARS} 位小写 hex`);
  }
  const at = parsed['at'];
  if (typeof at !== 'number' || !Number.isFinite(at)) {
    throw new VaultNotInitializedError(dir, file, '初始化件里的 at 不是有限数（看不出它是哪一刻落定的）');
  }
  const statePath = parsed['statePath'];
  if (typeof statePath !== 'string' || statePath.trim() === '') {
    throw new VaultNotInitializedError(dir, file, '初始化件里的 statePath 不是非空串');
  }
  const keySource = parsed['keySource'];
  if (typeof keySource !== 'string' || keySource.trim() === '') {
    throw new VaultNotInitializedError(dir, file, '初始化件里的 keySource 不是非空串');
  }
  return { schema: VAULT_INIT_SCHEMA, at, keySource, keyHex, seedSha256, statePath };
}
