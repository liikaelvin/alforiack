#!/usr/bin/env node
/**
 * backfill-summaries.mjs —— **失忆回填**：把被整理冲掉的时段摘要，从聊天记录里补回来
 *
 * 背景（卡 `t-mx2rgqhi-gtf9ff`）：2026-11-29 22:08 一次失败的整理把 `topic-store.json` 的摘要冲成 0 条，
 * 她的提示词「对话日志」块只剩今晚几句 ⇒ 她说「我该认识你吗」。
 *
 * 做法：按 `YYYY-MM-DD#时段` 把 `chat-log.json` 分组；对**store 里没有摘要**的时段，生成一条
 * 「她自己的话」式的短摘要（≤30 字，只取材于本时段原句，不编事实），照现有条目的形状追加进 store。
 *
 * 纪律：
 * - **先备份**（`topic-store.before-backfill.json`），迁移/回填都可回滚；
 * - 只补**缺的**时段，已有摘要不动；
 * - 摘要内容全部来自聊天记录原文（拼接＋截断），不引入新事实。
 *
 * ```
 * <node> product/desktop/backfill-summaries.mjs            # 只看计划
 * <node> product/desktop/backfill-summaries.mjs --apply    # 真写
 * ```
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dayKeyOf, daypartOf } from '../../app/dist/core/subconscious/daypart.js';

const APPLY = process.argv.includes('--apply');
const PRODUCT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/u, '')), '..');
const CHAT = path.join(PRODUCT, 'app', 'runtime', 'chat-log.json');
const STORE = path.join(PRODUCT, 'app', 'runtime', 'topic-store.json');
const BACKUP = path.join(PRODUCT, 'app', 'runtime', 'topic-store.before-backfill.json');

/** 时段键：`dayKeyOf`／`daypartOf` 吃的是**秒**（喂毫秒会算到 58870 年——第一版就这么错了）。 */
const keyOf = (epochSeconds) => `${dayKeyOf(epochSeconds)}#${daypartOf(epochSeconds)}`;
/** 摘要：本时段他说的前几句（去重、去乱码行），只做拼接截断，不编事实。 */
const clamp = (text, max) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);
const summaryOf = (bucket) => {
  const seen = new Set();
  const picked = [];
  for (const raw of bucket.said) {
    if (raw.includes('\uFFFD')) continue;            // 旧数据里的乱码行（如 �Ҳ�һ…）不参与
    const clean = raw.replace(/[。！？!?，,]/gu, '').trim();
    if (clean === '' || seen.has(clean)) continue;
    seen.add(clean);
    picked.push(clean);
    if (picked.length >= 3) break;
  }
  return clamp(picked.join('；'), 30);
};

if (!existsSync(CHAT) || !existsSync(STORE)) { console.log('FAIL 缺 chat-log 或 topic-store'); process.exit(1); }
const chat = JSON.parse(readFileSync(CHAT, 'utf8'));
const store = JSON.parse(readFileSync(STORE, 'utf8'));

/** 现有摘要覆盖了哪些时段（桩条目＋未成条池＋太泛池都算）。 */
const covered = new Set();
for (const peg of store.pegs ?? []) for (const entry of peg.entries ?? []) covered.add(entry.segmentId);
for (const item of store.unpegged?.items ?? []) if (item.segmentId) covered.add(item.segmentId);
for (const item of store.tooGenericPool?.items ?? []) if (item.segmentId) covered.add(item.segmentId);

/** 按时段分组；只留“他说的那几句”做主料（摘要讲发生了什么，不替她表态）。 */
const groups = new Map();
for (const line of chat.lines ?? []) {
  if (typeof line.at !== 'number' || typeof line.text !== 'string') continue;
  const key = keyOf(line.at);
  const bucket = groups.get(key) ?? { at: line.at, said: [] };
  if (line.who === 'user') bucket.said.push(line.text.trim());
  if (line.at < bucket.at) bucket.at = line.at;
  groups.set(key, bucket);
}

const missing = [...groups.entries()].filter(([key, bucket]) => !covered.has(key) && bucket.said.length > 0);

console.log('== 回填计划 ==');
console.log(`  聊天记录 ${String((chat.lines ?? []).length)} 行／时段 ${String(groups.size)} 个；已有摘要覆盖 ${String(covered.size)} 个`);
console.log(`  需要回填 ${String(missing.length)} 个时段：`);
for (const [key, bucket] of missing) {
  const summary = summaryOf(bucket);
  console.log(`   - ${key}（${String(bucket.said.length)} 句）→ 「${summary}」`);
}
if (missing.length === 0) { console.log('（没有缺的时段，什么也不用做）'); process.exit(0); }
if (!APPLY) { console.log('\n（dry-run：一个字节都没动。要写就加 --apply）'); process.exit(0); }

// 找一个形状可复制的模板条目（现有条目有 ddl/ties 等字段，照抄最稳）
const template = (store.pegs ?? []).flatMap((peg) => (peg.entries ?? []).map((entry) => ({ peg: peg.peg, entry })))[0];
if (template === undefined) { console.log('FAIL store 里没有可复制的条目模板（空的？）⇒ 不动手'); process.exit(1); }

const now = Date.now();
const longLived = 30 * 24 * 3600 * 1000;   // 只能用已知四档：one-hour｜one-daypart｜five-days｜thirty-days
for (const [key, bucket] of missing) {
  const summary = summaryOf(bucket);
  const entry = {
    ...template.entry,
    segmentId: key,
    summary,
    sentences: [],
    at: bucket.at * 1000,
    ties: 0,
    ddl: {
      ...(template.entry.ddl ?? {}),
      expiresAt: now + longLived,
      ttlMs: longLived,
      tierId: 'thirty-days',
      tierLabel: '三十天',
      why: '所有者 2026-11-30：整理把历史摘要冲空 ⇒ 从聊天记录回填；内容只取本时段原句，不编事实。',
    },
  };
  const peg = (store.pegs ?? []).find((node) => node.peg === template.peg);
  if (peg === undefined) { console.log('FAIL 找不到模板桩'); process.exit(1); }
  peg.entries.push(entry);
}

copyFileSync(STORE, BACKUP);
writeFileSync(STORE, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
console.log(`\n[BACKFILL OK] 回填 ${String(missing.length)} 个时段；备份 ${BACKUP}`);


