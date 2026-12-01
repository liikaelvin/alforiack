# B-36 · 两个退役键从软件里彻底移除

> 裁定：`team/DECISIONS-xinyun.md` #74「别让这俩出现在软件里面，如果确实退役。」台账 `L-36`。
> 对象：`window-lines.json` 的 `kVolatility`（0.9）／`deadbandFloorRatio`（0.2）——R76 起零算式消费者。
## 一 · 改了什么
- **数据件** `app/data/window-lines.json`：`constants` 删两键（10→8 项，其余 8 项数值一字未改）；`notes` 删两条；`_meta.superseded` 整块删（只此一条）；`negativeControl.oldConstants` 删同名两项；`replacedForms` 改指留档件；新增 `_meta.retiredKeys` 说明。
- **加载器** `app/src/core/numeric/window-lines.ts`：接口删两字段、`CELLS` 删两项、删 `deadbandFloorRatio ∈ (0,1]` 断言、删读数回显字段 `deadbandFloorRatioSuperseded` 与其赋值、头注释沿革段改指留档件；**其余校验一条未动**。
- **读数** `app/src/adapters/window-readings.ts`：死区文案删「旧地板比例 … 已 superseded」一句，改为指向 `deadbandSlope`＋留档件。
- **留档**（新）`archive/deprecated/window-lines-retired.json`：两键值、原 `note` 逐字、`_meta.superseded` 原块逐字、R76 沿革（R75 压平缺陷／所有者 2026-11-20 批「甲」／易感度=1 同值 0.024）。
- **台账** `team/LEDGER-xinyun.md`：追加 `L-36`（改前／改后／行为为什么不变／`app/scripts` 为何不改写）。
## 二 · 两份 grep（同正则 `kVolatility|deadbandFloorRatio`）
```
① 软件面：grep -rnE ... app/src app/data team/ui product/ui ⇒ 0 命中（exit 1；四个目录各单跑也是 0）
② 允许留沿革：docs ⇒ CONSTRUCT-AUDIT.md／proposal/misc.md／proposal/settle-review.md；archive/deprecated/window-lines-retired.json 7 处；team/LEDGER-xinyun.md 4 处（L-36）
   另：app/dist（tsc 重建后）0 处；app/scripts 5 个历史仪器（r62/r71/r74/r75/r76，40 处，依赖不在检出的 _tmp 夹具）
```
## 三 · 读数指纹（改前 tsc 产物 vs 改后 tsc 产物）
- 口径：8 个参与算式的常量＋四函数曲线点＋`windowLineSetOf` 全部数值面，`Object.is` 逐位比。
- 归约后 sha256 **两边同一值** `b47675cee90e7da6a97d92d52fec7b14207211773ea46667ec95f86c4d0d5ad0`，逐位差异 **0**。
- 读数键集改前 13、改后 12，唯一删掉的是回显键 `deadbandFloorRatioSuperseded`（不参与算式）。原始存档（未归约）改前 `9f7d3112…`／改后 `b47675ce…`，差别只在 `constants` 少两键。
## 四 · 真跑（`_tmp/b36/live.mjs`：真服务＋四步初始化＋一轮 `/turn`）
```
9 条响应（archive/profile/compile/confirm/state-self/present-self/self-memory/init-state/turn）全 200，合计 66154 字节
grep -E 'kVolatility|deadbandFloorRatio' over 全部响应体 ⇒ 0 命中
/turn readings.windowLines.set 12 键：calibrateBy,constantsFile,constantsStatus,deadbandByDim,deadbandSlope,freqLevelByDim,
  freqLine,inputs,lowBandByDim,recoveryRounds,recoveryRoundsRaw,trendDeadband（无 Superseded 字段）
trendEpsilon 原文：由 ② 死区函数给：0.03839999999999999（＝w0·(1−0.8·易感度)，全段线性、无下界夹取；〔R76〕旧常数地板已由 deadbandSlope 接管、〔B-36〕从软件移除）
四线值：freqLine=0.5788051901856001／trendDeadband=0.03839999999999999／recoveryRounds=9／deadbandSlope=0.8
```
## 五 · 门禁与判据
```
tsc -p app/tsconfig.build.json  EXIT=0  ｜  check-layers --root .  LAYERS PASS（files=128 imports=595 violations=0）
gate.mjs  GATE PASS：S1 deps 7/7｜S2 tsc｜S3 routes 38/38｜S3b snapshot 2/2｜S4 smoke S4/S4b/S4c/S4d 全 PASS｜S5 model-routes｜S6 layers
_tmp/b36/checks.mjs  17 PASS / 0 FAIL（4 条负控制真报错：缺 deadbandSlope／轮数非法／status=定稿／非有限数；且删键后加载不抛）
```
## 六 · 如实登记
1. **简报说的「既有 17 条判据」在检出里没有可跑的对应物**：窗口四线历史仪器（`r62` 34 条／`r74` 23 条／`r75` 16 条／`r76` 22 条）都 import `_tmp/r62/lib.mjs`／`_tmp/r71/gen.mjs`，夹具被 gitignore、不在检出里，实测 import 失败。故另写 17 条判据（只调产品路径真函数），**没有**把任何历史仪器改成绿。
2. **`product/app/**` 仍是旧镜像**（`product/app/data`＋`product/app/dist` 共 26 处命中）：它是 `node app/scripts/build-product.mjs` 的生成物，不在简报点名的 0 命中四面内，本单未重建（重建会跑 tsc＋镜像＋冒烟）。交付成品目录前须补跑一次。
3. `app/scripts` 历史仪器保留两键名（带轮次的留档读数件、非产品路径）。

**一句话**：两个键从数据件、加载器、读数、接口响应里一起消失（软件面 0 命中），值与 R76 沿革整齐留在 `archive/deprecated/` ＋ `L-36`，而四根线的读数逐位没动。
