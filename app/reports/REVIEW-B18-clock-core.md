# REVIEW-B18 · 读钟收口·第 1 波（清单 ＋ core 层）

**卡片** `t-mwst3216-q1qoa8`｜**写域** core（adapters／scripts 只登记未改）｜**结论** 门禁绿，② 差 1 处已挂账
## 1. 清单（`_tmp/b18/list.md`）

`PORT 48 ／ KEEP 34 ／ DROP 0`（= **82**，逐条有分类；分类表缺一条即 exit 1）。
状态：已达 31（已在走 `clock.now()`）／已改 10（core）／待2波 7（adapters）／KEEP 34（含 29 条注释）。

**82 的来源**：卡片引自 B-17 仪器 `_tmp/b17/pure.mjs:18`，pattern 是 `Date.now()` **∪** `clock.now()`，
复刻逐位一致 `102｜trigger 4｜clock-adapter 16｜other 82`。本卡「四种形态」口径只有 **84**（`2｜16｜66`）；
差集：甲独有（只写 `clock.now()`）**45**，乙独有（`new Date` 形态，B-17 漏扫）**27**。
故 `list.md` = 主表（那 82 条，可复现）＋ 附表（漏扫 27 条，不混计数）。`DROP 0` 有理由：耗时读数被落盘读数与判据读。

## 2. core 收口（`_tmp/b18/core.md`）

| | 改前 | 改后 |
|---|---:|---:|
| `grep -rn "Date.now()\|new Date()" app/src/core`（含注释） | 50 | **20**（18 条既有注释＋2 条代码） |
| 去注释后 core 层零参读钟 | **11** | **1** |

**剩的 1 处**：`core/init/archive-form.ts:34`（表单日期上限「今天」）。试改后门禁当场红：
`POST /init/confirm` 500 `[clock-holder] … 本进程没有登记时钟`；根因 `app/scripts/check-routes.mjs:252`
只给 `config.clock`、**不建 main**。真改须 adapters 传 `config.clock`（第 2 波写域）⇒ 保持原样＋挂账（附表第 1 条 `PORT·待2波`）。

改动：**新增** `core/clock-holder.ts`（本进程那只钟的登记处，`requireClockSource(where)` 缺 ⇒ **抛并点名**，无缺省实现）；
`core/main.ts`（`requireInjected(deps.clock)`＋登记；4 处 → `nowEpochSeconds()/elapsedMsSince()`）；
`core/modules/due-settlement.ts`（4 处 → `stepStartSeconds()/msSince()`）；`core/salience-wire.ts`（2 处 → `options.clock ?? installedClockSource()`，都没有 ⇒ `assemblyMs=null`）。

负控制 `_tmp/b18/negcontrol.mjs`：干净 0＝绿／种一行＝1 且位置对＝红／删掉＝0＝绿。

## 3. 四份读数

- **指纹同** `_tmp/b18/fingerprint.md`：改前树＝B-01 留下的改前 dist（除本卡 5 模块外**每字节相同**，已复核）；
  `app/scripts/fingerprint.mjs` ⇒ `FILES=2 DIFFERENT=0`，`whole` 与 `payload` **两列都同**，exit 0。
- **同一时刻** `_tmp/b18/same-time.md`：一只可拨钟（main 与触发器共用同一实例），拨两次：
  `T=1700000000` ⇒ 轮档 `1700000000`／窗口 `2023-11-15 起于 1699992000`／期待 `now=1700000000 waited=600`／触发器 `1700000000×5`；
  `T=1690001234` ⇒ 四处一起走（证明非硬编码）。

## 4. 门禁（`_tmp/b18/gate-after.log`）

```
◀ S1 PASS 0.2s  ◀ S2 PASS 13.0s  ◀ S3 PASS 21.4s  ◀ S3b PASS 1.4s
◀ S4 PASS 234.4s ◀ S5 PASS 0.0s  ◀ S6 PASS 0.3s        GATE PASS
tsc -p app/tsconfig.build.json ⇒ exit 0 ; check-layers --root . ⇒ violations 0 LAYERS PASS
```

## 5. 一句话

82 条逐条有分类且可复现；core 11 处零参读钟改掉 10 处、指纹逐位同、四处读同一刻；
剩 1 处（`archive-form` 的「今天」）卡在 adapters 装配不建 main、改它必红 S3，故挂账第 2 波——不兜底、不假装。
