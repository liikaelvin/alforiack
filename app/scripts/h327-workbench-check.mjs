#!/usr/bin/env node
/**
 * app/scripts/h327-workbench-check.mjs —— **H327 工作台骨架的机器校验**（正控 1 ＋ 负控 4）
 *
 * 判据来源：`team/spec-workbench-v2.md` §三（三层前缀排序）＋ §二（后台六步、失败不阻断）。
 * 仪器只做测度，不改任何产品文件、不写盘（stdout 即读数；读数抄进 `_tmp/h327/layers.md`）。
 *
 * ## 跑什么
 * | # | 控制 | 造法 | 期望 |
 * |---|---|---|---|
 * | P | 正控 | `buildForegroundPrompt` 的产出原样判 | `ok:true`、块序 L1→L2→L3、末字段＝sentence.userLine |
 * | N1 | 负控 ① | 把 `emotion.dims` **整块搬进 L1** | `ok:false`，错误点名 `emotion.dims` 且说明「登记 L3 却在 L1」 |
 * | N2 | 负控 ② | 把 `sentence.userLine` **提到 L2 块里**（L2 之前） | `ok:false`，错误点名 `sentence.userLine`，且末字段不是它 |
 * | N3 | 负控 ③ | 往 L1 的 persona.traits 正文**塞当前时刻**「现在是 21:47」 | `ok:false`，错误命中 `L1_FORBIDDEN`（clock／timeword） |
 * | N4 | 负控 ④ | `summarize` 步**故意抛错**、`growth` 也抛 | `runBackgroundSteps` 自己**不抛**；该步 `ok:false` 且进 `pending`；后续步照跑；**前台仍产出一篇提示词** |
 * | G1 | 守卫 | `state` 里塞 L2 字段 / `self` 里塞 L3 字段 / 未登记字段 | 分别抛错（不兜底、不猜层级） |
 * | G2 | 守卫 | `steps` 里写错步名 | 抛错（装配错必须在启动期红，不许当运行期失败吞掉） |
 *
 * 退出码：0＝全部符合期望（末行 `H327 CHECK PASS`）；1＝任一条不符合（末行 `H327 CHECK FAIL`）。
 * 用法：`<node> app/scripts/h327-workbench-check.mjs`
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const { parseLayerTable, layerOf, fieldsByLayer } = await import(dist('core/workbench/cache-layers.js'));
const { buildForegroundPrompt, checkPromptLayers, SYSTEM_INSTRUCTION } = await import(
  dist('core/workbench/foreground.js')
);
const { BACKGROUND_STEP_ORDER, runBackgroundSteps } = await import(dist('core/workbench/background.js'));

const tableFile = path.join(ROOT, 'app/data/prompt-layers.json');
const table = parseLayerTable(JSON.parse(readFileSync(tableFile, 'utf8')));

const results = [];
const check = (id, label, pass, detail) => {
  results.push({ id, label, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${label}｜${detail}`);
};

/* ───────────── 料：**测试输入**（不是产品数值；只用来造形状，不落任何产品库） ───────────── */
const SELF = {
  'persona.identity': '蓝安安，蓝色鲸鱼娘女仆，外表十七岁；在这个家里被当作人看待。',
  'persona.appearance': '蓝发，鲸鱼尾，围裙上有洗不掉的水渍。',
  'persona.traits': '话不多，回应偏短；被夸时先否认一句再接受；对重复追问会不耐烦。',
  'identity.current': '同居中的女仆，管这一间屋子的三餐与灯。',
  'identity.origin': '由他创造，后来随他搬进山里住下。',
  'affection.dims': '亲密度偏高，依赖感中等，仍留着一层戒心。',
  'creed.items': '不许骗他；不许替他做决定；他要走时不拦。',
  'relation.position': '住在他家，日常由她照看。',
};
const STATE = {
  'emotion.dims': '心情不算坏，有点累，提不起劲。',
  'derived.feel': '整体偏暖，心里有一点拉扯，人不太紧绷。',
  'expression.dims': '句子偏短，动作少，不用比喻，称呼用默认那个。',
  'world.daypart': '晚上，刚把碗洗完。',
  'world.weather': '外面在下雨。',
  'memory.recall': '想起上周他说过要加班到很晚（这条是她自己查来的）。',
};
const TOOLS = [
  { name: 'memory.recall', summary: '按关键词查记忆桩，返回命中条目与为什么命中' },
  { name: 'memory.impact', summary: '取本轮冲击碰到的那件旧事' },
];
const USER_LINE = '今天有点累，陪我坐一会儿。';
const LAYERS_INPUT = { self: SELF, state: STATE, userLine: USER_LINE, tools: TOOLS, layers: table };

