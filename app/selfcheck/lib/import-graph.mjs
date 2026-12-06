#!/usr/bin/env node
/**
 * app/selfcheck/lib/import-graph.mjs —— **依赖图快照**(阶段 4;取证用,R-015)
 *
 * 出处:`team/spec-stage4.md` §2.1(零 token 的静态判据)、§4(双向无边:出=世界不引角色;入=角色只允许感知层产出的类型)。
 *
 * ## R-008 口径(必须随读数一起报)
 * - 扫描范围:`app/src/**`;文件类型:`.ts`(**含 `.d.ts`**);
 * - **包含注释与字符串字面量**:是 —— 本扫描**不剔除注释**,故注释里出现 `Llm` 字样也会计入
 *   (宁可多计,不少计);
 * - 匹配:静态 `import ... from '<spec>'`、`export ... from '<spec>'`、动态 `import('<spec>')`。
 *
 * ## 分类
 * - `world`:`core/world/**`;**`perception`:`core/perception/**`;
 * - `shared`:`core/shared/**`(纯共享件)＋ `types/**`(角色侧形状);
 * - `role`:`core/**`(除 world/perception/shared);
 * - `host`:`adapters/**` ＋ `cli/**`(宿主侧;不参与"角色侧"判定,但单独报模型引用)。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** 从源码里抽出所有模块说明符(静态 / 再导出 / 动态)。 */
export function extractSpecifiers(source) {
  const found = [];
  const patterns = [
    /(?:^|\n)\s*import\s+[^'"()]*from\s*['"]([^'"]+)['"]/g,
    /(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g,
    /(?:^|\n)\s*export\s+[^'"()]*from\s*['"]([^'"]+)['"]/g,
    /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      found.push(match[1]);
    }
  }
  return [...new Set(found)];
}

/** 递归收集 `.ts`(含 `.d.ts`)。 */
export function collectTypeScriptFiles(root) {
  const out = [];
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== 'dist') stack.push(full);
      } else if (entry.isFile() && entry.name.endsWith('.ts')) {
        out.push(full);
      }
    }
  }
  return out.sort();
}

/** 分类一个源文件(相对 `app/src` 的 POSIX 风格路径)。 */
export function classify(relPath) {
  const posix = relPath.split(sep).join('/');
  if (posix.startsWith('core/world/')) return 'world';
  if (posix.startsWith('core/perception/')) return 'perception';
  if (posix.startsWith('adapters/') || posix.startsWith('cli/')) return 'host';
  // `core/shared/**` = **纯共享件**（无 I/O、无状态、无角色/世界 import 的纯函数/常量）：
  // 世界与角色都可依赖，故与 `types/**` 同类（`TASK-INV034-SHARED`，所有者已批）。
  if (posix.startsWith('core/shared/')) return 'shared';
  // `types/**` 是**共用形状**(不是角色逻辑,也不是世界内部实现)⇒ 单列一类,
  // 否则「世界 → types/world.ts」会被误判成「世界 → 角色」。
  if (posix.startsWith('types/')) return 'shared';
  return 'role';
}

