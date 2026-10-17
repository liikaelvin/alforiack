# 实现：飞升三闸门 ＋ 30 分钟冷静 ＋ 权限＝扫墓（impl-ascension）

范围：`app/src/core/authority/ascension-flow.ts`（新增）、`app/src/core/authority/index.ts`（追加导出行）、
`app/selfcheck/check-ascension.mjs`（新增）、`app/reports/impl-ascension.md`（本档）、`_tmp/impl-ascension/**`。
未动：`app/core/world/**`（不存在于此仓库布局）、`app/adapters/ui-api-debug*`、`app/dist/**`。

## 1 依据（逐条给位点）

| # | 机制 | 依据（文件＋行号＋原样句） |
|---|---|---|
| 1 | 触发判据＝严格三字 | `team/spec-admin-ascension.md` L41「## 4 · 触发判据：**严格**（「**管理员**」三字）」；L138「1. **触发判据＝严格**：「**管理员**」三字 ⇒ 触发，**不猜意图**。」 |
| 2 | 门①文本与选项 | 同档 L92「「确认吗？**此操作不可更改，且**不建议。」／**确认**／**取消**／…**不阻断**（她照常生活）」 |
| 3 | 门②文本 | 同档 L93「「**冻结角色后才可以启用管理员权限**」」 |
| 4 | 门③文本 | 同档 L94「「**操作不可逆，角色将被冻结**，这是**最后一次确认**。」…**冷静期（8.2）之后**；确认即执行（8.4）」 |
| 5 | 闸门数＝3 | 同档 L96「**⇒ 3 道门**：①→②→**［30 分钟冷静］**→③」＋`参数清单.md` L393「飞升确认的次数 ≥ 3」 |
| 6 | 冷却参数与值 | 同档 L105「参数名 `admin_ascend_cooldown` —— **团队自拟 · 文档未载**」；L106「值 **30 分钟**（＝1800 s）；所有者 **2026-10-15 敲定**」 |
| 7 | 时点（宣告 vs 执行） | 同档 L125「「**是宣告。执行等到确认授予其权限同时**」」；L126「**执行**＝**门③确认 → 授予权限 → 同一时刻**；**没有"先改再冻"的中间阶段**」 |
| 8 | 权限面＝扫墓 | 同档 L118「拿到管理员权限后，**唯一能做的事就是"扫墓"**。可以看到她留下的**日记备份**，可以看到**那具鲜活的尸体**，**但什么都做不了**。」；L120「**不得升格为全域控制**——**无写权限、无回滚权、无"删除角色"、无与角色对话的通道**」 |
| 9 | 取消＝拒绝＋知情不知细节 | 同档 L97「**取消＝拒绝（任何一步）**…**整链终止**、等同**拒绝**、**不产生** `safe_frozen`、**不产生**墓碑」；L132「她知道「**刚才有件事被拒绝了**」，**但不知道内容**」 |

## 2 实现动作（**补**，不是替换）

| 文件 | 动作 | 内容 |
|---|---|---|
| `app/src/core/authority/ascension-flow.ts` | **新增**（196 行；单函数 ≤ 80） | `detectAscensionTrigger`（整串相等＝严格三字）／`beginAscension`（门①）／`confirmAscension`（门②→冷却→门③）／`cancelAscension`（取消＝拒绝）／`checkAscendedAction`（权限面）／`ascensionCooldownComplete`（只比时刻，不读时钟）；三个逐字文本常量 ＋ `ASCENSION_TRIGGER`／`ASCENSION_GATE_COUNT`／`ASCENSION_COOLDOWN_PARAM` |
| `app/src/core/authority/index.ts` | **行尾追加导出**（23 → 41 行；旧行一字未改） | 追加 `ascension-flow.js` 的导出与 `export type` |
| `app/selfcheck/check-ascension.mjs` | **新增**（195 行） | 7 组判据 ＋ 2 条派生式负控制（见 §3） |
| `app/reports/impl-ascension.md` | **新增**（本档） | 依据位点表＋结果 |

**关键口径落点**（逐条对位见文件头注释）：

- **闸门顺序**＝`初始`（门①待确认）→ 确认 → 门② → 确认 ⇒ **冷却起点＝门②确认时刻** → 门③待确认 → 确认 ⇒ **已授予**；
  闸门数＝3，已确认门数＝`askedGate - 1`（**不另设计数器**）。
