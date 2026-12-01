#!/usr/bin/env node
/**
 * verify-main2.mjs —— 合成件自检（判据脚本，负控制可报错）
 * J1 各卷正文在 MAIN.md 中按 A<B<C<D 的偏移整段逐字出现
 * J2 拼接序单调（偏移递增）
 * J3 MAIN.md 首行标题存在、卷界标记 4 个且有序
 * J4 负控：篡改一字后的正文必须检不出（脚本能真报错）
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(decodeURI(new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')));
const main = fs.readFileSync(path.join(ROOT, 'theory/MAIN.md'), 'utf8');
const vol = (v) => fs.readFileSync(path.join(ROOT, `theory/MAIN-${v}.md`), 'utf8').replace(/\s+$/, '');

const fails = [];
const offs = [];
for (const v of ['A', 'B', 'C', 'D']) {
  const body = vol(v);
  const at = main.indexOf(body);
  if (at < 0) fails.push(`J1 ${v} 卷正文未逐字出现`);
  else offs.push(at);
  if (!main.includes(`<!-- 卷 ${v} 起 -->`)) fails.push(`J3 缺卷界标记 ${v}`);
}
if (offs.length !== 4 || !offs.every((o, i) => i === 0 || o > offs[i - 1])) fails.push(`J2 顺序不单调 ${offs.join(',')}`);
if (!main.startsWith('# 理论主文档 MAIN')) fails.push('J3 首行标题缺失');

// 负控：改一字（把 A 卷正文中一个「的」换掉）后必须找不到
const mutated = vol('A').replace('的', '地');
if (main.includes(mutated)) fails.push('J4 负控失败：篡改后仍被检出');

console.log(JSON.stringify({ offsets: offs, lines: main.split('\n').length - 1, bytes: Buffer.byteLength(main), fails }, null, 2));
if (fails.length) { console.error('FAIL:\n' + fails.join('\n')); process.exit(1); }
console.log('PASS');
