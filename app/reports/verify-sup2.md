# 核验报告 verify-sup2：时间漏修 ＋ 两检件（不虚构不放宽）

判据原文（动手前冻结，逐字引自派单）：「1. 先建 `app/reports/verify-sup2.md` 骨架。2. 自读规格件，核两检件是否**真能报错且不虚构**；抽 ≥6 条回查。3. 核漏修：固定步长确实没了、**未改成自走定时**。4. 自己跑 `check-all` 给退出码；负控制 ≥2。」｜「回答只三行」｜「核不到就写核不到」｜「负控制必须真报错；不红则该检查判无效」。

**三态**：漏修＝**通过**；两检件「真能报错」＝**通过**；两检件「不虚构」＝**不通过**（1 处不符出处）⇒ 整体 **部分通过**。下表读数一律本机重跑，不采用被验方自检。

## 1 读数与指纹（同刻自算）
| 读数 | 值 | 指纹 sha256 |
|---|---|---|
| `check-all` | **exit 0**；total 55／passed 42／failed 0／skipped 13 | 输出 `_tmp/verify-sup2/check-all.out` |
| mem 检件单跑 | **exit 0**；PASS 17／FAIL 0／未实现 2 | `b0795241ff0ecd56…c64c9a33`（13951 B） |
| eval 检件单跑 | **exit 0**；PASS 20／FAIL 0／SKIP 4 | `e8daf91e9e66dfd7…`（11149 B） |
| 漏修源件 | L210 `epochSeconds: deadlineSeconds` | `app/src/cli/turn-local.ts` `5a1197a93d19cb5b…e3f2f7c0ec3`（16477 B） |
| 漏修产物 | 同口径（tsc 重建） | `app/dist/cli/turn-local.js` `8b8ba849b78ae1e2…d4a7f12c8e2`（16206 B） |
| 规件 mem／eval | 三量名 3、轴词 6、`F_max=75` 2、`t_c=60` 3、`α=0.295` 2（我自数）；`σ_k(ctrl)`＋J1–J6 在场 | `8875773368946344…`／`4c033161830d15ea…` |
| 出处 `变量定义.md` | §1.6 表 8 行我自解析（§4-①） | `6306c477104fe450…` |

**推读／实跑分列**：除「L210 源句」为直读、「dist 与源同口径」为推读（tsc 重建声明，另用 CLI 实跑印证）外，其余全部为**实跑**。

## 2 漏修（派单 §3）＝通过
- 固定步长确实没了：自写仪器 `instr-leak.mjs`（`67818a130813f6b8…`）在**源**与**产物**上均 exit 0；负控制 `mut/fixedstep.ts`（还原 `nowSeconds + 120`，`5ebbf56b11e8c6be…`）⇒ L1 红 exit 1。
- 未改成自走定时：剥注释后 `setInterval|setImmediate|cron` **0 命中**；负控制 `mut/timer.ts`（追加 `setInterval`，`a34df36788f065ec…`）⇒ L5 红 exit 1；活体实跑**进程自行退出**（无常驻定时器吊住）。
- 活体 4 连跑（`app/dist/cli/turn-local.js`，`--out-dir` 落我的写域）：带 `--deadline <now+120>` **exit 0**（留档内 stub 回显 `deadline 1792131417` ⇒ 宿主绝对时刻真进 core `turn.ts:125 budget=DeltaT.between(startedAt, input.deadline)`）；缺参 **exit 2**；`--deadline 0` **exit 2**；`--deadline abc` **exit 2**。

## 3 六条回查（抽自查件 ↔ 规格／资产）
1. mem D1-a 三量名从 spec 现推——**真**：`A_i(t)`／`F_i(t)`／`Cap_i(t)` 均在 §1 表，未写死。
2. mem D1-b 同轴六要素——**真**：§4 表六轴词逐个在场；NC6（我删「单调方向／反流处理」）⇒ D1-b 真红 exit 1。
3. mem D5-a 未取值显式——**真**：我自数 `range:null ∧ rangeStatus:"undetermined"`＝**5 条**（aff_drift_band／appr_asem_weight／appr_bias／env_nature／env_civ）。
4. mem D5-d `usageBoost` 有码无账——**真**：spec 5 处在场／参数表 **false**／`param-ranges-derived` **false**（我自算）；NC7 塞进参数表 ⇒ 真红 exit 1。
5. eval ② 「`G_d`＝`变量定义.md:294-303` 逐格转写」——**不符出处**：8 行中 **3 格**位相反（§4-①）。
6. eval ⑦ `σ_k` 自变量＝`appr_controllability`＋锚点在场——**真**：NC5 把 spec 副本改 `σ_k(emo_joy)` ⇒ ⑦ 红 exit 1；再删 `J5 抑制项` ⇒ 第二条 ⑦ 亦红。

