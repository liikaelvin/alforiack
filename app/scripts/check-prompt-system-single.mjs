#!/usr/bin/env node
/**
 * app/scripts/check-prompt-system-single.mjs —— 〔TASK-PROMPT-LEGACY-RETIRE〕**系统提示词单一出处**自检
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json`）：
 *   node app/scripts/check-prompt-system-single.mjs
 * 末行：`PROMPT-SYSTEM PASS checks=N` / `PROMPT-SYSTEM FAIL ...`
 *
 * 判据（对应 R2／R3／R4／R5）：
 * - R5-a：契约唯一出处 `speechSystemOf(body, constraint)`＝开头几行＋正文＋第 ④ 块（含连发约定）；
 * - R5-b：产品路（给了分层 system）**system 逐字＝speechSystemOf(分层正文)**，不再是「整段替换」；
 * - R5-c：产品路 system 里**没有**四块骨架的段名（`=== 一 ` 之类）⇒ 没有第二套 system 在生效；
 * - R5-d：源码里 `assembleInferencePrompt`／`renderL0` 的**引用** 0 处（旧四块／l0 已退役）；
 * - R3-a：l0「你要做的」里对说话有效的两条规则已在分层 `RULES_TEXT` 里（不随退役丢）；
 * - R3-b：身份档案的「现在几岁」仍在（周年口径；缺时刻不写、不拿当前时间顶）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const render = await import(dist('core/prompt/render.js'));
const layers = await import(dist('core/prompt/layers.js'));
const wire = await import(dist('adapters/prompt-layers-wire.js'));
const age = await import(dist('core/prompt/archive-age.js'));
const reply = await import(dist('core/reply.js'));
const judge = await import(dist('core/retrieval-judge.js'));
const expr = await import(dist('core/expression-derivation.js'));

let bad = 0;
let checks = 0;
const check = (name, ok, detail = '') => {
  checks += 1;
  console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  if (!ok) bad += 1;
};

const CONSTRAINT = '只输出角色说出的内容。不要解释、不要旁白。';

/* ── R5-a：契约的唯一形状 ── */
{
  const body = '【稳定层】\n你是蓝安安。';
  const system = render.speechSystemOf(body, CONSTRAINT);
  check('R5-a 以开头那几行起头（SPEECH_HEAD_LINES 逐行）',
    render.SPEECH_HEAD_LINES.every((line) => system.includes(line)), `${String(render.SPEECH_HEAD_LINES.length)} 行`);
  check('R5-a 正文在（分层 system 原样进）', system.includes(body));
  check('R5-a 第 ④ 块在（constraint 原文＋连发约定）',
    system.includes(CONSTRAINT) && system.includes('[[msg]]'));
  const bare = render.speechSystemOf(body);
  check('R5-a 不给 constraint ⇒ 退回兜底输出要求（不空）',
    bare.includes(render.SPEECH_OUTPUT_REQUIREMENT), render.SPEECH_OUTPUT_REQUIREMENT);
}

/* ── R5-b/c：产品路（分层 system 覆盖）走同一道契约 ── */
const LEVELS = Object.fromEntries(['emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger', 'emo_surprise', 'emo_relief', 'emo_approach', 'emo_distance'].map((dim) => [dim, 0.5]));
const READINGS = {
  s3: { status: 'produced', value: ['emo_valence', 'emo_ambivalence', 'emo_arousal'].map((id) => ({ id, status: 'computed', value: 0.1, reason: null })) },
  s6: { status: 'produced', value: { values: { emo_joy: 0.5, emo_sadness: 0.1 } } },
  s7: { status: 'produced', value: { step: { after: { aff_intimacy: 0.5, aff_commitment: 0.5, aff_trust: 0.5, aff_longing: 0.5, aff_attach_anx: 0.5, aff_attach_avo: 0.5 } } } },
  s11: { status: 'produced', value: { profile: expr.NEUTRAL_EXPRESSION_BASELINE } },
  s12: { status: 'produced', value: { section: '山里的清晨。' } },
  s14: { status: 'produced', value: { deadline: { __kind: 'timestamp', epochSeconds: 1700000600 } } },
};
const TURN = {
  archive: { blocks: { trait: '话不多。', identity: '蓝鲸娘。', address_terms: '主人', user: '程序员。', drive: '安静。', notice_whitelist: '尾鳍。' } },
  sentence: '今天有点累。', constraint: CONSTRAINT,
};
const PROMPT_ENV = { model: 'single-source-fixture', clock: { nowMilliseconds: () => 1700000000000 }, writer: () => {} };

