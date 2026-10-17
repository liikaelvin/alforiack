# 核验报告：未见211 第一批四件（verify-miss1）

状态：**核验完成**（2026-10-15）。核验方＝独立 verifier，不采用被验方自检结论。

## 0. 判据（动手前冻结，原文照抄任务简报）

- 逐件抽 ≥6 条回查（自己 `grep`）。
- 核**未动数值**、未新增写入口、断言真能报错。
- 自己跑 `check-all`；负控制 ≥2。

## 1. 报告路径＋指纹

| 件 | 路径 | 字节 | sha256（核验方现场自算） |
|---|---|---|---|
| 本报告 | `app/reports/verify-miss-batch1.md` | 12269（自指纹重算前一版） | 占位法自指纹见文末 SEAL 行（复核 `ok:true`） |
| 被验·情绪 | `app/reports/impl-miss-emo-aff.md` | 9161 | `27e66ac4465fb1a8ed7f1781a88c6d9d5ccea23a563b7c9b2aada79bc7189ff0` |
| 被验·世界 | `app/reports/impl-miss-world.md` | 11524 | `44d7065647541f437663503c22463303ab1dd126c91011b10a791957c74dc329` |
| 被验·记忆 | `app/reports/impl-miss-mem.md` | 14683 | `7408125efb2e0d9bee05cddf90961adbd013d8c44bb78b94578229d49fcdb9b9` |
| 被验·安全 | `app/reports/impl-miss-safety.md` | 9464 | `8a7202e8240fadadfe699b9a0dc991c2f2681d6271eeac96722d9e910a57559b` |

三处「被验方自报指纹」与现场自算比对：情绪全文 sha256 **逐字符相同**；世界自报 `sha256_16=44d7065647541f43`＝现场前 16 位**相同**；记忆表格里的三件源件与检查件 `sha256_16`（`748ad7a81d0bc802`／`e052ea46181f00af`／`affe28c5fc5a3b73`／`e8c3fbd4269ca3e4`／`145d55519a036b1e`）**五项全对**。

核验用仪器（核验方自写，放 `_tmp/verify-miss1/`）：`seal-probe.mjs`（SEAL 多口径复算）｜`nums.mjs`／`nums2.mjs`（数值字面量分类）｜`nc.mjs`（15 样本直调 dist）｜`mutate.mjs`＋`negctl.sh`（沙盒改坏驱动器）。

## 2. 六条「文件＋行号＋原样句」回查（自己 grep 到的实读）

| # | 件 | 代码落点（实读） | 资产原样句（实读行号） | 判 |
|---|---|---|---|---|
| 1 | 世界 W1 | `app/src/core/world/segment.ts:27,31,51` `SEGMENT_HOURS_MIN = 1`／`SEGMENT_HOURS_MAX = 6`／`SEGMENT_DURATION_SPAN = SEGMENT_HOURS_MAX`／`return SEGMENT_HOURS_MIN + Math.floor(u * SEGMENT_DURATION_SPAN)` | `世界系统.md:411`「段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )」 | 一致（式逐字） |
| 2 | 世界 W2 | `segment.ts:74,83–90` `segmentWeather(seed, step, previous, transition)`；`transition === null ⇒ throw`（含「未取值」） | `世界系统.md:412`「段天气(k) = 加权抽取( PRNG(全局种子, k, "wx"), 段天气(k-1) )」／`:422`「转移 ｜ 加权随机(**不是每段独立抽样**…)」 | 一致（形参＋真抛） |
| 3 | 世界 W3 | `segment.ts:107,110–115` `ATMOSPHERE_COMBO_COUNT = WEATHER_NAMES.length * DAYPART_NAMES.length`；双循环 `weather×daypart` | `世界系统.md:501`「**组合数是 7 × 8 = 56 种。**」（资产实读 **L501**，报告记 L500 **偏 1**） | 一致（值＝乘积） |
| 4 | 情绪 | `app/src/core/numeric/window-shape.ts:61–67` 五量面表；`types/emotion.ts:88–91` `op` 注释；`window-drift.ts:44–50` `win_peak` 改 `present` | `感情更新机制.md:143–145`（均值/频率/趋势）／`:159–160`（峰值/回落）／`:275`「读 `win_peak` **出现**而 `win_recovery` **不成立**」 | 一致 |
| 5 | 记忆 | `app/src/core/memory/injection.ts:29,80–83` `INJECTION_LIMIT_MAX = 3`＋`limit > 3 ⇒ throw`；`reconsolidation.ts:95`（`viaAppraisal !== true ⇒ throw`） | `记忆系统.md:406`「1. **单次注入不超过 3 条**」（资产实读 **L406**，报告记 L405 **偏 1**）／`:108`「而它走的是评价通路,不是直连」／`:104`「入口 = 提取（重读 / 联想检索）」 | 一致 |
| 6 | 安全 | `app/src/core/authority/boundary.ts:48–57` 归属表（角色层/用户对三侧皆拒；飞升者→安全状态＝`未载`）＋`requireSideGrant`；`protection/no-termination.ts:22–29` 禁止名表 | `理论总纲.md:475`「| 角色层 → 档案 | **拒绝**。任何路径都不可写档案 |」／`:476`（不能写 `safe_*`）／`:485`「> ### **不可终止。**」／`:496`／`:507`「**放在档案里**(它只读、只有管理员可改)。」／`:1112`「安全状态不被任何角色模块写入」 | 一致（资产实读 **L507／L485／L496**，报告引 L506／L484／L495，皆 **偏 1**） |

