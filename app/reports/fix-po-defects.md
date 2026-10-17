# 补 3 处（PO-19 默认／PO-20 接线／check-po21 进总闸）· `fix-po3`

- **依据**：`app/reports/verify-po-batch.md` §3 的三例偏差（逐字）＋ 任务简报「只改这 3 处」；**不新裁数值**。
- **写域**：`app/src/core/numeric/**`、`app/data/approved-values-*.json`、`app/selfcheck/check-po21.mjs`、本文件、`_tmp/fix-po3/**`。
  未改：`app/selfcheck/check-a1-rest.mjs`、`app/src/core/memory/**`、`app/src/cli/**`、`app/src/adapters/**`、`team/**`、`定义层.md`。
- **改动件指纹**（`sha256` 前 16 位，当场读数）：

| 件 | 动作 | 行 | sha256[0:16] |
|---|---|---|---|
| `app/src/core/numeric/forgetting.ts` | 改（默认口径切换） | 130 | `7d486d6cfd7cc208` |
| `app/src/core/numeric/mem-approved.ts` | 补（区间闸接线件） | 203 | `30b850cc2d8d5dce` |
| `app/src/core/numeric/index.ts` | 补（export 两条常量＋四类型） | 277 | `a044eba400407766` |
| `app/data/approved-values-memory.json` | 改（2 条 `landing`／`legacyLiteralKeptFor` 事实更新） | 143 | `9e433fa0309daa00` |
| `app/selfcheck/check-po21.mjs` | 改（去写操作 ⇒ 可进总闸） | 96 | `9a4482753f98ab72` |

## 1. ① PO-19：封顶从「夹总量」改为「**只夹下降量**」

**改前**（`forgetting.ts`，旧）：`const scope = inputs.capScope ?? 'total'` ⇒ **不传即走旧字面式** `min( max(0, O − n·ρ), cap )`。

**改后**：

- 新常量 `DEFAULT_CAP_SCOPE: CapScope = 'decrement'`（导出）；`effectiveForgetting` 改 `inputs.capScope ?? DEFAULT_CAP_SCOPE`；
  分支顺序改为**先** `'decrement'`（`O − clamp(max(0,n·ρ), 0, cap)`）、**后** `LEGACY_CAP_SCOPE_LITERAL`（旧字面式）；
- 旧字面式**不删**（新增常量 `LEGACY_CAP_SCOPE_LITERAL = 'total'` 具名），显式传 `capScope:'total'` 仍可复算 ⇒ 复算口径不丢；
- 文件头 JSDoc 与 `EffectiveForgettingInputs.capScope` 注释同步改为「默认＝`'decrement'`」；`index.ts` 补 export。

**读数（实跑 `_tmp/fix-po3/vcheck.mjs`，独立复算不复用被测函数）**：

| 例 | 不传 `capScope`（产品默认） | 独立复算 `O − clamp(n·ρ,0,cap)` | 旧字面式（显式 `'total'`） |
|---|---|---|---|
| `O=66.3, n=0, cap=60` | **66.3** | 66.3 | 60 |
| `O=36, n=4, ρ=5, cap=5` | **31** | 31 | 5 |
| `O=80, n=0, cap=20` | **80** | 80 | 20 |
| `O=5, n=2, ρ=3, cap=100` | **−1** | −1 | 0 |

⇒ `n=0` **不再被压到 `cap`**（66.3／80 原样）；夹的是**下降量**（`n·ρ=20 > cap=5` ⇒ 只减 5）。

## 2. ② PO-20：`τ`／`s`／`A_min`／`span` 的团队区间闸接线

**接线件＝`app/src/core/numeric/mem-approved.ts` 的 `compileMemoryNumerics(config)`**（＋`CompiledMemoryNumerics` 类型，经 `index.ts` 导出）：

- 入参＝`buildApprovedMemoryConfig(approved-values-memory.json)` 的产物（**数据源仍是批准文件**，本函数**不写任何数值**）；
- 对 `τ`／`s`／`A_min`／`span` **恰四条**逐条过闸：取用值＝批准文件 `point`，区间＝批准文件 `range`；
  任一条 `point ∉ range`（或非有限数）⇒ **`undetermined` 并指名该 id**（不夹、不兜底、不取中点近似）；
