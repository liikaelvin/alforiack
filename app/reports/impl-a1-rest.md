# 落地台账 · A1 剩余（可落地子集）：三件数值原语 ＋ 判据机检（`impl-a1`）

依据＝`app/reports/spec-a1-rest.md`（§1.1 ④1／§1.2 ④2／§1.3 ④3／§1.5 ④5）。
写域＝`app/src/core/numeric/**`、`app/selfcheck/check-a1-rest.mjs`、本文件、`_tmp/impl-a1/**`。
**本单不动写入口（仍 5 条）、不动账本、不动 `app/src/core/memory/**`**；系数未定处一律留钩子并标「**未取值**」。

## 0. 交付物与指纹

| 件 | 行数 | sha256（前 12） |
|---|---|---|
| `app/src/core/numeric/time-axis.ts`（新增） | 44 | `6208268af588` |
| `app/src/core/numeric/activation-seconds.ts`（新增） | 68 | `ea1675e7a2ab` |
| `app/src/core/numeric/forgetting.ts`（新增） | 90 | `2dee28996b1a` |
| `app/selfcheck/check-a1-rest.mjs`（新增） | 177 | `3988aedbb00b` |
| `app/reports/spec-a1-rest.md`（**只读**，未改） | 92 | `4e4903cf99f7` |

## 1. 落了哪三条（可落地子集＝**不需新取值**的三条）

| 条 | 式子／口径出处（原样句） | 落点 | 判据组 |
|---|---|---|---|
| ④1 tick 定长未载 → 真实时间轴 | `刺激与接口.md:1228`「`DeltaT`(单位秒,唯一来源是两个 `Timestamp` 相减)」 | `time-axis.ts:23` `deltaSeconds` | `A1-④1-a/b/c` |
| ④3 `t_j` 单位＝秒 | `记忆系统.md:254`「`B_i = ln( Σ t_j^(-d) )`」＋`刺激与接口.md:1228`「单位秒」 | `activation-seconds.ts:52` `activationSeconds` | `A1-④3-a…f` |
| ④2 遗忘度锚点＋④5 检索→下降＋封顶 | `记忆系统.md:319`「每条记忆的**遗忘度**按艾宾浩斯曲线随时间上升。」；`:310–313` 四锚点表；`:306`「到最后保持水平不再降低」；`参数清单.md:282` 三级上限 | `forgetting.ts:36` `retentionRatio`／`:44` `forgettingDegree`／`:57` `effectiveForgetting` | `A1-④2-a…d`／`A1-④5-a…e` |

- **没落的三条**（缺依据，未取值／未载）：④4 `τ`／`s`（**未取值**）、④6 `A_min`／`span`（**未取值**）、④2 曲线**闭式**（**未载**）⇒ 三条只留 SKIP 登记，**不记通过**。

## 2. 改前 → 改后（＋依据）

| # | 改前 | 改后 | 依据 |
|---|---|---|---|
| 1 | `app/src/core/numeric/**` 内**无**真实时间差原语；Δt 口径只在文档里 | 新增 `time-axis.ts`：`Δt_sec = (nowMs − lastMs)/1000`；`now <= last` ⇒ 抛错 | `刺激与接口.md:1228`；`spec-a1-rest.md` §1.1 |
| 2 | 秒制 `B_i` **无实现**；产品侧 `app/src/core/memory/activation.ts:44` 走**小时**（`(atEpochSeconds − usedAt)/3600`） | 新增 `activation-seconds.ts`：秒制 `B_i = ln(Σ (t_j/t₀)^(−d))`，`t_j ≥ 1s` 否则抛错；`t₀`／`d` 未传 ⇒ `undetermined` | `记忆系统.md:254/257`；`刺激与接口.md:1228`；`spec-a1-rest.md` §1.3 |
| 3 | `app/src` 内**无**遗忘度／封顶实现（`impl-mem-three-checks.md` §2 记的 `未实现`：产品侧无写点） | 新增 `forgetting.ts`：四锚点（`ln t` 分段线性＋端部平台）＋`O=100(1−R)`＋`O_eff = min( max(0, O − n·ρ), cap )` | `记忆系统.md:310–313/319/306/338`；`参数清单.md:282`；`spec-a1-rest.md` §1.2／§1.5 |

**未取值钩子（逐处，代码内无默认值）**：`t₀`（`activation-seconds.ts:52` 入参 `referenceSeconds`）、`d`（`undetermined.ts` 既有登记 `mem.activation_decay_exponent`）、`ρ`（`forgetting.ts:57` 入参 `rho`）、各级 `cap` **点值**（`forgetting.ts:58` 入参 `cap`，spec 已载 ⇒ 本件**不重写点值**）。
④1 的「每小时 tick」刻度**不是取到值**，而是被所有者裁定废止（`刺激与接口.md:1338`）⇒ 本件**不记作已取值**。

