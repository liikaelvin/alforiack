#!/usr/bin/env node
/**
 * app/selfcheck/check-refusal-copy.mjs —— **拒绝语两处代码侧不一致**（`fix-copy`：C4 ＋ C6）
 *
 * 口径（照抄任务简报，不自定数值）：
 * - **C4**：世界门拒绝语（`app/src/core/compile/world.ts` 的 `validateWorld().message`）里的
 *   **Markdown 记号 `**` 去掉** —— 界面层不该解析 Markdown。
 * - **C6**：手机页（`app/src/adapters/ui-api-mobile.ts`）**以服务端为准**：页内自拟的拒绝句
 *   「…—— 还缺：」（旧口径）**删掉**，改用服务端渲染进 `#world-refusal` 的那段明文切段拼。
 *
 * 三条判据（真跑 `app/dist/**`，不读源码字符串当结论）：
 *   ① 服务端三档拒绝语（缺自然／缺人文／两维都缺）**都不含 Markdown 记号**；
 *   ② 手机页**不再出现**自拟句锚「—— 还缺：」；③ 手机页**带着**服务端那段明文（＝`validateWorld().message`）。
 *
 * 负控（必红才算有效）：
 *   N1 把 `**` 放回服务端文本 ⇒ ① 判据必红；
 *   N2 把自拟句放回页面文本 ⇒ ② 判据必红。
 *
 * 只读（不写盘；不起子进程／不引多进程模块）⇒ 可被 `check-all.mjs` 收编。
 * 用法：`"$n" app/selfcheck/check-refusal-copy.mjs`；退出码 0 全过 · 1 有失败 · 2 前置不满足。
 */

import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url)); // app/
const WS = join(ROOT, '..');

const DIST_MOBILE = join(ROOT, 'dist', 'adapters', 'ui-api-mobile.js');
const DIST_WORLD = join(ROOT, 'dist', 'core', 'compile', 'world.js');
const SRC_WORLD = join(ROOT, 'src', 'core', 'compile', 'world.ts');

/** 页内**自拟**拒绝句的锚（C6 改前那半句；改后必须 0 命中）。 */
const SELF_MADE_ANCHOR = '—— 还缺：';
/** 服务端那段明文里的两个锚（页内只许**切**它，不许自拟）。 */
const SERVER_MISSING_ANCHOR = '——缺：';
const SERVER_SUFFIX_ANCHOR = '。请各挑一类：';

/** Markdown 记号（拒绝语是明文，界面层不解析 Markdown ⇒ 这些都不许出现）。 */
const MARKDOWN_MARKS = [
  { name: 'bold(**)', re: /\*\*/u },
  { name: 'italic(*)', re: /(^|[^*])\*([^*]|$)/u },
  { name: 'code(`)', re: /`/u },
  { name: 'link(](', re: /\]\(/u },
  { name: 'heading(# )', re: /(^|\s)#{1,6}\s/u },
];

const results = [];
const record = (name, ok, reading) => { results.push({ name, ok, reading }); };

/** ①：一段服务端文本不含任何 Markdown 记号；返回命中的记号名（无命中＝`null`）。 */
function markdownMark(text) {
  const hit = MARKDOWN_MARKS.find((mark) => mark.re.test(text));
  return hit === undefined ? null : hit.name;
}

/** 从页面里取 `#world-refusal` 的文本（服务端渲染的那段明文）。 */
function refusalOfPage(page) {
  const m = /<span id="world-refusal">([^<]*)<\/span>/u.exec(page);
  return m === null ? null : m[1];
}

// ── 前置：dist 与源件都在（不在就 2，不冒充通过） ──────────────────────────────
for (const path of [DIST_MOBILE, DIST_WORLD, SRC_WORLD]) {
  if (!existsSync(path)) {
    process.stderr.write(`[check-refusal-copy] 前置不满足：缺 ${path}\n`);
    process.exit(2);
  }
}

const world = await import(new URL(`file://${DIST_WORLD.replace(/\\/gu, '/')}`).href);
const mobile = await import(new URL(`file://${DIST_MOBILE.replace(/\\/gu, '/')}`).href);

const verdicts = [
  { case: '缺自然维', input: { nature: null, civ: '城市', description: '' } },
  { case: '缺人文维', input: { nature: '山地', civ: null, description: '' } },
  { case: '两维都缺', input: { nature: null, civ: null, description: '' } },
];
const messages = verdicts.map((item) => ({ ...item, verdict: world.validateWorld(item.input) }));

// ── 判据 ①：三档拒绝语都不含 Markdown 记号 ─────────────────────────────────────
function checkNoMarkdown(msgs) {
  const rows = msgs.map((item) => ({ case: item.case, ok: item.verdict.ok, mark: markdownMark(String(item.verdict.message ?? '')) }));
  const bad = rows.filter((row) => row.ok !== false || row.mark !== null);
  return {
    ok: bad.length === 0,
    reading: `档=${JSON.stringify(rows)};含记号档=${JSON.stringify(bad.map((row) => row.case))}`,
  };
}

// ── 判据 ②③：手机页不自拟、且带服务端明文 ─────────────────────────────────────
function checkPage(page, msgs) {
  const pageText = String(page);
  const selfMade = pageText.includes(SELF_MADE_ANCHOR);
  const refusal = refusalOfPage(pageText);
  const serverMessage = String(msgs[2].verdict.message); // 两维都缺那档＝页面初始态
  const carries = pageText.includes(serverMessage);
  const reads = refusal !== null && refusal.includes(SERVER_MISSING_ANCHOR) && refusal.includes(SERVER_SUFFIX_ANCHOR);
  return {
    ok: !selfMade && refusal !== null && carries && reads,
    reading: `自拟句=${String(selfMade)};页面含服务端明文=${String(carries)};#world-refusal=${JSON.stringify(refusal)}`,
  };
}

// ── 跑真件 ─────────────────────────────────────────────────────────────────────
const page = mobile.mobilePageHtml({ serviceId: 'dsh-local-service', protocolVersion: 'v0.1' });
const real1 = checkNoMarkdown(messages);
const real2 = checkPage(page, messages);
record('① 服务端拒绝语无 Markdown 记号（三档）', real1.ok, real1.reading);
record('②③ 手机页不自拟 ＋ 带服务端明文', real2.ok, real2.reading);

// ── 负控（把毛病放回去 ⇒ 对应判据必红） ────────────────────────────────────────
const nc1 = checkNoMarkdown(messages.map((item) => ({ ...item, verdict: { ...item.verdict, message: `**${String(item.verdict.message)}` } })));
record('N1 负控：服务端文本带 `**` ⇒ ① 必红', nc1.ok === false, nc1.reading);
const nc2 = checkPage(`${page}\n世界两维…${SELF_MADE_ANCHOR}`, messages);
record('N2 负控：页内放回自拟句 ⇒ ② 必红', nc2.ok === false, nc2.reading);

const failed = results.filter((row) => !row.ok);
for (const row of results) process.stdout.write(`[${row.ok ? 'PASS' : 'FAIL'}] ${row.name} | ${row.reading}\n`);
process.stdout.write(
  `[check-refusal-copy] 判据=${String(results.filter((row) => row.ok).length)}/${String(results.length)} 通过；` +
  `退出=${failed.length === 0 ? 0 : 1}${failed.length === 0 ? '' : `；失败=${JSON.stringify(failed.map((row) => row.name))}`}\n`,
);

void WS;
process.exitCode = failed.length === 0 ? 0 : 1;
