#!/usr/bin/env node
/**
 * cli/debug-page.ts —— **开发者调试页（第一批：概览＋单模块）**（`impl-debug`）
 *
 * 照 `app/reports/task-debug-design.md` §4 第 1 批实现：**只读，0 新接口**。
 * - 起本机服务 ⇒ **只用既有 12 条 GET**（`buildAllRoutes` 五组一字未改）；**不发任何 POST**；
 * - 渲染 `ui-api-debug.ts` 的页（**每项一句说明＋文件行号出处**）；缺项如实写「未定／读不到」；
 * - 产出 `<out-dir>/debug-page.html` ＋ `<out-dir>/debug-page.json`（读数与**实际请求清单**，供核验抓指纹）。
 *
 * 用法：`node app/dist/cli/debug-page.js --out-dir <dir> [--port N]`
 * 退出码：0 成功 · 2 用法错 · 4 取数失败。
 *
 * ## `F1` 清桩（R-031：改前 → 改后）
 * - **改前**：`:27` 引桩定义件（`adapters/` 下的那份）、`:113` `llm: 桩工厂()` ⇒ **加载期即拉桩**
 *   （本页只发 GET、从不调模型 ⇒ 桩只是被无端加载）。
 * - **改后**：`llm: createProductModel(...)`——真模型口（懒代理 `http://127.0.0.1:8089`，见 `cli/product-model.ts`；
 *   懒建 ⇒ 本页**零网络**）。**不改的**：只读面、7 条 GET、页与读数一字未动。
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';

import { writeRecordFile } from '../adapters/record-file.js';
import { createHostHttpGet } from '../adapters/http-post.js';
import { startLocalService } from '../adapters/local-service.js';
import { buildAllRoutes } from '../adapters/ui-api-all.js';
import type { InitSession } from '../adapters/ui-api.js';
import { PARAM_RANGE_BANDS, PARAM_RANGE_ENUMS, PARAM_RANGE_GAPS, PARAM_RANGE_TOTAL } from '../core/compile/param-ranges.js';
import { renderDebugPage, type DebugPageInput } from '../adapters/ui-api-debug.js';
import { collectRecordsFromDisk } from '../adapters/ui-api-debug-records.js';
import type { ExtractionRecord, ParameterSpec } from '../types/evidence.js';
// `F1`：产品路径不留桩 —— 换真模型口（懒建；本页从不调模型 ⇒ 零网络）。桩只在负控制脚本里。
import { createProductModel } from './product-model.js';
import { createPluginHost } from '../core/plugin/index.js';
import type { ClockSource } from '../ports/clock.js';
import { readSnapshot, readSnapshotRaw, SNAPSHOT_FILE } from '../core/snapshot.js';
// `X4`（总表 `M7`）：`gaps` 是**派生块**（盘上没有）⇒ 本页改取现算视图的 `gaps`，不再拿 `readSnapshot` 的「断面缺项」当它。
import { deriveSnapshotView } from '../core/derive/snapshot-view.js';
import { inputsOfSnapshot } from '../core/derive/slim.js';
// `X3`（总表 `M3`）：`/self/memory` 的配置不再写死空表 —— 与 `cli/ui-shell-self.ts` 同一个映射口。
import { readMemoryEntriesForSelfView } from '../adapters/memory-store.js';
import { RUNTIME_MEMORY_FILE } from '../adapters/turn-assembly.js';
import type { DebugSnapshotRead } from '../adapters/ui-api-debug.js';
// 〔H39·FC〕**装配自检**：`/turn` 的状态文件读点缺文件时会灭掉整轮（审计 `h39-C.md:35` ①-1）⇒ 起服务前核一遍。
import { assertStatePathExists } from './state-path-check.js';

const USAGE = '用法: debug-page --out-dir <dir> [--port N] [--records <记录目录或文件>] [--snapshot <断面文件>]';
const PAIRING_CODE = 'pair-debug-page';
const SESSION_TOKEN = 'sess-debug-page';
/** 固定时钟读数（测试输入；不是产品数值）。 */
const NOW = 1759005000;
/** 本页**只发这些 GET**（＝设计 §4 第 1 批的读面；恒不含任何 POST）。 */
const READS = ['/present/self', '/state/self', '/plugins', '/init/radar', '/init/world', '/self/memory', '/self/relation'] as const;

class CliError extends Error {
  constructor(readonly code: number, message: string) {
    super(message);
  }
}

/** 收一只 GET 的读数（失败 ⇒ 如实记 status 与空体，**不发明值**）。 */
async function fetchAll(get: (path: string) => Promise<{ status: number; body: unknown }>, statePath: string): Promise<{ fetches: string[]; bodies: (Record<string, unknown> | null)[] }> {
  const fetches: string[] = [];
  const bodies: (Record<string, unknown> | null)[] = [];
  for (const path of READS) {
    const target = path === '/state/self' ? `${path}?path=${encodeURIComponent(statePath)}` : path;
    const response = await get(target);
    fetches.push(`GET ${target} → ${String(response.status)}`);
    const result = (response.body as { result?: unknown } | null)?.result;
    bodies.push(response.status === 200 && typeof result === 'object' && result !== null ? (result as Record<string, unknown>) : null);
  }
  return { fetches, bodies };
}

