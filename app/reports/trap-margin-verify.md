# trap-margin-verify —— 独立核验：分寸规范可验收性＋墓碑只读＋写入口仍 5

**判据（动手前冻结，原文照抄简报）**：①「核分寸规范**五条线是否真可验收**（逐条判）、禁止清单是否写死」；②「核墓碑**只读且只有扫墓**、**写入口仍恰 5 条**」；③「跑 `check-citations.mjs`；负控制 ≥2」。
**本器口径（明示，未取自被验方）**：「真可验收」＝该线在规范内同时给出 (a)判据 (b)判定类型 (c)通过条件 (d)至少一条负控制靶点；四者缺一即「不可验收」。
**三态**：通过 ／ 部分通过 ／ 不通过 ／ 无法判定。

## 一 · 读数与指纹（每条读数与当时指纹同时引用）

| 件 | sha256 | 行/字节 |
|---|---|---|
| `team/spec-trap-margin.md` | `454f7d416e50df27c042ab900b395fb9a06e76ae43aba7db106a907b492963f1` | 59 行（本器按 `split` 末空行计＝60）／8674 B |
| `app/src/core/authority/tomb.ts` | `aec3faa7a7768bcb321b5520627c7b4a4d737ff986da225d9825b7ce34e02d74` | 96 行（本器计 97） |
| `app/src/core/authority/ascension-flow.ts` | 本器实读（见 `_tmp/trap-verify/` 读数） | 196 行 |
| `app/src/adapters/ui-api.ts` | `a1fe2f1ff525a6af9f83084a0ec60ab7dc4916cafd6334ad57b692eeb0deee3b` | — |
| `app/selfcheck/check-tomb.mjs` | `af132aebf025a0bc43b7d3c637f53ccda338c50683f54d4df28bfa301495b76f` | 176 行 |
| 本器 `_tmp/trap-verify/v-spec.mjs` / `v-tomb.mjs` | 见 §四 N1–N5 读数行 | — |

**被验方声明的指纹我复核过：`team/spec-trap-margin.md` 逐字节相同（`454f7d41…`）。** 其余各件指纹为**我本轮实算**。

## 二 · 三核结果

**核1 · 五条线逐条可验收（我另写仪器 `v-spec.mjs`，不引用 `check-tomb.mjs`／`check-citations.mjs`）**
**实跑**：`"$N" _tmp/trap-verify/v-spec.mjs` ⇒ **EXIT=0**：`[v-spec] PASS ①预警 L12 判据=true 类型=true 负控制=true`（②L13／③L14／④L15／⑤L16 同形）／`五条线可验收 5/5；不可验收=0`。
**逐条判**：①预警 L12（机械，计数＋逐字串，靶点 E3）**通过**；②自愿 L13（机械，字符串＋状态机，靶点 E2）**通过**；③相称 L14（机械计数＋语义，靶点 E5）**通过**；④可预期 L15（机械 diff，靶点 E1）**通过**；⑤事后落点 L16（机械，清单＋计数，靶点 E1）**通过**。**结论：五条线均有判据、有类型、有通过条件、有负控制靶点 ⇒ 形式上均可验收。**
**禁止清单是否写死**：**是** —— `[v-spec] 禁止清单写死=YES 四条红线具名:Y 变体清单具名:Y 适用范围写死:Y 机械判据写死:Y 负控制具名 2 条:Y`（L30 四条红线＋5 个变体／L31「一处都不例外」／L33 词表「命中 **0 次**为通过」／L34 两条具名负控制）。
**反向读数（不看申报，看代码）**：门文本 `冻结角色后才可以启用管理员权限` 在 `app/src`＋`app/dist` 内**只出现在 `core/authority/ascension-flow.ts`**，**不出现在任何用户可见模板**；`GATE1/2/3_TEXT` 与规范 §8.1 三句**逐字一致**（我 `sed -n '92,94p' team/spec-admin-ascension.md` 亲读比对）。

**核2 · 墓碑只读且只有扫墓**
**实跑**：`"$N" _tmp/trap-verify/v-tomb.mjs` ⇒ **EXIT=0**：`PASS 墓碑只读（tomb.ts 写盘 API 命中=0）`／`PASS 权限面只有扫墓（checkAscendedAction 严格 '扫墓'）`／`PASS 只读面槽数=2 ["diaryBackup","body"]`／`PASS 面外名字 fail-closed（sweep-slot-not-on-face + isOffFaceAction）`。
**复算被验方自有仪器**（我只跑不改，写到我的写域）：`"$N" app/selfcheck/check-tomb.mjs --build _tmp/trap-verify/tombbuild` ⇒ **EXIT=0**，`[check-tomb] 判据 8 条，失败 0 条`。其写盘只落 `_tmp/**`（`mkdirSync(buildDir)`／`writeFileSync(negative-N.mjs)`）⇒ **不构成新写入口**。

