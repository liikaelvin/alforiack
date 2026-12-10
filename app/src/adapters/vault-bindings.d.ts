/**
 * adapters/vault-bindings.d.ts —— **日记保险库专用的最小 ambient 声明**（H37）
 *
 * ## 文件名为什么不是 `diary-vault.d.ts`
 * 本单的适配器是 `diary-vault.ts`。若把本文件叫 `diary-vault.d.ts`，它会与**同一基名的源文件**冲突：
 * `tsc -p app/tsconfig.build.json`（`declaration: true`）会把**编译产物**写回 `dist/.../diary-vault.d.ts`，
 * 而输入侧同名的 `.d.ts` 实测**根本进不了编译文件表**（`--listFiles` 里 0 命中，`--showConfig` 的 `files` 里也没有）
 * ⇒ 本文件的声明全部失效、`createCipheriv`／`randomBytes` 报 TS2305。改名后 `EXIT=0`。
 *
 * ## 为什么不改 `adapters/node-builtins.d.ts`
 * 那份 `.d.ts` 是**多单共用件**（其他并行 run 也在同一工作区写 `app/src`）⇒ 本单只新增**自己用得到**的三条形状，
 * 与既有 `declare module` 块**按 TS 的 ambient 合并规则合成一个模块**（本文件顶部**不加** `export {}`，
 * 否则整份文件变成模块、合并失效）。合并成立由 `tsc -p app/tsconfig.build.json` 的 `EXIT=0` 自证；
 * 先例：`core/modules/due-settlement.ts` 在 H36 之前就在本文件旁挂过 `declare module 'node:fs'` 的写声明。
 *
 * ## 只声明「用到的那几条」
 * - `node:fs`：`appendFileSync`（既有声明里缺；保险库是**一行一条追加**，不做整份重写）；
 * - `node:crypto`：`randomBytes`（GCM 的 96-bit nonce）与 `createCipheriv`（AES-256-GCM）。
 *   **故意不声明 `createDecipheriv`**：`app/src/**` 里 0 个解密函数（判据③「不许把解密函数放进 app/src」）——
 *   连类型都不给，免得后来者「顺手」写一个。
 * ⚠️ 若将来 `app/` 装了 `@types/node`，本文件应与 `node-builtins.d.ts` 一起删除（否则声明冲突）。
 */

declare module 'node:fs' {
  /** H37 追加：保险库「一行一条」追加写（既有声明只有整份 `writeFileSync`）。 */
  export function appendFileSync(path: string, data: string, encoding: 'utf8'): void;
}

declare module 'node:crypto' {
  /** **随机字节**（只取 hex/base64 文本，不引入 `Buffer` 类型：`tsconfig` 的 `types: []` 里没有 `@types/node`）。 */
  export function randomBytes(size: number): { toString(encoding: 'hex' | 'base64'): string };
  /** AES-256-GCM 的加密器（只声明 `adapters/diary-vault.ts` 用到的那三格）。 */
  export interface VaultCipher {
    update(data: string, inputEncoding: 'utf8', outputEncoding: 'base64'): string;
    final(outputEncoding: 'base64'): string;
    getAuthTag(): { toString(encoding: 'base64'): string };
  }
  export function createCipheriv(algorithm: string, key: Uint8Array, iv: Uint8Array): VaultCipher;
}
