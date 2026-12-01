/**
 * adapters/diary-vault.ts —— **日记保险库**：独立目录 · AES-256-GCM 密文 · 只追加 · 一行一条操作日志（H37）
 *
 * ## 依据（owner 本轮原话，逐字，不再调和）
 * 「备份：是完整全细节的。角色的日记本她自己可以删改涂抹废弃，而且对她来说涂抹就是替换字符，删掉就是真的删除。
 *  但备份保留了完整的内容和操作痕迹。」「软件是本地运行，密码防君子不防小人，意思一下。」
 * 「密钥直接用种子倒序得了」（H37b：密钥来源＝世界全局种子倒序派生）
 * ＋`日记系统.md` §十：备份作者＝系统（L610）、她不可见（L612）、不参与推演（L613）、
 *  只追加不可改（L614／L267）、**正常模式不可读（靠密文不靠权限位）**（L272／L615）、钥匙与运行环境分离。
 *
 * ## 密文口径（**靠加密，不靠权限位**）
 * - `aes-256-gcm`：密钥 32 字节（＝256 bit，算法参数，不是本件自定的阈值），随机 nonce 12 字节（GCM 标准 96 bit），
 *   tag 16 字节随密文一起落盘；
 * - 一行一条：`{"schema":"diary-vault/1","n":<b64 nonce>,"t":<b64 tag>,"c":<b64 密文>}` ＋ 行尾 `\n`；
 *   **行内没有任何明文字段**（连 `dayKey`／`at` 都在密文里）⇒ 直接 `cat` 出来不是可读正文。
 * - 文件名**不含日键**（`vault.log`，单一文件）：日键候选空间只有几千天，`sha256(日键)[:16]` 那种命名
 *   拿密文目录枚举一遍就能把文件与日期对上，「藏深」落空（H37 提案原方案已按此否决）。
 *   后缀取 `.log` 而非 `.jsonl`：`.gitignore` 只忽略 `*.log`（`R4` 的 git 泄漏面因此收在这里，见报告）。
 *
 * ## 密钥（**H62：不再读状态文件、不再接受 statePath**）
 * - 钥的来源**唯一**：软件低层的**初始化件** `<dir>/vault-init.log`（建档 `POST /init/confirm` 写一次；
 *   形状与判定在 `core/init/vault-init.ts`，读写口在 `adapters/vault-init-store.ts`）。
 * - 这件**不再接受 `statePath`**、**不再读 `world.seed`**、**不再自己派生**：每次 `append` 从初始化件取
 *   `keyHex`（每写一条取一次，不在进程里缓存）。⇒ 两个入口（HTTP／CLI）都不必再传状态文件路径。
 * - 派生式**仍只有一处**：`core/init/vault-init.ts:deriveVaultKeyHexFromSeed`
 *   （`keyHex = sha256_hex([...seed].reverse().join(''))`，按码点倒序，utf8）——核验方按同一式独立复算。
 * - **仍然没有**环境变量钥、**没有**调用方给的钥文件参数、**没有**内置默认密钥、**没有**兜底派生：
 *   缺初始化件 ⇒ `VaultNotInitializedError`（具名抛，点名文件与「先完成建档」）。
 * - 后果（写进报告）：**换种子／重建档 ⇒ 全部旧备份读不出**（本条是派生的必然，不是缺陷）。
 *
 * ## 只追加 / 失败必抛
 * - 只有 `append`：本件不提供读、不提供解密、不提供删除或轮转（端口面上也没有，见 `ports/diary-backup.ts`）；
 * - 目录缺 ⇒ `mkdirSync(recursive)`；追加失败 ⇒ `VaultWriteError`（**真抛**，不吞、不降级成明文）。
 * - ⚠️ **解密不在本仓**：判据要求「用自写解密脚本，不许把解密函数放进 app/src」⇒ `app/src/**` 里
 *   **0 个解密函数**（连 `createDecipheriv` 的 ambient 声明都故意没写，见 `vault-bindings.d.ts`）。
 */
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { createCipheriv, randomBytes } from 'node:crypto';
import type { DiaryBackup, DiaryBackupRecord } from '../ports/diary-backup.js';
import { bytesOfVaultKeyHex } from '../core/init/vault-init.js';
import { readVaultInitRecord } from './vault-init-store.js';

