#!/usr/bin/env node
/**
 * cli/export-prompt.ts —— **导出「产品组装的提示」留档**(task-78;供真模型跑)
 *
 * 用途:把**产品自己组装好的、准备发给模型的请求**落盘,供外部一次性真模型运行使用
 * (`--record` 之外的独立能力;**不改任何既有产出**)。
 *
 * ★ **提示由产品代码产出**(`assembleInjection`),**不手写**;落盘时带**注入形态版本 id**。
 * ★ 输入值全部来自命令行/文件(不发明);`deadline` 必须是**绝对时刻**(策略以数据下传)。
 *
 * 用法:
 *   node app/dist/cli/export-prompt.js --archive <f> --state <f> --constraint <text> \
 *        --user <text> --deadline <epochSeconds> --out <f>
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { argv, exit, stderr, stdout } from 'node:process';
import { writeRecordFile } from '../adapters/record-file.js';
import { readArchiveFile, readStateFile } from '../adapters/file-inputs.js';
import { assembleInjection } from '../core/injection.js';
import { C_SECTION_IMPACT_NOTE, INJECTION_FORM_ID, INJECTION_FORM_VERSION } from '../core/provenance.js';
const USAGE = '用法: export-prompt --archive <f> --state <f> --constraint <text> --user <text> --deadline <epochSeconds> --out <f>';
class CliError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
/** 取一个必填的字符串参数(缺 ⇒ 用法错)。 */
function required(name) {
    const index = argv.indexOf(`--${name}`);
    const value = index === -1 ? undefined : argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
        throw new CliError(2, `缺少必填参数 --${name}`);
    }
    return value;
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
try {
    if (argv.includes('--help')) {
        stdout.write(`${USAGE}\n`);
        exit(0);
    }
    const archivePath = required('archive');
    const statePath = required('state');
    const constraint = required('constraint');
    const user = required('user');
    const deadlineSeconds = Number(required('deadline'));
    const outPath = required('out');
    if (!Number.isFinite(deadlineSeconds) || deadlineSeconds <= 0) {
        throw new CliError(2, `--deadline 必须是正的绝对时刻(秒),收到 ${String(deadlineSeconds)}`);
    }
    let archive;
    let state;
    const archiveText = readFileSync(archivePath, 'utf8');
    const stateText = readFileSync(statePath, 'utf8');
    try {
        archive = readArchiveFile(archivePath);
        state = readStateFile(statePath);
    }
    catch (error) {
        throw new CliError(4, `输入文件错:${error instanceof Error ? error.message : String(error)}`);
    }
    // ★ 提示由**产品代码**组装(不手写)
    const injection = assembleInjection(archive, state, constraint);
    const request = {
        system: injection.text,
        messages: [{ role: 'user', content: user }],
        deadline: { __kind: 'timestamp', epochSeconds: deadlineSeconds },
    };
    writeRecordFile(outPath, {
        injectionFormVersion: INJECTION_FORM_ID,
        injectionFormVersionNote: `${INJECTION_FORM_VERSION};${C_SECTION_IMPACT_NOTE}`,
        requestSentToModel: request,
        injectionSections: {
            archive: injection.sections.archive,
            expression: injection.sections.expression,
            constraint: injection.sections.constraint,
        },
        excluded: injection.excluded,
        provenance: {
            kind: '产品组装的提示留档(由 `assembleInjection` 产出,**非手写**)',
            archivePath,
            archiveSha256: sha256(archiveText),
            statePath,
            stateSha256: sha256(stateText),
            constraint,
            userNote: 'user 一行由调用方给(本次为测试输入);system(提示本体)完全由产品代码组装',
        },
        reproduce: `node app/dist/cli/export-prompt.js --archive ${archivePath} --state ${statePath} --constraint ${constraint} --user ${user} --deadline ${String(deadlineSeconds)} --out ${outPath}`,
    });
    stdout.write(`[export-prompt] 已写出 ${outPath}\n`);
    stdout.write(`[export-prompt] 形态版本=${INJECTION_FORM_ID};提示长度=${String(injection.text.length)} 字符;deadline=${String(deadlineSeconds)}\n`);
    exit(0);
}
catch (error) {
    if (error instanceof CliError) {
        stderr.write(`[export-prompt] ${error.message}\n`);
        exit(error.code);
    }
    stderr.write(`[export-prompt] 未预期错误:${error instanceof Error ? error.message : String(error)}\n`);
    exit(1);
}
