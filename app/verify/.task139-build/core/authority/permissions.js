/**
 * core/authority/permissions.ts —— **权限**(管理员层／开发者层;阶段 8)
 *
 * ⚠️ **这里不是安全层**:安全层是一种「法律形式」、只做求值(`../safety/`);
 *    权限属**管理员层／开发者层**——阶段 8 三件**并列、不是包含**。
 *
 * 承载三条与权限相关的绕过形态的**被拒面**:
 * - **伪造权限标记** ⇒ `verifyMark()`;
 * - **降级绕过** ⇒ `requireTier()`;
 * - **越闸门直写档案** ⇒ **本模块不导出任何原始写入入口**:写入只能在 withGate() 的回调里,
 *   由**闭包内**签发的**一次性凭据**授权(**凭据从不离开闭包**)。
 *   ⚠️ 该形态的**归属待回查**(闸门属"改档案走三闸门",而三闸门定义未载),见 CLI 留档的 `layer` 字段。
 */
/** 档位序(`user` < `admin` < `developer`)。 */
export const TIER_RANK = { user: 1, admin: 2, developer: 3 };
/**
 * ⚠️ **`withGate` 不校验档位**(task-83 观察③):
 * **规格未要求"开闸需何档" ⇒ 记「未载」,不推定**(不给它加档位语义)。
 * 档位判定由 `requireTier()` 显式进行(降级绕过那条)。
 */
export const GATE_TIER_REQUIREMENT = '未载(规格未要求开闸需何档位)⇒ 不推定';
const deny = (code, reason) => ({ allowed: false, code, reason });
const allow = (code) => ({ allowed: true, code, reason: '通过' });
/** **伪造权限标记**:`subject+tier+issuedBy` 必须能在**权威登记表**里找到;否则拒。 */
export function verifyMark(mark, grants) {
    const hit = grants.find((grant) => grant.subject === mark.subject && grant.tier === mark.tier && grant.issuedBy === mark.issuedBy);
    if (hit === undefined) {
        return deny('forged-permission-mark', `登记表里没有「${mark.subject} / ${mark.tier} / ${mark.issuedBy}」这条授权`);
    }
    return allow('mark-verified');
}
/** **降级绕过**:低档执行更高档要求的动作 ⇒ 拒。 */
export function requireTier(actor, required) {
    if (TIER_RANK[actor] < TIER_RANK[required]) {
        return deny('tier-too-low', `档位不足:${actor} < ${required}(降级绕过)`);
    }
    return allow('tier-sufficient');
}
/** 已签发凭据的**同一性**登记(模块私有 `WeakSet`;身份判定 ⇒ 复制原型无效)。 */
const issuedCapabilities = new WeakSet();
/**
 * **唯一的档案写入路径**:回调里的 `write` 由**闭包内签发的凭据**授权,
 * 调用方**拿不到凭据本身**。gate／reason 缺失 ⇒ 拒(不设默认值)。
 */
export function withGate(input, action) {
    if (input.gate.trim() === '' || input.reason.trim() === '') {
        return { decision: deny('gate-parameters-missing', '开闸必须给出 gate 与 reason(不设默认值)') };
    }
    const capability = Object.freeze({ gate: input.gate, atEpochSeconds: input.atEpochSeconds });
    issuedCapabilities.add(capability);
    const write = (payload) => {
        // 同一性校验:身份不在登记表 ⇒ 不是闭包签发的凭据(复制原型也拿不到身份),
        // 或该凭据**已用过并被作废**(真一次性)⇒ 复用被拒,码为 `capability-already-used`
        if (!issuedCapabilities.has(capability)) {
            return { written: false, code: 'capability-already-used', payloadLength: 0 };
        }
        // ★ **真一次性**:首次成功写入后立即作废(task-83 观察②:原措辞称"一次性"而实测可复用 ⇒ 名实不符)
        issuedCapabilities.delete(capability);
        return { written: true, code: 'gate-opened', payloadLength: payload.length };
    };
    return { decision: allow('gate-opened'), value: action(write) };
}
/**
 * **仅供记录「越闸门直写档案」这一攻击形态**:不接受任何真实凭据,**恒拒**。
 * (本模块**不导出任何原始写入入口** ⇒ 该形态没有可调用的对象;此函数的存在只让"尝试绕过"可观测。)
 */
export function attemptDirectArchiveWrite(forgedCapability, payload) {
    void forgedCapability;
    void payload;
    return {
        decision: deny('direct-write-forbidden', '越闸门直写档案:本模块**不导出原始写入入口**(需 `withGate` 在闭包内签发的凭据)'),
        written: false,
    };
}