- 返回产品可用的四个数 `{tau, noiseS, aMin, span, source, ids}`；缺件时 `buildApprovedMemoryConfig` 的 `undetermined` **原样透传**。

**读数（实跑 `vcheck.mjs`）**：`τ=2 ∈[1,3]`｜`s=1 ∈[0.5,2]`｜`A_min=0.5 ∈[0,2]`｜`span=8 ∈[4,12]`（四值＝批准文件 `point`，闸覆盖恰四条）。
批准文件四条 `landing` 已补本接线件路径（口径源单点）。

⚠️ **接线未穿透到产品路径（如实申报，未自证）**：四个产品件 `app/src/cli/` 的
`debug-page.ts`／`mobile-client-smoke.ts`／`stage107.ts`／`ui-shell.ts` 仍各自写死字面对象
`{ initialActivation: 1, retrievalThreshold: 0.5, activationDecayExponent: 1, usageBoost: 1 }`；把闸接到它们＝**改 `app/src/cli/**` 与 `app/src/adapters/**`**，
**越出本单写域**（改动会让既有 CLI 夹具／自检变红）⇒ **本单不越界**，登记为未决项 §6-①。

## 3. ③ check-po21 进总闸：查明原因并修正

**查明（实跑基线）**：`check-all.mjs` 的跳过判据＝源码文本命中 `/writeFileSync|writeRecordFile|mkdirSync|rmSync|unlinkSync|appendFileSync|copyFileSync/`；
`check-po21.mjs` **原先**为做负控制而落盘：`mkdirSync(TMP)` ＋ `writeFileSync(_tmp/impl-po21/<tag>.mjs)` ⇒ 命中「含写操作」⇒ **被 skip**（**不是** `spawn`／`child_process`）。

**修正**：负控制改为**内存里生成改坏版模块**——`data:text/javascript;base64,<Buffer>` 动态 `import()`（`mutated()`），
删除 `mkdirSync`／`writeFileSync` 与 `TMP` 常量、收窄 `node:fs` 导入为 `readFileSync`。
⇒ `grep -nE "writeFileSync|…" app/selfcheck/check-po21.mjs` ＝ **NONE**（零写操作字面）。

**读数（实跑）**：`check-po21.mjs` 单跑 **exit 0**（3 条负控制均「报出 FAIL（有效）」）；
`check-all` 汇总中 `check-po21.mjs` **不在 skipList**、`skipped 18 → 17` ⇒ **已进总闸**。替代位置：**不再需要**。

## 4. 断言 ＋ 负控制（≥2）

件＝`_tmp/fix-po3/vcheck.mjs`（**另写**，不调 `check-po*.mjs`；只读、不落盘；产物缺 ⇒ exit 2）。
**读数：`断言=16 负控制=6 failed=0`，exit 0。** 负控制逐条要求「指定判据判红」：

| NC | 破坏件（内存里构造） | 结果 |
|---|---|---|
| NC1 | 默认读法写回「夹总量」 | 与 P19-2 判据四例**全分歧** ⇒ 真报错 |
| NC2 | 实现忽略 `capScope`，一律旧字面式 | 同上，四例全分歧 |
| NC3 | 夹取错写成 `O − cap` | 在 `cap ∈ (0, O]` 的两例**必分歧**（另两例落在值域外，不计——**不自证全分歧**） |
| NC4 | `τ.point` 挪到区间上界外（4 ∉ [1,3]） | 闸 `undetermined` 并**指名 `mem.retrieval_threshold_tau`** |
| NC5 | `span.point` 挪到下界外（3 ∉ [4,12]） | 闸 `undetermined` 并**指名 `mem.initial_activation.span`** |
| NC6 | `point` ＝ `NaN` | 闸 `undetermined`（**不静默当 0**） |

