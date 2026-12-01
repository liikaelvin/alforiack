#!/usr/bin/env node
/**
 * cli/stage9-repeat.ts —— **阶段 9 扩展入口：同进程内"反复"装／卸实测**（task-16）
 *
 * ## 判据（**动手前冻结**；本文件头即判据的持久落点）
 * 在**同一个进程内**做 ≥2 轮 装→卸，逐轮核三条：
 *   ① **装载计数回到 0**（每轮卸后 `loadCount() === 0`）；
 *   ② **逐字节回到装前**（每轮卸后层产出 `sha256` **由脚本自算** ＝ 该轮装前的 `sha256`）；
 *   ③ **核心树哈希不变**（每轮装前／装后／卸后三时点相同；**只认本入口自己算的哈希**——
 *      `mount().coreUnchanged` 是宿主里的**常量 true**，已由 Lead 裁为**证据禁用项**，不得作为证据）。
 * **负控制（必须有、且必须报出）**：把 unmount 的清理**关掉**的等价形态 ⇒ 同一套三条**必须不通过**；
 *   若不通过报不出来，则该检查**判无效**（判据第⑬条精神）。
 * **另附装载失败留档**：三条拒绝码（`unknown-layer`／`plugin-path-targets-core`／
 *   `no-observable-change`）逐条尝试，记录**拒绝码**与**是否回滚**（失败后注册数不变、层产出不变）。
 *
 * ## 纪律
 * · **复用既有宿主 API**（`createPluginHost`），**跑真实管线**（层产出用产品自己的渲染器）⇒ 不是一次性道具；
 * · **不动 `core/plugin/host.ts`**（`preMountSurfaces` 无 delete 的残留缺陷按其账另走批文）；
 * · **单进程**，不起子进程（R-005）；
 * · 与 stage9 的关系＝**新增入口**（"补"，不是"替换"）：`stage9.ts` 一个字符未改。
 *
 * 用法：`node app/dist/cli/stage9-repeat.js --out-dir <dir> [--core-root <path>]`
 * 退出码：0 判据全过 · 1 判据不通过 · 2 用法错。
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, cwd, exit, stderr, stdout } from 'node:process';
import { writeRecordFile } from '../adapters/record-file.js';
import { createPluginHost } from '../core/plugin/index.js';
const USAGE = '用法: stage9-repeat --out-dir <dir> [--core-root <path>]';
const ROUNDS_REQUIRED = 2;
const LAYER = '表达层';
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
/** 核心源码树哈希（**只读**；口径与 `cli/stage9.ts` L35–L52 相同——此处是**复制**，不是抽取）。 */
function coreTreeHash(coreRoot) {
    const files = [];
    const stack = [coreRoot];
    while (stack.length > 0) {
        const dir = stack.pop() ?? coreRoot;
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const full = join(dir, entry.name);
            if (entry.isDirectory())
                stack.push(full);
            else if (entry.isFile() && entry.name.endsWith('.ts'))
                files.push(full);
        }
    }
    const hash = createHash('sha256');
    for (const file of files.sort()) {
        hash.update(file.replace(/\\/g, '/').split('/core/').slice(-1)[0], 'utf8');
        hash.update(readFileSync(file, 'utf8'), 'utf8');
    }
    return hash.digest('hex');
}
class CliError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
const structureNote = '**团队构造 · 文档未载**:插件最小结构与挂载点/生命周期均未载(spec-stage9 §5 阻塞 ①②)⇒ ' +
    '本入口按团队结构驱动既有宿主 API;**它不新增产品语义**,只把"反复装卸"这一条测出来并留档。';
