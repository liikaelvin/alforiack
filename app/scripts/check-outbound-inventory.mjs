#!/usr/bin/env node
/**
 * app/scripts/check-outbound-inventory.mjs —— **出站清单机检**（T2）
 *
 * 口径（所有者 2026-12-07）：产品能出网的地方只有清单里这几处；**清单外新外发 ⇒ 红**。
 * 清单里的允许项（每一处都写了理由）：
 * - 云模型／模型列表／本机模型端点（`model-remote`／`model-local-endpoint`／`model-route`／`appraisal-delta-local`）；
 * - 天气／定位：open-meteo、ip-api（`weather-reality`／`ui-api-wx`／`wx-refresh`）；
 * - 门铃交接（`handoff-wire`，默认 127.0.0.1:19390）；
 * - 本机服务自测／壳（`cli/**` 与页面里内联的 `fetch`：目标都是 127.0.0.1 或浏览器同源）。
 *
 * 判据：
 * - S1 逐个文件核：带出站调用的文件必须在白名单里（**按文件**，不是按出现次数）；
 * - S2 白名单外的**新增文件**出现出站调用 ⇒ 红并点名（这是「清单外新外发」的闸）；
 * - S3 负控：把一个假文件喂进同一个判据 ⇒ 必须被抓到（证明它不是恒绿）；
 * - S4「体验计划」只写本机文件：那个落盘文件里**不许**出现任何出站调用（本机文件不发送）。
 *
 * 用法：`node app/scripts/check-outbound-inventory.mjs`（cwd＝工作区根；不需要 dist）
 * 末行：`OUTBOUND-INVENTORY PASS files=N call-sites=M` / `... FAIL ...`
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'app', 'src');

/** 出站调用的形状（够抓仓里这几种写法；注释里的同名词不会命中，因为要求后面紧跟 `(`）。 */
const OUTBOUND = /(?<![\w.])(fetch|httpPost|httpGet|ssePost|EventSource)\s*\(|(?:https?\.request)\s*\(/gu;

/**
 * 白名单：**文件 → 理由**。新增出网必须先把理由写在这里（这就是「清单」）。
 * 路径相对 `app/src`。
 */
const ALLOW = {
  'core/appraisal-delta-local.ts': '本机小模型端点（url 由注入的端点配置给，127.0.0.1）',
  'adapters/model-local-endpoint.ts': '模型端点（本地 llama-server 或用户填的 OpenAI 兼容端点）',
  'adapters/model-remote.ts': '云模型（DSH 配置的 provider）',
  'adapters/model-route.ts': '模型列表（端点 /v1/models）',
  'adapters/model/sse-post.ts': '模型流式（同一个端点，text/event-stream）',
  'adapters/model/http.ts': '模型 HTTP 端口（node:http/https）',
  'adapters/http-post.ts': '宿主 HTTP 端口（node:http；只给上面这些调用方用）',
  'adapters/weather-reality.ts': '天气／定位：open-meteo ＋ ip-api（所有者已接受）',
  'adapters/ui-api-wx.ts': '天气读数的取料口（转发给 weather-reality）',
  'adapters/wx-refresh.ts': '天气刷新（同一个 open-meteo 口）',
  'adapters/handoff-wire.ts': '门铃交接（默认 127.0.0.1:19390，只送文本）',
  'cli/serve.ts': '本机服务自检（127.0.0.1 /models）',
  'cli/turn-local.ts': '本机服务自检（127.0.0.1 /health）',
  'cli/ui-shell.ts': '本机壳：对自己的 127.0.0.1 服务发请求',
  'cli/debug-page.ts': '本机调试页（127.0.0.1）',
  'cli/stage107.ts': '本机阶段自测（127.0.0.1）',
  'cli/mobile-client-smoke.ts': '手机端冒烟（127.0.0.1）',
  'adapters/ui-api-boot.ts': '页面内联 fetch（浏览器侧，同源 /boot/*，不是本机出站）',
  'adapters/ui-api-mobile.ts': '页面内联 fetch（浏览器侧，同源 /pair/*）',
};

let bad = 0;
let checks = 0;
const check = (name, ok, detail = '') => {
  checks += 1;
  console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  if (!ok) bad += 1;
};

/** 走一遍 src 树（只 .ts，不碰 node_modules）。 */
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full, out); continue; }
    if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

/** 去掉整行注释与块注释（只看真代码；页面内联的 \`fetch\` 仍在字符串里 ⇒ 由白名单解释）。 */
function codeOnly(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//gu, '')
    .split('\n')
    .filter((line) => {
      const trimmed = line.trimStart();
      return !(trimmed.startsWith('//') || trimmed.startsWith('*'));
    })
    .join('\n');
}

/** 一个文件里有没有出站调用；返回命中的调用名（去重）。 */
function outboundOf(text) {
  const found = new Set();
  for (const match of codeOnly(text).matchAll(OUTBOUND)) found.add(match[1] ?? 'http.request');
  return [...found];
}

/** 判据本体（可被负控复用）：返回「不在清单里的文件」。 */
function offendersOf(entries) {
  return entries.filter((row) => row.calls.length > 0 && !Object.prototype.hasOwnProperty.call(ALLOW, row.rel));
}

const entries = walk(SRC)
  .map((full) => {
    const rel = path.relative(SRC, full).split(path.sep).join('/');
    return { rel, calls: outboundOf(fs.readFileSync(full, 'utf8')) };
  })
  .filter((row) => row.calls.length > 0);

console.log(`出站清单：${String(entries.length)} 个文件带出站调用`);
for (const row of entries) {
  const allowed = Object.prototype.hasOwnProperty.call(ALLOW, row.rel);
  check(`${allowed ? '清单内' : '清单外'} ${row.rel}`, allowed, `调用 ${row.calls.join('／')}${allowed ? `｜${String(ALLOW[row.rel])}` : '｜**清单外新外发**'}`);
}

// S2：清单外文件 = 红（上面已逐条判；这里再给一条汇总，免得多行看漏）
check('S2 没有清单外的出站文件', offendersOf(entries).length === 0, offendersOf(entries).map((row) => row.rel).join('、'));

// S3：负控 —— 同一个判据对「假的新文件」必须红
const fake = [{ rel: 'core/sneaky-new-outbound.ts', calls: ['fetch'] }];
check('S3 负控：假的新外发文件会被抓（判据不是恒绿）', offendersOf(fake).length === 1, JSON.stringify(offendersOf(fake)));

// S4：体验计划只写本机文件（那个文件里不许出现出站调用）
const experienceFile = path.join(SRC, 'adapters', 'ui-api-turn-report.ts');
const experienceText = fs.readFileSync(experienceFile, 'utf8');
const experienceCalls = outboundOf(experienceText);
check('S4 体验计划（本机文件不发送）零出站调用', experienceCalls.length === 0, experienceCalls.join('／'));
check('S4b 体验计划确实写在本机 runtime（写入点原文还在）', /experience\.jsonl/u.test(experienceText) || /experienceProgram/u.test(experienceText));

const callSites = entries.reduce((sum, row) => sum + row.calls.length, 0);
console.log(`\nRESULT: ${bad === 0 ? 'ALL OK' : `BAD(${String(bad)})`}｜checks=${String(checks)}`);
console.log(bad === 0 ? `OUTBOUND-INVENTORY PASS files=${String(entries.length)} call-sites=${String(callSites)}` : 'OUTBOUND-INVENTORY FAIL');
process.exitCode = bad === 0 ? 0 : 1;
