#!/usr/bin/env node
/**
 * app/scripts/r30-l0-check.mjs —— **R30 第一片（L0 渲染器）机器检查 ＋ 读数产出**
 *
 * ## 检查谁
 * `app/dist/core/prompt/l0.js`（`app/src/core/prompt/l0.ts` 的 tsc 产物）。跑本件前先：
 *   node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *
 * ## 产出（相对 workspace 根）
 * - `_tmp/r30/out-a.md`        完整档案样例，渲染全文逐字
 * - `_tmp/r30/out-b.md`        陌生人样例（user === null），渲染全文逐字
 * - `_tmp/r30/age.md`          同一档案在四个时刻的输出岁数
 * - `_tmp/r30/checks.md`       六条硬规矩逐条 通过/不通过 ＋ 命中的证据
 * - `_tmp/r30/determinism.md`  同输入连跑两次，sha256 逐字相同
 *
 * ## 判据怎么来（不靠眼睛看）
 * - 工具与「你要做的」的**期望正文**直接从 `team/spec-prompt-l0.md` §二 模板块里抠出来，
 *   与渲染结果做**逐字**比对（抠的时候把续行 8 空格接回「意思」行——本件实现
 *   把它接在同一行，使每件都是 3 行，见 l0.ts 文件头）；〔DECISIONS #81〕工作块摘出 ⇒ 四件工具。
 * - 数字检查用**白名单剥离**：先剥掉"设定本身"的字面（创生日期／创生时年龄／现在岁数／用户生日），
 *   剩下的文本里若还有数字 ⇒ 不通过。
 * - ④「分列」用**变异测试**：一次只改一个字段，渲染结果必须**只有一行变化**，且那行是它自己的行。
 *
 * ## 负控制（`--neg-control`）
 * 对每条检查灌一份"故意坏掉"的文本/输入，必须**逐条变红**；全红才打印 PASS。
 * 没有负控制的检查等于恒绿，本件不认。
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');
const ROOT = resolve(APP, '..');
const OUT = resolve(ROOT, '_tmp/r30');

const { renderL0, nowAgeOf, chineseDate } = await import(
  new URL('../dist/core/prompt/l0.js', import.meta.url)
);

// ── 样例输入 ───────────────────────────────────────────────────────────────
const SELF = {
  name: '蓝安安',
  sex: '女',
  bornAt: '2019-03-07',
  ageAtBirth: 19,
  identity: '山上的哨兵',
  callHer: '安安',
};

const FULL = {
  self: SELF,
  user: { name: '陈默', sex: '男', birthday: '1994-08-12', callHimFromUser: '陈默' },
  relation: '相识已久',
  // 〔R77〕世界行只留位置／天气／时段（`team/DECISIONS-xinyun.md` §41）；两维（山地·孤居）已从提示词里拿掉。
  world: { sync: true, city: '杭州', weather: '雨', daypart: '傍晚' },
  now: new Date('2026-11-19T00:00:00.000Z'),
};

const STRANGER = { ...FULL, self: { ...SELF, callHer: undefined }, user: null };

// ── 规格正文（逐字期望值从规格文件里抠）────────────────────────────────────
function specTemplateBlock() {
  // 规格文件是 CRLF：按 \r?\n 切，否则每行尾部都挂一个 \r，逐字比对必假红。
  const spec = readFileSync(resolve(ROOT, 'team/spec-prompt-l0.md'), 'utf8').split(/\r?\n/);
  const start = spec.findIndex((l) => l.startsWith('## 二、'));
  if (start < 0) throw new Error('规格里找不到「## 二、正文模板」');
  const open = spec.findIndex((l, i) => i > start && l.startsWith('```'));
  const close = spec.findIndex((l, i) => i > open && l.startsWith('```'));
  return spec.slice(open + 1, close);
}

/** 把模板里「意思」的 8 空格续行接回上一行（＝本件实现的行形）。 */
function joinContinuations(lines) {
  const out = [];
  for (const line of lines) {
    if (line.startsWith('        ') && out.length > 0) {
      out[out.length - 1] += line.trim();
    } else {
      out.push(line);
    }
  }
  return out;
}

