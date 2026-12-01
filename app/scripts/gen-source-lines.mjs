#!/usr/bin/env node
/**
 * app/scripts/gen-source-lines.mjs —— **行号清单生成器**（B-42）
 *
 * ## 挡什么
 * `adapters/init-profile.ts` 的每条读数都带「函数 ＋ 文件 ＋ **行号**」，行号本来是**运行时现读源码**算的
 * （`functionLineOf`）。开发期没问题（源码就在旁边），**成品里没有 `app/src`** ⇒
 * `POST /init/profile` 必崩（`ENOENT .../product/app/src/core/init/preset-gen.ts`）——而这是建档第 ② 步，
 * 等于成品建不了档。本件把行号**打包前先算好**，写进 `app/data/source-lines.json`（随 data 进成品）。
 *
 * ## 做什么
 * 逐文件逐签名串扫 `app/src/**` 的**源码原文**，用**与运行时同一个公式**算行号
 * （`text.slice(0, at).split('\n').length`，1 起 ⇒ 与 `functionLineOf` 开发期的结果逐字相同），
 * 写 `app/data/source-lines.json`：
 * ```
 * {
 *   "generatedAt": "<ISO>",
 *   "source": "脚本现算",
 *   "app/src/core/init/preset-gen.ts": { "export function restingOf": 213, ... },
 *   ...
 * }
 * ```
 * 顶层除 `generatedAt`／`source` 两个元字段外，**键就是文件路径**（相对工作区根，与运行时用的相对路径逐字相同）。
 *
 * ## 判据（任一条红 ⇒ exit 1，不写半份清单）
 * - **G1 清单与源码同一份签名串**：`NEEDLES` 是唯一权威（运行时的 `functionLineOf` 拿它查）；
 *   某签名串在源码里**找不到** ⇒ 红并点名（＝签名被改名／挪走，清单会悄悄失效，宁可当轮红）。
 * - **G2 行号是正整数**：算出来 ≤0 或非整数 ⇒ 红（行号不许编、不许 0 顶）。
 * - **G3 只认源码事实**：本件不改任何源码、不改 `app/data` 其它件，只写这一份清单。
 *
 * ## 不做什么（如实登记）
 * - **不把 `app/src` 打进成品**（成品的自我约束见 `build-product.mjs` 头注释）；本件只把**行号**摘出来。
 * - 不判「签名串该不该在那」——那是 `adapters/init-profile.ts` 的事；本件只照单查行号。
 * - 不碰 `~/.dsh`、不写 `app/runtime`、不起服务。
 *
 * ## 用法
 * ```
 * node app/scripts/gen-source-lines.mjs            # 现算并写 app/data/source-lines.json
 * node app/scripts/gen-source-lines.mjs --dry-run  # 只打印，不写盘（排障用）
 * ```
 * 退出码：0＝清单已写（或 dry-run 通过）；1＝某条判据红。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

/** 清单落点（相对工作区根；运行时 `adapters/init-profile.ts` 按同一条相对路径读）。 */
export const SOURCE_LINES_FILE = 'app/data/source-lines.json';

/**
 * **唯一权威**：哪些文件的哪些签名串要行号。
 * 来源＝`app/src/adapters/init-profile.ts` 里实际调用的那几条 `functionLineOf(file, needle)`
 * （本件不新造签名串；改那张表时两边一起改，G1 会红着提醒）。
 */
export const NEEDLES = {
  'app/src/core/init/preset-gen.ts': [
    'export function restingOf',
    'export function affectionBaseOf',
  ],
  'app/src/core/init/persona-endpoints.ts': [
    'export function applyPersonaEndpoints',
  ],
  'app/src/adapters/init-profile.ts': [
    'export function bitsOfProfileAxes',
    'export function personaPositionsOf',
    'function axisIdsOf',
  ],
};

const DRY_RUN = process.argv.includes('--dry-run');
const log = (line) => process.stdout.write(`${line}\n`);
const fail = (line) => process.stderr.write(`${line}\n`);

/** 与运行时同一个公式：`needle` 首次出现处的 1 起行号。 */
function lineOf(text, needle) {
  const at = text.indexOf(needle);
  if (at < 0) return null;
  return text.slice(0, at).split('\n').length;
}

const lines = {};
const problems = [];
let total = 0;

for (const [file, needles] of Object.entries(NEEDLES)) {
  const abs = join(ROOT, file);
  if (!existsSync(abs)) {
    problems.push(`缺源码文件：${file}（清单要的就是它里面的行号）`);
    continue;
  }
  const text = readFileSync(abs, 'utf8');
  const per = {};
  for (const needle of needles) {
    total += 1;
    const line = lineOf(text, needle);
    if (line === null) {
      problems.push(`签名串查不到：${file} 里没有「${needle}」（改名／挪走了 ⇒ 清单会悄悄失效，本轮红）`);
      continue;
    }
    if (!Number.isInteger(line) || line <= 0) {
      problems.push(`行号不是正整数：${file}「${needle}」⇒ ${String(line)}`);
      continue;
    }
    per[needle] = line;
    log(`  ${file}:${String(line)}  ← 「${needle}」`);
  }
  lines[file] = per;
}

log('');
if (problems.length > 0) {
  for (const problem of problems) fail(`[fail] ${problem}`);
  fail(`[fail] 行号清单没写（${String(problems.length)} 条问题）`);
  process.exit(1);
}

const doc = {
  generatedAt: new Date().toISOString(),
  source: '脚本现算',
  ...lines,
};
const body = `${JSON.stringify(doc, null, 2)}\n`;

if (DRY_RUN) {
  log(`[dry-run] 未写盘；本会写入 ${SOURCE_LINES_FILE}（${String(total)} 条行号，${String(Object.keys(NEEDLES).length)} 个文件）：`);
  log(body);
  process.exit(0);
}

writeFileSync(join(ROOT, SOURCE_LINES_FILE), body, 'utf8');
log(`[gen-source-lines] 写入 ${SOURCE_LINES_FILE}：${String(total)} 条行号／${String(Object.keys(NEEDLES).length)} 个文件（source＝脚本现算，generatedAt＝${doc.generatedAt}）`);
