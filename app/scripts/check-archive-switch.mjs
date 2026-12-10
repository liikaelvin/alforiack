#!/usr/bin/env node
/**
 * app/scripts/check-archive-switch.mjs —— **换档案不重启**的自动判据（`t-mx1p6yga-7rcpbx` D 方案）
 *
 * 为什么要有它：换档案现在是"换 `app/runtime` 的目录联接"，一旦这条链坏掉（链接没换、
 * 指纹对不上、联接指回了旧档案），症状是**她的记忆串台**——最难当场发现的一类错误。
 * 本件在临时夹具里把整条链跑一遍，不碰真产品的运行态。
 *
 * ## 判据
 * - P1 迁移：`app/runtime` 变联接、经联接读回的 `chat-log.json`／`snapshot.json` 指纹与备份一致；
 * - P2 切换：换到另一个档案后，经**同一个路径**读到的是另一份聊天记录；原档案那份没被动过；
 * - P3 幂等：再切一次 `switched:false`；再迁移一次 `migrated:false`（不重复折腾）；
 * - P4 不搬文件：切换前后原档案 `chat-log.json` 的 mtime 一字不变（真的没搬、没重写）；
 * - P5 门铃落点跟随：往新档案的 `handoff/` 写文件，经 `app/runtime/handoff/` 同一路径能读到；
 * - P6 索引：`setCurrentArchive` 只改 `current`；档案不存在时**抛**（不写坏 index）。
 *
 * ```
 * <node> app/scripts/check-archive-switch.mjs          # 末行 ARCHIVE SWITCH PASS / FAIL
 * <node> app/scripts/check-archive-switch.mjs --keep   # 保留夹具（排查用）
 * ```
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { migrateToArchiveRoots, readLayout, setCurrentArchive, switchRuntimeLink } from '../../product/desktop/archive-switch.mjs';

const ROOT = process.cwd();
const KEEP = process.argv.includes('--keep');
const FIXTURE = path.join(ROOT, '_tmp', 'g8', 'archive-switch');

let bad = 0;
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  if (!ok) bad += 1;
};
const sha256Of = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const readText = (file) => readFileSync(file, 'utf8');

/* ── 夹具：一个"迁移前"的产品目录（app/runtime 真目录 + archives/index.json + 另一个档案） ── */
function buildFixture() {
  rmSync(FIXTURE, { recursive: true, force: true });
  mkdirSync(path.join(FIXTURE, 'app', 'runtime', 'cache'), { recursive: true });
  mkdirSync(path.join(FIXTURE, 'app', 'runtime', 'handoff'), { recursive: true });
  mkdirSync(path.join(FIXTURE, 'app', 'runtime', 'ui-profile'), { recursive: true });
  writeFileSync(path.join(FIXTURE, 'app', 'runtime', 'ui-profile', 'junk.bin'), 'x');
  mkdirSync(path.join(FIXTURE, 'archives', 'a-2', 'app', 'runtime', 'handoff'), { recursive: true });
  writeFileSync(path.join(FIXTURE, 'app', 'runtime', 'chat-log.json'), JSON.stringify({ schema: 'chat-log/v1', lines: [{ at: 1, who: 'her', text: 'A 档案的话' }] }));
  writeFileSync(path.join(FIXTURE, 'app', 'runtime', 'snapshot.json'), JSON.stringify({ schema: 'snapshot/v2', name: 'A' }));
  writeFileSync(path.join(FIXTURE, 'app', 'runtime', 'cache', 'x.json'), '{"k":1}');
  writeFileSync(path.join(FIXTURE, 'archives', 'a-2', 'app', 'runtime', 'chat-log.json'), JSON.stringify({ schema: 'chat-log/v1', lines: [{ at: 2, who: 'her', text: 'B 档案的话' }] }));
  const indexFile = path.join(FIXTURE, 'archives', 'index.json');
  writeFileSync(indexFile, JSON.stringify({ schema: 'xinyun-archives/v1', current: 'a-1', list: [{ id: 'a-1', name: '她' }, { id: 'a-2', name: '她 2' }] }, null, 2));
  return { indexFile, link: path.join(FIXTURE, 'app', 'runtime') };
}

