#!/usr/bin/env node
/**
 * app/selfcheck/import-graph.mjs —— 依赖图快照**运行器**(阶段 4 取证,R-015)
 *
 * 写出 `app/data/import-graph.snapshot.json`(含 SHA-256 由调用方另行计算)。
 * **R9**:先断言「扫描到的文件数 > 0」且「世界侧/角色侧文件数 > 0」,否则直接失败。
 * **R-008 口径**:见 `./lib/import-graph.mjs` 文件头(含注释与字符串字面量;`.ts` 含 `.d.ts`)。
 */

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildImportGraph } from './lib/import-graph.mjs';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const OUT = fileURLToPath(new URL('../data/import-graph.snapshot.json', import.meta.url));

const graph = buildImportGraph({ root: SRC });

console.log(`[graph] 扫描文件数=${graph.fileCount}(预期 > 0)`);
console.log(`[graph] world=${graph.worldFiles.length} perception=${graph.perceptionFiles.length} role=${graph.roleSideFiles.length} host=${graph.hostFiles.length}`);
if (graph.fileCount === 0) {
  console.error('[graph] 扫描到 0 个文件 —— 拒绝继续(R9)');
  process.exit(1);
}
if (graph.worldFiles.length === 0 || graph.roleSideFiles.length === 0) {
  console.error(`[graph] world=${graph.worldFiles.length} role=${graph.roleSideFiles.length} —— 分类疑似失效,停止(R9)`);
  process.exit(1);
}

console.log(`[graph] 零 token 静态范围=${graph.zeroTokenScope}`);
console.log(`[graph] 世界→角色=${graph.worldToRole.length}(须 0) 角色→世界=${graph.roleToWorld.length}(须 0)`);
console.log(`[graph] 世界/感知→模型=${graph.worldToModel.length}(须 0) 世界/感知→角色或宿主=${graph.stage4ToHost.length}(须 0)`);
console.log(`[graph] 世界侧引用的共用形状中命名疑似角色侧=${graph.worldSharedRoleSuspects.length}(须 0)`);
console.log(`[graph] 日记→记忆=${graph.diaryToMemory.length}(须 0;阶段 5 §4:重读只刷新激活值,不写新记忆)`);
console.log(`[graph] 角色/世界/感知→模型=${graph.roleToModel.length} 裸包=${graph.bareFromCore.length}`);

writeFileSync(OUT, `${JSON.stringify(graph, null, 2)}\n`, 'utf8');
console.log(`[graph] 已写出 ${OUT}`);
process.exitCode = graph.worldToRole.length === 0 && graph.roleToWorld.length === 0 && graph.worldToModel.length === 0 ? 0 : 1;
