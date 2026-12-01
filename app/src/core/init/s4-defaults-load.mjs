/**
 * app/src/core/init/s4-defaults-load.mjs —— 读 S4 值表（本件是**唯一读盘处**；查表与接线在
 * `s4-defaults.ts`，经 `app/dist/core/init/s4-defaults.js` 使用）。**只读**，不写盘、不新增写入口。
 * 出处：`app/data/s4-defaults.json`（生成物，见 `app/reports/s4-defaults.md`）。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const S4_DATA_URL = new URL('../../../data/s4-defaults.json', import.meta.url);

/** 读整张表（`{_meta, rows, hung}`）；解析失败**真抛**，不兜底。 */
export function readS4Table(url = S4_DATA_URL) {
  return JSON.parse(readFileSync(fileURLToPath(url), 'utf8').replace(/^\uFEFF/u, ''));
}
