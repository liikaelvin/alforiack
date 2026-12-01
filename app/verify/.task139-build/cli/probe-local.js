#!/usr/bin/env node
/**
 * cli/probe-local.ts —— **产品 → 本地模型 真联通**(task-76 第 5 项;端到端)
 *
 * ## 这条命令证明什么
 * **产品自己的代码**(本 CLI ＋ `adapters/http-post.ts` ＋ `adapters/model-remote.ts`)
 * 真的向**宿主给定的端点**发了一次请求,并把**请求与响应原文**落盘。**不是 curl、不是外部进程。**
 *
 * ## 留档里的「产品特征位」(供独立验收判"谁发的")
 * `recordVersion`／`producedBy`(产品 CLI 路径)／`systemSha256`(与产品提示断面**逐字一致**)／
 * `clockSource`(产品**注入**的墙钟)／`httpClient`(产品自有客户端)／端点与模型名由命令行传入。
 *
 * ## 用法
 *   node app/dist/cli/probe-local.js --prompt <prompt-instance-v2.json> --url <http://127.0.0.1:8086/v1/chat/completions> \
 *        --model <name> --key <credentialEnvName> --deadline <epochSeconds> --out <record.json>
 * 退出码:0 收到响应(无论 HTTP 状态) · 3 产品客户端失败(含超时/拒连;**原文入留档**) · 2 用法错 · 4 输入错
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { argv, exit, stderr, stdout } from 'node:process';
import { writeRecordFile } from '../adapters/record-file.js';
import { createHostHttpPost } from '../adapters/http-post.js';
import { createRemoteModel } from '../adapters/model-remote.js';
const USAGE = '用法: probe-local --prompt <f> --url <http url> --model <name> --key <credentialEnvName> --deadline <epochSeconds> --out <f>';
class CliError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
function required(name) {
    const index = argv.indexOf(`--${name}`);
    const value = index === -1 ? undefined : argv[index + 1];
    if (value === undefined || value.startsWith('--')) {
        throw new CliError(2, `缺少必填参数 --${name}`);
    }
    return value;
}
try {
    if (argv.includes('--help')) {
        stdout.write(`${USAGE}\n`);
        exit(0);
    }
    const promptPath = required('prompt');
    const url = required('url');
    const model = required('model');
    const keyName = required('key');
    const deadlineSeconds = Number(required('deadline'));
    const outPath = required('out');
    if (!Number.isFinite(deadlineSeconds) || deadlineSeconds <= 0) {
        throw new CliError(2, `--deadline 必须是正的绝对时刻(秒),收到 ${String(deadlineSeconds)}`);
    }
    const promptText = readFileSync(promptPath, 'utf8');
    const prompt = JSON.parse(promptText);
    if (typeof prompt.requestSentToModel?.system !== 'string' || prompt.requestSentToModel.system === '') {
        throw new CliError(4, '提示留档里没有 requestSentToModel.system');
    }
    const systemSha = sha256(prompt.requestSentToModel.system);
    // ★ 宿主层的**注入点**:唯一一处真实墙钟读取(供产品测量;core 内不读时钟)
    const hostWallClock = { nowMilliseconds: () => Date.now() };
    const llm = createRemoteModel({
        url,
        model,
        credentialEnvName: keyName,
        httpPost: createHostHttpPost(),
        nowMilliseconds: hostWallClock.nowMilliseconds,
    });
    const startedAt = hostWallClock.nowMilliseconds();
    let text = '';
    let failure = '';
    try {
        text = await llm.complete({
            system: prompt.requestSentToModel.system,
            messages: prompt.requestSentToModel.messages.map((message) => ({ role: 'user', content: message.content })),
            deadline: { __kind: 'timestamp', epochSeconds: deadlineSeconds },
        });
    }
    catch (error) {
        failure = error instanceof Error ? error.message : String(error);
    }
    const endedAt = hostWallClock.nowMilliseconds();
    writeRecordFile(outPath, {
        recordVersion: 1,
        // ① 产品特征位:由产品 CLI 产出
        producedBy: 'app/dist/cli/probe-local.js(产品代码:cli/probe-local.ts)',
        // ② 请求逐字来自产品组装的提示(留档可判"不是我手抄")
        promptSource: promptPath,
        promptSha256: sha256(promptText),
        injectionFormVersion: prompt.injectionFormVersion,
        systemSha256: systemSha,
        requestSentToModel: {
            system: prompt.requestSentToModel.system,
            messages: prompt.requestSentToModel.messages,
            deadline: { __kind: 'timestamp', epochSeconds: deadlineSeconds },
        },
        // ③ 时间读数来自**产品注入的时钟**(非外部计时)
        clockSource: 'injected(hostWallClock @ cli/probe-local.ts)',
        startedAtMs: startedAt,
        endedAtMs: endedAt,
        latencyMs: endedAt - startedAt,
        // ④ 端点与配置由命令行(产品配置)传入
        endpoint: url,
        model,
        credentialEnvName: keyName,
        // ⑤ 走产品自有 HTTP 客户端
        httpClient: 'product(adapters/http-post.ts;注入给 adapters/model-remote.ts)',
        externalToolsUsed: false,
        ok: failure === '',
        responseText: text,
        failureReason: failure,
    });
    stdout.write(`[probe-local] 留档=${outPath}\n`);
    stdout.write(`[probe-local] 端点=${url};延迟=${String(endedAt - startedAt)}ms;成功=${String(failure === '')}\n`);
    if (failure !== '') {
        stdout.write(`[probe-local] 失败原文=${failure}\n`);
        exit(3);
    }
    stdout.write(`[probe-local] 应答原文=${JSON.stringify(text)}\n`);
    exit(0);
}
catch (error) {
    if (error instanceof CliError) {
        stderr.write(`[probe-local] ${error.message}\n`);
        exit(error.code);
    }
    stderr.write(`[probe-local] 未预期错误:${error instanceof Error ? error.message : String(error)}\n`);
    exit(1);
}