const TEMPLATE = joinContinuations(specTemplateBlock());
// 段边界：模板里档案段是 `{name}` 这类占位符，渲染出来必然不同 ⇒ 只比到占位符之前。
const AT_TOOLS = TEMPLATE.indexOf('== 你能用的东西 ==');
const AT_ARCHIVE = TEMPLATE.indexOf('== 你的基本档案 ==');
const AT_TASK = TEMPLATE.indexOf('== 你要做的 ==');
if (AT_TASK < 0 || AT_TOOLS < 0 || AT_ARCHIVE < 0) throw new Error('规格模板缺段头（你要做的／你能用的东西／你的基本档案）');
const SPEC_TOOLS = TEMPLATE.slice(AT_TOOLS, AT_ARCHIVE);
const SPEC_TASK = TEMPLATE.slice(AT_TASK, AT_TOOLS);

// ── 六条硬规矩的检查 ───────────────────────────────────────────────────────
const ruleChecks = [];
function record(id, title, pass, evidence) {
  ruleChecks.push({ id, title, pass, evidence });
}

/**
 * ① 数字：只扫**档案段**（`== 你能用的东西 ==` 之前——说明书那两段是规格字面，不是渲染出来的状态）。
 * 白名单＝"设定本身"的字面；剥掉后档案段里还不许剩任何数字。
 */
function checkNumbers(text, label) {
  const nowAge = nowAgeOf(SELF.bornAt, SELF.ageAtBirth, FULL.now);
  const allowed = [
    chineseDate(SELF.bornAt),
    chineseDate('1994-08-12'),
    `创生时${SELF.ageAtBirth}岁`,
    `现在是${nowAge}岁`,
  ];
  // 现在的模板：说明书（你要做的／你能用的东西）在前，**档案段在后** ⇒ 只扫档案段。
  const cut = text.indexOf('== 你的基本档案 ==');
  const archive = cut < 0 ? '' : text.slice(cut);
  const manual = cut < 0 ? text : text.slice(0, cut);
  let rest = archive;
  for (const a of allowed) rest = rest.split(a).join('§');
  const leftover = [...rest.matchAll(/[0-9]/g)];
  const manualNumbers = [...manual.matchAll(/[0-9]+/g)].map((m) => m[0]);
  const evidence = [
    `扫描范围：档案段（${archive.length} 码点，自「== 你的基本档案 ==」起）`,
    `白名单字面（剥掉后不算）：${allowed.map((a) => `「${a}」`).join('／')}`,
    `剥掉白名单后档案段残留数字：${leftover.length} 处` +
      (leftover.length === 0 ? '' : `，残留片段：${JSON.stringify(rest.slice(Math.max(0, leftover[0].index - 20), leftover[0].index + 24))}`),
    `说明书段里的数字（规格字面，非渲染状态）：${manualNumbers.length === 0 ? '无' : manualNumbers.join('、')}`,
  ].join('\n  ');
  return { pass: leftover.length === 0, evidence: `[${label}]\n  ${evidence}` };
}

/** ⑤ 五件工具：名字逐个命中，每件恰好三行（读／写／意思），且正文逐字等于规格。 */
// 〔DECISIONS #81〕工作块摘出 ⇒ 派活／看进度随 worker 删除；她的工具是四件。
const TOOL_NAMES = ['查心云', '查认知层', '查日记', '贴便签', '找人'];
function checkTools(text) {
  const lines = text.split('\n');
  const detail = [];
  let ok = true;
  for (const name of TOOL_NAMES) {
    const at = lines.indexOf(name);
    if (at < 0) { ok = false; detail.push(`${name}：未命中`); continue; }
    const block = [];
    for (let i = at + 1; i < lines.length && lines[i].trim() !== ''; i += 1) block.push(lines[i]);
    const marks = block.map((l) => l.trim().split(/\s+/)[0]);
    const good = block.length === 3 && marks[0] === '读' && marks[1] === '写' && marks[2] === '意思';
    if (!good) ok = false;
    detail.push(`${name}：${block.length} 行，标记 [${marks.join('／')}]${good ? '' : ' ← 不合'}`);
  }
  const verbatim = text.includes(SPEC_TOOLS.join('\n'));
  const evidence = [
    detail.join('\n  '),
    `五件＋引言逐字对照 team/spec-prompt-l0.md §二 模板：${verbatim ? '一致' : '不一致'}`,
  ].join('\n  ');
  return { pass: ok && verbatim, evidence };
}

