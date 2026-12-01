// 独立复核 · A2 口径核对：同一引文单元在「ctx(+1) / 物理(+0)」两种口径下的落地计数（单一口径，避免混报）
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const PUNCT = /[\s，。、；：？！「」『』“”‘’"'（）()【】\[\]{}<>《》〈〉…—–\-─|｜~～·．.,;:!?/\\+=*&%$#@^`]/g;
const norm = (s) => s.replace(PUNCT, '');
const FILES = ['理论总纲', '世界系统', '刺激与接口', '定义层'];
const SRC = {};
for (const f of FILES) SRC[f] = readFileSync(`${ROOT}/${f}.md`, 'utf8').split(/\r?\n/);
const RANGE = /(?<![0-9.])(?:L)?(\d{1,5})(?:\s*[-–]\s*(?:L)?(\d{1,5}))?/g;
const T = readFileSync(ROOT + '/app/reports/god-block-invariants.md', 'utf8').split(/\r?\n/);
let units = 0; const miss = { 1: [], 0: [] };
for (const line of T) {
  const m = /^\|\s*(INV-\d{3})\s*\|/.exec(line); if (!m) continue;
  const cite = line.split('|')[3].trim();
  const marks = [...cite.matchAll(new RegExp(`(${FILES.join('|')})(?:\\.md)?`, 'g'))];
  for (let k = 0; k < marks.length; k++) {
    const file = marks[k][1];
    const body = cite.slice(marks[k].index + marks[k][0].length, k + 1 < marks.length ? marks[k + 1].index : cite.length);
    const rs = [...body.replace(/「[^」]*」/g, '').matchAll(RANGE)].map((x) => ({ lo: +x[1], hi: x[2] ? +x[2] : +x[1] })).filter((x) => x.lo > 0);
    for (const q of [...body.matchAll(/「([^」]*)」/g)].map((x) => x[1])) {
      units++;
      const nq = norm(q), frags = q.split(/…/).map(norm).filter((s) => s.length > 0);
      for (const off of [1, 0]) {
        const ok = rs.some((r) => { let a = r.lo + off - 1, z = r.hi + off; if (a < 0) a = 0; if (z > SRC[file].length) z = SRC[file].length; const w = norm(SRC[file].slice(a, z).join('\n')); return w.includes(nq) || (frags.length > 1 && frags.every((fr) => w.includes(fr))); });
        if (!ok) miss[off].push(`${m[1]} ${file} L${rs.map((r) => r.lo + (r.hi !== r.lo ? '-' + r.hi : '')).join(',')} 「${q}」`);
      }
    }
  }
}
console.log(`【A2 口径核对】引文单元=${units}`);
console.log(`  ctx-probe(+1) 口径：落地=${units - miss[1].length} 未落地=${miss[1].length}（${((units - miss[1].length) / units * 100).toFixed(1)}% 落地）`);
console.log(`  源件物理(+0) 口径：落地=${units - miss[0].length} 未落地=${miss[0].length}（${((units - miss[0].length) / units * 100).toFixed(1)}% 落地）`);
console.log(`  两口径皆未落地=${[...new Set([...miss[0], ...miss[1]])].filter((x) => miss[0].includes(x) && miss[1].includes(x)).length}`);
console.log('  物理口径未落地明细：'); for (const x of miss[0]) console.log('   ' + x);
console.log('  ctx 口径未落地（前 8 条示例）：'); for (const x of miss[1].slice(0, 8)) console.log('   ' + x);
