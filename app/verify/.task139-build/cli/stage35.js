#!/usr/bin/env node
/**
 * cli/stage35.ts —— **依恋类型形状层**的留档入口（`task-35`）
 *
 * 做什么：调用 `core/compile/attachment.js` 的**纯形状**函数，把「四类名 ＋ 两坐标 ＋ 空表 ＋ 缺口」
 * 写成一份留档，供 `app/selfcheck/check-stage35.mjs` **独立机检**。
 *
 * **不做什么**：**不产生任何数值**（`Q-011` 暂缓、`G-028`／`G-008` 挂起）⇒ 留档里
 * **不允许出现任何数值型 JSON 值**（自检会用一条机械扫描来证明这一点）。
 *
 * 用法：`node app/dist/cli/stage35.js --out-dir <dir>`
 * 退出码：0 成功 · 2 用法错。
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';
import { writeRecordFile } from '../adapters/record-file.js';
import { ATTACHMENT_COORDINATE_SOURCE, ATTACHMENT_GAPS, ATTACHMENT_NOT_DONE, ATTACHMENT_TYPE_NAMES, ATTACHMENT_TYPE_SOURCE, attachmentCoordinateRows, attachmentDefaultTable, } from '../core/compile/attachment.js';
const USAGE = '用法: stage35 --out-dir <dir>';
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
    if (outDir === undefined || outDir.startsWith('--')) {
        throw new CliError(2, '缺少必填参数 --out-dir');
    }
    mkdirSync(outDir, { recursive: true });
    writeRecordFile(join(outDir, 'stage35-attachment-shape.json'), {
        structureNote: '**形状层(task-35)**：四类名照抄转述件(team/values-proposal-q005-attach.md §六 第 39 行)、' +
            '两坐标照抄权威登记(core/id-authority.ts L40–41)。**本层不含任何数值** —— ' +
            '出厂值粒度未定(Q-011 暂缓)、坐标区间未载(G-028)、类判定依赖原型库(G-008)。',
        provenance: {
            types: ATTACHMENT_TYPE_SOURCE,
            coordinates: ATTACHMENT_COORDINATE_SOURCE,
        },
        /** 四类名（逐字；顺序＝转述件顺序）。 */
        types: ATTACHMENT_TYPE_NAMES,
        /** 两坐标行：`range` 与 `defaultValue` 都是 `null`（未取到／未定 ⇒ 不拟）。 */
        coordinates: attachmentCoordinateRows(),
        /** 类 → 默认值表：**表在、数不在**。 */
        defaultTable: attachmentDefaultTable(),
        /** 缺口登记（不解决，只指向）。 */
        gaps: ATTACHMENT_GAPS,
        /** 本层明确不做的事。 */
        notDone: ATTACHMENT_NOT_DONE,
    });
    stdout.write(`[stage35] 四类=${ATTACHMENT_TYPE_NAMES.join('/')};坐标=${attachmentCoordinateRows().length} 行;` +
        `默认值表=${attachmentDefaultTable().length} 行(值全为 null);缺口=${ATTACHMENT_GAPS.length} 条\n`);
    exit(0);
}
catch (error) {
    const code = error instanceof CliError ? error.code : 4;
    stderr.write(`[stage35] ${error instanceof Error ? error.message : String(error)}\n`);
    exit(code);
}