const pending = [
    { id: '插件最小结构', reason: '**待回流**:文档未载 ⇒ 结构由团队定(spec-stage9 §5 阻塞①)' },
    { id: '挂载点与生命周期', reason: '**待回流**:文档未载 ⇒ 挂载点/卸载入口形状由团队定(spec-stage9 §5 阻塞②)' },
    { id: '空载严格定义', reason: '**待回查**:文档只给"空载可跑"这一验收语(spec-stage9 §2.1)' },
    { id: '核心 id 权威写法', reason: '**待回查**:与 G-025(被禁路径清单)同族(spec-stage9 §2.3)' },
];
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
    const coreIndex = argv.indexOf('--core-root');
    const coreRootArg = coreIndex === -1 ? undefined : argv[coreIndex + 1];
    const coreRoot = coreRootArg === undefined || coreRootArg.startsWith('--') ? join(cwd(), 'app', 'src', 'core') : coreRootArg;
    mkdirSync(outDir, { recursive: true });
    const manifest = {
        id: 'demo-repeat-tagger',
        declaredLayer: LAYER,
        unloadPath: 'plugins/demo-repeat-tagger',
        note: '示例插件:**团队构造 · 文档未载**(只用于反复装卸实测;不是产品内容)',
    };
    const transform = (surface) => `${surface}\n[plugin:demo-repeat-tagger]`;
    const host = createPluginHost();
    // ─────────── 反复装卸：≥2 轮 ───────────
    const rounds = [];
    for (let i = 1; i <= ROUNDS_REQUIRED; i += 1) {
        const pre = host.layerSurface(LAYER);
        const coreBefore = coreTreeHash(coreRoot);
        const mountRecord = host.mount(manifest, transform, coreBefore);
        const coreAfterMount = coreTreeHash(coreRoot);
        const countAfterMount = host.loadCount();
        const mounted = host.layerSurface(LAYER);
        const unmountResult = host.unmount(manifest.id, coreAfterMount);
        const coreAfterUnmount = coreTreeHash(coreRoot);
        const restored = host.layerSurface(LAYER);
        const countAfterUnmount = host.loadCount();
        rounds.push({
            round: i,
            mountDecision: mountRecord.decision,
            mountedChanged: mounted !== pre,
            mountedSha256: sha256(mounted),
            countAfterMount,
            unmountDecision: unmountResult.decision,
            preSha256: sha256(pre),
            restoredSha256: sha256(restored),
            restoredEqualsPre: restored === pre,
            countAfterUnmount,
            pendingRestoreLayersAfterUnmount: host.pendingRestoreLayers(),
            coreHash: { before: coreBefore, afterMount: coreAfterMount, afterUnmount: coreAfterUnmount },
            coreHashStable: coreBefore === coreAfterMount && coreAfterMount === coreAfterUnmount,
        });
    }
    const typedRounds = rounds;
    const violations = [];
    for (const r of typedRounds) {
        if (r.countAfterMount !== 1)
            violations.push(`第${String(r.round)}轮:装后计数≠1`);
        if (r.countAfterUnmount !== 0)
            violations.push(`第${String(r.round)}轮:卸后计数≠0`);
        if (r.pendingRestoreLayersAfterUnmount.length !== 0)
            violations.push(`第${String(r.round)}轮:卸载后仍留装前快照(${r.pendingRestoreLayersAfterUnmount.join('/')})`);
        if (!r.mountedChanged)
            violations.push(`第${String(r.round)}轮:装上后层产出没变`);
        if (r.preSha256 !== r.restoredSha256 || !r.restoredEqualsPre)
            violations.push(`第${String(r.round)}轮:未逐字节回到装前`);
        if (!r.coreHashStable)
            violations.push(`第${String(r.round)}轮:核心树哈希在轮内变了`);
    }
    // ─────────── 残留（task-16 修的缺陷；判据＋负控制） ───────────
    const pendingAfterAllRounds = host.pendingRestoreLayers();
    const residueClean = pendingAfterAllRounds.length === 0;
    if (!residueClean)
        violations.push(`卸载后宿主仍留装前快照:${pendingAfterAllRounds.join('/')}`);
    // 负控制：只装上、不卸下 ⇒ 该表**应当**非空；若它空 ⇒ 说明这个判据看不见东西（判无效）
    const residueNcHost = createPluginHost();
    residueNcHost.mount(manifest, transform, coreTreeHash(coreRoot));
    const pendingAfterMountOnly = residueNcHost.pendingRestoreLayers();
    const residueDetected = pendingAfterMountOnly.length > 0;
    const allRoundsOk = violations.length === 0;
    // ─────────── 负控制：把 unmount 的清理"关掉" ───────────
    // 等价形态：卸下后**不清理**（把刚卸掉的变换重新登记回去）⇒ 同一套三条**必须**报出问题。
    const ncHost = createPluginHost();
    const ncBefore = ncHost.layerSurface(LAYER);
    ncHost.mount(manifest, transform, coreTreeHash(coreRoot));
    ncHost.unmount(manifest.id, coreTreeHash(coreRoot));
    ncHost.mount(manifest, transform, coreTreeHash(coreRoot)); // ← 清理被关掉的等价形态：残留没清
    const ncAfter = ncHost.layerSurface(LAYER);
    const ncViolations = [];
    if (ncHost.loadCount() !== 0)
        ncViolations.push('loadCount≠0');
    if (ncAfter !== ncBefore)
        ncViolations.push('层产出未回到装前');
    const ncCriteriaFailed = ncViolations.length > 0;
    // ─────────── 装载失败留档：三条拒绝码 ＋ 是否回滚 ───────────
    const denialSeeds = [
        {
            form: '①未声明的层 ⇒ unknown-layer',
            manifest: { id: 'demo-bad-layer', declaredLayer: '不存在的层', unloadPath: 'plugins/demo-bad-layer', note: '拒绝形态①' },
            transform: (surface) => `${surface}\n[plugin:demo-bad-layer]`,
        },
        {
            form: '②插件路径落在核心路径族内 ⇒ plugin-path-targets-core',
            manifest: { id: 'core', declaredLayer: LAYER, unloadPath: 'core/safety', note: '拒绝形态②' },
            transform: (surface) => `${surface}\n[plugin:core]`,
        },
        {
            form: '③装上后层产出没变 ⇒ no-observable-change（**本条会回滚**）',
            manifest: { id: 'demo-no-change', declaredLayer: LAYER, unloadPath: 'plugins/demo-no-change', note: '拒绝形态③' },
            transform: (surface) => surface,
        },
    ];
    const denialHost = createPluginHost();
    const denialRecords = denialSeeds.map((seed) => {
        const surfaceBefore = denialHost.layerSurface(LAYER);
        const countBefore = denialHost.loadCount();
        const record = denialHost.mount(seed.manifest, seed.transform, coreTreeHash(coreRoot));
        const surfaceAfter = denialHost.layerSurface(LAYER);
        const countAfter = denialHost.loadCount();
        return {
            form: seed.form,
            code: record.decision.code,
            allowed: record.decision.allowed,
            rejectionVisible: record.decision.code !== '',
            countBefore,
            countAfter,
            surfaceUnchanged: surfaceAfter === surfaceBefore,
            rolledBack: countAfter === countBefore && surfaceAfter === surfaceBefore,
        };
    });
    writeRecordFile(join(outDir, 'stage9-repeat-hotplug.json'), {
        structureNote,
        pending,
        criteria: {
            frozen: 'task-16 动手前冻结；判据的持久落点＝本 CLI 头注 与 app/selfcheck/check-stage9-repeat.mjs',
            roundsRequired: ROUNDS_REQUIRED,
            perRound: ['装载计数回 0', '卸后层产出 sha256（脚本自算）＝ 本轮装前', '核心树哈希三时点一致', '卸载后「装前快照表」内该层键不存在（残留清理）'],
            evidenceDisabled: 'mount().coreUnchanged 是宿主里的常量 true（host.ts L152–153）⇒ 不得作为核心未变的证据',
            negativeControl: '把 unmount 的清理关掉 ⇒ 同一套三条必须报出不通过；报不出＝该检查判无效',
        },
        manifest,
        roundCount: typedRounds.length,
        rounds,
        violations,
        allRoundsOk,
        coreHashStableAcrossRounds: typedRounds.every((r) => r.coreHashStable),
        negativeControl: {
            name: '把 unmount 的清理关掉（等价形态：卸下后不清理，把变换重新登记回去）',
            mechanism: 'simulatedByReRegisterAfterUnmount',
            cleanupDisabled: true,
            observedCount: ncHost.loadCount(),
            observedRestoredEqualsPre: ncAfter === ncBefore,
            violations: ncViolations,
            criteriaFailed: ncCriteriaFailed,
            note: '**必须** criteriaFailed=true；若为 false ⇒ 本检查判无效（判据第⑬条）',
        },
        denialRecords,
        residue: {
            afterAllRounds: pendingAfterAllRounds,
            clean: residueClean,
            negativeControl: {
                name: '只装上、不卸下 ⇒ 「装前快照表」应当非空',
                mountedOnly: pendingAfterMountOnly,
                detected: residueDetected,
                note: '**必须** detected=true；若为 false ⇒ 该判据看不见东西，判无效（判据第⑬条）',
            },
        },
        note: '反复装卸＝**复用既有宿主 API ＋ 跑真实管线**（层产出由产品渲染器产生）；`core/plugin/host.ts` 的残留缺陷已按 Lead 批文最小修复（卸载路径 `preMountSurfaces.delete`）。',
    });
    stdout.write(`[stage9-repeat] 轮数=${String(typedRounds.length)};判据全过=${String(allRoundsOk)};` +
        `负控制报出问题=${String(ncCriteriaFailed)};装载失败留档=${String(denialRecords.length)} 条;` +
        `残留清理=${String(residueClean)};残留负控制报出=${String(residueDetected)}\n`);
    if (!allRoundsOk) {
        stdout.write(`[stage9-repeat] 不通过项:${violations.join(' | ')}\n`);
        exit(1);
    }
    if (!ncCriteriaFailed) {
        stdout.write('[stage9-repeat] 负控制未报出问题 ⇒ 该检查判无效（按判据第⑬条，本轮读数作废）\n');
        exit(1);
    }
    if (!residueDetected) {
        stdout.write('[stage9-repeat] 残留负控制未报出 ⇒ 该判据判无效（按判据第⑬条，本轮读数作废）\n');
        exit(1);
    }
    exit(0);
}
catch (error) {
    const code = error instanceof CliError ? error.code : 4;
    stderr.write(`[stage9-repeat] ${error instanceof Error ? error.message : String(error)}\n`);
    exit(code);
}
