// verifier 独立量具（只读）：量函数行长，口径与 check-code-health.mjs 的 MAX_FUNCTION_LINES 对齐（花括号配平）
import { readFileSync } from 'node:fs';
const targets = [
  ['app/src/adapters/ui-api.ts', 'buildUiRoutes'],
  ['app/src/adapters/ui-api.ts', 'buildWriteRoutes'],
  ['app/src/adapters/ui-api-mobile.ts', 'mobilePageHtml'],
];
for (const [file, name] of targets) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const start = lines.findIndex((l) => new RegExp('function\\s+' + name + '\\b').test(l));
  if (start < 0) { console.log(`${file}:${name} NOT FOUND`); continue; }
  let depth = 0, end = -1;
  for (let i = start; i < lines.length; i++) {
    for (const c of lines[i]) { if (c === '{') depth++; else if (c === '}') depth--; }
    if (depth === 0 && i > start) { end = i; break; }
  }
  console.log(`${file}:${name} start=${start + 1} end=${end + 1} lines=${end - start + 1}`);
  console.log(`  filelines=${lines.length - (lines[lines.length - 1] === '' ? 1 : 0)}`);
}
