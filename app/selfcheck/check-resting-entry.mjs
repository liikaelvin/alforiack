/**
 * selfcheck/check-resting-entry.mjs —— `F` 单判据：源码里**旧静息入口已绝迹**、新入口在。
 * 判据（不依赖 CWD 之外的假设：路径相对本文件解析）：
 *  ① `app/src/**\/*.ts` 中 `emotionInitOf(`（旧名＋紧跟左括号）**零命中**（`emotionInitOfBits(` 天然不匹配，因其后是 `B`）；
 *  ② 同扫范围内 `emotionInitOfBits(` 至少 1 命中（否则「零命中」可能只是名字写错了 ⇒ 空过）；
 *  ③ 匹配器自证：对两条植入样本（旧名调用／新名调用）必须分别判「命中／不命中」，防正则写歪导致恒过。
 * 任一条不过 ⇒ 抛错（不静默）。只读源码，不写盘。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OLD = /emotionInitOf\(/;
const NEW = /emotionInitOfBits\(/;
const srcRoot = process.argv[2] ?? join(fileURLToPath(new URL('.', import.meta.url)), '..', 'src');

/** ③ 匹配器自证：正则不认识新名、认得出旧名。 */
const matcherOk = OLD.test('emotionInitOf(values, pending)') === true && OLD.test('emotionInitOfBits(bits)') === false
  && NEW.test('emotionInitOfBits(bits)') === true && NEW.test('emotionInitOf(values, pending)') === false;

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) files.push(full);
  }
};
walk(srcRoot);

const oldHits = [], newHits = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  text.split('\n').forEach((line, index) => {
    if (OLD.test(line)) oldHits.push(`${file.replace(srcRoot, 'app/src')}:${String(index + 1)}: ${line.trim()}`);
    if (NEW.test(line)) newHits.push(`${file.replace(srcRoot, 'app/src')}:${String(index + 1)}`);
  });
}

const bad = [
  ...(matcherOk ? [] : ['匹配器自证不过：正则对新名／旧名的判定与预期不符']),
  ...(oldHits.length === 0 ? [] : [`旧入口 emotionInitOf( 仍有 ${String(oldHits.length)} 命中：\n  ${oldHits.join('\n  ')}`]),
  ...(newHits.length > 0 ? [] : ['新入口 emotionInitOfBits( 零命中：零命中可能只是名字写错，不能据此判过']),
];
if (oldHits.length === 0 && newHits.length > 0) console.log(`PASS 旧入口 emotionInitOf( 0 命中（扫 ${String(files.length)} 个 .ts）；新入口 emotionInitOfBits( ${String(newHits.length)} 处：${newHits.join('、')}`);
if (bad.length > 0) {
  console.error(`FAIL check-resting-entry：\n${bad.join('\n')}`);
  process.exit(1);
}
