# 核验：时间清理有无遗漏 ＋ 资产只增未改（独立复核，不采用被验方自检）

**判据（动手前冻结，逐字）**：冲突＝自走定时／数格子／固定步长；资产正文只许**新增行**（一字不改）；写入口仍**恰 5 条**；断言必须**能真报错**（负控制）。**核不到＝「无法判定」，不得把「未核」写成「通过」。**
本件只读被检物；仪器全自写于 `_tmp/time-verify/**`（允许写域）。**本文件不自指指纹**（写进正文会改变该值）⇒ 定稿 sha256 只写在交付回执／任务报告里。
被检物指纹（读数当刻）：`time-cleanup.md`=`9e3eb4ea0820…678b`（＝其声称值，**相符**）；`time-sweep-assets.md`=`3f73c3c07d38…8d84`（**相符**）。
仪器指纹：`scan-independent.mjs`=`aa15625b8d5e`／`scan-app-wide.mjs`=`f2517132ed23`／`asset-prefix.mjs`=`76793f6ca78a`／`coverage-check.mjs`=`559b6af9757d`／`prng-order-check.mjs`=`26a68652c885`／`ui-deadline-check.mjs`=`258229aa7c1b`（sha256 前 12 位）。

## 1. 独立重扫：漏项
1. **产品树 `app/src`（154 文件，原始物理行号口径）**：`setInterval` **0**；`scheduleAt` 仅**接口声明** `ports/scheduler.ts:57`；`TICK_SECONDS` 4 处**全在注释内**（`daypart.ts:32`、`world/index.ts:46`、`world/world.ts:7`、`ports/scheduler.ts:28`）⇒ 均非冲突。
2. **真漏 1 处（固定步长·活代码·写域内）**：`app/src/cli/turn-local.ts:194`
   `{ archive: archive as never, state: state as never, sentence, constraint: '只输出台词', deadline: { __kind: 'timestamp', epochSeconds: nowSeconds + 120 } },`
   ——凭空造 120 秒预算，与前件第 6 处 `ui-api.ts` 的 `+60` 同类；前件 8 处清单未列，被验方 §5-⑤ **自认未修**；位于 `app/src/**` ⇒ **属真实遗漏**，非写域外。
3. **`app/verify/.task139-build/**`（旧 `TICK_SECONDS=3600`／`+60` 产物）**：生成物残件，不在产品树、不在前件扫描面 ⇒ **不计冲突**，但也**不计通过**（标「未纳入判据」）。
4. 误报排除：`app/verify/task176-params-and-structure.mjs:135` `for (let k = i; …)` 是**循环游标**，非时间决定物。
5. **口径落文已核到**：底本快照 26 文件八字 **0 命中**；现行工作区 `*.md`（2295 文件）八字 **202 命中**，含 26 个根 `*.md` ＋ `team/write-log.md`／`team/theory-ledger.md`／`team/spec-time-traceability.md`／`app/reports/task-reg-time-rule.md` ⇒ 第 1 单已落文（其口令写法不在本单判据内）。
6. 行号漂移（按**内容**复定位）：brief「`记忆系统.md` L581」＝现 **L582**（`重算:tick`）；brief「L637」＝现 **L639**（`时标 = 年`，**快照里就带所有者裁定批注** ⇒ 非本轮新标）。

## 2. 抽 4 处改动回查
| # | 位点 | 改前（须消失） | 改后（核到） | 判定 |
|---|---|---|---|---|
| 1 | `core/turn.ts` | `last.atEpochSeconds + 1` | L93 取 `input.atEpochSeconds`；L36 注「已删」 | **真去掉凭空造时刻** |
| 2 | `core/world/world.ts` | `createPrng(seed)` 单流；`index` 当段号 | L101 `step = event.atEpochSeconds`；L102/103 `createPrngForStep(seed, step,'wx'/'ev')`；L118 不再传 `rng` | **真去掉数格子** |
| 3 | `adapters/ui-api.ts` | `epochSeconds: now.epochSeconds + 60` | L329–331 读 `body.deadlineEpochSeconds`，缺省**抛错**；L340 原样下传 | **真去掉固定步长** |
| 4 | `core/authority/permissions.ts` | `atEpochSeconds: number` | L146 `atEpochSeconds: Timestamp`；L160 `gate-time-went-backwards` 守卫 | **真去掉裸数字声明** |

