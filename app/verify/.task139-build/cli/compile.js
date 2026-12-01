/**
 * cli/compile.ts —— **阶段 2 编译链的 CLI 宿主**(适配层)
 *
 * 一次调用 ＝ **一次真实编译**:读三份文件 → `compileChain` → 打印判定 →（可选）写留档。
 * 「两次编译」由此命令**跑两次**完成(两个独立进程),不是重跑比较层。
 *
 * ★ 单进程、零 spawn、零真实定时器;无时间戳、无随机 ⇒ 同一输入必得同一产出。
 * ★ **一致性边界**(所有者原则 / Lead 澄清):
 *   逐位一致**只适用于 AI 之后的本地程序部分**;AI 抽取结果**一次留档**,两次编译喂入同一份。
 *   AI 段的稳定性属**另一条判据**(抽取一致率),其阈值文档未载(**G-010**)⇒ 本轮不判。
 *
 * 退出码:0 成功跑完 · 2 用法错 · 4 输入文件/解析错。
 */
import { argv, exit, stderr, stdout } from 'node:process';
import { readArchiveJsonFile, readExtractionFile, readParametersFile } from '../adapters/compile-inputs.js';
import { writeRecordFile } from '../adapters/record-file.js';
import { EXTRACTOR_STABILITY_GAP, PRODUCTION_COUNT, compileChain } from '../core/compile/index.js';
const USAGE = `阶段 2 编译链(档案 → 证据 → 参数;一次调用＝一次真实编译)

用法:
  node app/dist/cli/compile.js --archive <档案.json> --extraction <抽取留档.json> \\
       --parameters <29项清单.json> [--record <留档.json>]

参数:
  --archive     档案文件(区块见 spec-stage2-appendix §5)
  --extraction  已记录的抽取结果(证据四类;见附录 §4)
  --parameters  29 项清单(标识符/量纲/取值范围;见附录 §3)
  --record      把本次产出写成留档(JSON)
  --help        打印本用法

一致性边界:逐位一致**只适用于 AI 之后的本地程序部分**;AI 产出一次留档、两次编译喂入同一份。
AI 段稳定性属另一条判据(${EXTRACTOR_STABILITY_GAP})⇒ 不判。

退出码:0 成功 · 2 用法错 · 4 输入文件/解析错。`;
class CliError extends Error {
    exitCode;
    constructor(exitCode, message) {
        super(message);
        this.exitCode = exitCode;
    }
}
function describe(error) {
    return error instanceof Error ? error.message : String(error);
}
function parseOptions(args) {
    const out = {};
    for (let i = 0; i < args.length; i += 1) {
        const token = args[i];
        if (!token.startsWith('--')) {
            throw new CliError(2, `无法识别的参数:${token}`);
        }
        const key = token.slice(2);
        const next = args[i + 1];
        if (next === undefined || next.startsWith('--')) {
            out[key] = true;
        }
        else {
            out[key] = next;
            i += 1;
        }
    }
    return out;
}
function needPath(raw, key) {
    const value = raw[key];
    if (typeof value !== 'string') {
        throw new CliError(2, `缺少参数 --${key}(见 --help)`);
    }
    return value;
}
function main(args) {
    const raw = parseOptions(args);
    if (raw['help'] === true || args.length === 0) {
        stdout.write(`${USAGE}\n`);
        return 0;
    }
    const archivePath = needPath(raw, 'archive');
    const extractionPath = needPath(raw, 'extraction');
    const parametersPath = needPath(raw, 'parameters');
    let archive;
    let extraction;
    let registry;
    try {
        archive = readArchiveJsonFile(archivePath);
        extraction = readExtractionFile(extractionPath);
        registry = readParametersFile(parametersPath);
    }
    catch (error) {
        throw new CliError(4, `输入文件错:${describe(error)}`);
    }
    const output = compileChain({
        archive,
        extraction,
        registry,
        independentSetCount: PRODUCTION_COUNT,
    });
    const lines = [
        `[compile] 项数=${output.items.length} 参数项=${output.counts.params} 文本块=${output.textBlocks.length} 独立集=${output.counts.independentSet}`,
        `[compile] 产出级指纹=${output.fingerprint}`,
        `[整数语义] ${output.integerSemantics.id} — ${output.integerSemantics.note}`,
        `[冻结] ${output.freeze.status}${output.freeze.reasons.length === 0 ? '' : ` — 原因:${output.freeze.reasons.join(' / ')}`}`,
        `[档案] ${output.archiveCheck.status.toUpperCase()} — ${output.archiveCheck.detail}`,
    ];
    for (const finding of output.archiveCheck.findings) {
        lines.push(`      · ${finding}`);
    }
    for (const check of output.checks) {
        lines.push(`[${check.id}] ${check.status.toUpperCase()} — ${check.detail}`);
        for (const finding of check.findings) {
            lines.push(`      · ${finding}`);
        }
    }
    for (const metric of output.degeneration) {
        lines.push(`[T4-${metric.key}] ${metric.status.toUpperCase()} — ${metric.metric}${metric.note === '' ? '' : `(${metric.note})`}`);
    }
    lines.push('[边界] 逐位一致只适用于 AI 之后的本地程序部分;AI 产出一次留档、两次编译喂入同一份。');
    lines.push(`[边界] AI 段稳定性 = 另一条判据(${EXTRACTOR_STABILITY_GAP})`);
    stdout.write(`${lines.join('\n')}\n`);
    if (typeof raw['record'] === 'string') {
        writeRecordFile(raw['record'], {
            recordVersion: 2,
            boundary: {
                bitIdentical: '只适用于 AI 之后的本地程序部分(本次比较的对象)',
                aiSide: 'AI 抽取结果一次留档;两次编译喂入同一份已记录结果 ⇒ 不要求 AI 输出逐位一致',
                extractorStability: `另一条判据(抽取一致率);${EXTRACTOR_STABILITY_GAP} ⇒ 不判`,
            },
            inputs: { archive: archivePath, extraction: extractionPath, parameters: parametersPath },
            output,
        });
    }
    return 0;
}
try {
    exit(main(argv.slice(2)));
}
catch (error) {
    if (error instanceof CliError) {
        stderr.write(`[cli] ${error.message}\n`);
        exit(error.exitCode);
    }
    stderr.write(`[cli] 未预期错误:${describe(error)}\n`);
    exit(1);
}