### 2.1 SEAL 复算（安全件第 2 条口径）

被验方声明：`<!-- SEAL: c807c2e1… -->` ＝「删掉 SEAL 段后全文 sha256」。核验方自写 `seal-probe.mjs` 试 9 种口径：

```
HIT   SEAL 行替换为空串 c807c2e1ebf0922c        ← 被验方的真实口径
     去掉 SEAL 行 · LF join 17fc100557090b33
     整文原样 8a7202e8240fadad
```

**结论**：SEAL **未被改动**（自洽），但其**口径描述与实算差一行**——真实口径是「把 SEAL 行替换成空串、保留换行」＝原行留空，而非「删掉该行」。**属口径措辞漂移，不属内容篡改**。

## 3. 自己跑总闸与四件判据（命令原样＋退出码＋尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":69,"passed":54,"failed":0,"skipped":15,"exit":0,"failures":[]}`；skipList **不含**四件（四件真被执行） |
| `"$n" app/selfcheck/check-miss-emo-aff.mjs` | **0** | `[check-miss-emo-aff] 22/22 passed` |
| `"$n" app/selfcheck/check-miss-world.mjs` | **0** | `[check-miss-world] failed=0` |
| `"$n" app/selfcheck/check-miss-mem.mjs` | **0** | `[check-miss-mem] 断言 全过；负控制 8 条；自指纹 145d55519a03` |
| `"$n" app/selfcheck/check-miss-safety.mjs` | **0** | `[check-miss-safety] 被检文件=94 个;依据=v2 §2「只能证伪」` |
| `"$n" app/selfcheck/check-invariants-world.mjs` | 0 | `判据：10/10 通过…failed=0`（**但**见 §5 附记） |
| `"$n" _tmp/verify-miss1/nc.mjs`（核验方直调 dist，15 样本） | **0** | `[verify-miss1-nc] 样本=15 符合预期=15 不符=0`（5 正样本＋10 负控制，10 条负控制**逐条真抛**） |
| `bash _tmp/verify-miss1/negctl.sh`（沙盒改坏驱动器） | **0** | `PASS NC[world-w1] exit=1`／`NC[world-w3] exit=1`／`NC[emo-excl] exit=1`／`NC[mem-limit] exit=1`／`NC[safety-cell] exit=1`＋5 条 `POS[...] exit=0` |

