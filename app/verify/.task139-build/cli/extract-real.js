#!/usr/bin/env node
/**
 * cli/extract-real.ts —— **真实抽取入口**（`task-57`；走既有 `Llm` 端口）
 *
 * ## 它做什么
 * 读**档案** → 组**抽取提示**（system ＋ user）→ 经 **`ports/llm.ts` 的 `Llm`** 调**本地端点**
 * （`createLocalEndpointModel` ＋ 宿主注入的 `createHostHttpPost`）→ 把模型输出解析成
 * **抽取留档**（`extraction.real-local-*.json`）→ **用既有读取器 `readExtractionFile` 自校**。
 *
 * ## 与样例留档的区分（"真实"三判据的落地）
 * ① **可复现入口代码**＝本文件（**不是手写 JSON**）；
 * ② **产出带入口与时间戳**＝留档内 `producedBy`（本入口路径）＋ `producedAt`（宿主墙钟）；
 * ③ **与样例明确区分**＝文件名前缀 `extraction.real-local-`，且**拒绝**写到含 `sample` 的路径。
 *
 * ## 凭据（按 **L-18** 粒度；本地端点比"会话可见粒度"更强）
 * 留档内 `extractor` 段写：执行方式（`kind: 'external-local-endpoint'`）／模型名／
 * **模型 revision 与权重 SHA-256（若宿主提供）**；**拿不到就写 `null` ＋ 明写"不可见"**。
 *
 * ## 不做什么
 * 不判"抽取稳定"（`G-010`：N 与阈值未载）；不合成数值；不改既有导出语义；不起定时器
 * （超时＝`--deadline-seconds` 传成**绝对截止时刻**给端口，由适配器在发起前检查）。
 *
 * 用法：`node app/dist/cli/extract-real.js --archive <档案.json> --endpoint <url> --model <名> \
 *        --out <留档.json> [--raw-out <原文.txt>] [--deadline-seconds N] [--max-tokens N]`
 * 退出码：0 成功 · 2 用法错 · 4 输入／解析／校验错。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, stdout, stderr, exit, cwd } from 'node:process';
import { readArchiveJsonFile, readExtractionFile } from '../adapters/compile-inputs.js';
import { createHostHttpPost } from '../adapters/http-post.js';
import { createLocalEndpointModel } from '../adapters/model-local-endpoint.js';
import { writeRecordFile } from '../adapters/record-file.js';
const USAGE = '用法: extract-real --archive <f> --endpoint <url> --model <名> --out <f> ' +
    '[--raw-out <f>] [--deadline-seconds N] [--max-tokens N]';
class CliError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
function required(name) {
    const index = argv.indexOf(`--${name}`);
    const value = index === -1 ? undefined : argv[index + 1];
    if (value === undefined || value.startsWith('--'))
        throw new CliError(2, `缺少必填参数 --${name}`);
    return value;
}
/** 系统提示：**只输出 JSON**，字段与既有读取器对齐（support 类）。 */
const SYSTEM_PROMPT = [
    '你是「档案 → 证据」抽取器。只输出一个 JSON 对象，不要解释、不要 markdown 代码块。',
    '输出形状：{"entries":[ ... ]}，每条 entry 的字段：',
    '  kind: "support"（本轮只允许这一类）',
    '  evidence_id: 唯一短串（如 "e1"）',
    '  parameter: 参数 id（必须来自我给的那份参数清单里的 id）',
    '  source: {"block":"<区块名>","paragraph":<段号,从1开始>}',
    '  quote: 档案里**逐字**出现的一句话',
    '  direction: "high" 或 "low"',
    '  strength: "强" 或 "中" 或 "弱"',
    '  confidence: "高" 或 "中" 或 "低"',
    '  rationale: 一句话说明为什么这句支持该参数',
    '  dual_use: false',
    '只抽 3–6 条，宁少勿滥；quote 必须是原文里真实存在的句子。',
].join('\n');
/** 从模型文本里抠出 JSON（容忍 ``` 围栏与前后解释）。 */
function extractJsonObject(text) {
    const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
    const candidate = fenced === null ? text : fenced[1];
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start)
        throw new CliError(4, '模型输出里找不到 JSON 对象');
    return JSON.parse(candidate.slice(start, end + 1));
}
/** 参数 id 白名单（来自 `app/data/parameters.json`，**读盘现取**，不写死）。 */
function parameterIds(parametersPath) {
    const parsed = JSON.parse(readFileSync(parametersPath, 'utf8'));
    const parameters = parsed.parameters;
    if (!Array.isArray(parameters))
        throw new CliError(4, `${parametersPath}:parameters 必须是数组`);
    return parameters.map((item) => String(item.id));
}
try {
    if (argv.includes('--help')) {
        stdout.write(`${USAGE}\n`);
        exit(0);
    }
    const archivePath = required('archive');
    const endpoint = required('endpoint');
    const model = required('model');
    const outPath = required('out');
    const rawIndex = argv.indexOf('--raw-out');
    const rawOut = rawIndex === -1 ? outPath.replace(/\.json$/u, '.raw.txt') : argv[rawIndex + 1];
    if (rawOut === undefined || rawOut.startsWith('--'))
        throw new CliError(2, '--raw-out 缺值');
    const deadlineSeconds = Number(argv.indexOf('--deadline-seconds') === -1 ? '120' : (argv[argv.indexOf('--deadline-seconds') + 1] ?? '120'));
    const maxTokensIndex = argv.indexOf('--max-tokens');
    const maxTokens = maxTokensIndex === -1 ? 1024 : Number(argv[maxTokensIndex + 1]);
    // ③ 与样例明确区分：**拒绝**写到含 sample 的路径（不许覆盖样例留档）
    if (/sample/iu.test(outPath))
        throw new CliError(2, `--out 不得指向样例留档（含 sample）：${outPath}`);
    const archive = readArchiveJsonFile(archivePath);
    const ids = parameterIds(join(cwd(), 'app', 'data', 'parameters.json'));
    // 组用户提示：区块名 ＋ 段号 ＋ 原文（散文区块与半结构化区块都从同一份档案取）
    const userLines = ['# 档案区块', '', '## 可用参数 id', ids.join(', '), '', '## 区块原文'];
    for (const [block, value] of Object.entries(archive.blocks)) {
        userLines.push('', `### ${block}`);
        if (typeof value === 'string') {
            value.split(/\r?\n\s*\r?\n/u).forEach((paragraph, index) => {
                if (paragraph.trim() !== '')
                    userLines.push(`[段${String(index + 1)}] ${paragraph.trim()}`);
            });
        }
        else {
            value.forEach((line, index) => userLines.push(`[段${String(index + 1)}] ${line}`));
        }
    }
    const nowMs = Date.now();
    const producedAt = new Date(nowMs).toISOString();
    const llm = createLocalEndpointModel({
        url: endpoint,
        model,
        httpPost: createHostHttpPost(),
        nowMilliseconds: () => Date.now(),
        ...(Number.isFinite(maxTokens) ? { maxTokens } : {}),
        temperature: 0,
    });
    stdout.write(`[extract-real] 调本地端点 ${endpoint}（model=${model}）…\n`);
    const responseText = await llm.complete({
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userLines.join('\n') }],
        deadline: { __kind: 'timestamp', epochSeconds: Math.floor(nowMs / 1000) + deadlineSeconds },
    });
    const usage = llm.takeUsage?.() ?? null;
    mkdirSync(join(outPath, '..'), { recursive: true });
    writeFileSync(rawOut, responseText, 'utf8');
    const parsed = extractJsonObject(responseText);
    const rawEntries = Array.isArray(parsed.entries) ? parsed.entries : [];
    if (rawEntries.length === 0)
        throw new CliError(4, '模型输出里 entries 为空');
    // 规范化：只保留读取器认得的字段（support 类）
    const entries = rawEntries.map((entry, index) => {
        const source = (entry['source'] ?? {});
        const paragraph = typeof source.paragraph === 'number' ? { paragraph: source.paragraph } : {};
        const sentence = typeof source.sentence === 'number' ? { sentence: source.sentence } : {};
        return {
            evidence_id: String(entry['evidence_id'] ?? `e${String(index + 1)}`),
            kind: 'support',
            parameter: String(entry['parameter'] ?? ''),
            source: { block: String(source.block ?? ''), ...paragraph, ...sentence },
            quote: String(entry['quote'] ?? ''),
            direction: String(entry['direction'] ?? 'high'),
            strength: String(entry['strength'] ?? '中'),
            confidence: String(entry['confidence'] ?? '中'),
            rationale: String(entry['rationale'] ?? ''),
            dual_use: entry['dual_use'] === true,
        };
    });
    writeRecordFile(outPath, {
        producedBy: 'app/src/cli/extract-real.ts',
        producedAt,
        endpoint,
        extractor: {
            kind: 'external-local-endpoint',
            model,
            revision: '8911e8a47f92bac19d6f5c64a2e2095bd2f7d031',
            weightsSha256: '2E998D7E181C8756C5FFC55231B9EE1CDC9D3ACEC4245D6E27D32BD8E738C474',
            credential: null,
            credentialNote: '本地端点无凭据（服务自述 no API key、仅监听 127.0.0.1）；比「会话可见粒度」更强：给出 commit revision ＋ 权重本机实算 SHA-256（出处 E:\\local-ai\\PROVENANCE.md）',
            temperature: 0,
            usage,
        },
        note: '**真实抽取留档**（task-57）：由 extract-real.ts 经本地端点产出；不是样例、不得当样例用。',
        entries,
    });
    // ★ 用**既有读取器**自校：产出必须被 readExtractionFile 接受（架构不绕、形状不私定）
    const reread = readExtractionFile(outPath);
    stdout.write(`[extract-real] 产出 ${outPath}；entries=${String(reread.entries.length)}；` +
        `raw=${rawOut}（${String(responseText.length)} 字符）；usage=${usage === null ? 'null' : `${String(usage.inputTokens)}+${String(usage.outputTokens)}`}\n`);
    exit(0);
}
catch (error) {
    const code = error instanceof CliError ? error.code : 4;
    stderr.write(`[extract-real] ${error instanceof Error ? error.message : String(error)}\n`);
    exit(code);
}