const { indexFile, link } = buildFixture();
const chatOf = () => JSON.parse(readText(path.join(link, 'chat-log.json'))).lines[0].text;

console.log('\nP1 迁移（备份 → 搬到档案根 → 换联接 → 指纹对账）');
const digestBefore = { chat: sha256Of(path.join(link, 'chat-log.json')), snap: sha256Of(path.join(link, 'snapshot.json')) };
const migration = migrateToArchiveRoots(FIXTURE);
check('迁移真的做了', migration.migrated === true, JSON.stringify(migration).slice(0, 160));
check('布局标记写上了（Node 认不出 junction，只能靠它）', readLayout(FIXTURE)?.mode === 'junction' && readLayout(FIXTURE)?.current === 'a-1');
check('经联接读回的 chat-log 指纹一字不差', sha256Of(path.join(link, 'chat-log.json')) === digestBefore.chat);
check('经联接读回的 snapshot 指纹一字不差', sha256Of(path.join(link, 'snapshot.json')) === digestBefore.snap);
// 〔2026-11-29 修〕`ui-profile` 也随档案走（它在 runtime 里、被 Electron 占着；rename 同盘瞬时、不复制不删），
// 早先版本试图把它挪去 state/ 会撞 EPERM。这里断的是“它跟着档案到了新根、没丢”。
check('浏览器档案跟着档案走了（文件没丢）', existsSync(path.join(FIXTURE, 'archives', 'a-1', 'app', 'runtime', 'ui-profile', 'junk.bin')));

console.log('\nP2 切换（换联接 ⇒ 同一路径读到另一档案）');
const mtimeBefore = statSync(path.join(FIXTURE, 'archives', 'a-1', 'app', 'runtime', 'chat-log.json')).mtimeMs;
const switched = switchRuntimeLink(FIXTURE, 'a-2');
check('切换真的做了', switched.switched === true, JSON.stringify(switched).slice(0, 160));
check('经同一路径读到 B 档案的话', chatOf() === 'B 档案的话', chatOf());
check('A 档案那句还在自己目录里', readText(path.join(FIXTURE, 'archives', 'a-1', 'app', 'runtime', 'chat-log.json')).includes('A 档案的话'));

console.log('\nP3 幂等');
check('再切同一档案 ⇒ switched:false', switchRuntimeLink(FIXTURE, 'a-2').switched === false);
check('再迁移一次 ⇒ migrated:false（一个字节不动）', migrateToArchiveRoots(FIXTURE).migrated === false);

console.log('\nP4 不搬文件（mtime 证据）');
check('A 档案 chat-log 的 mtime 一字不变', statSync(path.join(FIXTURE, 'archives', 'a-1', 'app', 'runtime', 'chat-log.json')).mtimeMs === mtimeBefore);

console.log('\nP5 门铃落点跟随当前档案');
writeFileSync(path.join(FIXTURE, 'archives', 'a-2', 'app', 'runtime', 'handoff', 'in.txt'), 'from-teacher');
check('经 app/runtime/handoff 读到新档案的落点', existsSync(path.join(link, 'handoff', 'in.txt')));
check('该文件确实在新档案目录里', readdirSync(path.join(FIXTURE, 'archives', 'a-2', 'app', 'runtime', 'handoff')).includes('in.txt'));

console.log('\nP6 索引');
setCurrentArchive(indexFile, 'a-2');
check('index.current 改成 a-2', JSON.parse(readText(indexFile)).current === 'a-2');
let threw = false;
try { setCurrentArchive(indexFile, 'a-404'); } catch { threw = true; }
check('档案不存在 ⇒ 抛（不把 index 写坏）', threw && JSON.parse(readText(indexFile)).current === 'a-2');

if (!KEEP) rmSync(FIXTURE, { recursive: true, force: true });
console.log(`\nRESULT: ${bad === 0 ? 'ARCHIVE SWITCH PASS' : `ARCHIVE SWITCH FAIL(${String(bad)})`}`);
process.exitCode = bad === 0 ? 0 : 1;