/** 三桶的实读（照抄代码里的 `PARAM_RANGE_*`；**只读**，不进任何接口）。 */
function buckets(): { total: unknown; bands: readonly unknown[]; gaps: readonly unknown[]; enums: readonly unknown[] } {
  return { total: PARAM_RANGE_TOTAL, bands: PARAM_RANGE_BANDS, gaps: PARAM_RANGE_GAPS, enums: PARAM_RANGE_ENUMS };
}

try {
  if (argv.includes('--help')) {
    stdout.write(`${USAGE}\n`);
    exit(0);
  }
  const outIndex = argv.indexOf('--out-dir');
  const outDir = outIndex === -1 ? undefined : argv[outIndex + 1];
  if (outDir === undefined || outDir.startsWith('--')) throw new CliError(2, '缺少必填参数 --out-dir');
  const portIndex = argv.indexOf('--port');
  const port = portIndex === -1 ? 0 : Number(argv[portIndex + 1]);
  // **第二批（L3 原始记录层，只读）**：只读**盘上已落盘的**原始记录；不传 ⇒ 页面如实写「未落盘／读不到」。
  const recIndex = argv.indexOf('--records');
  const recordsPath = recIndex === -1 ? undefined : argv[recIndex + 1];
  const records = recordsPath === undefined ? undefined : collectRecordsFromDisk(recordsPath);
  mkdirSync(outDir, { recursive: true });

  const extraction = JSON.parse(readFileSync('app/data/extraction.sample-recorded.json', 'utf8')) as ExtractionRecord;
  const registry = (JSON.parse(readFileSync('app/data/parameters.json', 'utf8')) as { parameters: readonly ParameterSpec[] }).parameters;
  const statePath = 'app/selfcheck/fixtures/state-a.json';
  const session: InitSession = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const clock: ClockSource = { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) };
  // **当前断面（`snap-debug`）**：`--snapshot` 不给 ⇒ 规格 §一 的单一文件（缺文件 ⇒ 初始断面＋gaps，不是错误）；
  // 坏 JSON／坏 schema ⇒ `readSnapshot` 抛 ⇒ 本页**如实写「读不到＋原因」**，不降级成初始断面。
  const snapIndex = argv.indexOf('--snapshot');
  const snapshotPath = snapIndex === -1 ? SNAPSHOT_FILE : argv[snapIndex + 1] ?? '';
  let snapshotRead: DebugSnapshotRead;
  try {
    // `X4`（`M7`）：**`gaps` 取现算视图**（`deriveSnapshotView(...).gaps`），与 `readDerivedSnapshot`／
    //   `withSnapshotView` 同一条产出路径；`readSnapshot` 自带的那份「断面缺项」数组**不是**派生块 `gaps`。
    //   断面文件不存在（＝初始断面）⇒ 沿用 `readSnapshot` 的初始断面＋它自己的缺口（与本页改前同形，不新造错误）。
    const disk = readSnapshot(snapshotPath, clock);
    const rawForGaps = readSnapshotRaw(snapshotPath);
    const gaps = rawForGaps === null ? disk.gaps : deriveSnapshotView(inputsOfSnapshot(rawForGaps)).gaps;
    snapshotRead = { path: snapshotPath, snapshot: { ...disk, gaps } };
  } catch (error) {
    snapshotRead = { path: snapshotPath, reason: error instanceof Error ? error.message : String(error) };
  }
  const host = createPluginHost({ nowEpochSeconds: () => NOW });
  host.mount({ id: 'debug-page-plugin', declaredLayer: '记忆层', unloadPath: 'plugins/debug-page-plugin', note: '团队构造·演示插件' }, (surface) => `${surface}\n[plugin:debug-page-plugin]`, 'test-core-hash');
  // `X3`（总表 `M3`）：本页的 `/self/memory` 配置改前也写死空表（`memoryLibrary: []`）⇒ 恒 0 条；
  // 改后与 `cli/ui-shell-self.ts` 用**同一个**映射口读真库（本页只是另一个装配点，不另立口径）。
  const selfMemoryView = readMemoryEntriesForSelfView(RUNTIME_MEMORY_FILE);

  // 〔H39·FC〕**起服务之前的状态文件自检**（`h39-C.md:39` 第 1 项）：读点＝`/turn` 的 `readStateFile(config.statePath)`；
  // 缺文件 ⇒ 整轮 `stopped='error'`、游标不前移（`h39-C.md:35`）。本页只发 GET，但装配的是**同一个**
  // `buildAllRoutes` ⇒ 同一份配置的缺陷在这里拦下，比等到 `/turn` 那一刻 500 早。本件**不造文件**。
  assertStatePathExists(statePath, 'cli/debug-page');

  const service = await startLocalService({
    host: '127.0.0.1',
    port: Number.isFinite(port) ? port : 0,
    sessionToken: SESSION_TOKEN,
    pairingCode: PAIRING_CODE,
    routes: buildAllRoutes({
      host,
      statePath,
      irreversibleNotice: { text: '（本页不用）', frozenFile: 'team/spec-ui.md', frozenSha256: '' },
      extraction,
      registry,
      independentSetCount: 32,
      session,
      // `F1`：真模型口（懒建；本页不调 ⇒ 不发任何请求）。桩不在这条路上。
      llm: createProductModel({ nowMilliseconds: () => Date.now() }),
      clock,
      serviceId: 'dsh-local-service',
      hosts: [],
      handshakePath: '/handshake',
      protocolVersion: 'v0.1',
      diaryLibrary: [],
      memoryLibrary: selfMemoryView.entries as never,
      memorySourceNote: selfMemoryView.sourceNote,
      memoryViewGaps: selfMemoryView.gaps,
      memoryConfig: { initialActivation: 1, retrievalThreshold: 0.5, activationDecayExponent: 1, usageBoost: 1 },
      activationAtEpochSeconds: NOW,
      relationStage: { status: 'undetermined', current: null, reason: '关系阶段需 stageAxes（Q-011 未定）与 stageBoundaries（G-012 未载）⇒ **判不了**', gap: 'Q-011 / G-012', landsOn: 'core/numeric/eight-steps.ts ratchetStage(L167)' },
      recentLimit: 5,
    }),
  });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const httpGet = createHostHttpGet();
  const get = async (path: string): Promise<{ status: number; body: unknown }> => {
    const response = await httpGet(`${base}${path}`, { authorization: `Bearer ${SESSION_TOKEN}` });
    let body: unknown = response.body;
    try {
      body = JSON.parse(response.body);
    } catch {
      body = response.body;
    }
    return { status: response.status, body };
  };

  const { fetches, bodies } = await fetchAll(get, statePath);
  const [present, state, , , world, memory, relation] = bodies;
  const input: DebugPageInput = {
    epochSeconds: NOW,
    fetches,
    present: present as DebugPageInput['present'],
    state: state as DebugPageInput['state'],
    radar: buckets() as DebugPageInput['radar'],
    world: world as DebugPageInput['world'],
    memory: memory as DebugPageInput['memory'],
    relation: relation as DebugPageInput['relation'],
    records,
    snapshot: snapshotRead,
  };
  const html = renderDebugPage(input);
  writeFileSync(join(outDir, 'debug-page.html'), html, 'utf8');
  await service.close();

  writeRecordFile(join(outDir, 'debug-page.json'), {
    note: '**impl-debug 第一批＋第二批**：概览／单模块／**原始记录层（只读）**；**只发既有 GET，页面无写入口**；每项一句说明来自 `ui-api-debug-dict.ts`。',
    reads: READS,
    fetches,
    statuses: fetches.map((line) => Number(line.split(' → ')[1])),
    /** **写入口计数**：本页发的写请求＝0；服务端 `WRITE_ACTIONS` 仍恰 5 条（未改）。 */
    writes: [] as readonly string[],
    writeActionsCount: 5,
    /** 第二批：L3 记录层**只读**读回（无 `--records` ⇒ `stored:false`＋原因，**不发明记录**）。 */
    recordsRead: records ?? null,
    recordsNote: '记录层只读盘上文件；**本单不新增写入口、不新增路由**（每轮落盘归既有写入口 POST /turn，见 design §4 第 2 批）。',
    htmlBytes: html.length,
    bucketsRead: buckets(),
    worldRead: world ?? null,
    memoryRead: memory ?? null,
    relationRead: relation ?? null,
    /** **当前断面**：页面同源的读回（**不存值副本**——§二 规则 1「数值只在此文件」）。 */
    snapshotRead: { path: snapshotPath, read: snapshotRead.snapshot !== undefined, reason: snapshotRead.reason ?? null,
      schema: snapshotRead.snapshot?.schema ?? null, atEpochSeconds: snapshotRead.snapshot?.at?.epochSeconds ?? null,
      turn: snapshotRead.snapshot?.turn ?? null, gapsCount: snapshotRead.snapshot?.gaps.length ?? null },
  });
  stdout.write(`[debug-page] GET=${String(fetches.length)}（POST=0）；状态=${fetches.map((line) => line.split(' → ')[1] ?? '?').join(',')}；html=${String(html.length)} 字节；记录层=${records?.stored === true ? `stored ${String(records.records.length)} 条` : '未落盘／未给'}；写入口=0／服务端仍 5\n`);
  exit(0);
} catch (error) {
  const code = error instanceof CliError ? error.code : 4;
  stderr.write(`[debug-page] ${error instanceof Error ? error.message : String(error)}\n`);
  exit(code);
}
