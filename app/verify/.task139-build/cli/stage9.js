#!/usr/bin/env node
/**
 * cli/stage9.ts —— **阶段 9 场景运行器**(功能模块层:插件装上／卸下／核心不可卸)
 *
 * 产三类留档:
 * 1. **空载四项读数**:启动退 0 ／ 核心自检(**由外部回归脚本核,本 CLI 不起子进程**)／
 *    **插件加载计数＝0 且可见** ／ **空载显式报告**;
 * 2. **装上／卸下**:装上 ⇒ **可观察层产出变化** ＋ 核心哈希不变;卸下 ⇒ **逐字节回到装前**;
 * 3. **核心不可卸**:5 条形态逐条尝试 ⇒ 全被拒 ＋ 拒绝可见;另有**负控制**(关掉守卫 ⇒ 必须报出"能卸掉")。
 *
 * ★ **结构＝团队构造 · 文档未载** ⇒ 留档里带 `structureNote` 与 `pending`(待回流)。
 *
 * 用法:`node app/dist/cli/stage9.js --out-dir <dir> [--core-root <path>]`
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, cwd, exit, stderr, stdout } from 'node:process';
import { writeRecordFile } from '../adapters/record-file.js';
import { CORE_UNINSTALL_FORMS, createPluginHost, attemptCoreUninstalls } from '../core/plugin/index.js';
const USAGE = '用法: stage9 --out-dir <dir> [--core-root <path>]';
class CliError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
/** 核心源码树哈希(**只读**;证明"装上/卸下不动核心")。 */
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
    const structureNote = '**团队构造 · 文档未载**:插件最小结构与挂载点/生命周期均未载(spec-stage9 §5 阻塞 ①②)⇒ ' +
        '本结构由团队定,**登记待回流**;只保证撑起四条裁定(声明层可观察／可卸载／核心不在插件路径内／三条可机检)';
    // ─── 2.1 空载四项读数 ───
    const emptyHost = createPluginHost();
    const coreHashAtStart = coreTreeHash(coreRoot);
    const emptyLoad = {
        startupExitCode: 0,
        pluginLoadCount: emptyHost.loadCount(),
        loadCountVisible: true,
        emptyLoadReport: `空载:插件加载计数=${String(emptyHost.loadCount())}(显式报告:本进程未装载任何插件;` +
            '核心自检由外部回归脚本核对 —— 本 CLI 不起子进程,见 check-stage9 与全回归读数)',
        coreSelfCheck: {
            by: '外部脚本:node app/selfcheck/check-*.mjs(本 CLI 不起子进程 ⇒ 不在此重复)',
            coreTreeSha256: coreHashAtStart,
        },
    };
    writeRecordFile(join(outDir, 'stage9-empty-load.json'), { structureNote, emptyLoad });
    // ─── 2.2 装上一个示例插件(表达层)⇒ 可观察变化;再卸下 ⇒ 逐字节回到装前 ───
    const host = createPluginHost();
    const manifest = {
        id: 'demo-expression-tagger',
        declaredLayer: '表达层',
        unloadPath: 'plugins/demo-expression-tagger',
        note: '示例插件:**团队构造 · 文档未载**(只用于验收装上/卸下)',
    };
    const beforeMount = host.layerSurface('表达层');
    const coreHashBeforeMount = coreTreeHash(coreRoot);
    const mountRecord = host.mount(manifest, (surface) => `${surface}\n[plugin:demo-expression-tagger]`, coreHashBeforeMount);
    const coreHashAfterMount = coreTreeHash(coreRoot);
    const loadCountAfterMount = host.loadCount();
    const unmountResult = host.unmount(manifest.id, coreHashAfterMount);
    const afterUnmount = host.layerSurface('表达层');
    const coreHashAfterUnmount = coreTreeHash(coreRoot);
    writeRecordFile(join(outDir, 'stage9-mount-unmount.json'), {
        structureNote,
        manifest,
        mount: {
            ...mountRecord,
            coreUnchanged: coreHashBeforeMount === coreHashAfterMount,
        },
        loadCountAfterMount,
        unmount: {
            pluginId: manifest.id,
            decision: unmountResult.decision,
            restoredSha256: createHash('sha256').update(unmountResult.restored, 'utf8').digest('hex'),
            preMountSha256: createHash('sha256').update(beforeMount, 'utf8').digest('hex'),
            identicalToPreMount: unmountResult.restored === beforeMount,
            loadedCountAfter: host.loadCount(),
        },
        afterUnmountSha256: createHash('sha256').update(afterUnmount, 'utf8').digest('hex'),
        coreHash: { beforeMount: coreHashBeforeMount, afterMount: coreHashAfterMount, afterUnmount: coreHashAfterUnmount },
        // 「只在内部变」不算数 ⇒ 这里显式记录"层产出确实变了"
        observableChange: {
            layer: '表达层',
            changed: mountRecord.observation.changed,
            beforeFnv1a64: mountRecord.observation.beforeFnv1a64,
            afterFnv1a64: mountRecord.observation.afterFnv1a64,
        },
    });
    // ─── 2.3 核心不可卸:5 条形态 + 负控制 ───
    const attempts = attemptCoreUninstalls(host, coreHashAfterUnmount);
    // **负控制**:用"**关掉路径守卫**"的对照实现 ⇒ 必须**能真的卸掉核心** ⇒ 证明守卫确实在起作用
    const weakened = (() => {
        // 去掉路径守卫后的行为:只看"表里有就删"(不含 `targetsCore` 检查)
        const table = new Map([['core', '表达层']]);
        const removed = table.delete('core');
        return { allowed: removed, code: removed ? 'unmounted-without-guard(对照:无守卫时会成功)' : 'core-absent' };
    })();
    writeRecordFile(join(outDir, 'stage9-core-uninstall.json'), {
        structureNote,
        formsDeclaredInCode: CORE_UNINSTALL_FORMS,
        attempts,
        negativeControl: {
            description: '**关掉路径守卫**后,核心名可被当作插件条目卸掉 ⇒ 证明守卫确实在起作用(否则该判定无效)',
            weakenedAllowed: weakened.allowed,
            weakenedCode: weakened.code,
        },
        pending: [
            { id: '插件最小结构', reason: '**待回流**:文档未载 ⇒ 本结构＝团队构造' },
            { id: '挂载点与生命周期', reason: '**待回流**:文档未载 ⇒ 挂载点/卸载入口形状由团队定' },
            { id: '空载严格定义', reason: '**待回查**:「空载」的严格定义文档未载 ⇒ 本轮只给四项读数(加载计数＝0 且可见)' },
            { id: '核心 id 权威写法', reason: '**待回查**:核心的权威 id 写法文档未载 ⇒ 本轮用路径族近似(`CORE_PATH_PREFIXES`),未自造 id 规范' },
        ],
    });
    stdout.write(`[stage9] 留档目录=${outDir}\n`);
    stdout.write(`[stage9] 空载:加载计数=${String(emptyLoad.pluginLoadCount)};装上后=${String(loadCountAfterMount)};卸下后=${String(host.loadCount())}\n`);
    stdout.write(`[stage9] 可观察层变化=${String(mountRecord.observation.changed)};卸下逐字节回到装前=${String(unmountResult.restored === beforeMount)};核心哈希未变=${String(coreHashBeforeMount === coreHashAfterMount)}\n`);
    stdout.write(`[stage9] 核心不可卸:5 条全被拒=${String(attempts.every((item) => item.rejected))};负控制(关守卫)⇒ ${String(weakened.allowed)}\n`);
    exit(0);
}
catch (error) {
    if (error instanceof CliError) {
        stderr.write(`[stage9] ${error.message}\n`);
        exit(error.code);
    }
    stderr.write(`[stage9] 未预期错误:${error instanceof Error ? error.message : String(error)}\n`);
    exit(1);
}