/** ⑥ 「你要做的」四条逐字。 */
function checkTaskBlock(text) {
  const verbatim = text.includes(SPEC_TASK.join('\n'));
  const evidence = [
    `期望四条：${SPEC_TASK.slice(1).map((l) => `「${l}」`).join('')}`,
    `渲染结果逐字命中：${verbatim ? '是' : '否'}`,
  ].join('\n  ');
  return { pass: verbatim, evidence };
}

/** ④ 分列：一次只改一个字段 ⇒ 只有一行变化，且那行是它自己的槽。 */
function mutate(input, fn) {
  const copy = structuredClone(input); // 保留 Date（JSON 往返会把 now 变成字符串）
  fn(copy);
  return copy;
}
const SEPARATION = [
  ['self.name（认同性）', (v) => { v.self.name = '改过的名字'; }, '你叫'],
  ['self.callHer（认同性）', (v) => { v.self.callHer = '改过的称呼'; }, '你一般叫他'],
  ['self.sex（客观性）', (v) => { v.self.sex = '改过的性别'; }, '生理性别'],
  ['self.bornAt（客观性）', (v) => { v.self.bornAt = '2019-03-08'; }, '生理性别'],
  ['self.ageAtBirth（客观性）', (v) => { v.self.ageAtBirth = 20; }, '生理性别'],
  ['user.name（用户侧）', (v) => { v.user.name = '改过的用户'; }, '用户叫'],
];
function checkSeparation(input, base) {
  const baseLines = base.split('\n');
  const detail = [];
  let ok = true;
  for (const [label, apply, prefix] of SEPARATION) {
    const mutated = renderL0(mutate(input, apply)).split('\n');
    const changed = [];
    for (let i = 0; i < Math.max(baseLines.length, mutated.length); i += 1) {
      if (baseLines[i] !== mutated[i]) changed.push(i);
    }
    const own = changed.length === 1 && (mutated[changed[0]] ?? '').startsWith(prefix);
    if (!own) ok = false;
    detail.push(
      `改 ${label} ⇒ 变化行 ${changed.length === 0 ? '（无）' : changed.map((i) => `第${i + 1}行「${(mutated[i] ?? '').slice(0, 24)}…」`).join('、')}` +
        `｜落在自己的槽（${prefix}）：${own ? '是' : '否'}`,
    );
  }
  return { pass: ok, evidence: detail.join('\n  ') };
}

/** ③ 陌生人：user === null ⇒ 有那句，且一个用户侧字段都不许出现。 */
function checkStranger(text) {
  const line = '这个人还没说自己是谁。';
  const has = text.split('\n').includes(line);
  const leaks = ['陈默', '1994', '用户叫', '生日是'].filter((t) => text.includes(t));
  const evidence = [
    `档案段该行存在：「${line}」⇒ ${has ? '是' : '否'}`,
    `用户侧痕迹（陈默／1994／用户叫／生日是）：${leaks.length === 0 ? '0 处' : `命中 ${leaks.join('、')}`}`,
  ].join('\n  ');
  return { pass: has && leaks.length === 0, evidence };
}

/** ② 岁数：周年口径四读数。 */
const AGE_CASES = [
  ['创生当年（2019-03-07）', '2019-03-07', 19],
  ['＋1 年差一天（2020-03-06）', '2020-03-06', 19],
  ['＋1 年（2020-03-07）', '2020-03-07', 20],
  ['＋7 年（2026-03-07）', '2026-03-07', 26],
];
function checkAge() {
  const rows = AGE_CASES.map(([label, iso, want]) => {
    const got = nowAgeOf(SELF.bornAt, SELF.ageAtBirth, new Date(`${iso}T00:00:00.000Z`));
    return { label, iso, want, got, ok: got === want };
  });
  const pass = rows.every((r) => r.ok);
  return {
    pass,
    rows,
    evidence: rows
      .map((r) => `now=${r.iso}（${r.label}）⇒ 输出 ${r.got} 岁（期望 ${r.want}）${r.ok ? '' : ' ← 不合'}`)
      .join('\n  '),
  };
}

