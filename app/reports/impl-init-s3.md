# S3 落地报告（impl-s3）

状态：**首批落地完成**（原型集合＋距离函数＋阈值形状，可机检）。数值一律**未取值**——设计 §5 的五条缺口全归所有者，本单不自行定。

出处：`app/reports/init-S3-design.md`（§1 原型集合／§2 距离函数／§3 阈值／§5 可先实现什么）。

## 1 · 落了什么（新增，未覆盖既有件）

| 件 | 内容 |
|---|---|
| `app/data/init-s3-prototypes.json` | **新件**：两轴（#5 `aff_attach_anx`／#6 `aff_attach_avo`）＋归一化口径（中点 0.5，出处 `定义层.md` L721）＋**L1 判定原型 4 只**（安全／焦虑／回避／恐惧，四象限）＋L2 命名原型（10 只，只登记不参与距离）＋**2 条距离**（d1 默认／d2 可选未实现）＋**阈值三项**（B／δ_proto／δ_assign，值 `null`、状态 `未取值`） |
| `app/src/core/init/s3.mjs`（**新目录** `init/`） | 纯函数：`normalize`（[0,1]→[−1,1]，越界抛错）、`d1`＝归一化欧氏（**q_i 未取值时抛错，不当 0 用**）、`boundaryU`；常量 `L1_IDS`／`THRESHOLD_KEYS`；只读，不写盘，不新增写入口 |
| `app/src/core/init/s3-checks.mjs` | `inspectS3({data,params})` → `{ok,fails,readings}`：判据 ①–⑥，输入是数据对象（不读盘），负控制才能复用同一支逻辑 |
| `app/selfcheck/check-init-s3.mjs` | 机检入口（79 行）：跑正样本＋非零断言＋距离函数机械性＋**负控制 4 条**；退出码 0/1/2 |

## 2 · 原型几只／距离函数几个

- **原型**：L1 判定原型 **4 只**（`secure`／`anxious`／`avoidant`／`fearful`，＝设计 §1 的四个可分辨象限；`人格原型库.md` L420「四个象限之间 ✅ 能」）。L2 命名原型 **10 只**只登记为作者侧词汇表，**不进查表、不参与距离**。**`q_i` 数值一个都没有**（设计 §5.1「不给任何一个数」）⇒ 记 `未取值`。
- **距离函数**：**2 个**——`d1` 归一化欧氏（默认，已实现）；`d2` 证据加权（可选，**未实现**，理由：`w_j` 依赖 S2 证据条数，落地前不可得）。`d1` 值域 `[0, 2√2]`。
- **阈值**：3 项在册，**数值未取值**（B 出处 `参数清单.md` L406 `⚠️(形状已定)`）；`B_u = 0` 时判据报错而非静默通过。

## 3 · 断言与负控制（不报错＝检查无效）

正样本判据：① 原型集合恰 4 只且逐位对上设计（改数量／改名／换序都红）；② 两轴 `rangeStatus: documented`、区间 `[0,1]`、索引 #5／#6 对得上；③ `d1` 在册且标 `default`、未实现的 `d2` 必须写理由；④ 阈值三项在册；⑤ 归一化公式含中点 `0.5` 且来源可追；⑥ 相容条件（给值后才判）＋「未取值」标记不得缺项。
另加**非零断言**（防"全过"是真空）＋距离函数机械性：`normalize(0.5)=0`／`normalize(0)=−1`／`normalize(1)=1`；`d1` 同点 0；`(0,0)`→中点 `√2`；`normalize` 越界抛错；`q_i` 未取值时 `d1` 抛错。

| 负控制 | 坏样本 | 结果 |
|---|---|---|
| NC1 | `thresholds.delta_assign` 整项缺失 | **已红** |
| NC2 | 原型集合少一只（`fearful`） | **已红** |
| NC3 | `B = 0.5`（`B_u = 0`，边界退化） | **已红** |
| NC4 | `d1.default` 改 `false` | **已红** |

盘上真样本另一轮（NC1 实盘）：临时删 `delta_assign` 后单跑 **exit 1**，复原后 **exit 0**，复原件 md5 与备份一致（`3685149e8a40eca997007921a5741479`）。

## 4 · 回归读数（本单实测）

- 单跑：`node app/selfcheck/check-init-s3.mjs` ⇒ **exit 0**，末行
  `[check-init-s3] PASS｜原型 L1 4 只／距离 2 个：断言全过`
- 只跑本件：`node app/selfcheck/check-all.mjs --filter check-init-s3` ⇒ `total 57 / passed 1 / failed 0 / skipped 56 / exit 0`
- 全量：`node app/selfcheck/check-all.mjs` ⇒ `{"total":57,"passed":43,"failed":1,"skipped":13,"exit":1}`，
  唯一失败项 `check-diary-ui-partial.mjs`（**不在本单写域**，非本件产物）。
  本单开工前基线读数：`{"total":55,"passed":42,"failed":0,"skipped":13,"exit":0}`。

## 5 · 未决项（不自行定）

1. `q_i`（4 只原型坐标）——**缺依据**，设计 §5.1 明写「不给任何一个数」⇒ 待所有者。
2. `B`（#85 两条线位置）——`参数清单.md` L406 `⚠️(形状已定)`，位置待定。
3. `δ_proto`／`δ_assign` 数值——`q_i`／`B` 未定则算不出；只落了相容条件与退化报错。
4. `τ`（柔性归属温度，设计 §4.2）——无出处，本单**未实现**，只在数据件登记。
5. `定义层.md` L721／L729 的 0.5 语义冲突——本单按设计 §3 只用 L721 口径，冲突本身仍 `待所有者审`。
6. 表达维／主动性维是否进 `d`（`人格原型库.md` L431–432）——需所有者裁；不裁则 L1 只能是 4 只。

## 6 · 指纹（md5）

| 件 | md5 |
|---|---|
| `app/data/init-s3-prototypes.json` | `3685149e8a40eca997007921a5741479` |
| `app/src/core/init/s3.mjs` | `be3f08c408dba2bff8808b5d6445e4d2` |
| `app/src/core/init/s3-checks.mjs` | `d4ac456251c1fc908fdc2189c682f329` |
| `app/selfcheck/check-init-s3.mjs` | `024febe7517b4146482bb4aa9c4e15f3` |
| `app/reports/impl-init-s3.md`（本件） | `59b98ef4c8f08469ec29da9f878e7dfc` |

（本件第 6 节的表更新会使 md5 变化：本节所列指纹为**更新前**一次 `md5sum` 的读数，备份在 `_tmp/impl-s3/fingerprints.txt`；核验时以盘上重算为准。）