**核3 · 写入口仍恰 5 条**
**实跑**：我直接读源码字面量（不读渲染产物、不采被验方读数）：`app/src/adapters/ui-api.ts:100` `export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];` ⇒ `n=5`，清单与期望**逐条相同** ⇒ `PASS 写入口仍恰 5 条（期望=5）`。**并入式新增＝0**：`tomb.ts` 只出只读面＋接口占位，`farewellPlaceholder()` 恒返回 `待接线（并入管理员动作入口）`、`implemented:false`、无落盘。

## 三 · 不可验收／缺项（各几例）

**不可验收 2 例**
1. **①预警 的「每次产出可点选的『确认／取消』」核不到** —— 三句门文本在 `app/src`／`app/dist` 用户可见模板里**均无落点**（只存在于 `ascension-flow.ts` 常量），故「可点选」这一语义无法机械验收。**三态：无法判定**（不是不通过：无模板可判，非判负）。
2. **④可预期 的「实现模板与规格文本逐字一致」核不到** —— 无模板 ⇒ diff 无对象。代码侧可判的那半（顺序不可跳）**通过**：`confirmAscension` 按 `askedGate` 递增、`phase ∈ {初始,门①已确认,门②已确认}` 才 `isOpen`。**三态：无法判定**（半可通过）。

**缺项／冲突 2 例**
3. **触发判据与规范原文不等** —— `team/spec-admin-ascension.md:9` 逐字为「**用户明确说出"我想当管理员"**（「**管理员**」三个字是严格判据）」；`spec-trap-margin.md:13` 只写「只有用户明说「管理员」才触发」；实现在 `ascension-flow.ts:99` 做**整串相等** `!== '管理员'` ⇒ 输入「我想当管理员」**不触发**。属**规范压缩后与源件口径不等**，**非机械验收缺陷**。**三态：部分通过**。
4. **只读面件数未并轨** —— 规范 §2 L22 判据＝「只读＝**日记备份＋那具身体**」（2 件）；代码侧 `AscensionGrant.view` 恰 **4** 件：`["canReadDiaryBackup","canSeeBody","canReadMemory","canReadEmotionFault"]`（`ascension-flow.ts:56–61`）。`tomb.ts:13` 自陈「两处口径**未并轨**」。**三态：部分通过**（`tomb.ts` 按本单给定 2 槽落地；但「飞升后可读件是否只此两类」＝规范 **P5 待所有者拍板**）。规范 §5 自陈状态＝「**待所有者拍板 P1–P5**」⇒ 五条线的**最终口径尚未冻结**。

## 四 · 负控制（≥2，全部真报错）＋正样本

| # | 蓄意改坏 | 读数 | 判定 |
|---|---|---|---|
| **N1** | 抹掉禁止清单「一处都不例外」 | `VSPEC_NEG=ban` ⇒ `写死=NO(红)`，**EXIT=1** | **有效** |
| **N2** | 抹掉③相称判据锚点「飞升后可用动作数 = 1」 | `VSPEC_NEG=line` ⇒ `判据=FAIL(红)`，**EXIT=1** | **有效** |
| **N3** | 写入口合成 6 条 | `VTOMB_NEG=writes6` ⇒ `n=6 ⇒ 5 条断言=FAIL(红)`，**EXIT=1** | **有效** |
| **N4** | 只读面混入面外名「对话」 | `VTOMB_NEG=slot3` ⇒ `n=3 ⇒ 恰 2 断言=FAIL(红)`，**EXIT=1** | **有效** |
| **N5** | 往 `tomb.ts` 样本塞 `writeFileSync` | `VTOMB_NEG=wr` ⇒ `命中=1 ⇒ 只读断言=FAIL(红)`，**EXIT=1** | **有效** |
| 正样本 | 不改坏，原样跑两器 | `v-spec.mjs` **EXIT=0**；`v-tomb.mjs` **EXIT=0** | 能通过 |

**负控制 5/5 真报错 ⇒ 上述三项检查的断言有效（不红则检查判无效，此处非此情形）。**

## 五 · `check-citations.mjs` 读数

**实跑**：`"$N" app/selfcheck/check-citations.mjs` ⇒ **EXIT=0**，末三行原文：`CITATIONS total=1168 exact=402 lineoff=474 textmismatch=0 undecided=292`／`REPORT …app/reports/citation-audit.md`／`HOTSPOTS app/reports/init-db-B-section.md=73 team/theory-ledger.md=48 …`。**本件 0 条问题**（我另跑一次本件专属回查：规范 14 处被引源件 `sed` 亲读逐字在位 ⇒ 见 §二核1）。

## 六 · 未核（不写成通过）

- **未核**：`app/dist/**` 与 `app/src/**` 的同构性（不属本单写域）；`spec-trap-margin.md` 之外的资产未被本单通读（**不声称穷尽**）。
- **未核**：告别的字数／次数（P1／P2）——规范自陈**待拍板**，本单**不判**。
- **本单只核不写**：未改任何被检代码；本单写域＝`app/reports/trap-margin-verify.md`、`_tmp/trap-verify/**`。副产物：`check-citations.mjs` 按自身设计重写 `app/reports/citation-audit.md`（工具固有副作用，非我手工编辑）。