// ── 跑检查 ─────────────────────────────────────────────────────────────────
const outA = renderL0(FULL);
const outB = renderL0(STRANGER);
const age = checkAge();

record('①', '不出现数字原值（除岁数／创生日期这类设定本身）', checkNumbers(outA, 'out-a').pass, checkNumbers(outA, 'out-a').evidence);
const dimsHit = outA.match(/emo_|aff_|喜悦=|净值=/g) ?? [];
const dimsHitB = outB.match(/emo_|aff_|喜悦=|净值=/g) ?? [];
record(
  '①-维度名',
  '扫维度名（emo_／aff_／喜悦=／净值=）应为 0',
  dimsHit.length + dimsHitB.length === 0,
  `out-a 命中 ${dimsHit.length} 处；out-b 命中 ${dimsHitB.length} 处`,
);
record('②', 'nowAge ＝ ageAtBirth ＋ 整年数（周年口径）', age.pass, age.evidence);
const stranger = checkStranger(outB);
record('③', 'user === null ⇒ 渲染「这个人还没说自己是谁。」且不编', stranger.pass, stranger.evidence);
const sep = checkSeparation(FULL, outA);
record('④', '认同性事实与客观事实分列（改一个字段只动它自己那一行）', sep.pass, sep.evidence);
const tools = checkTools(outA);
record('⑤', '五件工具齐全、每件三行（读／写／意思）、措辞逐字', tools.pass, tools.evidence);
const task = checkTaskBlock(outA);
record('⑥', '「你要做的」四条逐字', task.pass, task.evidence);

// 确定性
const again = renderL0(structuredClone(FULL));
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

// ── 负控制 ─────────────────────────────────────────────────────────────────
/** 每条检查灌一份"故意坏掉"的输入，检查**必须**判不通过；全红才说明判据真在判。 */
function negControl() {
  const rows = [];
  const expectDetected = (label, fn) => {
    let detected;
    try {
      detected = fn() === true;
    } catch {
      detected = true; // 检查自己炸了也算"发现了问题"
    }
    rows.push({ label, detected });
  };
  expectDetected('① 档案段插一个裸数字', () => checkNumbers(outA.replace('你叫蓝安安。', '你叫蓝安安3号。'), 'neg').pass === false);
  expectDetected('① 档案段插维度名', () => outA.replace('你叫蓝安安。', '你叫蓝安安，emo_joy=0.42。').match(/emo_|aff_|喜悦=|净值=/g) !== null);
  expectDetected('② 换成"年号相减"的错算法（周年口径被破坏）', () => {
    const naive = (bornAt, ageAtBirth, now) => ageAtBirth + (now.getUTCFullYear() - Number(bornAt.slice(0, 4)));
    const now = new Date('2020-03-06T00:00:00.000Z');
    return naive(SELF.bornAt, SELF.ageAtBirth, now) !== nowAgeOf(SELF.bornAt, SELF.ageAtBirth, now);
  });
  expectDetected('③ 陌生人里编一个用户名与生日', () =>
    checkStranger(outB.replace('这个人还没说自己是谁。', '用户叫陈默，男，生日是1994 年 8 月 12 日。')).pass === false);
  expectDetected('④ 把名字与客观事实并回同一行（混写）', () =>
    checkSeparation(FULL, outA.replace('你叫蓝安安。\n生理性别女，', '你叫蓝安安，生理性别女，')).pass === false);
  expectDetected('⑤ 删掉一件工具', () => checkTools(outA.replace(/查日记[\s\S]*?\n\n/, '')).pass === false);
  expectDetected('⑥ 改「你要做的」一个字', () => checkTaskBlock(outA.replace('你自己选择是否服从用户。', '你自己决定要不要服从用户。')).pass === false);
  const all = rows.every((r) => r.detected);
  return { rows, all };
}

// ── 写读数 ─────────────────────────────────────────────────────────────────
mkdirSync(OUT, { recursive: true });
const write = (name, body) => writeFileSync(resolve(OUT, name), body, 'utf8');

