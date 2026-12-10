#!/usr/bin/env node
/**
 * app/scripts/check-memory-log-block.mjs —— **提示词读法换代自检（memory-v2·R1）**
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 有块（`types`）⇒ 块头行 `11月25日·晚上 ｜ memory.tidy · worker.dispatch`；
 * - T2 `types` 是空数组（一轮没调工具）⇒ 印「（无工具）」（§二 表里那行字面）；
 * - T3 旧数据（无 `types`、只有摘要）⇒ 印「其它」（§八-3 逐字），**且整块里不出现「摘要：」字样**
 *      （验收 §七-1「提示词里……不再出现摘要句」）；
 * - T4 无 `types` 且摘要为空 ⇒ 断裂行「想不起来了。」（忘记必须明说）；
 * - T5 **窗口＝最近 7 天滚动**（§10.9）：8 天前那条 ⇒ `outside≥1`、`folded:true`、窗口下界日键算对；
 * - T6 全在 7 天内 ⇒ `folded:false`、`outside:0`；
 * - T7 **提示词骨架不变**（§10.9 末句）：首行仍是 `对话开始于[…]`，当前时段正文仍在最后一段；
 * - T8 负控制（证明本件能红）：① 把摘要渲染回来 ⇒ 出现「摘要：」，与真实现结论相反；
 *      ② 按**条数**折（旧 `foldToWindow`）在「3 条但跨 10 天」的样例上判 `folded:false`，
 *      与按时间窗的结论（`folded:true`）相反；③ 窗口下界若按 UTC 算，东时区清晨会差一天。
 *
 * 用法：`node app/scripts/check-memory-log-block.mjs`（cwd 任意；证据落 `_tmp/memory-log/`）
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;
const OUT = path.join(ROOT, '_tmp', 'memory-log');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const log = await import(dist('core/prompt/log-block.js'));

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};

const day = (offsetFromNow) => {
  const at = new Date();
  at.setHours(20, 0, 0, 0);
  at.setDate(at.getDate() - offsetFromNow);
  const two = (n) => (n < 10 ? `0${String(n)}` : String(n));
  return `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
};
const nowSeconds = Math.floor(Date.now() / 1000);
const daypart = (offset, extra) => {
  const key = `${day(offset)}#晚上`;
  const labels = log.daypartLabelOfKey(key);
  return { key, label: labels.label, dayLabel: labels.dayLabel, ...extra };
};

// ── T1 块头行（有工具标识）──────────────────────────────────────────────────
{
  const item = daypart(1, { types: ['memory.tidy', 'worker.dispatch'], summary: '我把会开到很晚才回去' });
  const line = log.blockLineOf(item);
  check('T1 有块 ⇒ `时段 ｜ 工具标识 · 工具标识`', line.includes('｜ memory.tidy · worker.dispatch') && !line.includes('摘要'), line);
  check('T1 块头行里不出现摘要原文', !line.includes('会开到很晚'), line);
}

// ── T2 空 types ────────────────────────────────────────────────────────────
{
  const line = log.blockLineOf(daypart(2, { types: [], summary: null }));
  check('T2 空 types ⇒ 「（无工具）」', line.endsWith('｜ （无工具）'), line);
}

// ── T3 旧数据 ⇒ 其它；整块无摘要句 ─────────────────────────────────────────
{
  const items = [
    daypart(1, { summary: '他说以后不许我用句号，我应了' }),
    daypart(2, { summary: '她等了我一整晚' }),
  ];
  check('T3 旧数据（无 types）⇒ 印「其它」', log.blockLineOf(items[0]).endsWith('｜ 其它'), log.blockLineOf(items[0]));
  const prompt = log.buildPromptLog({
    startedAtText: '2026-11-25 14:03:11',
    dayparts: items,
    currentLabel: `${log.daypartLabelOfKey(`${day('0')}#清晨`).label}`,
    currentLines: ['你：早', '蓝安安：嗯'],
    folded: false,
  });
  check('T3 整块提示词里不出现「摘要」字样（验收 §七-1）', !prompt.includes('摘要'), prompt);
  check('T3 整块提示词里不出现旧摘要原文', !prompt.includes('不许我用句号'), prompt);
  fs.writeFileSync(path.join(OUT, 'prompt-old-data.md'), prompt, 'utf8');
}

// ── T4 断裂行 ──────────────────────────────────────────────────────────────
{
  const item = daypart(3, { summary: null });
  const prompt = log.buildPromptLog({
    startedAtText: '2026-11-25 14:03:11',
    dayparts: [item],
    currentLabel: '',
    currentLines: [],
    folded: false,
  });
  check('T4 断裂行＝「想不起来了。」', prompt.includes('想不起来了。'), prompt);
}

// ── T5 7 天窗口（窗外有）──────────────────────────────────────────────────
{
  const items = [daypart(10, { types: [], summary: null }), daypart(1, { types: ['memory'], summary: null })];
  const filled = log.fillGaps(items, `${day('0')}#清晨`);
  const window = log.foldToWindowDays(filled, nowSeconds);
  check('T5 `foldToWindowDays` 只是**分窗读数**：窗外那条仍留在 dayparts 里（不裁）',
    window.folded === true && window.outside >= 1 && window.dayparts.some((item) => item.key.startsWith(day(10))), window);
  check('T5 窗口下界＝今天−6（最近 7 个日历日）', window.windowStartDayKey === day(6), { got: window.windowStartDayKey, want: day(6) });
}

// ── T5b 整块口径（`/turn` 真用的那一支）：先切窗、后补断裂行 ──────────────
{
  const items = [daypart(10, { types: [], summary: null }), daypart(1, { types: ['memory'], summary: null })];
  const whole = log.windowedLogOf(items, `${day('0')}#清晨`, nowSeconds);
  check('T5b `windowedLogOf`：窗外那条**不逐条摆**（外面只剩一条「更早」占位）',
    whole.outside >= 1 && whole.folded === true && !whole.dayparts.some((item) => item.key.startsWith(day(10))), whole);
  check('T5b 窗内那条照摆', whole.dayparts.some((item) => item.key.startsWith(day(1))), whole.dayparts.map((item) => item.key));
}

// ── T9 回归：断裂行不许爆炸（真库量到过 132 行 / 273 处）──────────────────
{
  // 60 天前一条 ＋ 今天一条：窗内只有今天，窗外一律折叠
  const items = [daypart(60, { types: [], summary: null }), daypart(0, { types: ['diary'], summary: null })];
  const oldWay = log.foldToWindowDays(log.fillGaps(items, `${day('0')}#清晨`), nowSeconds);
  const newWay = log.windowedLogOf(items, `${day('0')}#清晨`, nowSeconds);
  const gapCount = (window) => window.dayparts.filter((item) => item.summary === null && item.types === undefined).length;
  check('T9 旧顺序（先补断行再切窗）会补出 ~60 行断裂行（这是要避免的）', gapCount(oldWay) >= 30, gapCount(oldWay));
  check('T9 新顺序（先切窗后补断行）窗内断裂行 ≤ 7 行', gapCount(newWay) <= 7, gapCount(newWay));
  check('T9 新顺序：窗外仍有明确表达（folded＋outside），不是静默丢掉', newWay.folded === true && newWay.outside >= 1, { folded: newWay.folded, outside: newWay.outside });
}

// ── T6 窗内 ⇒ 不折 ────────────────────────────────────────────────────────
{
  const items = [daypart(6, { types: ['cognition'], summary: null }), daypart(0, { types: ['diary'], summary: null })];
  const window = log.foldToWindowDays(items, nowSeconds);
  check('T6 全在 7 天内 ⇒ folded:false 且 outside:0', window.folded === false && window.outside === 0, window);
}

// ── T7 骨架不变 ────────────────────────────────────────────────────────────
{
  const prompt = log.buildPromptLog({
    startedAtText: '2026-11-25 14:03:11',
    dayparts: [daypart(1, { types: ['memory'], summary: null })],
    currentLabel: '11月29日·睡前',
    currentLines: ['你：我回来了', '蓝安安：嗯'],
    folded: true,
  });
  const lines = prompt.split('\n');
  check('T7 首行仍是 `对话开始于[…]`', lines[0] === '对话开始于[2026-11-25 14:03:11]', lines[0]);
  check('T7 当前时段正文仍在最后（骨架不变）', lines.at(-2) === '你：我回来了' && lines.at(-1) === '蓝安安：嗯', lines.slice(-3));
  check('T7 折过 ⇒ 回忆区那两行出现', prompt.includes('……更早的那些，我记不得了。'), prompt);
  fs.writeFileSync(path.join(OUT, 'prompt-new-data.md'), prompt, 'utf8');
}

// ── T8 负控制 ──────────────────────────────────────────────────────────────
{
  // ① 把摘要渲染回来
  const item = { key: `${day(1)}#晚上`, label: '11月28日·晚上', summary: '旧摘要原文' };
  const legacy = log.summaryLineOf(item);
  check('T8① 负控制：旧渲染（summaryLineOf）会印出「摘要：…」⇒ 与真实现（blockLineOf）结论相反',
    legacy.includes('摘要：') && !log.blockLineOf(item).includes('摘要'), { legacy, real: log.blockLineOf(item) });

  // ② 按条数折 vs 按时间折：3 条但跨 10 天
  const items = [daypart(10, { types: [], summary: null }), daypart(5, { types: [], summary: null }), daypart(1, { types: [], summary: null })];
  const byTime = log.foldToWindowDays(items, nowSeconds);
  const byCount = log.foldToWindow(items, 16);
  check('T8② 负控制：按条数折（16 条）判 folded:false，与按时间窗判 folded:true 相反',
    byCount.folded === false && byTime.folded === true, { byCount: byCount.folded, byTime: byTime.folded });

  // ③ 窗口下界按 UTC 算会差一天（非 UTC 时区才成立）
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  if (offsetHours !== 0) {
    const probe = new Date();
    probe.setHours(1, 30, 0, 0); // 本地凌晨
    const localToday = `${String(probe.getFullYear())}-${String(probe.getMonth() + 1).padStart(2, '0')}-${String(probe.getDate()).padStart(2, '0')}`;
    const utcToday = probe.toISOString().slice(0, 10);
    check('T8③ 负控制：本地凌晨时 UTC 日与本机本地日不同 ⇒ UTC 口径会差一天',
      localToday !== utcToday, { localToday, utcToday, offsetHours });
  } else {
    console.log('SKIP T8③ 本机时区＝UTC，UTC／本地日恒同');
  }
}

console.log('');
console.log(`提示词读法自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-log/prompt-old-data.md｜_tmp/memory-log/prompt-new-data.md');
process.exitCode = fail === 0 ? 0 : 1;