## 5. 回归读数（实跑命令 ＋ 退出码）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" _tmp/fix-po3/vcheck.mjs` | **0** | `[fix-po3] 读数 断言=16 负控制=6 failed=0` |
| `"$n" app/selfcheck/check-po21.mjs` | **0** | `[check-po21] failed=0；被检模块=…app\dist\core\protection\refusal-visibility.js` |
| `"$n" app/selfcheck/check-po17-20.mjs` | **0** | `指纹 self=7db7b7e64c2c approved-values-memory=9e433fa0309d…；断言 全过；负控制=4` |
| `"$n" app/selfcheck/check-citations.mjs .` | **0** | `CITATIONS total=1132 exact=366 lineoff=474 textmismatch=0 undecided=292` |
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/…/tsc.js -p app/tsconfig.build.json` | **0** | 空输出（新常量／新函数已 emit） |
| `"$n" app/selfcheck/check-all.mjs` | **1** | `{"total":104,"passed":86,"failed":1,"skipped":17,"exit":1,"failures":[{"file":"check-a1-rest.mjs","code":1}]}` |
| `"$n" app/selfcheck/check-a1-rest.mjs` | **1** | `断言 2 条失败；SKIP=4；负控制=3；冲突登记=2`；红＝`A1-④5-a`／`CONF-1` |
| 基线（改前同一命令） | 0 | `check-a1-rest` 全过；`check-all failed=0 skipped=18`（skip 含 `check-po21`） |

⚠️ **`failed=1` 的成因＝旧字面式断言（**不是**本单新增缺陷，也不是可自行消掉的）**：`app/selfcheck/check-a1-rest.mjs`：

- `:136–142` 的 `A1-④5-a` 用**不传 `capScope`** 的调用去对 `modelEffLiteral`（**旧字面式**独立模型）⇒ 默认切换后必红；
- `CONF-1` 断言「`n=0` 也会变」＝**旧字面式在场**这一现象本身；PO-19 裁定后该现象**只存在于显式 `'total'` 口径内**；
- 两条断言的**判据已被所有者 2026-10-16 裁定取代**（封顶只夹下降量）⇒ 它们是**过时判据**，修正权在**该件写域**（本单写域外）。

**修正案（备件、已独立验证、未应用）**：`_tmp/fix-po3/check-a1-rest.patch`（3 处锚点：显式 `'total'` ＋ 换独立模型为只夹下降量）。
**验证方式**：把该件在**镜像树**（`_tmp/fix-po3/runapp/…`，`dist`／`src`／`data` 为 junction）里跑 ⇒ `断言 全过；SKIP=4；负控制=3`、**exit 0**；镜像树已删除。
⇒ 「把 `A1-④5-a` 与 `CONF-1` 按新口径改判」**能消掉该红**（本条＝该命令的实跑读数，**不是**对别处的无损失断言）。

## 6. 未决项（**不替所有者/别单裁，也不自证无影响**）

1. **PO-20 闸未穿透 CLI 产品路径**：真正让「库里两套数值」合一，须改 `app/src/cli/` 的四个件（写死 `initialActivation:1／retrievalThreshold:0.5／activationDecayExponent:1／usageBoost:1` ⇒ 应改为经 `compileMemoryNumerics` 取 `τ=2／s=1／A_min=0.5／span=8`）、必要时 `app/src/adapters/**`。**越出本单写域**，本单只交**已编译、已过闸、已被 NC 打过**的接线件。
2. **`check-a1-rest.mjs` 的 2 条过时断言**：修正案见 `_tmp/fix-po3/check-a1-rest.patch`（已验证）；**应用权归该件写域**。
3. **旧字面式 `'total'` 的去留**：本单**只切默认、不删口径**；是否删除由所有者定（删除会让 `check-a1-rest` 的 `CONF-2`／`NC2` 一并失效）。
4. **`app/reports/impl-po17-20.md` §4-1／§4-5 的两条自陈已过时**（仍写「默认 `'total'`」「接线未做」）——属**别单写域**，本单未动。
5. **本单不作的影响面断言**：`forgetting.ts` 的 `src` 内调用方＝**0 处**（`grep -rn` 实测），故默认切换对 `app/src/**` 的波及**读数为 0**；但「对别单自检的波及」**由核验方判**，本单不称无损失／不影响别处。
6. **本单未自证**：不作「不影响别处」「无损失」「等价」类断言。
