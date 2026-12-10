#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-init4.mjs —— 未见211·初始化/人格(第四组)机检(单进程;只读)
 *
 * 被测＝源件三件(**直接读源** `.ts`,**不读** `dist`;按全批约束,新增源件的 dist 由 `rebuild-gate6` 统一重建):
 * `core/init/list-self-status.ts` / `core/persona/flexible-attribution.ts` / `core/persona/take-type-stability.ts`。
 * 去型别用项目自带的 `typescript`(`transpileModule`),不手写正则。
 * 每条改动 1 条正样本 ＋ 负控制(**必须真报错**);`--nc` ⇒ 对源码文本变异体跑挖空检验(挖空后应「静默通过」⇒ 判据承重)。
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
const root = join(here, '..');
const ts = createRequire(import.meta.url)('typescript');

const SRC = {
  list: join(root, 'src/core/init/list-self-status.ts'),
  attribution: join(root, 'src/core/persona/flexible-attribution.ts'),
  stability: join(root, 'src/core/persona/take-type-stability.ts'),
};

const fails = [];
const notes = [];

const load = async (path, mutate = (code) => code) => {
  let code;
  try {
    code = readFileSync(path, 'utf8');
  } catch (err) {
    console.error(`[check-miss-init4] 前置不满足:${err.message}`);
    process.exit(2);
  }
  const js = ts.transpileModule(mutate(code), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
};

// ── 负控制(挖空判据 ⇒ 该判据应「静默通过」)──────────────────────────
const hole = (src, needle) => src.replace(needle, `${needle} && false`);
const NC = [
  {
    name: 'nc-产物分几份待定',
    path: SRC.list,
    mutate: (s) => hole(s, 'split !== OUTPUT_SPLIT_UNDECIDED'),
    run: (m) => m.assertOutputSplitUndecided('2 份（世界 + 人格）'),
  },
  {
    name: 'nc-L392恰两项',
    path: SRC.list,
    mutate: (s) => hole(s, 'items.length !== REMAINING_AFTER_THIS_ROUND.length'),
    run: (m) => m.assertRemainingItems(['她的第一句话（产品级）']),
  },
  {
    // ⚠️ 「空权重表」与「硬归属」两条**不单独作 NC**:空表必同时触发「重心不在表内」、传下标／字符串必同时触发
    // 形状那一条 ⇒ 挖空后被别的判据遮住(遮住≠判据不承重 ⇒ 只记在正文里,不冒充 NC)。
    name: 'nc-权重不得为负',
    path: SRC.attribution,
    mutate: (s) => hole(s, 'row.weight < 0'),
    run: (m) => m.assertAttributionDistribution({ center: 'P1', weights: [{ prototypeId: 'P1', weight: -1 }] }),
  },
  {
    name: 'nc-重心须在表内',
    path: SRC.attribution,
    mutate: (s) => hole(s, '!distribution.weights.some((row) => row.prototypeId === distribution.center)'),
    run: (m) => m.assertAttributionDistribution({ center: 'P9', weights: [{ prototypeId: 'P1', weight: 1 }] }),
  },
  {
    name: 'nc-占比越域',
    path: SRC.stability,
    mutate: (s) => hole(s, 'impactShare > 1'),
    run: (m) => m.overallStability(1.5),
  },
];

if (process.argv.includes('--nc')) {
  let silent = 0;
  for (const c of NC) {
    try {
      c.run(await load(c.path, c.mutate));
      notes.push(`${c.name} ⇒ 挖空后**静默通过**(判据承重)`);
      silent += 1;
    } catch (err) {
      notes.push(`${c.name} ⇒ 挖空后仍报错(${String(err.message).slice(0, 36)})`);
    }
  }
  console.log(notes.join('\n'));
  console.log(`[check-miss-init4 --nc] 挖空后静默数=${silent}(期望 ${NC.length})`);
  process.exit(silent === NC.length ? 0 : 1);
}

const list = await load(SRC.list);
const attribution = await load(SRC.attribution);
const stability = await load(SRC.stability);

const expectThrow = (label, fn) => {
  try {
    fn();
    fails.push(`${label}:应当真报错,却静默通过`);
  } catch (err) {
    notes.push(`PASS ${label} ⇒ 真报错「${String(err.message).slice(0, 46)}」`);
  }
};

// S:§六 本文状态 —— 清单自述 ＋ L390「产物分几份 ⚠️ 待定」 ＋ L392 恰两项
notes.push(`S1 它是什么＝${list.INIT_LIST_SELF_STATUS.isWhat};它不是什么＝${list.INIT_LIST_SELF_STATUS.isNot}`);
if (typeof list.INIT_LIST_SELF_STATUS.isWhat !== 'string' || typeof list.INIT_LIST_SELF_STATUS.isNot !== 'string') {
  fails.push('S1:两格自述须是字符串');
}
if (list.assertOutputSplitUndecided(list.OUTPUT_SPLIT_UNDECIDED) !== '待定') fails.push('S1:待定这一格取值不符');
const kept = list.assertRemainingItems([...list.REMAINING_AFTER_THIS_ROUND]);
notes.push(`S2 本轮之后还剩=${kept.join('／')}(条数=${kept.length})`);
if (kept.length !== 2) fails.push('S2:L392 应为两项');
expectThrow('待处置-1 把「产物分几份」当已裁(给份数)', () => list.assertOutputSplitUndecided('2 份'));
expectThrow('待处置-1b 待定这一格留白', () => list.assertOutputSplitUndecided(''));
expectThrow('待处置-2 L392 少一项', () => list.assertRemainingItems(['她的第一句话（产品级）']));
expectThrow('待处置-2b L392 多一项(自加项)', () =>
  list.assertRemainingItems([...list.REMAINING_AFTER_THIS_ROUND, '世界初始化一份']),
);
expectThrow('待处置-2c 传字符串(会被逐字迭代)', () => list.assertRemainingItems('她的第一句话（产品级）'));

// A:§4.3 柔性归属 —— 分布(重心 ＋ 权重)而非「一个类型／一个下标」
const dist = { center: 'P3', weights: [{ prototypeId: 'P1', weight: 0.4 }, { prototypeId: 'P3', weight: 0.6 }] };
const back = attribution.assertAttributionDistribution(dist);
notes.push(`A1 分布=重心「${back.center}」＋权重表 ${back.weights.length} 项;裁定状态＝${attribution.FLEXIBLE_ATTRIBUTION_RULING}`);
if (back.weights.length !== 2) fails.push('A1:权重表项数不符');
if (attribution.ATTRIBUTION_KIND_FLEXIBLE === attribution.ATTRIBUTION_KIND_HARD) fails.push('A1:硬／柔性两种形态须可区分');
expectThrow('待处置-3 硬归属(一个类型下标)', () => attribution.assertAttributionDistribution(3));
expectThrow('待处置-3b 硬归属(类型名字符串)', () => attribution.assertAttributionDistribution('P3'));
expectThrow('待处置-3c 权重表为空(不是混合)', () => attribution.assertAttributionDistribution({ center: 'P3', weights: [] }));
expectThrow('待处置-3d 重心不在权重表里', () =>
  attribution.assertAttributionDistribution({ center: 'P9', weights: [{ prototypeId: 'P1', weight: 1 }] }),
);
expectThrow('待处置-3e 权重为负', () =>
  attribution.assertAttributionDistribution({ center: 'P1', weights: [{ prototypeId: 'P1', weight: -1 }] }),
);
expectThrow('待处置-3f 权重非数', () =>
  attribution.assertAttributionDistribution({ center: 'P1', weights: [{ prototypeId: 'P1', weight: Number.NaN }] }),
);

// T:§4.1 整体稳定性 = 1 − 偏移的影响占比
notes.push(`T1 overallStability(0)=${stability.overallStability(0)};(1)=${stability.overallStability(1)}`);
if (stability.overallStability(0) !== 1 - 0 || stability.overallStability(1) !== 1 - 1) {
  fails.push('T1:公式两端不符');
}
if (!stability.STABILITY_IS_NOT_AI.includes('查表')) fails.push('T1:L164 原样句缺失');
expectThrow('待处置-4 占比越域(>1)', () => stability.overallStability(1.5));
expectThrow('待处置-4b 占比为负', () => stability.overallStability(-0.1));
expectThrow('待处置-4c 占比非数', () => stability.overallStability('0.5'));
expectThrow('待处置-4d 占比为 NaN', () => stability.overallStability(Number.NaN));

if (fails.length > 0) {
  console.error(`[check-miss-init4] failed=${fails.length}`);
  for (const f of fails) console.error(`FAIL ${f}`);
  process.exit(1);
}
console.log(notes.join('\n'));
console.log(`[check-miss-init4] failed=0(断言 ${notes.filter((n) => n.startsWith('PASS')).length} 条负控制真报错)`);