write('out-a.md', `# out-a：完整档案样例（渲染全文逐字）\n\n输入：蓝安安／女／创生 2019-03-07／创生时 19 岁／身份「山上的哨兵」／关系「相识已久」／世界 杭州·雨·傍晚（同步=是）／now 固定 2026-11-19\n\n\`\`\`text\n${outA}\`\`\`\n`);
write('out-b.md', `# out-b：陌生人样例（user = null，渲染全文逐字）\n\n输入：同上档案，但 \`user: null\`，且 \`self.callHer\` 未给\n\n\`\`\`text\n${outB}\`\`\`\n`);
write(
  'age.md',
  `# 岁数算法读数（nowAge ＝ ageAtBirth ＋ 整年数，周年口径）\n\n档案：创生日期 2019-03-07，创生时年龄 19 岁。\n\n` +
    '| now（UTC） | 场景 | 输出岁数 | 期望 |\n|---|---|---|---|\n' +
    age.rows.map((r) => `| ${r.iso} | ${r.label} | ${r.got} | ${r.want} |`).join('\n') +
    `\n\n口径证据：now=2020-03-06（差一天）仍 19 岁，now=2020-03-07 才是 20 岁 ⇒ 周年口径，不是按年号相减。\n`,
);

const verdict = ruleChecks.every((c) => c.pass) ? '通过' : '不通过';
write(
  'checks.md',
  `# 六条硬规矩 · 机器检查结果\n\n检查对象：\`app/dist/core/prompt/l0.js\`（由 \`app/src/core/prompt/l0.ts\` 经 tsc 产出）。\n总判定：**${verdict}**\n\n` +
    ruleChecks
      .map((c) => `## ${c.id} ${c.title}\n\n结论：${c.pass ? '通过' : '不通过'}\n\n证据：\n  ${c.evidence}\n`)
      .join('\n') +
    `\n---\n\n数字白名单说明：\`创生时19岁\`、\`现在是26岁\`、\`2019 年 3 月 7 日\`、\`1994 年 8 月 12 日\`\n是"设定本身"；白名单之外出现任何数字即判不通过（负控制里插一个裸数字会真变红）。\n`,
);

const nc = negControl();
write(
  'determinism.md',
  `# 确定性（同输入连跑两次）\n\n` +
    `输入：完整档案样例（now 固定为 \`new Date('2026-11-19T00:00:00.000Z')\`），两次渲染互不复用字符串。\n\n` +
    `| 第几次 | sha256 | 长度（码点） |\n|---|---|---|\n` +
    `| 第 1 次 | \`${sha(outA)}\` | ${outA.length} |\n` +
    `| 第 2 次 | \`${sha(again)}\` | ${again.length} |\n\n` +
    `逐字相同：${outA === again ? '是' : '否'}；sha256 相同：${sha(outA) === sha(again) ? '是' : '否'}\n\n` +
    `## 负控制（检查不是恒绿）\n\n` +
    nc.rows.map((r) => `- ${r.label} ⇒ 检查判不通过：${r.detected ? '是' : '否'}`).join('\n') +
    `\n\n负控制总判定：**${nc.all ? '全部能变红（PASS）' : '有检查恒绿（FAIL）'}**\n`,
);

// ── 控制台读数 ─────────────────────────────────────────────────────────────
console.log('R30 L0 渲染器检查');
console.log(`  out-a 长度 ${outA.length} 码点，sha256 ${sha(outA)}`);
console.log(`  out-b 长度 ${outB.length} 码点，sha256 ${sha(outB)}`);
for (const c of ruleChecks) console.log(`  ${c.id} ${c.title} ⇒ ${c.pass ? '通过' : '不通过'}`);
console.log(`  ④ 分列变异 6 例：${sep.pass ? '全部只动自己那一行' : '有混写'}`);
console.log(`  确定性：${outA === again ? '逐字相同' : '不同'}`);
console.log(`  负控制：${nc.all ? 'PASS（六条都能变红）' : 'FAIL'}`);
console.log(`  读数写到 _tmp/r30/`);
const failed = ruleChecks.filter((c) => !c.pass).length + (nc.all ? 0 : 1);
if (failed > 0) {
  console.log(`CHECK FAILED（${failed} 项）`);
  process.exitCode = 1;
} else {
  console.log('R30 L0 CHECK PASS');
}