/** 从真实运行目录搭一份分层 system（只读；缺文件就记 gaps，不编）。 */
const layered = wire.buildPromptBlocksFromRuntime({ nowSeconds: 1767225600, queryText: '今天有点累' });
const layeredBase = layers.buildTurnBase(layered.blocks.filter((block) => block.layer === 'stable')).system;
check('R5-b 分层 system 非空（产品正文）', layeredBase.trim() !== '', `${String([...layeredBase].length)} 字`);

{
  const llm = { async complete() { return '嗯。'; } };
  const withLayers = await reply.composeReplyFromReadings(READINGS, llm, TURN, {
    prompts: PROMPT_ENV, expression: { restingLevels: LEVELS, prevLevels: LEVELS }, systemPrompt: layeredBase,
  });
  const system = withLayers.request?.system ?? '';
  /* 产品 system ＝ 契约正文 ＋ 判据段（〔T2 收口〕保留的说话规则）；无找人端口 ⇒ 不再加那一段。 */
  const expected = [render.speechSystemOf(layeredBase, CONSTRAINT), judge.judgeRulesSection()].join('\n\n');
  check('R5-b 产品 system＝契约(分层正文, constraint)＋判据段（逐字）',
    system === expected, `实得 ${String([...system].length)} 字／应得 ${String([...expected].length)} 字`);
  check('R5-b 第 ④ 块的 constraint 真进了 system（改前被分层覆盖吞掉）', system.includes(CONSTRAINT));
  check('R5-c system 里没有四块骨架段名（只有一套 system）',
    !system.includes('=== 一 ') && !system.includes('=== 六 '), system.slice(0, 60));
}

/* ── R5-d：旧件在源码里 0 引用 ── */
{
  const files = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, name.name);
      if (name.isDirectory()) { if (name.name !== 'node_modules' && !name.name.startsWith('.')) walk(full); }
      else if (name.name.endsWith('.ts')) files.push(full);
    }
  };
  walk(path.join(ROOT, 'app', 'src'));
  const hits = files.filter((file) => {
    const text = fs.readFileSync(file, 'utf8');
    return text.includes('assembleInferencePrompt') || text.includes('renderL0');
  }).filter((file) => !file.endsWith('archive-age.ts'));
  check('R5-d 源码里 assembleInferencePrompt／renderL0 只剩注释级提及（0 个 import 引用）',
    hits.every((file) => !/^import .*(assembleInferencePrompt|renderL0)/mu.test(fs.readFileSync(file, 'utf8'))),
    hits.map((file) => path.relative(ROOT, file)).join('／'));
}

/* ── R3-a：l0 的两条规则已迁进分层规则块 ── */
{
  const rules = layered.blocks.find((block) => block.id === 'stable-rules');
  check('R3-a 「你要做的」的两条规则在分层规则块里',
    String(rules?.text).includes('表达不求简洁') && String(rules?.text).includes('你自己选择是否服从用户'),
    String(rules?.text).slice(0, 80));
  check('R3-a 工具清单仍来自注册表（分层工具块）',
    String(layered.blocks.find((block) => block.id === 'stable-tools')?.text).includes('memory.recall'));
}

/* ── R3-b：现在几岁（周年口径）仍在；缺时刻不写 ── */
{
  const lines = age.archiveIdentityLinesOf({ sex: '女', bornAt: '2006-03-04', ageAtBirth: '18' }, 1767225600);
  check('R3-b 有创生日期＋年龄＋时刻 ⇒ 写出「现在是X岁」',
    lines.some((line) => /^现在是\d+岁$/u.test(line)), JSON.stringify(lines));
  check('R3-b 缺时刻 ⇒ 不写岁数（不拿当前时间顶）',
    !age.archiveIdentityLinesOf({ bornAt: '2006-03-04', ageAtBirth: '18' }, undefined).some((line) => line.startsWith('现在是')));
  check('R3-b 周年口径：差一天不算满一年',
    age.nowAgeOf('2006-03-04', 18, new Date('2026-03-03T00:00:00Z')) === 37
      && age.nowAgeOf('2006-03-04', 18, new Date('2026-03-04T00:00:00Z')) === 38,
    [age.nowAgeOf('2006-03-04', 18, new Date('2026-03-03T00:00:00Z')), age.nowAgeOf('2006-03-04', 18, new Date('2026-03-04T00:00:00Z'))].join('／'));
  check('R3-b 创生日期渲染成中文年月日', lines.some((line) => line === '创生日期：2006年3月4日'), JSON.stringify(lines));
}

console.log(`\nRESULT: ${bad === 0 ? 'ALL OK' : `BAD(${String(bad)})`}｜checks=${String(checks)}`);
console.log(bad === 0 ? `PROMPT-SYSTEM PASS checks=${String(checks)}` : 'PROMPT-SYSTEM FAIL');
process.exitCode = bad === 0 ? 0 : 1;
