/**
 * adapters/init-status.ts —— **编译回执**（初始化三态里唯一留下来的类型）
 *
 * 2026-12-07 所有者决定：建档里那几条只读页（预览／类型／雷达／不可逆告知／合成／转换）整组删除。
 * 本件原来承载 `/init/type`／`/init/conversion`／`/init/compose` 三处实现，现在只剩 `CompileReceipt`
 * 这一个类型——`/init/compile` 写进会话，`/init/state` 读回时用它。
 */

/** 编译回执（`/init/compile` 当场记进会话；`GET /init/state` 读**同一份**）。 */
export interface CompileReceipt {
  readonly fingerprint: string;
  readonly outputKeys: readonly string[] | null;
  readonly outputBytes: number | null;
}