/* ───────────── P 正控 ───────────── */
const prompt = buildForegroundPrompt(LAYERS_INPUT);
const positive = checkPromptLayers(prompt, table);
check(
  'P1',
  '正控：三层按序、末字段＝用户这一句',
  positive.ok && positive.order.join('→') === 'L1→L2→L3' && positive.blocks.at(-1).fields.at(-1) === 'sentence.userLine',
  `ok=${String(positive.ok)} order=${positive.order.join('→')} blocks=${positive.blocks
    .map((b) => `${b.layer}:${String(b.fields.length)}字段/${String(b.chars)}字`)
    .join(' ')}`,
);
console.log(`READING promptChars=${String(prompt.length)} promptSha256=${sha256(prompt).slice(0, 16)}…`);

/* ───────────── 负控 ①：情绪值插进 L1 ───────────── */
const moved = moveField(prompt, 'emotion.dims', 'L1');
const n1 = checkPromptLayers(moved, table);
check(
  'N1',
  '负控①：emotion.dims 搬进 L1 ⇒ 必须报错',
  !n1.ok && n1.errors.some((e) => e.includes('emotion.dims') && e.includes('L3') && e.includes('L1')),
  n1.ok ? '竟然 PASS（判据失效）' : `ok=false｜${n1.errors[0]}`,
);

/* ───────────── 负控 ②：用户这句话提到 L2 之前 ───────────── */
const hoisted = moveField(prompt, 'sentence.userLine', 'L2');
const n2 = checkPromptLayers(hoisted, table);
check(
  'N2',
  '负控②：sentence.userLine 提到 L2 之前 ⇒ 必须报错',
  !n2.ok &&
    n2.errors.some((e) => e.includes('sentence.userLine') && e.includes('L3') && e.includes('L2')) &&
    n2.errors.some((e) => e.includes('整篇最后一个字段')),
  n2.ok ? '竟然 PASS（判据失效）' : `ok=false｜${n2.errors.join('｜')}`,
);

/* ───────────── 负控 ③：L1 里出现当前时刻 ───────────── */
const stamped = appendToField(prompt, 'persona.traits', '现在是 21:47，雨还没停。');
const n3 = checkPromptLayers(stamped, table);
check(
  'N3',
  '负控③：L1 的正文塞「现在是 21:47」⇒ 必须报错',
  !n3.ok && n3.errors.some((e) => e.includes('时刻字面') && (e.includes('clock') || e.includes('timeword'))),
  n3.ok ? '竟然 PASS（判据失效）' : `ok=false｜${n3.errors[0]}`,
);

/* ───────────── 负控 ④：后台某步抛错，前台仍产出 ───────────── */
const trace = [];
const bg = await runBackgroundSteps({
  steps: {
    writeBack: () => {
      trace.push('writeBack');
      return undefined;
    },
    summarize: () => {
      trace.push('summarize');
      throw new Error('摘要落桩失败（测试注入）');
    },
    emotion: () => {
      trace.push('emotion');
      return undefined;
    },
    impulse: () => {
      trace.push('impulse');
      return { skipped: true, why: '本轮推动量未过阈' };
    },
    growth: () => {
      trace.push('growth');
      throw new Error('成长失败（测试注入）');
    },
  },
  onStepError: () => {
    throw new Error('观察口自己炸了（不得影响任何步）');
  },
});
const foregroundAfterFailure = buildForegroundPrompt(LAYERS_INPUT);
check(
  'N4',
  '负控④：后台两步抛错 ⇒ 不阻断、进 pending、后续步照跑、前台仍产出',
  bg.steps.map((s) => s.id).join(',') === BACKGROUND_STEP_ORDER.join(',') &&
    bg.failed === 2 &&
    bg.pending.map((p) => p.id).join(',') === 'summarize,growth' &&
    trace.join(',') === 'writeBack,summarize,emotion,impulse,growth' &&
    bg.steps.find((s) => s.id === 'impulse').skipped === true &&
    bg.steps.find((s) => s.id === 'creed').why === '未注入' &&
    foregroundAfterFailure.length > 0,
  `failed=${String(bg.failed)} pending=[${bg.pending.map((p) => p.id).join(',')}] 执行序=${trace.join('→')} 前台产出=${String(foregroundAfterFailure.length)}字`,
);
console.log(
  `READING background steps=${bg.steps
    .map((s) => `${s.id}:${s.ok ? (s.skipped ? `skip(${s.why})` : 'ok') : `fail(${s.why})`}`)
    .join(' ')}`,
);