**行为级实跑**（非推读）：`node _tmp/time-verify/prng-order-check.mjs` ⇒ exit=0，`{"a1":0.27327018533833325,"b1":0.27327018533833325,"c1":0.27327018533833325,"orderIndependent":true,"domainSeparated":true}`（中途插 1000 次其他抽取后同 `(seed,100,'wx')` 读数不变 ⇒ **与调用次序无关，实跑证实**）。
`node _tmp/time-verify/ui-deadline-check.mjs` ⇒ exit=0，`{"hasPlusConst":false,"readsBody":true,"throwsOnMissing":true,"passesThrough":true}`（源码级）。
**资产只增未改（自写仪器，非引用对方脚本）**：`node _tmp/time-verify/asset-prefix.mjs` ⇒ exit=0，`files=26 prefix_ok=26 bad=0 added_lines=181`（**逐字节前缀比对**：现行前 N 字节 ≡ 底本快照，新增行全在尾部）。
**标注覆盖**：`node _tmp/time-verify/coverage-check.mjs` ⇒ exit=0，`expected=129 annotated=129 miss=0 extra=0`；另有引文回查：129 条标注行号**全在底本范围内**，引文与底本行**逐字相符 125 条**、另 4 条**仅差行首空白**（如 `世界系统.md` L642）⇒ **无捏造引文**。

## 3. `check-all` 与负控制
| 命令（实跑） | 退出码 | 尾部读数 |
|---|---|---|
| `node app/selfcheck/check-all.mjs` | **0** | `{"total":53,"passed":40,"failed":0,"skipped":13,"exit":0,"failures":[]}` |
| `node app/selfcheck/check-time-sweep.mjs` | **0** | `判据=8/8 通过；冲突行=129；文件=26` |
| `node app/selfcheck/check-code-health.mjs` | **0** | `写入口恰 5 条 — 条数=5`；其负控制 7 项全「有效」 |
| `node app/node_modules/typescript/bin/tsc -p app/tsconfig.json` | **0** | 无输出 |
| `node app/selfcheck/check-dist-sync.mjs` | **0** | `PASS —— 一一对应=true`（**只核形状对应，不核内容新旧**） |

**负控制 4 条，全部真报错**：① `node _tmp/time-verify/scan-independent.mjs _tmp/time-verify/neg` ⇒ **exit=1**，`findings=8`（三类各命中：`setInterval`／`TICK_SECONDS`／`const step = index`／`createPrngForStep(seed,index,…)`／`now.epochSeconds + 60`／`epochSeconds: 0`）；② `node _tmp/time-verify/coverage-check.mjs 世界系统.md 948`（抹掉末条标注）⇒ **exit=1**，`annotated=128 miss=1 MISS: 世界系统.md:642`；③ 正样本互锁：同仪器无参 ⇒ `exit=0 / 129 / miss=0 / extra=0`（证明 ② 不是恒报红）；④ `ui-deadline-check.mjs` 正样本 exit=0，与 §2 第 3 处互锁。

**已核到的写域外隐患（登记，不擅动）**：`app/dist` **陈旧**——`dist/core/turn.js` 仍含 `atEpochSeconds + 1`／`nextEpochSeconds`，`dist/adapters/ui-api.js` 仍含 `epochSeconds + 60` 且无 `deadlineEpochSeconds`，`dist/core/world/world.js` 无 `createPrngForStep` 而含 `createPrng(`；`dist 13:20 < src 13:48` ⇒ 依赖 `dist` 的**活体**检查仍跑旧语义，而 `check-dist-sync` 对此**不报**（盲点）。另 `permissions.ts` 运行期仍放行**形状不完整的 Timestamp**（`check-stage8.mjs:286` 传裸 `0` 且要求放行，写域外）。

## 4. 三态结论
- **资产只增未改：通过**（26/26 前缀逐字节相等；+181 行全在尾部；标注 129＝清单 129，双向差集 0；引文无捏造）。
- **代码真去掉定时/数格子：通过**（抽查 4 处：改前写法全消失、改后写法在场；PRNG 次序无关性**实跑**证实）。
- **有无遗漏：部分通过**——活代码**真漏 1 处**（`turn-local.ts:194` 的 `+120`，自认未修，**属写域内**）；`app/dist` 未重建致活体跑旧语义（登记）；`.task139-build` 残件**未纳入判据（未核）**。
- **`check-all` 退出码：通过**（exit=0，failed=0，4 条负控制真报错）。
- **无法判定（未核，不得当通过）**：`dist` 重建后的行为；`permissions.ts` 运行期守卫的实际放行边界。
