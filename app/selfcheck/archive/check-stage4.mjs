#!/usr/bin/env node
/**
 * app/selfcheck/check-stage4.mjs —— 阶段 4 **单进程自检**(R-005)
 *
 * 覆盖 spec-stage4 的四条冻结验收:
 * 1. **零 token**(§2.1):静态(世界/感知的导入图:模型端口与适配器 0 处;适配层 0 处)
 *    ＋ 运行时(**模型调用计数出现在产出里**且为 0);
 * 2. **天气真的在变**(§2.2):窗口内天气取值集合 ≥ 2;
 * 3. **离线可精确重放**(§2.3):同锚点＋同种子＋同**事件时刻序列**,两次运行**逐字节相同**(零容差);
 *    （原写「同 tick 序列」;**原为 tick、现为事件驱动（2026-10-15 所有者裁定）** ⇒ tick 刻度已删。）
 * 4. **双向无边**(§4):世界→角色 0 边、角色→世界 0 边;世界推进前后**角色侧状态/源码哈希不变**。
 *
 * 负控制:权重表为空 ⇒ 抛错(R9);换种子 ⇒ 序列改变;**合成一条违规边 ⇒ 分类器必须报出**。
 * 运行顺序:① tsc -p app/tsconfig.build.json ② node app/selfcheck/check-stage4.mjs
 * 退出码:0 通过 · 1 有断言不通过 · 2 前置条件不满足。
 */

import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildImportGraph, classify, specifierTarget } from './lib/import-graph.mjs';

const DIST = new URL('../dist/', import.meta.url);
const DATA = new URL('../data/', import.meta.url);
const FIXTURE = new URL('./fixtures/world-window.json', import.meta.url);
const ANCHOR = new URL('../data/world-anchor.minimal.json', import.meta.url);
const ROLE_STATE = new URL('../data/role-state.snapshot.json', import.meta.url);
const SRC = fileURLToPath(new URL('../src/', import.meta.url));