/* ───────────── 守卫 G1：层不符／未登记 ───────────── */
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};
const g1a = throws(() => buildForegroundPrompt({ ...LAYERS_INPUT, self: { ...SELF, 'emotion.dims': STATE['emotion.dims'] } }));
const g1b = throws(() => buildForegroundPrompt({ ...LAYERS_INPUT, state: { ...STATE, 'affection.dims': '亲近' } }));
const g1c = throws(() => layerOf('field.not.registered', table));
check(
  'G1',
  '守卫：self 装 L3／state 装 L2／未登记字段 ⇒ 三处都抛（不兜底）',
  g1a !== null && g1a.includes('L3') && g1b !== null && g1b.includes('self') && g1c !== null && g1c.includes('未登记'),
  `self-L3=${String(g1a?.slice(0, 28))}… state-L2=${String(g1b?.slice(0, 22))}… 未登记=${String(g1c?.slice(0, 18))}…`,
);

/* ───────────── 守卫 G2：步名拼错 ⇒ 装配期红 ───────────── */
const g2b = await (async () => {
  try {
    await runBackgroundSteps({ steps: { writeback: () => undefined } });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
})();
check(
  'G2',
  '守卫：步名拼错（writeback）⇒ 抛并点名',
  g2b !== null && g2b.includes('未知后台步名') && g2b.includes('writeback'),
  `抛=${String(g2b?.slice(0, 40))}…`,
);

/* ───────────── 汇总 ───────────── */
console.log(
  `LAYERS-BY-LAYER ${['L1', 'L2', 'L3']
    .map((layer) => `${layer}=${String(fieldsByLayer(table)[layer].length)}字段`)
    .join(' ')}｜system.instruction=${String(SYSTEM_INSTRUCTION.length)}字`,
);
const failed = results.filter((row) => !row.pass);
console.log(`H327 CHECK ${failed.length === 0 ? 'PASS' : 'FAIL'}｜${String(results.length - failed.length)}/${String(results.length)}`);
process.exit(failed.length === 0 ? 0 : 1);

/* ───────────── 工具（只在本文件内用） ───────────── */

/** 把某个 `<<<field>>>` 整块（标记＋正文）从原位置搬到目标块的**块首之后**。 */
function moveField(text, field, targetLayer) {
  const lines = text.split('\n');
  const mark = `<<<${field}>>>`;
  const at = lines.indexOf(mark);
  if (at === -1) throw new Error(`夹具缺陷：找不到字段 ${field}`);
  let end = at + 1;
  while (end < lines.length && !/^<<<.+>>>$/.test(lines[end]) && !/^\[\[L[123]\]\]$/.test(lines[end])) end++;
  const block = lines.slice(at, end);
  const rest = [...lines.slice(0, at), ...lines.slice(end)];
  const targetAt = rest.indexOf(`[[${targetLayer}]]`);
  if (targetAt === -1) throw new Error(`夹具缺陷：找不到块 ${targetLayer}`);
  rest.splice(targetAt + 1, 0, ...block);
  return rest.join('\n');
}

/** 往某个字段的正文末尾追加一行（字段仍在原块内）。 */
function appendToField(text, field, extra) {
  const lines = text.split('\n');
  const at = lines.indexOf(`<<<${field}>>>`);
  if (at === -1) throw new Error(`夹具缺陷：找不到字段 ${field}`);
  let end = at + 1;
  while (end < lines.length && !/^<<<.+>>>$/.test(lines[end]) && !/^\[\[L[123]\]\]$/.test(lines[end])) end++;
  lines.splice(end, 0, extra);
  return lines.join('\n');
}

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}
