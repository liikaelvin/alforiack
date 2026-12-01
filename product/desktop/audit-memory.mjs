#!/usr/bin/env node
/**
 * audit-memory.mjs —— **记忆库体检**（只读，不写一个字节）
 *
 * 目的：不只看“回填的那几条”，把与记忆有关的每一层都过一遍，指出**不一致与缺口**。
 *
 * 体检项：
 *  A. 文件层：该有的在不在、多大、多久没动
 *  B. 对话层：chat-log 行数/时间跨度/按天分布；有没有乱码行、空行、重复
 *  C. 事件层：memory.json 的 entries／atoms —— 结构、id 唯一、时间戳、seed 与情景之分
 *  D. 回合层：turns/*.json 数量、最新轮号、与 chat-log 的对齐（缺轮/多轮）
 *  E. 摘要层：topic-store 的摘要按“天#时段”覆盖 vs 聊天里的时段（缺口报表）、DDL 过期
 *  F. 初见层：memory-library.json（初始化那份）条数、与运行时 memory.json 的关系
 *  G. 断面层：snapshot.character.memory.count 与实际条数是否对得上
 *  H. 检索层：检索循环是否开着（`hasRecall` 的来源）、126 条记忆有没有进提示词
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { dayKeyOf, daypartOf } from '../../app/dist/core/subconscious/daypart.js';

const PRODUCT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/u, '')), '..');
const R = (...parts) => path.join(PRODUCT, 'app', 'runtime', ...parts);
const out = [];
const say = (line) => { out.push(line); console.log(line); };
const ok = (name, detail = '') => say(`  OK   ${name}${detail === '' ? '' : `｜${detail}`}`);
const red = (name, detail = '') => say(`  RED  ${name}${detail === '' ? '' : `｜${detail}`}`);
const info = (name, detail = '') => say(`  ·    ${name}${detail === '' ? '' : `｜${detail}`}`);
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const stamp = (file) => { try { return statSync(file).mtime.toISOString().replace('T', ' ').slice(0, 19); } catch { return '—'; } };
const jsonOf = (file) => { try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')); } catch { return null; } };
const keyOf = (seconds) => `${dayKeyOf(seconds)}#${daypartOf(seconds)}`;

say('== 记忆库体检 ==');
say(`  运行时目录 ${R()}`);

// ── A 文件层 ────────────────────────────────────────────────────────────────
say('\nA. 文件层');
const FILES = ['memory.json', 'memory-library.json', 'chat-log.json', 'topic-store.json', 'snapshot.json', 'cognition.json', 'expectations.json', 'topic-store.before-backfill.json'];
for (const name of FILES) {
  const file = R(name);
  if (!existsSync(file)) { info(name, '不在（有的产品阶段本来就没有）'); continue; }
  const size = statSync(file).size;
  info(name, `${mb(size)}｜改于 ${stamp(file)}`);
}
for (const dir of ['turns', 'diary']) {
  const at = R(dir);
  if (!existsSync(at)) { red(`${dir}/`, '目录不在'); continue; }
  const files = readdirSync(at).filter((one) => one.endsWith('.json'));
  info(`${dir}/`, `${String(files.length)} 个文件`);
}

// ── B 对话层 ────────────────────────────────────────────────────────────────
say('\nB. 对话层（chat-log）');
const chat = jsonOf(R('chat-log.json'));
if (chat === null || !Array.isArray(chat.lines)) { red('chat-log 读不出', '结构坏了？'); }
else {
  const lines = chat.lines;
  const withAt = lines.filter((line) => typeof line.at === 'number');
  const first = withAt[0]?.at ?? 0;
  const last = withAt[withAt.length - 1]?.at ?? 0;
  ok('行数', String(lines.length));
  info('时间跨度', `${new Date(first * 1000).toISOString().slice(0, 16).replace('T', ' ')} → ${new Date(last * 1000).toISOString().slice(0, 16).replace('T', ' ')}`);
  const badChars = lines.filter((line) => typeof line.text === 'string' && line.text.includes('\uFFFD'));
  badChars.length === 0 ? ok('没有乱码行') : red('存在乱码行', `${String(badChars.length)} 行（会是旧测试数据）`);
  const empty = lines.filter((line) => typeof line.text === 'string' && line.text.trim() === '');
  empty.length === 0 ? ok('没有空行') : red('存在空行', String(empty.length));
  const dupRuns = lines.filter((line, i) => i > 0 && line.who === lines[i - 1].who && line.text === lines[i - 1].text && line.at === lines[i - 1].at);
  dupRuns.length === 0 ? ok('没有整行重复') : red('有整行重复', `${String(dupRuns.length)} 行`);
  const byWho = lines.reduce((acc, line) => { acc[line.who] = (acc[line.who] ?? 0) + 1; return acc; }, {});
  info('按角色', JSON.stringify(byWho));
}

// ── C 事件层 ────────────────────────────────────────────────────────────────
say('\nC. 事件层（memory.json）');
const memory = jsonOf(R('memory.json'));
const memEntries = Array.isArray(memory?.entries) ? memory.entries : [];
const atoms = Array.isArray(memory?.atoms) ? memory.atoms : [];
ok('entries', String(memEntries.length));
ok('atoms', String(atoms.length));
const ids = memEntries.map((one) => one?.id).filter((one) => typeof one === 'string');
new Set(ids).size === ids.length ? ok('entries 的 id 唯一') : red('entries 有重复 id', `${String(ids.length - new Set(ids).size)} 条`);
const noText = memEntries.filter((one) => typeof one?.text !== 'string' || one.text.trim() === '');
noText.length === 0 ? ok('每条都有 text') : red('有 entry 缺 text', String(noText.length));
const seeds = memEntries.filter((one) => typeof one?.id === 'string' && one.id.startsWith('mem-seed'));
info('来源分布', `seed=${String(seeds.length)}｜expectation=${String(memEntries.filter((one) => typeof one?.id === 'string' && one.id.startsWith('exp-')).length)}｜其它=${String(memEntries.length - seeds.length)}`);
// 情景记忆（带 when/what 的原子）
const whenOk = atoms.filter((one) => typeof one?.when === 'number' && one.when > 1600000000);
whenOk.length === atoms.length ? ok('atoms 时间戳都在合理区间') : red('atoms 时间戳异常', `${String(atoms.length - whenOk.length)} 条`);
if (atoms.length > 0) {
  const noise = atoms.filter((one) => typeof one?.what === 'string' && one.what.includes('\uFFFD'));
  noise.length === 0 ? ok('atoms 没有乱码') : red('atoms 含乱码', String(noise.length));
}

// ── D 回合层 ────────────────────────────────────────────────────────────────
say('\nD. 回合层（turns/）');
const turnsDir = R('turns');
if (existsSync(turnsDir)) {
  const files = readdirSync(turnsDir).filter((one) => /^\d+\.json$/u.test(one));
  const nums = files.map((one) => Number(one.replace('.json', ''))).sort((a, b) => a - b);
  ok('回合文件', `${String(files.length)} 个｜${String(nums[0] ?? '—')} → ${String(nums.at(-1) ?? '—')}`);
  const missing = [];
  for (let n = (nums[0] ?? 0) + 1; n < (nums.at(-1) ?? 0); n += 1) if (!nums.includes(n)) missing.push(n);
  missing.length === 0 ? ok('轮号连续') : red('轮号有缺口', `${String(missing.length)} 个（前 5：${missing.slice(0, 5).join(',')}）`);
  const lastTurn = nums.at(-1);
  const lastFile = R('turns', `${String(lastTurn)}.json`);
  info('最新一轮', `#${String(lastTurn)}｜改于 ${stamp(lastFile)}`);
}

// ── E 摘要层 ────────────────────────────────────────────────────────────────
say('\nE. 摘要层（topic-store）');
const store = jsonOf(R('topic-store.json'));
if (store === null) red('topic-store 读不出');
else {
  const pegEntries = (store.pegs ?? []).flatMap((peg) => peg.entries ?? []);
  const unpegged = store.unpegged?.items ?? [];
  const generic = store.tooGenericPool?.items ?? [];
  const all = [...pegEntries, ...unpegged, ...generic];
  ok('摘要条目', `桩=${String(pegEntries.length)}｜未成条=${String(unpegged.length)}｜太泛=${String(generic.length)}`);
  const coveredKeys = new Set(all.map((one) => one.segmentId).filter((one) => typeof one === 'string'));
  // 聊天里的时段
  const chatKeys = new Map();
  for (const line of chat?.lines ?? []) if (typeof line.at === 'number') chatKeys.set(keyOf(line.at), (chatKeys.get(keyOf(line.at)) ?? 0) + 1);
  const missingKeys = [...chatKeys.keys()].filter((key) => !coveredKeys.has(key));
  info('聊天时段数', String(chatKeys.size));
  missingKeys.length === 0 ? ok('每个时段都有摘要') : red('缺摘要的时段', `${String(missingKeys.length)} 个（${missingKeys.slice(0, 6).join('、')}）`);
  const now = Date.now();
  const expired = all.filter((one) => typeof one?.ddl?.expiresAt === 'number' && one.ddl.expiresAt <= now);
  expired.length === 0 ? ok('没有已过期条目') : red('有已过期但还留在库里的条目', String(expired.length));
  const badTier = all.filter((one) => one?.ddl?.tierId !== undefined && !['one-hour', 'one-daypart', 'five-days', 'thirty-days'].includes(one.ddl.tierId));
  badTier.length === 0 ? ok('ddl 档位都合法') : red('ddl 档位非法', String(badTier.length));
  const badSummary = all.filter((one) => typeof one.summary !== 'string' || one.summary.trim() === '');
  badSummary.length === 0 ? ok('每条都有摘要正文') : red('摘要为空', String(badSummary.length));
}

// ── F 初见层 ────────────────────────────────────────────────────────────────
say('\nF. 初见层（memory-library.json）');
const library = jsonOf(R('memory-library.json'));
if (library === null) info('memory-library.json', '不在');
else {
  const list = Array.isArray(library.entries) ? library.entries : (Array.isArray(library.items) ? library.items : []);
  info('条目', `${String(list.length)} 条｜改于 ${stamp(R('memory-library.json'))}`);
}

// ── G 断面层 ────────────────────────────────────────────────────────────────
say('\nG. 断面层（snapshot）');
const snapshot = jsonOf(R('snapshot.json'));
if (snapshot === null) red('snapshot 读不出');
else {
  const count = snapshot?.character?.memory?.count;
  info('snapshot.character.memory.count', String(count));
  if (typeof count === 'number') {
    count === memEntries.length ? ok('与 memory.json 条数一致') : red('与 memory.json 条数不一致', `断面 ${String(count)} vs 实际 ${String(memEntries.length)}`);
  }
  info('断面轮号', String(snapshot?.turn ?? '—'));
}

// ── H 检索层 ────────────────────────────────────────────────────────────────
say('\nH. 检索层（她能不能“想起”）');
const mainLog = path.join(PRODUCT, 'state', 'logs', 'main.log');
if (existsSync(mainLog)) {
  const tail = readFileSync(mainLog, 'utf8').split(/\r?\n/).filter((line) => line.includes('[prompt-dump]')).slice(-3);
  for (const line of tail) info('prompt-dump（最近三次）', line.trim());
  const hasRecall = tail.some((line) => line.includes('hasRecall=true'));
  hasRecall ? ok('检索开着（记忆会进提示词）') : red('检索关着', 'hasRecall=false ⇒ 126 条事件记忆没进她的眼睛（卡里已挂账）');
}

console.log(`\nRESULT: 体检完成（${String(out.filter((line) => line.startsWith('  RED')).length)} 处红）`);