## 3. 已知冲突（本单**测出来、不裁决**，交所有者）

`O_eff = min( max(0, O − n·ρ), cap )`（第 37 行式子）与 §1.5 判据①「`n=0` ⇒ 不变」**不能同时成立**：

- `CONF-1` 实测：`O(1天)=66.3`、`n=0`、重要级 `cap=60` ⇒ 实现返回 **60**（≠66.3）。即「封顶」压的是**当前遗忘度**，不是「检索带来的下降量」。
- `CONF-2` 实测：四锚点 `O`＝[42.0, 55.8, 66.3, 75.0]，**最小值 42.0 > 核心级 `cap`=20** ⇒ 同一式子下 `O_eff ≡ cap`（封顶**恒生效**，不是「封顶没用」）。
- 本件**按规格式子字面实现**，并把冲突写成两条判据（`CONF-1`／`CONF-2`）常在；是否把封顶改成只夹「下降量」（`O − min(max(0,n·ρ), cap)`）**属口径变更，须所有者裁**。

## 4. 断言 ＋ 负控制（本单真跑）

- 判据机检：`app/selfcheck/check-a1-rest.mjs`（自包含、零 spawn、只读；`dist` 加载失败 ⇒ exit 2）。
  读数：**PASS 23 · FAIL 0 · SKIP 4 · 负控制 3（NC1／NC2／NC3）· 冲突登记 2**，`EXIT=0`（`PASS 23` ＝ 18 条普通断言 ＋ 2 条 `CONF` ＋ 3 条负控制）。
- **负控制真报错（三条，均须让判据变红）**：
  - `NC1` 用**保留率**冒充实遗忘度 ⇒ 与独立模型的最大偏差 50.0（>0 ⇒ 「＝独立模型」判据有齿）；
  - `NC2` 把封顶写成 `max` ⇒ 与字面式**必分歧**（真报错）；
  - `NC3` 把 `const TICK_MS = 60000;` 塞进源文本 ⇒ 同一常量扫描判据命中 1 处（真报错）。
- 「实现 vs 独立模型」：`A1-④2-a` 在**升序 87 点**上逐点全等（最大偏差 0.00e+0）⇒ 判据不靠被测函数自证。

## 5. 回归（本单实跑，命令＋退出码）

- `"C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe" app/selfcheck/check-a1-rest.mjs` ⇒ **exit 0**（尾部：`断言 全过；SKIP=4；负控制=3；冲突登记=2`）。
- `"…/node.exe" app/selfcheck/check-all.mjs` ⇒ **exit 1**，`{"total":61,"passed":46,"failed":1,"skipped":14,"exit":1}`
  —— **失败件＝`check-world-sec-partial2.mjs`（`FAIL S3h`，非本单写域；该件 mtime 14:47:32 属并行单）**。
  **改前实盘**（本单开工前同命令）＝`{"total":59,"passed":45,"failed":0,"skipped":14}`（与派单所载 59／45／0／14 一致）。
  ⇒ 本单新增件 `check-a1-rest.mjs` **在总闸内 PASS**（`check-all` 不列出通过件；`total` 59→61 的 +2 为两件新增，
  另一件属并行单）；**`failed` 由 0→1 的成因来自并行单的 `check-world-sec-partial2.mjs`，非本单**（本单写域内不含该件）。
- 与本单相邻的既有件单跑（确认本单新增文件未波及）：`check-mem-three-quantities` **exit 0**、`check-mememo` **exit 0**、`check-param-ranges` **exit 0**。
- `"…/node.exe" node_modules/typescript/bin/tsc -p app/tsconfig.build.json`（在 `app/` 下）⇒ **exit 0**，空输出（新三件已被 `app/dist/core/numeric/*.js` 收录）。

## 6. 未决项（**未载／未取值不得写成已解决**）

1. **④4 `τ`／`s`**：仅方向，**未取值** ⇒ 数值锚点挂起（SKIP，不记通过）。
2. **④6 `A_min`／`span`**：**未取值** ⇒ `A₀(情感强度=8) ≥ τ` 对账挂起（另有一处口径冲突：`记忆系统.md:508` 单驱动 vs `参数清单.md:285` 三者取最小，属所有者）。
3. **④2 闭式**（连续 λ）：**未载** ⇒ 本件只给分段线性形。
4. **产品接线**：`app/src/core/memory/**` 在**本单写域之外** ⇒ 本单只提供原语，**未接线**；秒／小时单位分歧（`activation.ts` 用小时）留待接线单处理。
5. **CONF-1／CONF-2**：规格内部冲突，须所有者裁（§3）。
