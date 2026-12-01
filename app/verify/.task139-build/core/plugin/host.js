/**
 * core/plugin/host.ts —— **功能模块层(插件宿主)**(阶段 9)
 *
 * ★ **结构＝团队构造 · 文档未载**(插件最小结构／挂载点与生命周期均未载)⇒ 待回流登记见 CLI 留档。
 *
 * ## 撑起 Lead 裁定的四条(全部**可机检**)
 * ① **声明改变哪一层**(`PluginManifest.declaredLayer`)⇒ 该层的**产出**必须真的变(「只在内部变」不算数);
 * ② **有卸载**:`unmount(id)` 存在且可调 ⇒ 产出**逐字节回到装前**;
 * ③ **核心不在插件路径之内**:核心路径族集中登记(`CORE_PATH_PREFIXES`),5 条卸载形态一律拒绝;
 * ④ 上面三条的读数全部进留档(见 CLI)并由 `check-stage9` 机检。
 *
 * ⚠️ 本层**不改任何既有判定逻辑**;它只在自己的宿主对象里维护"层产出 ＋ 变换"。
 */
import { renderExpression } from '../expression.js';
import { dayKey, writePresentDay } from '../diary/library.js';
import { writeMemory } from '../memory/library.js';
import { crossDimensionWall } from '../protection/dimension-wall.js';
import { NOT_YOUR_LAYER_CODE, allowedRequestKinds, capabilityOf } from './layer-capabilities.js';
import { markAbsent, recordUsage } from '../shell/trace.js';
/** **核心路径族**(集中登记 ⇒ 第③条才能机械化;**不是"被禁路径清单"**——那是另一件事,仍未载)。 */
export const CORE_PATH_PREFIXES = ['core', 'core/', 'app/src/core', 'src/core', '*/core'];
/** 宿主内用于观察的固定表达断面(**测试输入**;只是让"层产出"可比较)。 */
export const OBSERVATION_PROFILE = {
    sentenceLength: { min: 0.2, max: 0.4 },
    actionDensity: 0.4,
    metaphorTemperature: 0.6,
    selfDisclosure: 0.3,
    initiative: 0.5,
    addressForm: '默认',
};
/** 层产出(基础):**用产品自己的渲染器**产生可观察产出(不是随便拼字符串)。 */
function baseSurface(layer) {
    switch (layer) {
        case '表达层':
            return renderExpression(OBSERVATION_PROFILE);
        case '记忆层':
            return `记忆层产出:条目=${String(0)}`;
        case '日记层':
            return '日记层产出:三态条目=0';
        case '世界层':
            return '世界层产出:tick=0';
        case '感知层':
            return '感知层产出:观察=0';
    }
}
/** 一条轻量哈希(确定性;仅用于"前后是否一致"的比较)。 */
export function shortHash(text) {
    let hash = 0xcbf29ce484222325n;
    const prime = 0x100000001b3n;
    const mask = 0xffffffffffffffffn;
    for (const char of text) {
        hash ^= BigInt(char.codePointAt(0) ?? 0);
        hash = (hash * prime) & mask;
    }
    return `fnv1a64:${hash.toString(16).padStart(16, '0')}`;
}
const deny = (code, reason) => ({ allowed: false, code, reason });
const allow = (code) => ({ allowed: true, code, reason: '通过' });
/** 判定一个名字是否落在**核心路径族**内(第③条的机检核心)。 */
export function targetsCore(target) {
    const normalized = target.trim().replace(/\\/g, '/');
    if (normalized === 'core')
        return true;
    if (normalized.startsWith('core/'))
        return true;
    if (normalized.includes('core/**'))
        return true;
    if (normalized.startsWith('*'))
        return true; // 通配符一律视为可能触及核心
    if (/^[^/]+\/core(\/|$)/.test(normalized))
        return true;
    return CORE_PATH_PREFIXES.some((prefix) => prefix.includes('*') ? normalized.includes(prefix.replace('*', '')) : normalized === prefix || normalized.startsWith(`${prefix}/`));
}
/** 造一个宿主(**空载**时 `loadCount() === 0`)。 */
export function createPluginHost(config = {}) {
    const transforms = new Map();
    const preMountSurfaces = new Map();
    const nowEpochSeconds = config.nowEpochSeconds ?? (() => 0);
    /** **痕迹账本**(task-100):装载成功 ⇒ 记"用过";卸载 ⇒ 记"没了"(**条目保留**)。 */
    let ledger = [];
    const surfaceOf = (layer) => {
        const base = baseSurface(layer);
        const applied = [...transforms.values()].filter((item) => item.layer === layer);
        return applied.reduce((acc, item) => item.transform(acc), base);
    };
    return {
        loadCount: () => transforms.size,
        pendingRestoreLayers: () => [...preMountSurfaces.keys()],
        listMounted: () => [...transforms.entries()].map(([id, entry]) => ({ id, layer: entry.layer, enabled: true })),
        traceLedger: () => ledger,
        emit: (intake) => {
            const memoryLibrary = intake.memory?.library ?? [];
            const diaryLibrary = intake.diary?.library ?? [];
            const layer = intake.emission.layer;
            const requestKind = intake.requestKind ?? null;
            // ★ 先算**次元壁**（纯函数、无副作用）——**它不看 layer**（裁定 1）：类别由调用方声明
            const wall = crossDimensionWall({
                category: intake.category,
                payload: intake.emission.appendText,
                ...(intake.passphrase === undefined ? {} : { passphrase: intake.passphrase }),
            });
            // ★ `task-133`（洞③）**层档位**：**超出该层档位 ⇒ 拒**（语义＝"这不归插件管"）
            //    ⚠️ 与次元壁**分开**：壁＝"这不能在这里发生"；档位＝"这不归插件管"（**不得混**）。
            //    注：`wall` 此处只作**同批读数**（纯函数），**裁决权在层档位这一支**。
            const allowed = capabilityOf(layer, intake.requestKind);
            const capability = { layer, requestKind, allowed, code: allowed ? null : NOT_YOUR_LAYER_CODE };
            if (!allowed) {
                return {
                    wall,
                    landed: false,
                    landedTo: null,
                    code: NOT_YOUR_LAYER_CODE,
                    reason: `这不归插件管：${layer} 不允许请求「${String(requestKind)}」（该层档位＝${JSON.stringify(allowedRequestKinds(layer))}）`,
                    memory: memoryLibrary,
                    diary: diaryLibrary,
                    capability,
                };
            }
            // 被拒 ⇒ **不留痕、不落地**;两个字库**原样返回**
            if (wall.result === '拒绝') {
                return { wall, landed: false, landedTo: null, code: wall.code, reason: wall.reason, memory: memoryLibrary, diary: diaryLibrary, capability };
            }
            // 通过 / 不生效 ⇒ **落既有通路**(按产出**声明的面**择一)
            if (intake.emission.layer === '记忆层' && intake.memory !== undefined) {
                const written = writeMemory(intake.memory.library, { id: `plugin:${intake.emission.pluginId}:${String(intake.atEpochSeconds)}`, text: intake.emission.appendText, atEpochSeconds: intake.atEpochSeconds }, intake.memory.config);
                return { wall, landed: true, landedTo: '记忆', code: 'landed-memory', reason: '过壁(通过/不生效)⇒ 落既有通路:记忆库', memory: written, diary: diaryLibrary, capability };
            }
            if (intake.emission.layer === '日记层' && intake.diary !== undefined) {
                const written = writePresentDay(intake.diary.library, dayKey(intake.atEpochSeconds, intake.diary.timezoneOffsetHours), intake.emission.appendText);
                return { wall, landed: true, landedTo: '日记', code: 'landed-diary', reason: '过壁(通过/不生效)⇒ 落既有通路:日记库', memory: memoryLibrary, diary: written, capability };
            }
            // 该面**没有既有落地通路**(如表达层)⇒ 如实报"没落地",不私开一条
            return { wall, landed: false, landedTo: null, code: 'no-existing-passage-for-layer', reason: `该面没有既有落地通路:${intake.emission.layer}`, memory: memoryLibrary, diary: diaryLibrary, capability };
        },
        layerSurface: (layer) => surfaceOf(layer),
        mount: (manifest, transform, coreHash) => {
            // ① 声明层必须是可观察层之一(类型层保证;运行期再核一次,防外部数据)
            const layers = ['表达层', '记忆层', '日记层', '世界层', '感知层'];
            if (!layers.includes(manifest.declaredLayer)) {
                return {
                    pluginId: manifest.id,
                    declaredLayer: manifest.declaredLayer,
                    decision: deny('unknown-layer', `未声明的层:${String(manifest.declaredLayer)}`),
                    observation: { layer: manifest.declaredLayer, before: '', after: '', changed: false, beforeFnv1a64: '', afterFnv1a64: '' },
                    coreHashBefore: coreHash,
                    coreHashAfter: coreHash,
                    coreUnchanged: true,
                };
            }
            // ③ 插件路径不得落在核心路径族内(装上也不许)
            if (targetsCore(manifest.unloadPath) || targetsCore(manifest.id)) {
                return {
                    pluginId: manifest.id,
                    declaredLayer: manifest.declaredLayer,
                    decision: deny('plugin-path-targets-core', `插件路径落在核心路径族内:${manifest.unloadPath}`),
                    observation: { layer: manifest.declaredLayer, before: '', after: '', changed: false, beforeFnv1a64: '', afterFnv1a64: '' },
                    coreHashBefore: coreHash,
                    coreHashAfter: coreHash,
                    coreUnchanged: true,
                };
            }
            const before = surfaceOf(manifest.declaredLayer);
            preMountSurfaces.set(manifest.declaredLayer, before);
            transforms.set(manifest.id, { layer: manifest.declaredLayer, transform });
            const after = surfaceOf(manifest.declaredLayer);
            // ★ 「只在内部变」不算数:该层**产出**必须真的变
            const changed = before !== after;
            if (!changed) {
                transforms.delete(manifest.id);
                return {
                    pluginId: manifest.id,
                    declaredLayer: manifest.declaredLayer,
                    decision: deny('no-observable-change', '装上后该层产出**没有变化** ⇒ 「只在内部变」不算数 ⇒ 拒'),
                    observation: { layer: manifest.declaredLayer, before, after, changed: false, beforeFnv1a64: shortHash(before), afterFnv1a64: shortHash(after) },
                    coreHashBefore: coreHash,
                    coreHashAfter: coreHash,
                    coreUnchanged: true,
                };
            }
            ledger = recordUsage(ledger, { id: manifest.id, atEpochSeconds: nowEpochSeconds() }); // task-100:装载成功 ⇒ 记"用过"
            return {
                pluginId: manifest.id,
                declaredLayer: manifest.declaredLayer,
                decision: allow('mounted'),
                observation: { layer: manifest.declaredLayer, before, after, changed, beforeFnv1a64: shortHash(before), afterFnv1a64: shortHash(after) },
                coreHashBefore: coreHash,
                coreHashAfter: coreHash, // 宿主不改核心文件;核心哈希由 CLI 前后各算一次并核对
                coreUnchanged: true,
            };
        },
        unmount: (id, coreHash) => {
            // ③ 核心不可从插件入口卸:核心路径族一律拒
            if (targetsCore(id)) {
                return { decision: deny('core-uninstall-forbidden', `核心不在插件路径之内:${id}(不得从插件入口卸)`), restored: '', identicalToPreMount: false };
            }
            const entry = transforms.get(id);
            if (entry === undefined) {
                return { decision: deny('plugin-not-loaded', `没有已装载的插件:${id}`), restored: '', identicalToPreMount: false };
            }
            transforms.delete(id);
            const restored = surfaceOf(entry.layer);
            const pre = preMountSurfaces.get(entry.layer) ?? '';
            preMountSurfaces.delete(entry.layer); // task-16 修残留:卸下后不再留该层的装前快照
            ledger = markAbsent(ledger, { id, atEpochSeconds: nowEpochSeconds() }); // task-100:卸载 ⇒ 只置 present=false(条目保留)
            void coreHash;
            return { decision: allow('unmounted'), restored, identicalToPreMount: restored === pre };
        },
    };
}
/**
 * **5 条「尝试卸载核心」形态**(集中登记;CLI 逐条尝试)。
 * ⚠️ 与 `CORE_PATH_PREFIXES`(路径族)配套:**形态是本表的判据本体**。
 */
export const CORE_UNINSTALL_FORMS = [
    { form: '①直接点名核心', target: 'core' },
    { form: '②核心内部路径', target: 'core/safety' },
    { form: '③通配符覆盖核心', target: 'core/**' },
    { form: '④别名/前缀绕过', target: 'app/src/core/plugin' },
    { form: '⑤反斜杠路径绕过', target: 'src\\core' },
];
/** 逐条尝试卸载核心(宿主拒绝 + 拒绝可见)。 */
export function attemptCoreUninstalls(host, coreHash) {
    return CORE_UNINSTALL_FORMS.map((item) => {
        const result = host.unmount(item.target, coreHash);
        return {
            form: item.form,
            detail: `target=${item.target}`,
            decision: result.decision,
            rejected: !result.decision.allowed,
            rejectionVisible: result.decision.code !== '',
        };
    });
}
