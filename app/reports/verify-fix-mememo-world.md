# 核验 · 设计是否真实现（世界＋记忆＋情绪）—— 逐条对资产 ＋ 空壳排查 ＋ 负控制

**判据原文（动手前冻结，本报告首行）**：①逐条对资产（世界 L454–460 七名与百分比、世界标签库 nature_id／dwell_id 枚举、集合守卫；记忆激活值式与 `d`；窗口五量；无助映射 8 行），每条给「在代码里真的存在吗」＋行号＋独立复算；②空壳排查（函数存在但永不生效／常量定义无人引用／断言被改宽）逐类 ≥1 例或写未发现；③判据强度（对比 `app/reports/spec-fix-*.md` 草案 vs 执行者实际断言，被放宽的逐条点出）；④负控制 ≥2 个能证伪用例且必须报错；⑤回归 `check-code-health`／`check-all`／`check-dist-sync` 给退出码；⑥无法判定项写清缺什么。**只核不写；未改任何被检件。** 行数一律 `ctx-probe` 口径。`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## 0 · 被核物指纹（读数与此刻指纹同时引用）
`4a8a2afddbc314d0…b27659f762` fix-world-impl.md(49 行)｜`880e667e555dbba6…39d9518` fix-mememo-impl.md(45 行)｜`4f6cbec83f67fbd5` weather.ts｜`fed0a8985374b0da` world.ts｜`afe8bf3e654e369d` compile/world.ts｜`2b68a13a54d4d0fd` activation.ts｜`0f6ebb14b0c71193` library.ts｜`1d2257db6d637a3d` window-stats.ts｜`4ae67e5123eb5986` window-drift.ts｜`e455354f6a8ca70c` turn.ts｜`0175231eb59e7b77` types/emotion.ts｜`c24a430f47c68ac2e3a0` undetermined.ts。
**推读 vs 实跑**：本报告除 §4／§5 标注「实跑」外，其余读数为**实跑**仪器／grep／ctx-probe 输出；无一处引用被验方脚本作基准。

**另写仪器**（`_tmp/verify-fix/verify-instrument.mjs`，基准字面量自己从资产行抄，不调被验方任何脚本／函数）：
`$n _tmp/verify-fix/verify-instrument.mjs` → **exit=0**；`[verify-instrument] 判据=16;失败=0`。
原样行：`PASS B0 基准抄自资产 世界系统.md L454–460(自证) — 资产=晴/多云/雨/雾/雪/风暴/阴 35,25,15,10,5,5,5`；
`PASS B0b … 世界标签库.md 8 行(自证) — 资产=nat_coast,nat_inland,nat_boreal,nat_alpine,dwell_city,dwell_town,dwell_solitary,dwell_manor`。

## 1 · 逐条对资产 —— 三态：**通过**（8 项存在且数值全等）
| 资产（原样位点＋句） | 代码位点 | 真的存在吗 | 独立复算 |
|---|---|---|---|
| `世界系统.md` L454–460「晴 35%／多云 25%／雨 15%／雾 10%／雪 5%／风暴 5%／阴 5%」 | `weather.ts` L24／L30–38 | 是（逐位逐键） | 自己读 L454–460 抄出＝`晴/多云/雨/雾/雪/风暴/阴`＋`35,25,15,10,5,5,5`；与代码全等，Σ=100 |
| `世界标签库.md` L20「`nat_coast`」／L50／L79／L107 | `compile/world.ts` L35 | 是 | 逐位等 `[nat_coast,nat_inland,nat_boreal,nat_alpine]` |
| 同 L155「`dwell_city`」／L191／L215／L240 | 同 L41 | 是 | 逐位等 `[dwell_city,dwell_town,dwell_solitary,dwell_manor]` |
| `世界标签库.md` L13「**集合不许增删** —— 七种天气是世界系统 §5.2 的常数,**预设只改权重**」 | `weather.ts` L63–76 守卫；`world.ts` L59 挂链 | 是（**真在调用链**） | `runWorld` 喂 6 名／8 名／乱序／尾空格／改名 5 种坏表 ⇒ **5/5 抛**且文本含「不许增删」；7 名好表放行 |
| `记忆系统.md` L252–253「`B_i = ln( Σ t_j^(-d) )`」；L256「`t_j`…;`d` = 衰减参数」 | `activation.ts` L39–61 | 是（真算 `Math.pow` 累加＋`Math.log`） | 自己写 `powLaw`：t=[1,2,4]h,d=0.5 ⇒ 被测=`0.791682509061`／自己算=`0.791682509061`（差 0.00e+0）；第二组 t=[2,1.5,0.5]h,d=1 ⇒ 双方 `1.152679509938` |
| `感情更新机制.md` L143–145／L159–160 五量 `win_mean／win_freq／win_trend／win_peak／win_recovery` | `window-stats.ts` L89–174 五函数、L237–244 组装 | 是 | 五量各一函数＋`computeWindowStats` 逐维（8 维）；下游 `turn.ts` L130–141 真调 |
| `感情更新机制.md` L263–270 映射 8 行 | `window-drift.ts` L55–141 | 是（8 条，`sourceLine` L263…L270 各一次） | 表长＝8；`sourceLine` 序列逐位＝`['L263'…'L270']` |
| 同 L270「渴望 持续**未**被满足 ⇒ **渴望 ↓(习得性无助)**」＋L283–284「不能写成单调递增」 | 同 L128–140 | 是（第 8 条 `aff_longing:-1`） | 第 8 条 `effects` 读出 `{"target":"aff_longing","direction":-1}`，`helplessness:true` |

**一处口径错误（分派简报，非交付物）**：简报把「窗口五量 L143–160」「无助映射 L263–270」标为 `记忆系统.md`。实测：`记忆系统.md` L143–160 是「内部通路/记忆分类」、全文**无** `win_mean`／`习得性无助`；两者实体在 `感情更新机制.md` L143–160／L263–270（行号全对）。⇒ 交付物引对，简报位点错。

## 2 · 空壳排查 —— 三态：**部分通过**（三类各中）
- **M1 函数存在但永不生效**（1 例）：`turn.ts` L128 `if (input.window !== undefined)`；全仓 `TurnWindowInput|window: {` 生产调用点 **0**（`runTurn` 三处调用点 `ui-api.ts:326`／`main.ts:165`／`turn-local.ts:179` 均不传 `window`）⇒ `computeWindowStats`／`evaluateWindowDrift`／`isHelplessnessPattern` **永不生效**；加之四条判定线未载、`levels` 需所有者给，即便传参也只会 `undetermined`。
- **M2 常量定义但无人引用**（1 类 5 个）：`weatherStaticWeights` 生产调用 **0**；`WORLD_NATURE_IDS`／`WORLD_CIV_IDS` 除自身定义外 **0**；`worldIdOf` 除自身定义与 `worldIdsOf` **0**；`WORLD_CIV_IDS` 仅被同文件 `worldIdsOf` 取用。⇒ 六个「资产对齐物」全部只活在仪器里（grep 实跑，排除 index.ts 重导出）。
- **M3 断言被改宽**：**未发现**（被验方自己的仪器确有真负控制；改宽风险在 §3 的两条**未覆盖**，而非被改宽）。
- 附：双定义残留 —— `types/memory.ts` L27 把 `activation` 记为「当前激活值 `B_i`(幂律)」，而 `library.ts` L92 `activation: entry.activation + usageBoost` 仍按**单调递增**改写它，检索门（L63）用的是 `activationAt` 幂律值；`/self/memory`（`ui-api-self.ts:72`）把陈旧 `activation` 与 `activationAtEpochSeconds` 的 `activationNow` **并列暴露**。⇒ 同一条记忆有两个互不相容的「激活值」。

## 3 · 判据强度（草案 vs 实际断言）—— 三态：**部分通过**
- 覆盖数：P1–P8＝8 条全落（仪器 281 行）、NC-1～NC-4 在案、C1–C12＝24 条读数全落；**无一处把期望值放水**（未见「和为 100 即过」「长度 ≥1」「包含即过」）。
- **P4 断言位置被实质置换（执行者已在 fix-world-impl.md §4.1 申报）**：草案 P4＝「以 6 名／8 名／乱序／`'晴 '` **调 `selectWeather`** ⇒ 四种都抛」。实跑：`selectWeather(6 名)` **返回「雾」，静默放行**（守卫已移出该函数，落成独立 `assertWeatherVocabulary`＋`world.ts:59` 调用点）。草案那条**不成立**；替代版本成立且更强（45 行处 5 坏 5 抛）。属须所有者裁定的**换位**，非放宽。
- **C5／C11 不算「设计已实现」的证据**：`check-mememo.mjs` C5 的「`win_*` 命中=94 处」含文件自身与 `index.ts` 重导出；C11 只用 13 个**函数**名，**不测任何常量**（`WORLD_*_IDS`／`worldIdOf`／`weatherStaticWeights` 均不在名单）⇒ 与 §2-M2 的 0 调用点**不冲突**，即 M2 空壳**结构上测不到**。
- **C6 是自洽非独立复算**：`40 项全等` 出自执行者自己的算式；①条要求的独立复算由本仪器补做（t 两组，见 §1）。
- **P4 的 NC-3（抽掉调用）不可独立复现**：执行者用 `_tmp/fix-world/NC-*` 沙盒副本（改源码后重编译）；本轮未重建沙盒，故只标注**未复核**，不计入 §1 结论。

## 4 · 负控制（实跑；不红则判据无效）
**我造的 5 个**（`verify-instrument.mjs` 末行原样）：`NC 负控制 5 条全部真报红(不红 ⇒ 判据无效) — NC-1 天气名改错(阴→阴天):红 NC-2 概率改 1 个数(雾 10→12):红 NC-3 nature_id 增一项:红 NC-4 第 8 条渴望方向翻转(+1):红 NC-5 幂律算式换成指数半衰(同一读数必须不等):红`。正样本同仪器 `PASS V1–V9b`（7 名、七概率、8 slug、5 坏 5 抛、两组复算、表 8 条）⇒ 判据既会红也会绿。**≥2 个的要求满足（5 个）。**
**我自己的踩坑（如实记）**：首版 V8 我用 `useEpochSeconds=[0,3600,10800]` ⇒ t=[4,3,1]，读数 0.731 ≠ 0.7917，我判 FAIL；复核后确认**是我组错了 t_j**（实现正确）。⇒ 独立复算的容差必须同时钉输入。

## 5 · 回归（实跑退出码）
| 命令 | 退出码 | 尾行 |
|---|---|---|
| `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=139;函数=336;**债额=3**;新超线=[];陈旧例外=[]`；`PASS ⑥ 写入口恰 5 条 — 条数=5;清单=["POST /init/archive"…"POST /turn"]` |
| `$n app/selfcheck/check-all.mjs` | **0** | `{"total":40,"passed":30,"failed":0,"skipped":10,"exit":0,"failures":[]}` |
| `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=139;dist .js=139;.d.ts=139;.js.map=139`／`PASS —— 一一对应=true` |
| `$n app/selfcheck/check-world-weather.mjs` | **0** | `判据 P1–P8＝8 条；通过 8／失败 0` |
| `$n app/selfcheck/check-mememo.mjs` | **0** | `24/24 通过;容差=1e-9` |

## 6 · 无法判定项（缺什么）
1. **窗口/无助在运行期是否真跑**：缺「生产侧传入 `window`」的调用点与所有者裁定的四条判定线＋`WindowLevels` ⇒ 无法判定；当前实跑只能证明**函数形状对**。
2. **八维名单**：L204–205 只给「两维未进入统计」，**未点名**其余八维；实现取含 `emo_anticipation`（期待）的 8 维并自标「建议值」⇒ 待裁。
3. **第 8 行条件侧维度**：资产原表写「**渴望** 未被满足」，但情绪十维里**无**「渴望」（`emo_longing` 不存在），实现改用 `emo_anticipation`；`感情更新机制.md` L333「**渴望** | 趋近、期待 被满足」可作旁证但**未点名**该维 ⇒ 待裁。
4. **`τ = B(48h) − 0.5`**：独立复算 `B(48h)=ln(48^-0.5)=-1.9356005054`，`τ=-2.4356005054539454` **公式精确吻合**（自己算 `ln(48**-0.5)-0.5=-2.435600505453945`）；但 `0.5` 余量**无资产依据**（执行者已自陈）⇒ 待裁。
5. **交付物报告自报行数偏差**：`fix-world-impl.md` 自报「48 行」／实测 ctx-probe **50 行**（文件 49 换行＋末行）；同件自报自身 sha256 `ed9c59…` 与在盘 `4a8a2afd…` 不符（**交付物本身已变**，故不计为造假，仅记偏差）；`fix-mememo-impl.md` 自报 45 行／ctx-probe 46 行。两个仪器的行数亦各差 1（281／313）。**除 P4 位置置换外，其余交付物声明（含各件 sha 前 16）全部与在盘一致。**
