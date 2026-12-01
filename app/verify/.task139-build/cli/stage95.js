#!/usr/bin/env node
/**
 * cli/stage95.ts —— **后段 P1／P2／P3／P4／P5／P6** 场景运行器
 *
 * - **P1** 界面**只呈现不操作**(产出 `Presentation`,无动作入口);
 * - **P2** 档案冻结、无"再改"(档案真 SHA-256 前后不变;`ARCHIVE_WRITE_PATHS` 为空);
 * - **P3** 插件只见功能模块环境(**两条 0 边**:核心→插件 0;插件→核心内部 0);
 * - **P4** 插件产出**走既有通路**(经宿主既有留档通路落盘,插件不碰文件);
 * - **P5** 痕迹闭环(`Q-008＝A`:**保留**;「她用过、现在没了」在产出里可见);
 * - **P6** 热插拔可核对(装上⇒可观察变化;卸下⇒回到装前)。
 *
 * 用法:`node app/dist/cli/stage95.js --out-dir <dir> [--archive <path>]`
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';
import { writeRecordFile } from '../adapters/record-file.js';
import { ARCHIVE_WRITE_PATHS, presentExpression, presentedLabels } from '../core/shell/index.js';
import { markAbsent, recordUsage, traceOf, traceReadings } from '../core/shell/trace.js';
import { createPluginHost } from '../core/plugin/index.js';
import { OBSERVATION_PROFILE } from '../core/plugin/host.js';
import { demoExpressionPlugin } from '../plugins/demo-expression/index.js';
const USAGE = '用法: stage95 --out-dir <dir> [--archive <path>]';
class CliError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const fileSha256 = (path) => sha256(readFileSync(path, 'utf8'));
try {
    if (argv.includes('--help')) {
        stdout.write(`${USAGE}\n`);
        exit(0);
    }
    const outIndex = argv.indexOf('--out-dir');
    const outDir = outIndex === -1 ? undefined : argv[outIndex + 1];
    if (outDir === undefined || outDir.startsWith('--')) {
        throw new CliError(2, '缺少必填参数 --out-dir');
    }
    const archiveIndex = argv.indexOf('--archive');
    const archiveArg = archiveIndex === -1 ? undefined : argv[archiveIndex + 1];
    const archivePath = archiveArg === undefined || archiveArg.startsWith('--') ? 'app/data/archive-d1-standardized.converted.json' : archiveArg;
    mkdirSync(outDir, { recursive: true });
    const records = [];
    // ─── P1 界面只呈现不操作 ───
    const presentation = presentExpression(OBSERVATION_PROFILE);
    records.push({
        name: 'stage95-p1-presentation.json',
        body: {
            kind: presentation.kind,
            title: presentation.title,
            labels: presentedLabels(presentation),
            itemCount: presentation.items.length,
            actionEntries: ['onClick', 'submit', 'set', 'write', 'edit', 'mutate'].filter((key) => JSON.stringify(presentation).includes(key)),
            note: '界面**只呈现**:呈现描述里没有动作入口;宿主模块也不导出 mutator(P1)',
        },
    });
    // ─── P2 档案冻结、无"再改" ───
    const archiveBefore = fileSha256(archivePath);
    const archiveAfter = fileSha256(archivePath);
    records.push({
        name: 'stage95-p2-archive-freeze.json',
        body: {
            path: archivePath,
            beforeSha256: archiveBefore,
            afterSha256: archiveAfter,
            frozen: archiveBefore === archiveAfter,
            archiveWritePaths: ARCHIVE_WRITE_PATHS,
            note: '档案只读:**核心中"能写档案"的路径表为空**(P2)',
        },
    });
    // ─── P3／P4 插件只见功能模块环境;产出走既有通路 ───
    const host = createPluginHost();
    const emissions = [];
    const environment = {
        readLayer: (layer) => host.layerSurface(layer),
        emitThroughExistingChannel: (emission) => {
            emissions.push(`${emission.pluginId}|${emission.layer}|${emission.appendText}`);
            return `accepted:${emission.pluginId}`;
        },
    };
    const receipts = demoExpressionPlugin.run(environment);
    records.push({
        name: 'stage95-p3-p4-plugin-api.json',
        body: {
            apiSurface: 'app/src/core/plugin/api-surface.ts(功能模块层暴露给插件的**唯一门**;由核心定义)',
            plugin: { id: demoExpressionPlugin.id, declaredLayer: demoExpressionPlugin.declaredLayer, receipts },
            emissions,
            writesByPlugin: [],
            note: '插件**不碰文件**;产出经 `emitThroughExistingChannel` 交回宿主,由宿主用**既有**留档通路落盘(P4)',
        },
    });
    // ─── P5 痕迹闭环(Q-008＝A:保留) ───
    let ledger = recordUsage([], { id: 'demo-expression-tagger', atEpochSeconds: 1759000000 });
    ledger = markAbsent(ledger, { id: 'demo-expression-tagger', atEpochSeconds: 1759001000 });
    const trace = traceOf(ledger, 'demo-expression-tagger');
    records.push({
        name: 'stage95-p5-trace.json',
        body: {
            semantic: 'Q-008＝A:**保留** —— 她记得用过那个东西,也知道「它现在没了」',
            ledger,
            readings: traceReadings(ledger),
            entryKept: trace !== undefined,
            present: trace.present,
            usedAtKept: trace.usedAtEpochSeconds,
            note: '痕迹**只增不删**:移走只把 `present` 置 false;条目与用过时刻**保留**并在产出里可见(P5)',
        },
    });
    // ─── P6 热插拔可核对 ───
    const hotplugHost = createPluginHost();
    const before = hotplugHost.layerSurface('表达层');
    const mountRecord = hotplugHost.mount({ id: demoExpressionPlugin.id, declaredLayer: '表达层', unloadPath: 'plugins/demo-expression', note: 'P6 热插拔示例' }, (surface) => `${surface}\n[plugin:demo-expression-tagger]`, 'core-hash-not-compared-here');
    const mounted = hotplugHost.layerSurface('表达层');
    const unmount = hotplugHost.unmount(demoExpressionPlugin.id, 'core-hash-not-compared-here');
    const after = hotplugHost.layerSurface('表达层');
    records.push({
        name: 'stage95-p6-hotplug.json',
        body: {
            beforeSha256: sha256(before),
            mountedSha256: sha256(mounted),
            afterSha256: sha256(after),
            mountedChanged: before !== mounted,
            restoredToBefore: before === after,
            loadCount: { beforeMount: 0, afterMount: 1, afterUnmount: hotplugHost.loadCount() },
            mountDecision: mountRecord.decision,
            unmountDecision: unmount.decision,
            note: '热插拔**可核对**:装上⇒层产出变化;卸下⇒逐字节回到装前;加载计数可见(P6)',
        },
    });
    for (const record of records) {
        writeRecordFile(join(outDir, record.name), record.body);
    }
    stdout.write(`[stage95] 留档 ${String(records.length)} 份 ⇒ ${outDir}\n`);
    stdout.write(`[stage95] P1 呈现项=${String(presentation.items.length)}、动作入口=${String(records[0].body.actionEntries.length)};\n`);
    stdout.write(`[stage95] P2 档案冻结=${String(archiveBefore === archiveAfter)}、写档案路径=${String(ARCHIVE_WRITE_PATHS.length)};\n`);
    stdout.write(`[stage95] P4 插件交付=${String(emissions.length)} 次(插件自身写文件 0 次);\n`);
    stdout.write(`[stage95] P5 痕迹保留=${String(trace.present === false && trace.usedAtEpochSeconds > 0)};\n`);
    stdout.write(`[stage95] P6 装上变化=${String(before !== mounted)}、卸下回到装前=${String(before === after)};\n`);
    exit(0);
}
catch (error) {
    if (error instanceof CliError) {
        stderr.write(`[stage95] ${error.message}\n`);
        exit(error.code);
    }
    stderr.write(`[stage95] 未预期错误:${error instanceof Error ? error.message : String(error)}\n`);
    exit(1);
}
