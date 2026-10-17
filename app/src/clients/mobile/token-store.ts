/**
 * clients/mobile/token-store.ts —— **token 持久化抽象**（`task-129`）
 *
 * ## 为什么要有它
 * 手机外壳的生命周期比一次进程调用长（切后台、重启）⇒ 会话 token 需要**存取与过期**两个概念，
 * 而不是散落在调用方。**接口与实现分离**：外壳可换成 Keychain／Keystore／localStorage。
 *
 * ## 两个实现
 * - **内存**（`createMemoryTokenStore`）：**不落盘**，进程结束即失（**WebView 默认**）；
 * - **文件**（`createFileTokenStore`）：给 Node 侧／桌面壳用；文件里存 `{token, expiresAtEpochSeconds}`。
 *
 * ## 过期口径（**团队构造 · 文档未载**）
 * `load(nowEpochSeconds)` 在 `expiresAtEpochSeconds !== null && now >= expiresAt` 时**返回 `null`**
 * 并**顺手清掉**；**未载"过期策略"** ⇒ 默认 `expiresAtEpochSeconds = null`（不过期），
 * 由所有者／后续单定（本文件不自拟时长）。
 */

import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';

/** 存起来的那一份。 */
export interface StoredToken {
  readonly token: string;
  /** `null` ＝ 不过期（**策略未载**，不自行给时长）。 */
  readonly expiresAtEpochSeconds: number | null;
}

export interface TokenStore {
  save(value: StoredToken): void;
  /** 过期 ⇒ 返回 `null`（并清掉）。 */
  load(nowEpochSeconds: number): StoredToken | null;
  clear(): void;
}

const expired = (value: StoredToken, nowEpochSeconds: number): boolean =>
  value.expiresAtEpochSeconds !== null && nowEpochSeconds >= value.expiresAtEpochSeconds;

/** **内存**实现（不落盘；WebView／浏览器默认）。 */
export function createMemoryTokenStore(seed: StoredToken | null = null): TokenStore {
  let current: StoredToken | null = seed;
  return {
    save: (value) => {
      current = value;
    },
    load: (nowEpochSeconds) => {
      if (current === null) return null;
      if (expired(current, nowEpochSeconds)) {
        current = null;
        return null;
      }
      return current;
    },
    clear: () => {
      current = null;
    },
  };
}

/** **文件**实现（Node 侧／桌面壳；**手机外壳请换 Keystore**）。 */
export function createFileTokenStore(path: string): TokenStore {
  const read = (): StoredToken | null => {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8')) as StoredToken;
      return typeof parsed?.token === 'string' ? parsed : null;
    } catch {
      return null; // 没文件／坏文件 ⇒ 当作没有
    }
  };
  return {
    save: (value) => {
      writeFileSync(path, JSON.stringify(value), 'utf8');
    },
    load: (nowEpochSeconds) => {
      const value = read();
      if (value === null) return null;
      if (expired(value, nowEpochSeconds)) {
        try {
          unlinkSync(path);
        } catch {
          /* 已经没了 */
        }
        return null;
      }
      return value;
    },
    clear: () => {
      try {
        unlinkSync(path);
      } catch {
        /* 已经没了 */
      }
    },
  };
}