`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（v24.21.0）。

## 4. 负控制（≥2，且必须真报错）

**核验方自己的负控制**（不引用被验方脚本）：改坏 `dist`／`src` 的**沙盒副本**（`_tmp/verify-miss1/sandbox/`），再跑**被验方判据件**，要求 exit **1**（exit 2＝前置不满足，**不算红**）。

| 用例 | 改坏点 | 判据读数 | 判 |
|---|---|---|---|
| NC world-w1 | `SEGMENT_HOURS_MAX 6 → 7` | `exit=1 failed=2` | 真报红 |
| NC world-w3 | `WEATHER_NAMES.length * DAYPART_NAMES.length → + ` | `exit=1 failed=1` | 真报红 |
| NC emo-excl | `WINDOW_EXCLUDED_DIMENSIONS = []` | `exit=1 20/22 passed` | 真报红 |
| NC mem-limit | `input.limit > INJECTION_LIMIT_MAX → false` | `exit=1 断言 FAIL 1` | 真报红 |
| NC safety-cell | `boundary.ts` 角色层 `'拒' → '可'` | `exit=1` | 真报红 |
| POS ×5 | 不改坏（同上五件） | `exit=0`×5 | 正样本可过 |

另：`nc.mjs` 的 10 条负控制（如 `segmentWeather(...,null)`／名单混入 `emo_disgust`／`limit=4`／`viaAppraisal=false`／第三个开窗入口）**逐条抛错**，报错原文已在 `_tmp/verify-miss1/` 留档。

## 5. 三问结论（**只看读数，不加不换判据**）

**① 动数值：0 例。** 核验方自写 `nums2.mjs` 把四个单子 8 个新件/改件的数值字面量分成「代码面／仅字符串」：

| 文件 | 代码面数值 | 对资产 | 判 |
|---|---|---|---|
| `core/world/segment.ts` | `1, 6, 0, 1` | `1`/`6`＝`世界系统.md:411` 逐字；`0`/`1`＝`u ∈ [0,1)` 区间校验 | 未动数值 |
| `core/numeric/window-shape.ts` | **（无）** | 只有 id／枚举／布尔（`205` 仅在注释字符串里） | 未动数值 |
| `core/memory/injection.ts` | `3, 0, 0, 0, 0` | `3`＝`记忆系统.md:406` 逐字「不超过 3 条」；其余＝长度/越界比较 | 未动数值 |
| `core/memory/reconsolidation.ts` | `0` | 长度 0 判（「提取了没改写」合法） | 未动数值 |
| `core/memory/retrieval-triggers.ts` | `0, 0, 0` | 长度 0 判 | 未动数值 |
| `core/authority/boundary.ts`／`protection/role-boundary.ts`／`protection/no-termination.ts` | `0`（前两件零个） | 无阈值/系数 | 未动数值 |

**② 放宽：0 例。** 未见任何「该判而静默通过」：5 个判据件在改坏副本上一律 exit 1；`window-drift.ts` 的改动方向是**收紧**（把 `present`／`absent` 从「两支落空＝恒真」改成真判，`window-drift.ts:164–168`）。

**③ 漏写入口：0 例。** `app/src/adapters/ui-api.ts:100` `WRITE_ACTIONS` 实读 **恰 5 条**；构建产物面 `app/dist/adapters/ui-api.js` 同样**恰 5 条** `'POST /…'`；四个单子 8 个新件 `grep -nE "node:fs|writeFileSync|appendFileSync|mkdirSync|createWriteStream"` **零命中**；写入口件 `app/src/core/injection.ts` mtime 仍为 `Oct 12 09:56`（本批未触碰）。

## 6. 核验中另发现（**只报不改，供所有者**）

1. **出处行号漂移 7 处**（核验方自写 `lines.mjs` 逐条实读；**属引用偏差，不改数值、不影响行为、不构成放宽**）：

| 原样句实读位置 | 报告/代码引的位置 | 偏 | 落在件 |
|---|---|---|---|
| `参数清单.md:172`「形状有了,**判定的线还没有**」 | L170（该行是 #33 状态栏） | −2 | `window-shape.ts:11,18`；情绪报告 L13／L30／L76 |
| `世界系统.md:501`「**组合数是 7 × 8 = 56 种。**」 | L500 | −1 | 世界报告 L14／L62／L96；`check-miss-world.mjs` 注释；`segment.ts:96,103` |
| `记忆系统.md:406`「1. **单次注入不超过 3 条**」 | L405 | −1 | 记忆报告 L78／L85；`injection.ts:20,69,82` |
| `理论总纲.md:507`「**放在档案里**(…只有管理员可改)。」 | L506–L507 | −1 | `boundary.ts:12,59`；安全报告 L17 |
| `理论总纲.md:485`「> ### **不可终止。**」 | L484 | −1 | `no-termination.ts:5,17` |
| `理论总纲.md:496`「**系统里不存在终止她的接口**」 | L495 | −1 | `no-termination.ts:6,18` |
| `理论总纲.md:1112`「安全状态不被任何角色模块写入」 | L1111 | −1 | 安全报告 L23 |

　`chain-2-affect.md:37` 早已登记过 L170→L172 这一处「位置漂移，不改引用事实」；本次是**同类偏差在四处新件里的复现**（`segment.ts:16` 还把 `#62` 记成 `参数清单.md L326／L327`，实读 L327）。
　**其余引号行实测全对（不作为问题）**：`世界系统.md:411/412`、`记忆系统.md:100/104/108`、`感情更新机制.md:204~205/275`、`参数清单.md:327`。
2. **安全件 SEAL 口径描述差一行**（见 §2.1）：哈希自洽，描述与实算不符。
3. **既有判据件 `check-invariants-world.mjs`（mtime 11:09，本批之前）自报「负控制报红 3/10」**，另有 7 条负控制**没报红**并自行标注「不得当已证」——该件对 7 类违反**没有分辨力**，但它**不在本批四个单子的交付面内**，本报告只登记，不据此判四件不合格。
4. **本批四件不下「无损失／无影响／等价」结论**（与四件报告自陈一致）；接线层（消费者／调用点）仍缺，属后续单。

## 附：本报告自指纹

本文件 sha256（写完本行后由核验方复算，被验范围内文件未被核验方改动）：
`SEAL:53241673abbb9fa0296bd2ee8b87e197aa810eb211e195fa8e2b31332dd049bf`

口径（自指不可闭合，故用占位法）：**占位串**在计算时按 **64 个 `0`** 计入，替换为 64 位十六进制摘要后**不得再改本文件**。占位法复算命令（`ok:true` 即自洽）：
`"$n" -e "const{readFileSync}=require('node:fs');const{createHash}=require('node:crypto');const r=readFileSync('app/reports/verify-miss-batch1.md','utf8');const m=/SEAL:([0-9a-f]{64})/u.exec(r);const n=r.split(m[1]).join('0'.repeat(64));const d=createHash('sha256').update(n,'utf8').digest('hex');console.log(JSON.stringify({ok:d===m[1],declared:m[1],recomputed:d}))"`。
