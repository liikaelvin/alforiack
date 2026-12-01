#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-mem.mjs —— 记忆侧「未见」三条结构实现机检（`miss-mem`；单进程 · 零 spawn · 只读）
 *
 * 三条对应（依据件里的原样条目）：
 * - A「L280~L290︱N｜四种触发条件：情境匹配／情感共鸣／主动联想／显式请求｜/」
 * - B「L100~L113︱N｜提取使记忆进入可改写窗口（再巩固）｜/」
 * - C「L393~L401·L405︱N｜记忆注入：极简提示 ＋ 单次 ≤3 条｜/」
 *
 * 判据口径：另写**同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**；桩也过 ⇒ 该判据没有分辨力（判 FAIL）。
 * 负控制 ≥2（本件 8 条：A2n／A3n／A5n／B1n／C2n ＋ 三组「必须真报错」拒收）。
 * ⚠️ 本件**不调被测函数**去「自证」：桩与判据都写在本文件里。
 * 退出码：0 全过 · 1 有断言不过 · 2 前置不满足（读不到 dist 模块）。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const FAILS = [];
const check = (ok, name, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  —  ${detail}`);
  if (!ok) FAILS.push(name);
};
/** 负控制：`mustFail(call)` 必须**抛错**，否则判 FAIL（＝拒收没在起作用）。 */
const mustFail = (call) => {
  try {
    call();
    return false;
  } catch {
    return true;
  }
};
const DIST = new URL('../../dist/', import.meta.url);
let trig;
let recon;
let inj;
try {
  trig = await import(new URL('core/memory/retrieval-triggers.js', DIST).href);
  recon = await import(new URL('core/memory/reconsolidation.js', DIST).href);
  inj = await import(new URL('core/memory/injection.js', DIST).href);
} catch (error) {
  console.error(`[check-miss-mem] 前置不满足:读不到 dist 模块(${String(error?.message ?? error)})—— 先 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

// ─────────── A · 四种触发条件（`记忆系统.md` L281–291） ───────────
const ASSET_TRIGGERS = ['情境匹配', '情感共鸣', '主动联想', '显式请求'];
check(
  JSON.stringify([...trig.RETRIEVAL_TRIGGERS]) === JSON.stringify(ASSET_TRIGGERS),
  'A1 四条触发名与资产 L283–288 同字面',
  `[${[...trig.RETRIEVAL_TRIGGERS].join('／')}]`,
);
{
  // 桩 A2n：把四条都标 modelOnly（＝「模型触发」这条特征丢失）。
  const STUB_A2N = [{ trigger: '情境匹配', modelOnly: true }, { trigger: '主动联想', modelOnly: true }];
  const judge = (specs) => JSON.stringify(specs.filter((item) => item.modelOnly).map((item) => item.trigger)) === '["主动联想"]' && specs.length === 4;
  const real = judge(trig.RETRIEVAL_TRIGGER_SPECS);
  const stub = judge(STUB_A2N);
  check(real && !stub, 'A2 只有「主动联想」是模型触发（L290）', `真=${String(real)} 桩A2n=${String(stub)}`);
}
const libraryA = [{ id: 'm1', associationTags: ['尾巴'] }, { id: 'm2' }];
const hook = (tags, keywords) => tags.some((x) => keywords.includes(x));
{
  const ctx = await trig.matchByContext(libraryA, { inputKeywords: ['尾巴'], overlaps: hook });
  // 桩 A3n：把「无关联标签」按「不匹配」丢掉（triggered 与 without 混成一条）。
  const STUB_A3N = (library, hookFn) => ({ triggered: library.filter((e) => (e.associationTags ?? []).some((t) => hookFn([t], ['尾巴']))).map((e) => e.id), without: [] });
  const judge = (out) => JSON.stringify(out.triggered) === '["m1"]' && JSON.stringify(out.without) === '["m2"]';
  const stub = STUB_A3N(libraryA, hook);
  check(
    ctx.status === 'resolved' && judge(ctx.value) && !judge(stub),
    'A3 情境匹配：命中与「无关联标签」分列（L285）',
    `真=${JSON.stringify(ctx.value.triggered)}/${JSON.stringify(ctx.value.without)} 桩A3n=${JSON.stringify(stub.without)}`,
  );
}
const ctxNoHook = await trig.matchByContext(libraryA, { inputKeywords: ['尾巴'] });
check(ctxNoHook.status === 'undetermined', 'A4 缺「重合」判定回函数 ⇒ undetermined（不代拟匹配算法、不补 0）', `reason=${String(ctxNoHook.reason).slice(0, 34)}…`);
{
  const res = await trig.matchByEmotion(
    [{ id: 'm1', emotionalTag: '恐惧' }, { id: 'm2' }],
    { currentEmotionLabels: ['恐惧'], resonates: (tag, labels) => labels.includes(tag) },
  );
  // 桩 A5n：无「情感标签」者按「不共振」丢弃。
  const STUB_A5N = { triggered: ['m1'], without: [] };
  const judge = (out) => JSON.stringify(out.triggered) === '["m1"]' && JSON.stringify(out.without) === '["m2"]';
  check(
    res.status === 'resolved' && judge(res.value) && !judge(STUB_A5N),
    'A5 情感共鸣：无「情感标签」者单列（L286）',
    `真 without=${JSON.stringify(res.value.without)} 桩A5n without=${JSON.stringify(STUB_A5N.without)}`,
  );
}
const emoEmpty = await trig.matchByEmotion([{ id: 'm1', emotionalTag: '恐惧' }], { currentEmotionLabels: [], resonates: () => true });
check(emoEmpty.status === 'undetermined', 'A6 当前情绪标签为空 ⇒ undetermined（「没拿当前情绪」≠「没有共鸣」）', `reason=${String(emoEmpty.reason).slice(0, 30)}…`);
check(
  mustFail(() => trig.matchByModel({ entryIds: ['m1', 'm1'], rationale: '她说想起' })) &&
    mustFail(() => trig.matchByModel({ entryIds: ['m1'], rationale: '   ' })) &&
    mustFail(() => trig.matchByModel({ entryIds: [''], rationale: 'r' })) &&
    JSON.stringify(trig.matchByModel({ entryIds: ['m1'], rationale: '模型判断' })) === '["m1"]',
  'A7 主动联想只做保真透传：重复 id／空 rationale／空 id 各**真报错**，合法载荷原样返回',
  '三条 mustFail 全 true ＋ 合法载荷原样',
);
{
  const explicit = trig.matchByExplicitRequest('你还记得那天的事吗');
  const explicitNo = trig.matchByExplicitRequest('今天天气不错');
  // 桩 A8n：恒 true（＝不判定的桩）。
  const STUB_A8N = true;
  const judge = (out) => out.matched === true && out.matchedMarkers.length > 0 && typeof out.judgmentKind === 'string' && out.judgmentKind.includes('必要条件近似');
  check(
    judge(explicit) && judge(STUB_A8N) === false && explicitNo.matched === false,
    'A8 显式请求：命中带标记词 ＋ 定位声明在场；未提及者不命中（桩恒 true 被本条判否）',
    `markers=${JSON.stringify(explicit.matchedMarkers)} 桩A8n=${String(judge(STUB_A8N))}`,
  );
}

// ─────────── B · 再巩固窗口（`记忆系统.md` L94–113） ───────────
const w0 = recon.openFrom('重读', { entryId: 'm1', atEpochSeconds: 100, text: '旧', activation: 0.1 });
const w1 = recon.applyWithin(w0, { text: '新', activation: 0.2, atEpochSeconds: 120, viaAppraisal: true });
{
  // 桩 B1n：就地改入参对象（旧窗口被污染）。
  const STUB_B1N = () => {
    const w = { entryId: 'm1', openedAtEpochSeconds: 100, source: '重读', current: { text: '旧', activation: 0.1 }, updates: [] };
    w.current.text = '新';
    w.updates.push({ atEpochSeconds: 120, text: '新', activation: 0.2 });
    return w;
  };
  const judge = (before, after) => before.updates.length === 0 && before.current.text === '旧' && after.updates.length === 1 && after.current.text === '新';
  const stub = STUB_B1N();
  check(
    judge(w0, w1) && !judge(stub, stub),
    'B1 窗口内更新只追加、不改旧对象（不可变）',
    `真 w0.updates=${String(w0.updates.length)} 桩B1n w0.updates=${String(stub.updates.length)}`,
  );
}
check(
  mustFail(() => recon.applyWithin(w0, { text: 'x', activation: 0.3, atEpochSeconds: 120, viaAppraisal: false })) &&
    mustFail(() => recon.applyWithin(w0, { text: 'x', activation: 0.3, atEpochSeconds: 99, viaAppraisal: true })) &&
    mustFail(() => recon.openFrom('第三个入口', { entryId: 'm1', atEpochSeconds: 100, text: 't', activation: 0 })) &&
    mustFail(() => recon.openFrom('重读', { entryId: 'm2', atEpochSeconds: 100, text: 't', activation: 0 }, w0)) &&
    mustFail(() => recon.close(w0, 99)),
  'B2 拒收（五条各自真报错）：非评价通路／窗口外时刻／第三条入口／换条目续窗／关闭早于开启',
  '五条 mustFail 全 true',
);
{
  const out0 = recon.close(w0, 200);
  const out1 = recon.close(w1, 200);
  const judge = (out) => out.changed === (out.updateCount > 0);
  check(
    out0.changed === false && out0.updateCount === 0 && out1.changed === true && out1.updateCount === 1 && judge(out0) && judge(out1),
    'B3 关闭留档：提取了但没改写＝合法结果（changed=false，不伪造一次改写）',
    `未改 changed=${String(out0.changed)} 已改 changed=${String(out1.changed)}`,
  );
}
check(
  w1.source === '重读' && w1.openedAtEpochSeconds === 100 && !('windowSeconds' in w1) && !('expiresAt' in w1) && !('ttlSeconds' in w1),
  'B4 窗口不带未载的时长字段（L100 只说「一个可以被改写的窗口」，无长度；不发明数值）',
  `keys=[${Object.keys(w1).join(',')}]`,
);

// ─────────── C · 记忆注入（`记忆系统.md` L392–410） ───────────
check(
  inj.INJECTION_LIMIT_MAX === 3 && inj.INJECTION_DISCIPLINES.length === 3 && inj.INJECTION_DISCIPLINES[0].includes('不超过 3 条'),
  'C1 上限 3 条（L405）＋三条纪律（L406–408）原样在场',
  `max=${String(inj.INJECTION_LIMIT_MAX)} 纪律数=${String(inj.INJECTION_DISCIPLINES.length)}`,
);
const recalled = [{ id: 'a', text: '甲' }, { id: 'b', text: '乙' }, { id: 'c', text: '丙' }, { id: 'd', text: '丁' }];
{
  const rendered = inj.renderMemoryInjection({ recalled, limit: 3, headerPrefix: '[唤醒记忆]\n', bulletPrefix: '- ' });
  // 桩 C2n：不设上限（4 条全塞）。
  const STUB_C2N = { injectedIds: ['a', 'b', 'c', 'd'], droppedByLimit: [], block: '[唤醒记忆]\n- 甲\n- 乙\n- 丙\n- 丁' };
  const judge = (out) => out.injectedIds.length <= inj.INJECTION_LIMIT_MAX && out.droppedByLimit.length === 1 && out.block.includes('丙') && !out.block.includes('丁');
  check(
    rendered.status === 'resolved' && judge(rendered.value) && !judge(STUB_C2N),
    'C2 单次注入 ≤3：第 4 条如实进 droppedByLimit（不静默丢）',
    `真 注入=${String(rendered.value.injectedIds.length)} 截=${JSON.stringify(rendered.value.droppedByLimit)} 桩C2n 注入=4`,
  );
}
check(
  mustFail(() => inj.renderMemoryInjection({ recalled, limit: 4, headerPrefix: 'h', bulletPrefix: '- ' })) &&
    mustFail(() => inj.renderMemoryInjection({ recalled, limit: 1.5, headerPrefix: 'h', bulletPrefix: '- ' })) &&
    mustFail(() => inj.renderMemoryInjection({ recalled, limit: -1, headerPrefix: 'h', bulletPrefix: '- ' })) &&
    mustFail(() => inj.renderMemoryInjection({ recalled: [{ id: 'a', text: 'x' }, { id: 'a', text: 'y' }], limit: 2, headerPrefix: 'h', bulletPrefix: '- ' })),
  'C3 拒收（四条各自真报错）：上限 4（越界）／上限非整数／上限为负／重复条目 id',
  '四条 mustFail 全 true',
);
{
  const noForm = inj.renderMemoryInjection({ recalled, limit: 3 });
  const emptyOut = inj.renderMemoryInjection({ recalled: [], limit: 3 });
  check(
    noForm.status === 'undetermined' && emptyOut.status === 'resolved' && emptyOut.value.empty === true && emptyOut.value.block === '' && emptyOut.value.injectedIds.length === 0,
    'C4 形态未传 ⇒ undetermined（实例文案不写死）；无被检索条目 ⇒ 空块＋empty=true（不编造一条注入）',
    `形态=${noForm.status} 空=${String(emptyOut.value.empty)}`,
  );
}

// ─────────── D · 源件侧（原样句留在代码注释里，可回原文核对） ───────────
const srcText = ['retrieval-triggers.ts', 'reconsolidation.ts', 'injection.ts']
  .map((name) => readFileSync(fileURLToPath(new URL(`../../src/core/memory/${name}`, import.meta.url)), 'utf8'))
  .join('\n');
for (const [name, needle] of [
  ['D1 注释引到 L281–291（§4.4 四种触发条件）', 'L281–291'],
  ['D2 注释引到 L94–113（再巩固窗口）', 'L94–113'],
  ['D3 注释引到 L392–410（§七 记忆注入）', 'L392–410'],
  ['D4 三件都带「本条补的是什么」段（改前→改后）', '本条补的是什么'],
]) {
  check(srcText.includes(needle), name, `命中「${needle}」`);
}

const selfSha = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 12);
console.log(`[check-miss-mem] 断言 ${FAILS.length === 0 ? '全过' : `FAIL ${FAILS.length}`}；负控制 8 条；自指纹 ${selfSha}`);
process.exitCode = FAILS.length === 0 ? 0 : 1;