let runWorld;
let perceiveWindow;
let advanceEventChain;
try {
  ({ runWorld } = await import(new URL('core/world/index.js', DIST).href));
  ({ perceiveWindow } = await import(new URL('core/perception/index.js', DIST).href));
  // 锚点链在**事件入口侧**（`core/event/anchor.js`）—— 世界侧不许 import 角色侧（§4 双向无边）。
  ({ advanceEventChain } = await import(new URL('core/event/anchor.js', DIST).href));
} catch (error) {
  console.error(`[selfcheck] 前置条件不满足:无法加载 dist(${error && error.message ? error.message : String(error)})`);
  process.exit(2);
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');

const anchorText = readFileSync(fileURLToPath(ANCHOR), 'utf8');
const anchorRaw = JSON.parse(anchorText);
const fixture = JSON.parse(readFileSync(fileURLToPath(FIXTURE), 'utf8'));
const anchor = { seed: anchorRaw.anchor.seed, opaque: anchorRaw.anchor.opaque ?? {} };
const baseInputs = {
  anchor,
  events: advanceEventChain(fixture.initialEpochSeconds, fixture.eventEpochSeconds),
  weatherWeights: fixture.weatherWeights,
  eventWeights: fixture.eventWeights,
  anchorSha256: sha256(anchorText),
  modelCallCount: 0,
};
const roleStateText = readFileSync(fileURLToPath(ROLE_STATE), 'utf8');

// ─────────── 1 · 零 token ───────────
const graph = buildImportGraph({ root: SRC });
check(
  '1a 零 token · 静态:世界/感知 → 模型端口或适配器 = 0 处',
  graph.worldToModel.length === 0,
  `worldToModel=${graph.worldToModel.length};扫描文件=${graph.fileCount}(口径见 lib/import-graph.mjs)`,
);
check(
  '1b 零 token · 静态:世界/感知 → 角色或宿主 = 0 处',
  graph.stage4ToHost.length === 0,
  `stage4ToHost=${graph.stage4ToHost.length}`,
);
const record = runWorld(baseInputs);
check(
  '1c 零 token · 运行时:模型调用计数**出现在产出里**且为 0',
  Object.prototype.hasOwnProperty.call(record, 'modelCallCount') && record.modelCallCount === 0,
  `modelCallCount=${record.modelCallCount}(探针未被交给世界;证明力限于"世界侧没有接线")`,
);

// ─────────── 2 · 天气真的在变 ───────────
check(
  '2 天气在变 · 窗口内天气取值集合 ≥ 2',
  record.weatherValueSet.length >= 2,
  `取值集合=[${record.weatherValueSet.join(', ')}] · 事件=${record.eventCount}（窗口总 Δt=${record.elapsedWindowSeconds}s）`,
);

// ─────────── 3 · 离线可精确重放(进程内) ───────────
// Lead 裁定 1/2/3/4 的断言
check('裁定1 · 零 token 静态范围已写入口径(防按字面读)', String(record.zeroTokenScope).includes('world') && String(record.zeroTokenScope).includes('不含全 app/src 字面全集'), record.zeroTokenScope.slice(0, 48) + '…');
check(
  '裁定2 · types 为共用形状类,且世界侧无「命名疑似角色侧」的共用形状引用',
  classify('types/world.ts') === 'shared' && graph.worldSharedRoleSuspects.length === 0,
  `同类=${classify('types/world.ts')} 疑似=${graph.worldSharedRoleSuspects.length}`,
);
check('裁定3 · 三处桩已显式标注并登记「收尾前必补转述」', record.shapeStatus.worldStateFields === '桩 · 形状未转述' && record.shapeStatus.perceptionSixSteps === '桩 · 形状未转述' && record.shapeStatus.anchorSevenFields === '桩 · 形状未转述' && record.shapeStatus.registeredAs.includes('收尾前必补转述'), record.shapeStatus.registeredAs);
check('裁定4 · 角色侧状态替身带标「测试输入」与触发条件', roleStateText.includes('测试输入') && roleStateText.includes('trigger') && roleStateText.includes('真实状态落盘后'), '标注+触发条件在场');
const record2 = runWorld(baseInputs);
check(
  '3 重放 · 同锚点＋同种子＋同窗口 ⇒ 两次产出逐字节相同(零容差)',
  JSON.stringify(record) === JSON.stringify(record2),
  `两次 SHA-256(${sha256(JSON.stringify(record)).slice(0, 12)}…) 相同`,
);
// ⚠️ **旧断言已失效（原为 tick、现为事件驱动，2026-10-15 所有者裁定）**：
//     原 `record.tickSeconds === 3600 && record.windowDeclaration.includes(String(record.windowTicks))`
//     —— `tickSeconds`／`windowTicks` 两个字段**已随 tick 删除而消失** ⇒ 本条件**改写**为
//     「事件条数 ＋ 总 Δt 已在产出中声明」，不再断言「一格 = 3600 秒」这档已删契约。
check(
  '3b 重放 · 事件条数与总 Δt**已在产出中声明**（原「tick 时长＝3600」断言已失效）',
  record.eventCount === fixture.eventEpochSeconds.length &&
    record.windowDeclaration.includes(String(record.eventCount)) &&
    record.windowDeclaration.includes(String(record.elapsedWindowSeconds)) &&
    record.provenance.windowKind.includes('测试输入'),
  record.windowDeclaration,
);
const otherSeed = runWorld({ ...baseInputs, anchor: { ...anchor, seed: `${anchor.seed}-2` } });
check(
  '3c/负控制 · 换种子 ⇒ 序列改变(种子确实在起作用)',
  JSON.stringify(otherSeed.observations) !== JSON.stringify(record.observations),
  `原种子首 3 事件=[${record.observations.slice(0, 3).map((item) => item.weather).join(',')}] 换种子=[${otherSeed.observations.slice(0, 3).map((item) => item.weather).join(',')}]`,
);
let emptyThrew = false;
try {
  runWorld({ ...baseInputs, weatherWeights: [] });
} catch {
  emptyThrew = true;
}
check('3d/负控制 · 天气权重为空 ⇒ 抛错(R9:不真空通过)', emptyThrew, '空权重被拒');

// ─────────── 4 · 双向无边 ───────────
check(
  '4a 双向无边 · 静态:世界 → 角色 = 0 处',
  graph.worldToRole.length === 0,
  `worldToRole=${graph.worldToRole.length};世界文件=${graph.worldFiles.length} 角色文件=${graph.roleSideFiles.length}`,
);
check(
  '4b 双向无边 · 静态:角色 → 世界内部实现 = 0 处',
  graph.roleToWorld.length === 0,
  `roleToWorld=${graph.roleToWorld.length}`,
);
{
  // 运行侧:推进整段窗口前后,角色侧状态文件与角色侧源码树哈希必须不变
  const before = sha256(readFileSync(fileURLToPath(ROLE_STATE), 'utf8'));
  const roleTreeBefore = sha256(
    [...graph.roleSideFiles].sort().map((file) => `${file}:${sha256(readFileSync(join(SRC, file), 'utf8'))}`).join('\n'),
  );
  runWorld(baseInputs);
  const after = sha256(readFileSync(fileURLToPath(ROLE_STATE), 'utf8'));
  const roleTreeAfter = sha256(
    [...graph.roleSideFiles].sort().map((file) => `${file}:${sha256(readFileSync(join(SRC, file), 'utf8'))}`).join('\n'),
  );
  check('4c 双向无边 · 运行后角色侧状态文件哈希不变', before === after, `前 ${before.slice(0, 12)}… 后 ${after.slice(0, 12)}…`);
  check('4d 双向无边 · 运行后角色侧源码树哈希不变', roleTreeBefore === roleTreeAfter, `前 ${roleTreeBefore.slice(0, 12)}… 后 ${roleTreeAfter.slice(0, 12)}…`);
  check('4e 双向无边 · 角色侧状态替身已标「测试输入」', roleStateText.includes('测试输入') && roleStateText.includes('notProductData'), '标注存在');
}
// 负控制:合成一条「世界 → 角色」的违规边 ⇒ 分类器必须报出
{
  const dir = mkdtempSync(join(tmpdir(), 'stage4-graph-'));
  const worldFile = join(dir, 'core', 'world', 'bad.ts');
  const roleFile = join(dir, 'core', 'bad.ts');
  try {
    const { mkdirSync } = await import('node:fs');
    mkdirSync(join(dir, 'core', 'world'), { recursive: true });
    writeFileSync(worldFile, "import { x } from '../bad.js';\n", 'utf8');
    writeFileSync(roleFile, 'export const x = 1;\n', 'utf8');
    const badGraph = buildImportGraph({ root: dir, files: [worldFile, roleFile] });
    check(
      '4f/负控制 · 合成「世界 → 角色」违规边 ⇒ 分类器报出',
      badGraph.worldToRole.length === 1 && classify('core/world/bad.ts') === 'world' && specifierTarget('core/world/bad.ts', '../bad.js') === 'core/bad.js',
      `worldToRole=${badGraph.worldToRole.length}`,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// ─────────── 5 · 感知层(中性) ───────────
{
  const observations = perceiveWindow(record.observations.slice(0, 3));
  check(
    '5 感知层 · 中性搬运:三项产出在场、且不含情绪/感情字样',
    observations.length === 3 &&
      observations.every((obs) => obs.environment !== '' && Array.isArray(obs.noticedEvents)) &&
      !/情绪|感情|心情|好坏/.test(JSON.stringify(observations)),
    `样本:${observations[0].environment} · 调制键=${Object.keys(observations[0].modulation).join(',')}`,
  );
}

for (const r of results) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`[selfcheck-stage4] ${results.length - failed}/${results.length} 通过`);
console.log(`[selfcheck-stage4] 读数随附:锚点 SHA-256=${sha256(anchorText)};窗口夹具 SHA-256=${sha256(readFileSync(fileURLToPath(FIXTURE), 'utf8'))}`);
process.exitCode = failed === 0 ? 0 : 1;
