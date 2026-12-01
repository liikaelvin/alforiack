// 独立复核 A2·附 · 省略号/截断型引文的「更宽模式」复核（DF-014）
// 对 A2 未命中的行，按「…」拆片段，逐片段在给定行范围内找；再报是否含省略号标记。
import { readFileSync } from 'node:fs';
const ROOT = process.cwd();
const SRC = {};
for (const f of ['理论总纲', '世界系统', '刺激与接口', '定义层']) SRC[f] = readFileSync(`${ROOT}/${f}.md`, 'utf8').split(/\r?\n/);
const norm = (s) => s.replace(/[\s，。、；：？！「」『』“”‘’"'（）()【】\[\]{}<>《》〈〉…—–\-─|｜~～·．.,;:!?/\\+=*&$#@^`]/g, '');
const rows = [
  { id: 'INV-024', file: '定义层', rng: [677, 701], q: '`obs_`…只用于验证' },
  { id: 'INV-025', file: '定义层', rng: [734, 736], q: '0.5 是中点…0 = 不存在' },
  { id: 'INV-027', file: '刺激与接口', rng: [312, 319], q: '安全层…上帝行为阻止…' },
  { id: 'INV-029', file: '刺激与接口', rng: [312, 319], q: '三种结果：通过／由她回应／系统拒绝' },
  { id: 'INV-032', file: '世界系统', rng: [420, 420], q: '随机源＝每世界种子 ⊕ 段序号' },
  { id: 'INV-075', file: '世界系统', rng: [895, 902], q: '管理员…她已不在运行' },
  { id: 'INV-091', file: '理论总纲', rng: [1120, 1123], q: '时间单调｜tick…隔离性｜步' },
];
console.log('【A2附 省略号引文更宽模式复核】条数=' + rows.length);
for (const r of rows) {
  const [lo, hi] = r.rng;
  const frags = r.q.split(/…|\.\.\./).map((s) => norm(s)).filter((s) => s.length >= 2 || /^(tick|步|0)$/.test(s) === false);
  const fragsAll = r.q.split(/…|\.\.\./).map((s) => s.trim()).filter((s) => s.length > 0);
  console.log(`--- ${r.id} ${r.file} L${lo}-L${hi} 原文=「${r.q}」 片段数=${fragsAll.length}`);
  let allOk = true;
  for (const raw of fragsAll) {
    const n = norm(raw);
    let mode = 'MISS';
    for (const off of [1, 0]) {
      let a = lo + off - 1, z = hi + off;
      if (a < 0) a = 0; if (z > SRC[r.file].length) z = SRC[r.file].length;
      if (norm(SRC[r.file].slice(a, z).join('\n')).includes(n)) { mode = `HIT(off+${off})`; break; }
    }
    if (mode === 'MISS') allOk = false;
    console.log(`    片段「${raw}」 normLen=${n.length} → ${mode}`);
  }
  if (!allOk) {
    // 更宽：全文件搜 + 打印命中物理行号
    for (const raw of fragsAll) {
      const n = norm(raw);
      const hits = [];
      for (let i = 0; i < SRC[r.file].length; i++) if (norm(SRC[r.file][i]).includes(n)) hits.push(i + 1);
      console.log(`    [宽模式·全文件] 「${raw}」 物理行 ${hits.slice(0, 8).join(',')}（共 ${hits.length}）`);
    }
  }
  console.log(`    => ${allOk ? '片段全部落地（引文为省略号截断型）' : '存在未落地片段'}`);
}
