#!/usr/bin/env node
/**
 * cli/stage100.ts —— **洞②接线演示 ＋ 留档**（`task-100`）
 *
 * 做什么：用**真实宿主**（`createPluginHost`）走一遍 装载 → 卸载，把
 * **痕迹账本**（`core/shell/trace.ts`：**只增不删**）在三个时点上的读数落成留档：
 * ① 装载后（`present=true`）② 卸载后（条目仍在、`present=false`、`usedAtEpochSeconds` 不变）
 * ③ **负控制**（人为删条 ⇒ 读数里该 id 消失）。
 *
 * ## 事件口径（**照单写明**）
 * **装载＝使用：本实现按"一个事件"处理**——`host.mount()` 成功即调 `recordUsage`。
 * **理由**：`core/plugin/**` 目前只有在 **mount／unmount** 上有钩子；"产出被采用"没有独立的触发点 ⇒
 * **分不清就先算一个事件**（`task-100` 第 1 条允许并**要求写明**）。
 *
 * ## 字段（按 `team/spec-plugin-paths.md` §2.3 的候选，**决定与理由**）
 * - `uninstalledAtEpochSeconds` ⇒ **不新增**：`trace.ts` 的 `TraceEntry.removedAtEpochSeconds` **已承载**同一语义
 *   （`trace.ts` L21／L47–L53）⇒ 新增会与制度层重复。
 * - `pluginName`／`whatItWasFor` ⇒ **不写进 `TraceEntry`**（那要改 `core/shell/trace.ts`，**不在本单写范围**），
 *   而是**落进本留档**（`plugin.pluginName`／`plugin.whatItWasFor`）⇒ 满足"新增字段必须在留档里可见"。
 *
 * ## 时钟
 * 注入式、**固定值**（**测试输入**，不是产品数值）：装载 `1759000000`／卸载 `1759001000`
 * —— 口径同 `stage95` 的 P5 演示；**core 不碰真实定时器**（R4）。
 *
 * 用法：`node app/dist/cli/stage100.js --out-dir <dir>`
 * 退出码：0 成功 · 2 用法错。
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';
import { writeRecordFile } from '../adapters/record-file.js';
import { createPluginHost } from '../core/plugin/index.js';
import { traceOf, traceReadings } from '../core/shell/trace.js';
const USAGE = '用法: stage100 --out-dir <dir>';
const MOUNT_AT = 1759000000; // 测试输入(固定);不是产品数值
const UNMOUNT_AT = 1759001000;
class CliError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
try {
    if (argv.includes('--help')) {
        stdout.write(`${USAGE}\n`);
        exit(0);
    }
    const outIndex = argv.indexOf('--out-dir');
    const outDir = outIndex === -1 ? undefined : argv[outIndex + 1];
    if (outDir === undefined || outDir.startsWith('--'))
        throw new CliError(2, '缺少必填参数 --out-dir');
    mkdirSync(outDir, { recursive: true });
    const manifest = {
        id: 'demo-trace-plugin',
        declaredLayer: '表达层',
        unloadPath: 'plugins/demo-trace-plugin',
        note: '示例插件:**团队构造 · 文档未载**(只用于痕迹接线演示;不是产品内容)',
    };
    // 注入式时钟(固定):每次动作前把它拨到该时点
    let clock = MOUNT_AT;
    const host = createPluginHost({ nowEpochSeconds: () => clock });
    // ① 装载(＝"使用"这个事件)
    const mountRecord = host.mount(manifest, (surface) => `${surface}\n[plugin:demo-trace-plugin]`, 'core-hash-not-compared-here');
    const ledgerAfterMount = host.traceLedger();
    const readingsAfterMount = traceReadings(ledgerAfterMount);
    const entryAfterMount = traceOf(ledgerAfterMount, manifest.id);
    // ② 卸载(只置 present=false;条目保留)
    clock = UNMOUNT_AT;
    const unmountResult = host.unmount(manifest.id, 'core-hash-not-compared-here');
    const ledgerAfterUnmount = host.traceLedger();
    const readingsAfterUnmount = traceReadings(ledgerAfterUnmount);
    const entryAfterUnmount = traceOf(ledgerAfterUnmount, manifest.id);
    // ③ 负控制:人为删条 ⇒ 读数里该 id 必须消失(检查侧据此判 FAIL)
    const ledgerWithEntryDeleted = ledgerAfterUnmount.filter((entry) => entry.id !== manifest.id);
    const readingsWithEntryDeleted = traceReadings(ledgerWithEntryDeleted);
    const deletedDetected = !readingsWithEntryDeleted.some((line) => line.includes(manifest.id));
    writeRecordFile(join(outDir, 'stage100-plugin-trace.json'), {
        structureNote: '**task-100 洞②接线**：宿主装载成功 ⇒ `recordUsage`；卸载 ⇒ `markAbsent`（`core/shell/trace.ts` 制度层：**条目只增不删**）。' +
            '**事件口径＝装载＝使用（一个事件）**——"产出被采用"无独立触发点，分不清就按一个事件（照单写明）。',
        plugin: {
            id: manifest.id,
            pluginName: '痕迹接线演示插件', // 候选字段(团队构造)⇒ 落进留档,不进 TraceEntry
            whatItWasFor: '演示"她用过它、它现在没了"这条痕迹在插件路径上被真的写下来', // 同上
        },
        clock: { mountAtEpochSeconds: MOUNT_AT, unmountAtEpochSeconds: UNMOUNT_AT, note: '固定测试输入(不是产品数值)' },
        decision: { mount: mountRecord.decision, unmount: unmountResult.decision },
        afterMount: { readings: readingsAfterMount, entry: entryAfterMount },
        afterUnmount: { readings: readingsAfterUnmount, entry: entryAfterUnmount },
        fieldDecision: {
            uninstalledAtEpochSeconds: '不新增(与 trace.ts 的 removedAtEpochSeconds 同义,避免与制度层重复)',
            pluginName: '落进本留档的 plugin.pluginName(不改 TraceEntry ⇒ 不动 core/shell/trace.ts)',
            whatItWasFor: '落进本留档的 plugin.whatItWasFor(同上)',
        },
        negativeControl: {
            name: '人为删条(把该 id 从账本里滤掉)',
            readings: readingsWithEntryDeleted,
            idStillPresent: !deletedDetected,
            deletedDetected,
            note: '**必须** deletedDetected=true;否则该检查看不见"被删条"(判据第⑬条)',
        },
    });
    stdout.write(`[stage100] 装载后 present=${String(entryAfterMount.present)};卸载后 present=${String(entryAfterUnmount.present)};` +
        `条目仍在=${String(readingsAfterUnmount.some((line) => line.includes(manifest.id)))};` +
        `usedAt 逐位不变=${String(entryAfterMount.usedAtEpochSeconds === entryAfterUnmount.usedAtEpochSeconds)};` +
        `删条可检出=${String(deletedDetected)}\n`);
    exit(0);
}
catch (error) {
    const code = error instanceof CliError ? error.code : 4;
    stderr.write(`[stage100] ${error instanceof Error ? error.message : String(error)}\n`);
    exit(code);
}