/** 解析一个说明符指向的分类(`null` ＝ 相对文件,按目标文件判定;`'bare'` ＝ 裸包/内置)。 */
export function specifierTarget(fromRel, spec) {
  if (!spec.startsWith('.')) return 'bare';
  const base = fromRel.split(sep).join('/');
  const dir = base.split('/').slice(0, -1);
  const parts = [...dir, ...spec.split('/')];
  const stack = [];
  for (const part of parts) {
    if (part === '.' || part === '') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

/**
 * 建依赖图。
 * @param {{root: string, files?: readonly string[]}} options
 */
export function buildImportGraph(options) {
  const files = options.files ?? collectTypeScriptFiles(options.root);
  const nodes = files.map((file) => {
    const rel = relative(options.root, file);
    return { file: rel, kind: classify(rel), specifiers: extractSpecifiers(readFileSync(file, 'utf8')) };
  });
  const worldToRole = [];
  const roleToWorld = [];
  const roleToModel = [];
  const worldToModel = [];
  const stage4ToHost = [];
  const worldSharedRoleSuspects = [];
  let bareFromCore = [];

  for (const node of nodes) {
    for (const spec of node.specifiers) {
      const target = specifierTarget(node.file, spec);
      const targetKind = target === 'bare' || target === null ? target : classify(target);
      const isModel = /ports[\\/]llm/.test(spec) || /adapters[\\/]/.test(spec) || spec.includes('ports/llm');
      // Lead 裁定 2:世界侧引用的**共用形状**里,若其文件命名疑似属角色侧 ⇒ **单列标注**。
      if ((node.kind === 'world' || node.kind === 'perception') && targetKind === 'shared') {
        const basename = (target ?? '').split('/').pop() ?? '';
        if (/role/i.test(basename)) {
          worldSharedRoleSuspects.push(`${node.file} -> ${spec}(共用形状文件命名疑似属角色侧:${basename})`);
        }
      }
      if (node.kind === 'world' || node.kind === 'perception') {
        if (isModel) worldToModel.push(`${node.file} -> ${spec}`);
        if (targetKind === 'role' || targetKind === 'host') stage4ToHost.push(`${node.file} -> ${spec}`);
      }
      if (node.kind === 'world' && targetKind === 'role') worldToRole.push(`${node.file} -> ${spec}`);
      if (node.kind === 'role' && targetKind === 'world') roleToWorld.push(`${node.file} -> ${spec}`);
      if ((node.kind === 'role' || node.kind === 'world' || node.kind === 'perception') && isModel) {
        roleToModel.push(`${node.file} -> ${spec}`);
      }
      if ((node.kind === 'role' || node.kind === 'world' || node.kind === 'perception') && targetKind === 'bare') {
        bareFromCore.push(`${node.file} -> ${spec}`);
      }
    }
  }

  return {
    scannedRoot: options.root,
    /** Lead 裁定 1:零 token 的静态判定范围(防后人按字面读)。 */
    zeroTokenScope:
      '零 token 静态范围＝阶段 4 相关代码(app/src/core/world/** ＋ app/src/core/perception/**);' +
      '不含全 app/src 字面全集(阶段 1 既有的 ports/llm 引用不算本阶段违规)',
    fileCount: nodes.length,
    worldFiles: nodes.filter((node) => node.kind === 'world').map((node) => node.file),
    perceptionFiles: nodes.filter((node) => node.kind === 'perception').map((node) => node.file),
    roleSideFiles: nodes.filter((node) => node.kind === 'role').map((node) => node.file),
    hostFiles: nodes.filter((node) => node.kind === 'host').map((node) => node.file),
    edges: nodes.flatMap((node) => node.specifiers.map((spec) => `${node.file} -> ${spec}`)),
    worldToRole: worldToRole.sort(),
    roleToWorld: roleToWorld.sort(),
    roleToModel: roleToModel.sort(),
    worldToModel: worldToModel.sort(),
    worldSharedRoleSuspects: worldSharedRoleSuspects.sort(),
    /** 阶段 5 §4:日记 → 记忆 的边(**必须 0**;重读只刷新激活值、不写新记忆)。 */
    diaryToMemory: nodes
      .filter((node) => node.file.split(sep).join('/').startsWith('core/diary/'))
      .flatMap((node) =>
        node.specifiers
          .map((spec) => ({ spec, target: specifierTarget(node.file, spec) }))
          .filter((edge) => String(edge.target).split(sep).join('/').startsWith('core/memory'))
          .map((edge) => `${node.file} -> ${edge.spec}`),
      )
      .sort(),
    stage4ToHost: stage4ToHost.sort(),
    bareFromCore: bareFromCore.sort(),
  };
}
