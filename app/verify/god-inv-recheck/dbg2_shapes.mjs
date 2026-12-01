import { readFileSync } from 'node:fs';
const lines = readFileSync('app/reports/god-block-invariants.md', 'utf8').split(/\r?\n/);
const cells = [];
for (let i = 0; i < lines.length; i++) {
  const m = /^\|\s*(INV-\d{3})\s*\|/.exec(lines[i]);
  if (!m) continue;
  const parts = lines[i].split('|');
  cells.push({ id: m[1], n: i + 1, cite: (parts[3] || '').trim() });
}
console.log('rows=' + cells.length);
const pats = new Map();
for (const c of cells) {
  const p = c.cite.replace(/\d+/g, '#');
  pats.set(p, (pats.get(p) || 0) + 1);
}
console.log('distinct shapes=' + pats.size);
for (const [p, n] of [...pats.entries()].sort((a, b) => b[1] - a[1])) console.log(n + '  ' + p);
