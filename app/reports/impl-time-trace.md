# 实现：时间贯穿 · 处处留痕（最小集）

**本单写域**：`app/src/core/world/**`／`app/selfcheck/check-time-trace.mjs`／`app/reports/impl-time-trace.md`／`_tmp/impl-time-trace/**`。
**未碰**：`app/cli/stage8.ts`、`app/core/authority/**`、`app/dist/**`（dist 由 `rebuild-gate` 统一重建）、账本三件（由 `datum-rule` 写）。

## §0 状态

- [x] 骨架落盘
- [x] 实现落盘
- [x] 断言 ＋ 负控制实跑（17/17）
- [x] 回归（单跑 exit 0；`check-code-health` exit 0；`tsc --noEmit` exit 0）

## §1 改了哪几件（**补**与**替换**分开写）

| # | 文件 | 动作 | 行数 | 指纹（sha256，终稿） |
|---|---|---|---|---|
| 1 | `app/src/core/world/time-trace.ts` | **新增**（补） | 255 | `2d4192869e64a612bfb185beb8e9e8a76b1cbdcd8e618db5f257a9f0563758f1` |
| 2 | `app/selfcheck/check-time-trace.mjs` | **新增**（补） | 242 | `642de8ef1a86a01b00215a3d6a4a53f30463122146cceb18679de66016433de1` |
| 3 | `_tmp/impl-time-trace/ts-resolve-hook.mjs` | **新增**（补），检查自用 | 43 | `33fb525af70b4ff2d619ed95798a016b6cdab7d2c15433504d1fa6c19c5101c7` |
| 4 | `app/reports/impl-time-trace.md` | **新增**（本件；先骨架后回填） | — | — |

**没有「替换」**：既有文件**一个都没有改**（`world-store.ts`／`world-persist.ts`／`world/index.ts` **零改动**）。
**没有新增写入口**：`check-code-health` 判据 ⑥ 实跑 `条数=5;期望=5`（**仍恰 5 条**）。
**dist 未重建**（本单不许，留 `rebuild-gate`）⇒ `check-dist-sync` 会把 `core/world/time-trace.js` 报为缺失，**这是本单的已知后果，不是缺陷**。

### 最小集实现的三件事（`time-rollback-design.md` §1–§3 逐条落位）

1. **每次写入带真实时间戳＋来源**：`TimeTraceEntry` 五字段＝`atEpochSeconds`（真实 epoch 秒，**由调用方读钟传入**）／`source`（写入口 id）／`actor`（使用者／宿主／系统）／`prevFingerprint`／`entryHash`——即 §1 L11 的 M 逐字。
   **本模块不读钟**（`Date.now`／`new Date`／`performance.now`／`hrtime` 命中 **0**）⇒ 与 P-3「读钟只在事件入口恰一次」一致。
2. **只增锚点**：`advanceAnchor` 只在 `>` 时推进，倒流**原样返回**（不推进、不回拨）；倒流那一条**照原样记账**、**不静默吞掉**（铁则 4）。
3. **回滚检测**：`detectRollback` 五判据——链断／时刻回退／计数回退／链头对不上／锚在链外；**只指名、不惩罚、不自动修复**（铁则 5）。
   **不搞严防死守**（§3 逐字）：模块里**没有任何**拒绝启动／熔断／自动覆盖分支；`detectRollback` **返回判定而不抛错**。
   **不做**加密锁死用户文件、**不做**隐写：全模块**零 import**、**零落盘**（`writeFileSync` 命中 0）。

## §2 实跑抓到的两处真问题（**都不是"为了变绿"改的**）

### §2-① `core/world` **反向 import 角色侧** ⇒ 被 INV-034／035 当场报红（**已改**）

原实现：`app/src/core/world/time-trace.ts` L31 原样句＝
`import { canonicalize, fnv1a64 } from '../compile/fingerprint.js';`
跑 `check-invariants-world.mjs` 得到（原样输出）：
`FAIL  [INV-034／035] … — …;世界→角色=["core\world\time-trace.ts -> ../compile/fingerprint.js"]`
判据原文（该件 L45）：`graph.worldToRole.length === 0` ⇒ **世界侧不得 import 角色侧**（`core/world/index.ts` L4–L7 亦已立此口径）。
**处置＝改实现口径，不是放宽断言**：哈希函数改为**调用方注入**（`TraceHasher{canonicalize, hashBody}`），
本模块**零 import**。口径**没收窄**：自检**逐字**把 `compile/fingerprint.ts` 的 `fnv1a64`／`canonicalize` 传进来，
链指纹仍可被第三方独立重算（自检判据 B③ 即此事）。**改后复跑：`INV-034／035 PASS`，该件 `10/10`、`failed=0`。**
**如实申报的代价**：注入后本模块**不自带哈希** ⇒ 换一个 `hash` 就是另一条链（调用方责任）。

