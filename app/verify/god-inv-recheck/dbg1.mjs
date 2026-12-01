import { readFileSync } from 'node:fs';
const T = 'app/reports/god-block-invariants.md';
const lines = readFileSync(T, 'utf8').split(/\r?\n/);
const row = lines[9]; // 第10行 = INV-001
console.log('ROW=' + JSON.stringify(row));
console.log('codes=' + [...row.slice(0, 20)].map((c) => c.codePointAt(0).toString(16)).join(','));
const re1 = /([\u4e00-\u9fa5]+\.md)\s*L(\d+)/g;
console.log('re1 matches=' + JSON.stringify([...row.matchAll(re1)].map((m) => [m[1], m[2]])));
const re2 = /「([^」]*)」/g;
console.log('re2 matches=' + JSON.stringify([...row.matchAll(re2)].map((m) => m[1])));
const re3 = /([\u4e00-\u9fa5]+\.md)\s*L(\d+)(?:\s*[-–]\s*L?(\d+))?「([^」]*)」/g;
console.log('re3 matches=' + JSON.stringify([...row.matchAll(re3)]));
console.log('re3.test=' + re3.test(row));