/** 保险库文件名（**单一文件**、**不含日键**；`.log` 后缀落进 `.gitignore` 的既有忽略面）。 */
export const VAULT_FILE_NAME = 'vault.log';
/** 行内信封的 schema（升级密文格式时改这里；解密脚本按它判版本）。 */
export const VAULT_RECORD_SCHEMA = 'diary-vault/1';
/** GCM nonce 12 字节（96 bit，GCM 推荐长度）；tag 128 bit（Node 默认）。 */
const NONCE_BYTES = 12;

/** 写失败（磁盘／权限／只读）：**真抛**，绝不降级成明文、也不静默丢记录。 */
export class VaultWriteError extends Error {
  readonly file: string;
  readonly cause: unknown;
  constructor(file: string, reason: string, cause: unknown) {
    super(`[diary-vault] 备份写失败（${file}）：${reason} —— 备份只追加、写失败必抛，不降级成明文`);
    this.name = 'VaultWriteError';
    this.file = file;
    this.cause = cause;
  }
}

/**
 * 造保险库要什么：**只要落点目录**（H62）。
 * 钥从该目录下的初始化件 `vault-init.log` 取（建档那一步写）；件缺／坏 ⇒ `append` 时具名抛
 * （`VaultNotInitializedError`）。**本件没有第二格可传**——状态文件路径已从本件整条删除。
 */
export interface DiaryVaultOptions {
  /** 落点目录（**独立于** `app/runtime/diary`；由装配侧给产品常量，本件不自定位）。 */
  readonly dir: string;
}

/** 保险库文件的绝对/相对落点（仪器与报告要「指得出是哪一份」；本件只做字符串拼接，不做判断）。 */
export function vaultFilePath(dir: string): string {
  return `${dir}/${VAULT_FILE_NAME}`;
}

/**
 * 一条记录 → 一行密文信封（**行内无明文字段**）。
 * nonce 用**十六进制**写进信封（`randomBytes().toString('hex')` 与 `bytesOfVaultKeyHex` 互为逆），
 * tag／密文用 base64（`cipher.update(..., 'base64')` 直接给字符串）⇒ 全程不碰 `Buffer` 类型。
 */
function sealRecord(key: Uint8Array, record: DiaryBackupRecord, nonceHex: string): string {
  const nonce = bytesOfVaultKeyHex(nonceHex);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  const head = cipher.update(JSON.stringify({ schema: VAULT_RECORD_SCHEMA, ...record }), 'utf8', 'base64');
  const tail = cipher.final('base64');
  const tag = cipher.getAuthTag().toString('base64');
  return JSON.stringify({ schema: VAULT_RECORD_SCHEMA, n: nonceHex, t: tag, c: `${head}${tail}` });
}

/**
 * 造一个只追加的日记保险库。
 * 建库**不读初始化件、不取钥**（缺件不许拖垮启动：`adapters/ui-api-wired.ts` 建桥那一句之前抛就会让四入口全红）；
 * 缺件／坏件在**真要写备份那一刻**抛并点名（`VaultNotInitializedError`，见 `adapters/vault-init-store.ts`）。
 */
export function createDiaryVault(options: DiaryVaultOptions): DiaryBackup {
  const dir = options.dir;
  if (dir === undefined || dir.trim() === '') {
    throw new Error('[diary-vault] 缺注入 DiaryVaultOptions.dir：保险库落点由装配侧给（本件不自定位、不拿默认目录顶）');
  }
  const file = vaultFilePath(dir);
  return {
    append: (record: DiaryBackupRecord): void => {
      // 每写一条取一次钥（不缓存）：初始化件由建档写一次，运行期只读它 ⇒ 换档即时生效，同时旧密文再也解不出。
      const key = bytesOfVaultKeyHex(readVaultInitRecord(dir).keyHex);
      const nonceHex = randomBytes(NONCE_BYTES).toString('hex');
      const line = sealRecord(key, record, nonceHex);
      try {
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        appendFileSync(file, `${line}\n`, 'utf8');
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new VaultWriteError(file, reason, error);
      }
    },
  };
}
