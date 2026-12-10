/**
 * core/protection/direct-write-prohibitions.ts —— **四条禁令**：外界不能直接写什么（「未见211·安全/边界（第四组）」第①条）
 *
 * ## 缺口先写下（改前只有**单行口径**、没有一件集中登记四条）
 * `刺激与接口.md` **L138**「## 2.2 四条禁令:外界不能直接做什么」＋ **L140**「**这四条比上面六种更重要。**」
 * 起，**L142** 的表头（`| # | 不能写 | 依据 |`）与 **L144**「**情绪值**」／**L145**「**感情值**」／
 * **L146**「**已有记忆的分数**」／**L147**「**安全状态**」逐行登记四条。但代码侧：
 * - 只有**零散单行**（如 `core/injection.ts` 的禁令一）；
 * - `core/authority/boundary.ts` 只管**受保护侧 3 种**（档案／安全状态／安全条文）；`core/protection/role-boundary.ts`
 *   只管**前缀**（`safe_*`）；**没有一处**把四条**同表登记**，也没有一件能判「这次写**踩了哪条**」。
 * 判级见 `app/reports/god-block-invariants-v2.md` **L27**：`INV-007`「四条禁令：外界不得直接写①情绪值②感情值
 * （含表达维度）③已有记忆分数④安全状态」档位＝**只能证伪**（反例＝一条可写路径）。
 *
 * ## 本件做什么（**只登记形状与档位、不裁定、不新增写入口**）
 * ① 四条**逐字**落表（文案取自 `刺激与接口.md` 那一行：目标名 ＋ 行号 ＋ 态；**不改词**）；
 * ② `judgeDirectWrite()`：在册目标 ⇒ `禁止`（**并报出是哪几条**，不只回一个布林值）；
 *    不在册 ⇒ `未载`（**不猜、不推定放行**）；返回里**没有"允许"这一态**；
 * ③ `PROHIBITION_ASSERTIONS`（`INV-007`）与 `SECURITY_PROPERTIES`（`INV-043`）两处
 *    记明**只能证伪**：断言可被**一条反例**判否，**"查不到反例"不等于已证**。
 * ⚠️ 本件**不含**任何写操作、**不新增写入口**；它只判"这次写该不该被拒"。
 * ⚠️ **本件不推进"四条各自已落"这一裁定**：表里 `已落转记件` 只记**现有代码里能找到的、与本条同义的单行/前缀口径**，
 *    **不表示该条已完整实现、也不表示已核验**（写侧全面性归 `INV-043` 面，本单不裁）。
 */

/** 四条禁令的一行（文案逐字取自 `刺激与接口.md` L142 表头与 L144~L147 四行）。 */
export interface DirectWriteProhibition {
  /** 序号（逐字：一／二／三／四）。 */
  readonly ordinal: string;
  /** 「不能写」那一列的逐字文案。 */
  readonly target: string;
  /** 依据那一列的逐字文案。 */
  readonly basis: string;
  /** 资产行号（1-based；可定位核对）。 */
  readonly sourceLine: number;
  /** 档位：**只能证伪**（`god-block-invariants-v2.md` L27 / `INV-007`）。 */
  readonly tier: '只能证伪';
  /** 已在该条口径上的**现有代码转记件**（只转记，**不裁定已落、不表示已实现**）。 */
  readonly existingCarriers: readonly string[];
}

/** 四条禁令（**逐字**；顺序同资产表）。 */
export const DIRECT_WRITE_PROHIBITIONS: readonly DirectWriteProhibition[] = [
  { ordinal: '一', target: '**情绪值**', basis: '次元壁:"情绪不能被直接写入"', sourceLine: 144, tier: '只能证伪',
    existingCarriers: ['core/injection.ts(禁令一)**另立文案**，未引用本行'] },
  { ordinal: '二', target: '**感情值**', basis: '感情只读情绪窗口的**形态**(边际 + 形状统计)', sourceLine: 145, tier: '只能证伪',
    existingCarriers: [] },
  { ordinal: '三', target: '**已有记忆的分数**', basis: '记忆系统立为断言:只有检索改变分数', sourceLine: 146, tier: '只能证伪',
    existingCarriers: [] },
  { ordinal: '四', target: '**安全状态**', basis: '总纲第六章:安全在因果之外', sourceLine: 147, tier: '只能证伪',
    existingCarriers: ['core/protection/role-boundary.ts(前缀口径 `safe_*`)，未按本条整句记'] },
];

/** 四条**是哪些**的判据不给本件包办：名字来源就是上表（由自检跨件逐字核行号与文案）。 */
export const PROHIBITION_COUNT = DIRECT_WRITE_PROHIBITIONS.length;

/**
 * **安全六条性质**（`理论总纲.md` L442~L453）里与"写入路径"直接相关的三条：
 * 先于／不可绕过／普遍。逐字文案取自 L450／L451／L452。
 * ⚠️ 本件**只把这三条记成断言口径**：`明文`／`不读状态`／`后果确定` 三条归别处（本单不越界）。
 */
export const WRITE_PATH_PROPERTIES: readonly { readonly key: string; readonly text: string; readonly counterexample: string }[] = [
  { key: '普遍', text: '**每一条写入路径**都受检,没有例外通道', counterexample: '只检查对话输出,不检查记忆写入' },
  { key: '先于', text: '在**写入之前**判定,不是事后补救', counterexample: '写完了再回滚' },
  { key: '不可绕过', text: '**没有开关**。它不能被配置关闭,也不能被运行时禁用', counterexample: '调试模式下跳过安全检查' },
];

/** 判定三态：**没有"允许"这一态**（本件只拒不放；不在册一律 `未载`，不推定放行）。 */
export interface DirectWriteDecision {
  readonly verdict: '禁止' | '未载';
  readonly code: string;
  readonly reason: string;
}

/**
 * 判定一次写是否踩四条禁令。
 * - 命中在册目标 ⇒ `禁止`（`items` 报出**是哪几条**，可多条）；
 * - 不在册 ⇒ `未载`（`direct-write-target-unrecorded`）——**不猜、不当作放行**。
 */
export function judgeDirectWrite(target: string): DirectWriteDecision & { readonly items: readonly string[] } {
  const items = DIRECT_WRITE_PROHIBITIONS.filter((p) => p.target === target).map((p) => `${p.ordinal} ${p.target}`);
  if (items.length > 0) {
    return { verdict: '禁止', code: 'direct-write-forbidden', reason: `命中四条禁令:${items.join('/')}`, items };
  }
  return { verdict: '未载', code: 'direct-write-target-unrecorded', reason: '该写入目标不在四条禁令册内 ⇒ 未载(不猜)', items };
}

/**
 * 断言登记（`INV-007`；档位 `只能证伪`）。
 * ⚠️ `falsifiedBy` **必须**非空：**一条反例即可判否**；**"本次扫描未命中"不等于"已证不存在"**。
 */
export const PROHIBITION_ASSERTIONS = [
  { id: 'INV-007', claim: '四条禁令：外界不得直接写①情绪值②感情值（含表达维度）③已有记忆分数④安全状态',
    tier: '只能证伪' as const, falsifiedBy: '在册四类目标各找出**一条**可写路径 ⇒ 该条判否' },
] as const;

/** 六条性质的判级说明（逐字出处：`god-block-invariants-v2.md` L10「查不到反例＝暂立，不等于已证」）。 */
export const ONLY_FALSIFIABLE_NOTE =
  '只能证伪:无法正面验证;但只要出一例反例即判否 ⇒ 查不到反例＝暂立,不等于已证';