### §2-② 「链头对不上」判据**顺序必须在「锚在链外」之前**（**已改顺序**）

原顺序＝链断 → 时刻回退 → 计数回退 → **锚在链外** → **链头不符**。自检 NC5 一跑就暴露：
任何**真**回滚都同时把"链上最大时刻"拖到锚点之前 ⇒ 前置判据必先命中，**「链头不符」永远轮不到**
（NC5 原本期望 `chain-head-mismatch`，实得 `anchor-beyond-chain`；原样输出：
`kind=anchor-beyond-chain;atEntry=2;expected=链上最大时刻 ≥ 锚点 1760000180;found=1760000120`）。
**这不是把断言改到能过**：两条判据对应的**处置不同**（§2-②：`n` 同而链断＝**局部篡改**；`n` 倒退＝**确定回滚**），
误报会指错敌人 ⇒ 把**不依赖时刻的直接完整性核对**（`state.chainHead` ↔ 链上末条）提到第 ④ 位。
⚠️ **此处缺依据**：设计件 §2 **未载**五条判据的**先后口径**（§2 只列三招与现象，L34–L44）。
本单的顺序是**实现选择**，**请所有者／核验方裁**（末位 §4-①）。

## §3 断言与负控制（实跑读数，原样抄）

**断言（12 条）**：A① 递增 ⇒ 锚点到最大 `1760000180`；A② 倒流 ⇒ 锚点不动且**对象复用**（`原对象复用=true`）；
A③ 时刻 0／−1／NaN ⇒ **三例全抛**（不发明时刻）；B① 五字段齐；B② 首条接创世链头；
B③ 链指纹**独立重算逐条相等**（`3b633896b331c7a5`）；B④ 追加**不改旧数组**（3→4）；C 正常序列**不误报**；D 不读钟（命中 0）。

**负控制（5 条，全部真报错）**：

| # | 注入 | 期望 | 实得（原样） |
|---|---|---|---|
| NC1 | 链上第 1 条改一字节（时刻仍单调） | `chain-break` 且 `atEntry=1` | `kind=chain-break;atEntry=1;expected=fnv1a64:fa8768250ffe1844;found=fnv1a64:d37ec9487f6ddc69` |
| NC2 | 追加一条时刻回退的条目（链完好） | `time-rewind` | `kind=time-rewind;atEntry=3;expected=≥ 1760000180（时刻只增）;found=1760000120` |
| NC3 | 状态条数 > 账本条数（计数器倒退） | `count-rewind` | `kind=count-rewind;expected=账条数 ≥ 5（只增计数器不回退）;found=3` |
| NC5 | 条数已对齐而链头对不上 | `chain-head-mismatch` | `kind=chain-head-mismatch;atEntry=1;expected=fnv1a64:3b633896b331c7a5;found=fnv1a64:d37ec9487f6ddc69` |
| NC4 | 链头／条数都改对，只剩锚在链外 | `anchor-beyond-chain` | `kind=anchor-beyond-chain;expected=链上最大时刻 ≥ 锚点 1760000180;found=1760000120` |

**读数**：`[check-time-trace] 17/17 通过`，单跑 **exit 0**。

## §4 未决项（**本单不裁，报回**）

| # | 事项 | 为什么必须由所有者定 |
|---|---|---|
| ① | `detectRollback` 五条判据的**先后口径**（本单的 ④→⑤ 顺序是**实现选择**） | 设计件 §2 未载；顺序直接决定**误报指向谁**（§2-②） |
| ② | **账本放哪、要不要落盘**（设计 §4-②／⑤ 未裁） | 本单按"不裁不动手"办 ⇒ 全模块**零落盘**，`TimeTraceState` 只活在调用方内存里（**重启即丢**） |
| ③ | 发现回滚后**是否接受**这次回滚（保留在案＋继续）还是拒绝启动（设计 §4-③） | 谁为不可逆负责＝所有者；本模块**一律只记账** |
| ④ | **接线点**：`ui-api.ts`／`world-persist.ts`／`event/entry.ts` 等写入点是否真调本模块 | 那些文件**不在本单写域**（同批写域互斥）⇒ 本单**只出模块**，**不接线**；「处处留痕」在**产品路径上尚未生效**，如实申报 |
| ⑤ | §1 L23（`local-service.ts`「拒绝不留痕」vs 处处留痕）正面冲突（设计 §4-①） | 两条都是已定口径，本单无权改任一条 |

## §5 终稿指纹（sha256）

见 §1 表（逐件实跑 `sha256sum`；**本件回填后那三件的指纹未再变动**）。
⚠️ `app/dist/**` **未重建** ⇒ 上列指纹是**源码终稿**；dist 的对应指纹由 `rebuild-gate` 重建后另出。