另核（未计入六条）：mem D3 禁改写点——NC8 往 `core/memory` 注入 `cap: 2` ⇒ 真红 exit 1；eval ⑥ 归一与 spec §2.1 逐字一致；`vad.ts:30/32` 分组位点与检件引用**相符**；mem D5-b `mem_forgetting_speed_dfdt.high=22.2>0` 实测。

## 4 虚构／放宽各几例
- **虚构 1 例**（涉 3 格）：`check-eval-emo.mjs` L29-38 硬编码 `G` 自称「`变量定义.md:294-303` 逐格转写」，但按**该检件自陈口径**（「高」列⇒`f_k`、「低」列⇒`1−f_k`）自解析资产表后：**悲伤 预期性＝低**（检件放「高」列 `F2_expe`）、**厌恶 愉悦性＝低**（放「高」列 `F1_plea`）、**愤怒 愉悦性＝低**（放「高」列 `F1_plea`）⇒ 出处声明不成立；② 组只断言「非空且 ⊆ 特征集」，**检件自身查不出这 3 格**。仪器 `instr-gtable.mjs`（`3179bad86e8114a7…`）实跑 **3/8 行红**；正样本（三格按资产改回）⇒ 0/8 exit 0；负样本（另错 1 格，`f80fcf532bcc8f4f…`）⇒ 4/8 exit 1。本判**不含**「资产表本身对不对」（属上游裁量），只核「检件与其自引出处是否一致」。
- **放宽 2 例**（均在 mem 检件，恒真合取项、永不成为红因）：L168 `shapeMarked && pending.length >= 0`（后半恒真）；L183 `SHAPE_PARAMS_UNSET && …`，而 L180 `SHAPE_PARAMS_UNSET = true` 系常量自证，注释称「下方 D6-d 实测」但 D6-d 读同一常量 ⇒「三参未取值」无现场探测。
- 两检件**无**「空跑记通过」：未实现项一律 `SKIP`／`未实现` 行（eval 4 项／mem 2 项），与被验方自陈一致。

## 5 负控制清单（本机实跑；不红即判该检查无效）
| # | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC1 | 源件还原 `nowSeconds + 120` | L1 红 | exit 1 |
| NC2 | 源件追加 `setInterval` | L5 红 | exit 1 |
| NC3 | CLI 缺 `--deadline` | 用法错 | exit 2 |
| NC4 | CLI `--deadline 0` | 用法错 | exit 2 |
| NC5 | spec-eval 副本 `σ_k(emo_joy)` | ⑦ 红 | exit 1 |
| NC6 | spec-mem 副本删两轴词 | D1-b 红 | exit 1 |
| NC7 | 参数表副本加 `usageBoost` | D5-d 红 | exit 1 |
| NC8 | `core/memory` 副本注入 `cap: 2` | D3 红 | exit 1 |

被验方钩子 `CHECK_EVAL_EMO_MUTANT=NC1|NC2|NC3` 我亦实跑 3/3 exit 1，但它是**自伤式**强制 FAIL，只能证「断言非无条件真」，**不能**证「能检出坏规格」⇒ 故我另做 NC5–NC8 补上这一段。

## 6 无法判定／风险（不写成通过）
- **无法判定**：那 3 格是检件之误、还是规格 §1.2 之本意——spec L60 亦只把悲伤/恐惧的 `F1/F6` 记为「低」，**两者自洽**；谁对谁错属所有者裁量，本单不裁。
- 风险（不属本次判据，不据此改判）：`--deadline` 只校验「有限且 >0」，**已过去的绝对时刻仍 exit 0**（我实跑 `now−3600`）⇒ 负预算无可见失败。
- 风险：mem 检件 L123 `split('/app/src/')[1]` 依赖目录布局，树不在 `app/src` 下时写点标签成 `undefined`（我的副本树实测）；原地不动，不计入。
- 本件自指纹：定稿后由外部 sha256 计算，写在答复①（不写回本件，避免自指）。