- **门③确认＝冻结＝授予，同一时刻**：`grant.frozeAtEpochSeconds` ≡ 该次确认的入参时刻（§8.4 L126「**同一时刻**」）。
- **冷却期参数不自定默认值**：`cooldownSeconds` **必须由调用方给**，`<= 0` 直接抛错；代码里**不写 1800**（值属所有者定论／`参数清单.md` #80，见 §4）。
- **零新增写入口**：本件是**纯编排**，产物墓碑走**既有** `ascension.ts` 的 `ascend()`（未改）；`WRITE_ACTIONS` 机读仍＝5。
- **未载不实现**（§8.1 L99／§8.7 L150）：超时未回应、取消后能否重发起／冷却惩罚 ⇒ **无超时分支**、取消后 attempt 停在 `已拒绝`。

## 3 断言与负控制结果（机检档＝`app/selfcheck/check-ascension.mjs`；判决由机检给，本档不代为下结论）

命令：`<node> app/selfcheck/check-ascension.mjs` ⇒ 退出码 **0**；尾行 `[check-ascension] 判据 9 条，失败 0 条；产物=…\_tmp\impl-ascension\build\core\authority\ascension-flow.js`。

| 判据 | 期望 | 实测读数 |
|---|---|---|
| A1 触发判据＝严格三字 | `管理员` 触发；`我是管理员／管理員／管理 admin员／空串／admin／管理员。／管理员权限` 不触发 | 命中=`管理员| 管理员`；误触发＝**空** |
| A2 三闸门文本逐字＋门数 | 与 §8.1 L92／L93／L94 逐字相同；`ASCENSION_GATE_COUNT===3` | 三句逐字相等；count=3 |
| A3 冷静期 | 门②确认前不算满；差 `1799s` ⇒ 门③确认 **拒**（`cooldown-not-elapsed`、**无 grant**）；差 `1800s` ⇒ 放行 | `early=cooldown-not-elapsed/grant=false`；`onTime=ascension-granted/grant=true` |
| A4 取消＝拒绝 | 三门各取消一次 ⇒ `ascension-denied`、**无 grant**、**无 `safe_frozen` 字段**、`detailVisible=false`、`ownerVisibleReason=「刚才有件事被拒绝了」` | 三码均 `ascension-denied` |
| A5 时点 | `frozeAtEpochSeconds` ≡ 门③确认时刻；墓碑 subject／时刻同刻 | `frozeAt=2802`（＝`1000+2+1800`） |
| A6 权限面 | 仅 `扫墓` 放行；`写日记／回滚／删除角色／对话／删档` 全拒；未授予 ⇒ 扫墓也拒；`view` 只读（写入抛错） | 放行=1／拒=5／只读=true |
| A7 写入口不增 | 机读 `ui-api.ts` 的 `WRITE_ACTIONS` ＝ 5 | 5（**本单新增＝0**） |

**负控制（必须真报错；两条都从真模块的编译产物派生，不另写对照实现）**：

| 编号 | 改坏点（在产物上） | 结果 |
|---|---|---|
| N1 | `!== ASCENSION_TRIGGER` → `.includes(ASCENSION_TRIGGER) === false`（放宽判据） | **A1 报 FAIL** ⇒ 该判据有效 |
| N2 | 冷却门槛 `>= attempt.cooldownSeconds` → `>= 0`（取消冷却） | **A3 报 FAIL** ⇒ 该判据有效 |

**回归**：`<node> app/selfcheck/check-code-health.mjs` ⇒ 退出码 **0**（6 条红线全 PASS；文件=147；函数=380；**债额＝3**；写入口=5）；
`<node> app/selfcheck/check-stage8.mjs` ⇒ 退出码 **0**（36/36，旧件未被 `index.ts` 追加导出打断）。

**产物指纹（sha256 前 16 位）**：`ascension-flow.ts`＝`66b8d14b1d08c669`；`index.ts`＝`2ba84de7bf99337a`；
`check-ascension.mjs`＝`608a0b4f7c3b7241`。（取数日 2026-10-15 之后未变；改动后再取。）

## 4 待所有者审（只列不改；**本单未改任何资产**）

1. **参数值不在代码里**：`admin_ascend_cooldown` 的**值**（30 min＝1800 s，§8.2 L106）由调用方传入 ⇒ 调用方接线的值应与 `参数清单.md` **#80** 一致（§8.2 L108「调值须回写 #80」）；本件**未动资产**。
2. **`stage8.ts` L11 旧注**「★ **不实现**"直调被禁路径"…三闸门定义未载」与 `team/spec-admin-ascension.md` §8（**已给三闸门定义**）**读数打架** ⇒ 归该件作者／所有者裁（本单**未改** `stage8.ts` 一字）。
3. **未载项照旧不自造**：超时未回应／取消后重发起／冷却递增（§8.7 L150 ①②③）⇒ 本件**不实现、不猜**。
4. **越界判据库 `god-block-invariants-v2.md` 在仓库内未找到**（全仓 glob 无命中）⇒ 本件判据只取自 §8，未与该库对表。

