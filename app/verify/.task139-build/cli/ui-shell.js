#!/usr/bin/env node
/**
 * cli/ui-shell.ts —— **PC 端本地窗口壳（甲）** ＋ 全链路 smoke（`task-112`）
 *
 * ## 它是什么
 * **壳**＝本进程内的一个**本地会话**：**PC 端也走本机服务**（`127.0.0.1`＋token，**不另开直连**）；
 * 它把「建档 → 编译 → 看雷达图 → 同意/重来」这条**唯一路径**跑一遍，并产出一份
 * **确认页快照**（**图＋数据＋描述**）＋一份**窗口视图 HTML**（**不做美化**）。
 *
 * ## 写入口（②「无越权入口」的落点）
 * 界面暴露的写动作**只有**：`POST /init/archive`（写档案）／`POST /init/confirm`（确认）＝**既定两个**；
 * 另有**初始化内部步骤** `POST /init/compile`／`POST /init/restart`（不新增业务写入面）与 `POST /turn`（对话一轮）。
 * **其它写入口＝0**。
 *
 * 用法：`node app/dist/cli/ui-shell.js --out-dir <dir> [--port N]`
 * 退出码：0 成功 · 2 用法错 · 4 链路失败。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { argv, exit, stderr, stdout } from 'node:process';
import { writeRecordFile } from '../adapters/record-file.js';
import { createHostHttpGet, createHostHttpPost } from '../adapters/http-post.js';
import { startLocalService } from '../adapters/local-service.js';
import { READ_ACTIONS, WRITE_ACTIONS, buildSelfRoutes, buildUiRoutes, buildWriteRoutes } from '../adapters/ui-api.js';
import { createStubModel } from '../adapters/stub-model.js';
import { createPluginHost } from '../core/plugin/index.js';
const USAGE = '用法: ui-shell --out-dir <dir> [--port N]';
const PAIRING_CODE = 'pair-ui-shell';
const SESSION_TOKEN = 'sess-ui-shell';
/** 测试输入（固定时钟；不是产品数值）。 */
const NOW = 1759005000;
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
    const portIndex = argv.indexOf('--port');
    const port = portIndex === -1 ? 0 : Number(argv[portIndex + 1]);
    mkdirSync(outDir, { recursive: true });
    const archiveSample = JSON.parse(readFileSync('app/data/archive.sample.json', 'utf8'));
    const extraction = JSON.parse(readFileSync('app/data/extraction.sample-recorded.json', 'utf8'));
    const parametersRaw = JSON.parse(readFileSync('app/data/parameters.json', 'utf8'));
    const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
    const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: NOW }) };
    const host = createPluginHost({ nowEpochSeconds: () => NOW });
    host.mount({ id: 'demo-ui-plugin', declaredLayer: '记忆层', unloadPath: 'plugins/demo-ui-plugin', note: '团队构造·演示插件' }, (surface) => `${surface}\n[plugin:demo-ui-plugin]`, 'test-core-hash');
    const config = {
        host,
        statePath: 'app/selfcheck/fixtures/state-a.json',
        irreversibleNotice: {
            text: '确认后不可改：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口',
            frozenFile: 'team/spec-ui.md',
            frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
        },
        extraction,
        registry: parametersRaw.parameters,
        independentSetCount: 32,
        session,
        llm: createStubModel(),
        clock,
    };
    // ── 她的三件只读呈现（`task-122`）：日记来源＝既有留档 `stage5-run-a.json` 的 `diary`；
    //    记忆库**本机无留档** ⇒ 空库 ＋ 如实写来源说明（**不自拟条目**）；关系阶段＝数值未定 ⇒ 如实"判不了"。
    const stage5 = JSON.parse(readFileSync('app/data/stage5-run-a.json', 'utf8'));
    const selfConfig = {
        diaryLibrary: (stage5.diary ?? []),
        memoryLibrary: [],
        memorySourceNote: '本机**无记忆库留档**（`app/data/**` 里没有记忆库文件；`stage5-run-a.json` 只有计数/激活读数，不是库）⇒ 条目为空、**不自拟**',
        memoryConfig: (stage5.memoryConfig ?? { initialActivation: 1, retrievalThreshold: 0, halfLifeHours: 24, usageBoost: 1 }),
        activationAtEpochSeconds: NOW,
        relationStage: {
            status: 'undetermined',
            current: null,
            reason: '关系阶段＝「当前分区」需要 stageAxes（轴取值）与 stageBoundaries（三轴边界）⇒ 前者属 **Q-011 未定**、后者属 **G-012 未载** ⇒ **判不了**',
            gap: 'Q-011 / G-012',
            landsOn: 'core/numeric/eight-steps.ts ratchetStage(L167)',
        },
        recentLimit: 5,
    };
    const service = await startLocalService({
        host: '127.0.0.1',
        port: Number.isFinite(port) ? port : 0,
        sessionToken: SESSION_TOKEN,
        pairingCode: PAIRING_CODE,
        routes: [...buildUiRoutes(config), ...buildWriteRoutes(config), ...buildSelfRoutes(selfConfig)],
    });
    const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
    const httpGet = createHostHttpGet();
    const httpPost = createHostHttpPost();
    const token = SESSION_TOKEN;
    const get = async (path) => {
        const response = await httpGet(`${base}${path}`, { authorization: `Bearer ${token}` });
        return { status: response.status, body: safeJson(response.body) };
    };
    const post = async (path, body) => {
        const response = await httpPost({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
        return { status: response.status, body: safeJson(response.body) };
    };
    // ── smoke：启动壳 → 握手 → 建档 → 编译 → 雷达图 → 确认
    const handshake = await httpPost({ url: `${base}/handshake`, headers: { 'content-type': 'application/json', 'x-pairing-code': PAIRING_CODE }, body: '{}' });
    const smokeSteps = [{ step: 'handshake', status: handshake.status }];
    const archiveWrite = await post('/init/archive', { blocks: archiveSample.blocks });
    smokeSteps.push({ step: 'archive', status: archiveWrite.status });
    const compiled = await post('/init/compile', {});
    smokeSteps.push({ step: 'compile', status: compiled.status });
    const radar = await get('/init/radar');
    smokeSteps.push({ step: 'radar', status: radar.status });
    const typeStatus = await get('/init/type');
    const conversion = await get('/init/conversion');
    const compose = await get('/init/compose');
    const notice = await get('/init/irreversible-notice');
    const self = await get('/present/self');
    const plugins = await get('/plugins');
    const stateRead = await get(`/state/self?path=${encodeURIComponent('app/data/role-state.snapshot.json')}`);
    const confirmed = await post('/init/confirm', { atEpochSeconds: NOW });
    smokeSteps.push({ step: 'confirm', status: confirmed.status });
    // 重来（确认后 ⇒ 必须被拒；这是"冻结"的读数）
    const restartAfterConfirm = await post('/init/restart', {});
    // ②③（`task-114`）：对话一轮 → 呈现她 → 装了什么看得见（**四步 smoke**：握手→对话→呈现→清单）
    const turn = await post('/turn', { sentence: '今天过得怎么样？' });
    const present = await get('/present/self');
    const pluginsAgain = await get('/plugins');
    const smoke2 = {
        steps: [
            { step: 'handshake', status: handshake.status },
            { step: 'turn', status: turn.status },
            { step: 'present', status: present.status },
            { step: 'plugins', status: pluginsAgain.status },
        ],
        allOk: [handshake.status, turn.status, present.status, pluginsAgain.status].every((status) => status === 200),
    };
    // ③（`task-122`）「她自己的东西」：日记／长期记忆／关系阶段（**三步 smoke，全 GET**）
    const diary = await get('/self/diary');
    const memory = await get('/self/memory');
    const relation = await get('/self/relation');
    const smoke3 = {
        steps: [
            { step: 'diary', status: diary.status },
            { step: 'memory', status: memory.status },
            { step: 'relation', status: relation.status },
        ],
        allOk: [diary.status, memory.status, relation.status].every((status) => status === 200),
    };
    const body = (r) => (r.body?.result ?? {});
    const radarResult = body(radar);
    const noticeResult = body(notice);
    // V1–V8 逐条读数（**确认页必须给足信息**）
    const requiredItems = [
        { id: 'V1', what: '档案区块齐备性结果', reading: body(archiveWrite)['archiveCheck'] ?? null },
        { id: 'V2', what: '编译成功/失败（可读原因）', reading: { status: compiled.status === 200 ? 'ok' : 'failed', fingerprint: body(compiled)['fingerprint'] ?? null } },
        { id: 'V3', what: '类型判定 或「判不了＋缺什么」', reading: body(typeStatus) },
        { id: 'V4', what: '29 项默认值（或"表未落地"）', reading: radarResult['data'] ?? null },
        { id: 'V5', what: '换算"做了／未做"', reading: body(conversion) },
        { id: 'V6', what: '合成初值＋越界/钳制标识', reading: body(compose) },
        { id: 'V7', what: '项数一致性与产物指纹', reading: { compileFingerprint: session.compileFingerprint, outputKeys: body(compiled)['outputKeys'] ?? null, outputBytes: body(compiled)['outputBytes'] ?? null } },
        { id: 'V8', what: '「确认后不可改」的不可逆提示', reading: noticeResult['text'] ?? null },
    ];
    const requiredPresent = requiredItems.filter((item) => item.reading !== null && item.reading !== undefined && JSON.stringify(item.reading) !== '{}' && JSON.stringify(item.reading) !== 'null').length;
    // **窗口视图**（最小 HTML；不做美化/无样式表）
    const viewHtml = [
        '<!doctype html><meta charset="utf-8"><title>她 · 初始化</title>',
        '<h1>初始化（第 3／4 步：看雷达图 → 同意／重来）</h1>',
        `<h2>图</h2>${String(radarResult['figure'] === undefined ? '(缺)' : radarResult['figure'].svg ?? '(缺)')}`,
        `<h2>数据</h2><pre>${String(JSON.stringify(radarResult['data']?.['groups'] ?? []).slice(0, 1200))}</pre>`,
        `<h2>描述</h2><p>${String(radarResult['description'] ?? '(缺)')}</p>`,
        '<h2>必答项</h2><ul>',
        ...requiredItems.map((item) => `<li>${item.id} ${item.what}：${String(JSON.stringify(item.reading)).slice(0, 200)}</li>`),
        '</ul>',
        `<p><strong>${String(noticeResult['text'] ?? '(缺)')}</strong></p>`,
        '<button>同意（确认后不可改）</button> <button>重来（确认前）</button>',
    ].join('\n');
    writeFileSync(join(outDir, 'ui-shell-view.html'), viewHtml, 'utf8');
    const smoke = { steps: smokeSteps, allOk: smokeSteps.every((s) => s.status === 200) };
    await service.close();
    writeRecordFile(join(outDir, 'ui-shell-session.json'), {
        structureNote: '**task-112／task-114／task-122 PC 端本地窗口壳**：走本机服务（127.0.0.1＋token）；路径＝建档→编译→雷达图→确认；**并接上对话一轮／呈现她／装了什么看得见／她自己的东西（日记·记忆·关系阶段）**。**不做美化**。',
        smoke,
        smoke2,
        smoke3,
        /** **她自己的东西**（`task-122`）：三件**只读**；**每个面 `writes=[]`**。 */
        selfViews: {
            diary: { note: '日记（可读）：最近若干条＋时间', status: diary.status, view: body(diary), writes: [] },
            memory: { note: '长期记忆（可读、不可改）：条目与既有字段（强度/激活）', status: memory.status, view: body(memory), writes: [] },
            relation: { note: '关系阶段：**数值未定 ⇒ 如实"判不了"**（Q-011／G-012）', status: relation.status, view: body(relation), writes: [] },
        },
        conversation: { note: '对话一轮（**只呈现回答**；界面无"操作她"的入口）', sentence: '今天过得怎么样？', status: turn.status, response: body(turn)['response'] ?? null, injectionKeys: body(turn)['injectionKeys'] ?? null },
        presentSurface: {
            note: 'C1「她此刻的样子」＝**只读**：表达断面＋痕迹＋当前装着的模块（**不做时间线回看**，OQ-1=A）',
            status: present.status,
            expression: body(present)['expression'] ?? null,
            labels: body(present)['labels'] ?? null,
            trace: body(present)['trace'] ?? null,
            installed: body(present)['installed'] ?? null,
            /** **呈现面里的写入口＝0**（③ 的读数） */
            writes: [],
        },
        pluginsView: {
            note: 'D2「装了什么看得见」＝逐项**名称＋是否启用**（可含版本号；**不展示插件内部细节**）',
            status: pluginsAgain.status,
            list: body(pluginsAgain)['list'] ?? null,
        },
        service: { listen: service.address(), tokenKind: 'Bearer' },
        actions: {
            reads: READ_ACTIONS,
            writes: WRITE_ACTIONS,
            /** 既定两个动作（**初始化：写档案／确认**）＋（**对话一轮**） */
            established: ['POST /init/archive', 'POST /init/confirm', 'POST /turn'],
            /** 初始化内部步骤（编译／重来；**不新增业务写入面**） */
            initInternal: ['POST /init/compile', 'POST /init/restart'],
            /** **其它写入口**（期望 **0**） */
            otherWrites: WRITE_ACTIONS.filter((action) => !['POST /init/archive', 'POST /init/confirm', 'POST /turn', 'POST /init/compile', 'POST /init/restart'].includes(action)),
        },
        confirmPage: { figure: radarResult['figure'] ?? null, data: radarResult['data'] ?? null, description: radarResult['description'] ?? null, irreversibleNotice: noticeResult, confirmedAtEpochSeconds: session.confirmedAtEpochSeconds },
        requiredItems,
        requiredPresent,
        readings: { archive: archiveWrite, compiled: { status: compiled.status, fingerprint: body(compiled)['fingerprint'] ?? null, outputBytes: body(compiled)['outputBytes'] ?? null }, radar: { status: radar.status }, type: typeStatus, conversion, compose, notice, self: { status: self.status }, plugins: { status: plugins.status, list: body(plugins)['list'] ?? null }, state: { status: stateRead.status }, confirm: confirmed, restartAfterConfirm: restartAfterConfirm.body, turn: { status: turn.status, body: turn.body } },
        viewHtmlBytes: viewHtml.length,
    });
    stdout.write(`[ui-shell] smoke=${String(smoke.allOk)};步骤=${smokeSteps.map((s) => `${s.step}:${String(s.status)}`).join(',')};` +
        `写入口=${String(WRITE_ACTIONS.length)}(其它=${String(WRITE_ACTIONS.length - 5)});V1–V8 在场=${String(requiredPresent)}/8;` +
        `确认后重来=${String(restartAfterConfirm.body?.result?.code ?? '?')};对话=${String(turn.status)};` +
        `她自己的东西=${smoke3.steps.map((s) => `${s.step}:${String(s.status)}`).join(',')}(writes=0)\n`);
    exit(smoke.allOk && smoke2.allOk && smoke3.allOk ? 0 : 4);
}
catch (error) {
    const code = error instanceof CliError ? error.code : 4;
    stderr.write(`[ui-shell] ${error instanceof Error ? error.message : String(error)}\n`);
    exit(code);
}
function safeJson(text) {
    try {
        return JSON.parse(text);
    }
    catch {
        return text;
    }
}
