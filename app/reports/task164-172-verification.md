# 独立复核报告：`task-164`（世界 S1b＋参数表 29→31＋手机页四步）＋ `task-172`（世界接线）

**复核单**：`task-176`（取代 `task-171`；后者因"开验收单与派写单同轮、写域相交"致冻结被破坏，按**规约第 20 条**判「无法判定」收口）
**复核者**：`verifier-2`（新会话；依据 `team/roles/verifier.md`）｜**判据**＝`task-176` ①–⑫（**逐条重做，不继承上单判定**）
**仪器**：`app/verify/task176-freeze.mjs`／`task176-independent.mjs`／`task176-params-and-structure.mjs`（**verifier 自建**，R-020：**不 import** 被验方脚本）＋器具修复 `check-stage101.mjs`／`check-param-ranges.mjs`

---

## 0 · 冻结（**首行**；口径＝sha256 hex，R-015）

**冻结集＝20 件**（`task-176` 描述）。**开单刻度＝`2026-10-13T13:02:06.677Z`；收尾刻度＝`2026-10-13T13:06:5xZ`**（`app/verify/task176-freeze.mjs open|close`）。

- **开单 = 收尾，20/20 逐字节一致**（`diff` 空）⇒ **本单是"无写者"窗口**，符合规约第 20／25 条。写者面另核：`builder`＝inactive（停手）；`archivist-2`＝running 但写域 `team/**`，与本冻结集**交集为空**。

| 组 | 文件 | sha256(前16) |
|---|---|---|
| A | `app/src/core/compile/world.ts` | `543864b32a911443` |
| A | `app/src/core/compile/index.ts` | `36ef7b247964be0d` |
| A | `app/src/core/compile/param-ranges.ts` | `e9f57d5a73319d1d` |
| A | `app/src/core/compile/scope.ts` | `8aebcbec069eb327` |
| A | `app/selfcheck/check-param-ranges.mjs` | `a77c0fd6a1716263` |
| A | `phone/out/rolesim-v0-debug.apk` | `bfee8c557461b856`（**整包不可复现** ⇒ 载荷 9 条逐条比；见 §6） |
| A | `app/src/core/compile/chain.ts` | `834dd2d269847eb3` |
| A | `app/data/parameters.json` | `311a763af2e54d26` |
| A | `app/src/adapters/ui-api-mobile.ts` | `55d7e5797193b902` |
| A | `app/src/cli/ui-shell.ts` | `5ee2c2e44b075a37` |
| A | `app/selfcheck/check-init-world.mjs` | `f8e55712dab4bdfd` |
| B | `app/data/stage97-q004.json` | `2bdf27c90306139b` |
| B | `app/selfcheck/check-compile-chain.mjs` | `9039eb9aed5b2d89` |
| B | `app/selfcheck/check-q004.mjs` | `c9fef3a718b6ca3b` |
| B | `app/data/ui-shell-session.json` | `d55a461f5fb38820` |
| B | `app/data/ui-shell-view.html` | `15fa365fd76a2d9b` |
| B | `app/data/code-health.json` | `a833b2749a4432d7` |
| C | `app/data/values-g012-approved.json` | `4a62e1fa4b31fe95` |
| D | `app/data/README.md` | `7fb6ebd1abdb8595` |
| D | `app/data/poststage-d3-status.json` | `6719b1ea64ecd781` |

---

## 1 · 结论行（三态）

| # | 判据 | 三态 | 依据摘要（读数见 §2） |
|---|---|---|---|
| ① | 参数表 31 行／既有 29 行零改动（逐项 diff） | **通过** | 项数 31、index 连续 1..31；**既有 29 行的 id／range／rangeStatus 与独立依据面 `team/spec-param-29.md` 逐项一致（差异 = 0/0）**；新行只在尾部（#29→L440、#30→L453、#31→L468） |
| ② | `scope.ts` INITIAL=31／NUMBERED=28；`chain.ts` L543 注释 R-031 | **通过** | INITIAL=31／NUMBERED=28／RULE=`["aff_drift_band"]`／32=32／DERIVED=29／自洽=true；chain.ts **L543** 已按 R-031 改字 |
| ③ | 三桶 26/3/2/31、判据 8 条、负控制 4 条真报错 | **通过** | `check-param-ranges`（自检）**8/8**，NC1–NC4 **4/4 有效**，exit 0 |
| ④ | §4 结构决定（T3–T7 域 29 vs 产出 31；未放宽／未改严） | **通过** | `archiveRegistry` = 29 且**与 `spec-param-29.md` 的 29 个 id 逐项相同**；产出 31；T6 标题仍写「29 项」；世界两维 `value=null`／`coverage=[]`（**未被要求有档案证据**） |
| ⑤ | 逐支独立判 `29`（5 支） | **通过**（含 1 支**不存在**、1 支行号漂移） | 见 §3 |
| ⑥ | S1b 世界门**实跑**（缺一维⇒可见拒绝＋拒绝码；两维齐⇒ok） | **部分通过** | 主判据通过（真服务、5 用例）；**「给拒绝码」子项不通过**：HTTP 体 `code` 恒为通用 `handler-failed`，三条专用码不出现在响应体 |
| ⑦ | 手机页四步有序／只读段分离／`/init/restart` 在第 4 步／拒绝可见 | **通过** | 锚位 `[569,2085,2239,2406]`；世界段 859∈步1；restart 2603>步4 2406；只读段 2698；`code` 在 `render()` 常用字段表内 |
| ⑧ | 复算 `check-init-world` ＋ 其负控制 | **通过** | **8/8**（判据由 6 条增至 8 条，`task-172` 加 (f)(g)）；负控制 **6/6 真报错**；exit 0 |
| ⑨ | 总闸 `check-all` ⇒ failed=0 | **通过** | `{"total":38,"passed":29,"failed":0,"skipped":9,"exit":0}`（⑩ 改后复跑同值） |
| ⑩ | 两件过时仪器按 R-031 更新并复跑 | **通过** | `check-stage101.mjs` 改前 exit 1（3 FAIL）→ 改后 **exit 0**；`check-param-ranges.mjs` 改前 exit 1（1 FAIL）→ 改后 **10/10 PASS，exit 0**；**判别力实测见 §5** |
| ⑪ | `task-172` 接线＋三条残余 | **通过** | 落会话＋读回＋确认回显**三路一致**；三条残余**逐条属实**（见 §4） |
| ⑫ | 既有红：单函数 ≤ 80 行 | **通过（红照报）／口径受限** | **独立复算**：`ui-api-mobile.ts:mobilePageHtml` 超线（我方口径 230 行）；**未跑被验方 `check-code-health`**（它写盘且该留档在冻结集内）⇒ 其"原样行"只能转引 |

**合计：通过 10 项／部分通过 1 项（⑥）／不通过 0 项／无法判定 0 项；负控制全部有效。**

---

## 2 · 逐条读数（原样行，每项 ≤3 行）

**①**（`task176-params-and-structure.mjs`）
```
①-a 项数=31;连续=true;首末=1..31　　①-b 逐项差异=[]　　①-c range 差异=[];status 差异=[]
①-d 新增行数=2;字段问题=[]　　①-e _counts={"i":31,"n":28};kinds={"number-cell":28,"rule":1,"enum":2};hasNumberedCell=true 数=28
①-f #29→L440;#30→L453;#31→L468（共 496 行）
```

**②**（同上，经 `dist` 读常量）
```
② INITIAL=31;NUMBERED=28;RULE=["aff_drift_band"];32=32;DERIVED=29;自洽=true
chain.ts L543＝ `// \`task-164\`：产出**遍历完整注册表（31 项）**——其中 29 项＝由档案推演（覆盖率来自证据），`
```

**③**（`app/selfcheck/check-param-ranges.mjs` 真跑）
```
[check-param-ranges] 八条：8/8 通过（正样本；band=26／gap=3／enum=2／合计=31 非零断言已过）　EXIT=0
[check-param-ranges] 负控制：NC1 low>high ⇒ FAIL（有效）；NC2 越权 ⇒ FAIL（有效）；NC3 给 #20 塞区间 ⇒ FAIL（有效）；NC4 把枚举当区间 ⇒ FAIL（有效）
```

**④**（域／产出独立对比）
```
④-a archiveRegistry=29;逐项差异=[]　　④-b 产出项数=31;其中世界两维=2;counts.params=31
④-c T6.title="无缺项(29 项每一项至少有 A / B / C 之一)";T6.detail="29 项全部有有效覆盖";T6.status=pass
④-d 世界产出=[{"id":"env_nature","value":null,"coverage":[]},{"id":"env_civ","value":null,"coverage":[]}]　　④-e 非世界产出=29
```
**独立对比"改前口径"的判据（我的推法，标推读）**：改前 `registry` 恒为 29 项（`parameters.json` 29 行）⇒ 凡吃 `registry` 的 T3／T4／T5／T6 域都是 29；改后改吃 `archiveRegistry`，其成员＝**那同样的 29 个 id**（与 `spec-param-29.md` 逐项相同，上表 ④-a）⇒ **域大小与成员都没变**；变的是**产出遍历**（29→31）。故**不构成放宽**（未把 2 项枚举塞进"必须零缺项"的域去判它通过），**也不构成改严**（未把 2 项枚举算进 T6 域去要求它有档案证据；④-d 直接证其覆盖率恒空且未因此 FAIL）。

**⑤** 见 §3。**⑥／⑦／⑪**（`task176-independent.mjs`，20/20 PASS）
```
⑥-缺自然环境 status=500;可见原因="世界两维必选（S1b）：…——缺：自然环境…"　⑥-两维齐 status=200;world.ok=true
⑥-读回 stored=true;world={"nature":"山地","civ":"孤居","description":""}　⑦-四步锚位=[569,2085,2239,2406];标题在场=true
⑪-残余② LANDS_ON 端点集=["GET /present/self","GET /plugins","GET /state/self","GET /init/type","GET /init/radar"]
```

**⑧**（`app/selfcheck/check-init-world.mjs` 真跑）
```
[check-init-world] 判据：8/8 通过；两页解析数=10378／5985；命中总=55（文件 13 个）；活链路=ok　EXIT=0
[check-init-world] 负控制：去掉必选 ⇒ FAIL（有效）；雷达图挪后 ⇒ FAIL（有效）；删重来 ⇒ FAIL（有效）；删类型名 ⇒ FAIL（有效）；落状态被注释 ⇒ FAIL（有效）；取值为空 ⇒ FAIL（有效）
```

**⑨**（`check-all` 真跑，⑩ 改后复跑同值）
```
[check-all] {"total":38,"passed":29,"failed":0,"skipped":9,"exit":0,"failures":[]}　EXIT=0
```

**⑫**（`task176-params-and-structure.mjs`，**我自写口径**）
```
[GUARD] 单函数复算：文件=128；函数=280（DF-013：>0）
FAIL ⑫ … 超 80 行者=[ui-api-mobile.ts:mobilePageHtml:L148/230, ui-api.ts:buildUiRoutes:L145/81, ui-api.ts:buildWriteRoutes:L234/95,
     cli/main.ts:main:L139/87, cli/stage5.ts:main:L47/195, core/compile/chain.ts:compileChain:L414/250, core/plugin/host.ts:createPluginHost:L164/145]
```
**口径差（必须同读）**：我的计数器（`function` 声明＋花括号配平）**比被验方的更宽** ⇒ 我报 7 条超线，被验方 `check-code-health` 只报"债额 4 ＋ 新超线 1"。**两口径都指向同一处新红**：`ui-api-mobile.ts:mobilePageHtml`（我方 230 行 ／ 被验方 229 行，差 1＝口径）。被验方原样行（**转引**，非本单实跑）：`FAIL ② 单函数 ≤ 80 行 … 债额=4;新超线=["adapters/ui-api-mobile.ts:mobilePageHtml:229"]`（`team/write-log.md` **B-374**）。

---

## 3 · ⑤ 逐支独立判 `29`

| 支（文件） | 该行原文（节录） | 该不该改 | 理由 |
|---|---|---|---|
| `app/selfcheck/check-compile-chain.mjs` **L83** | `check('产出 · 参数项 = 31', runA.counts.params === INITIAL_PARAM_COUNT && INITIAL_PARAM_COUNT === 31, …)` | **该改，已改** | 产出项数确为 31（④-b 实跑）；且断言用**常量**而非硬编码 ⇒ 事实跟随 |
| 同 **L80／L87** | L80＝**空行**；L87＝`'产出 · 31 项数值一律为 null(合成规则文档未载 ⇒ 不自造)'` | **该改，已改** | **行号已漂移**（`task-176` 给的 L80/L87 对不上现文；实锚＝L83／L87） |
| 同 **L159** | `5.4 **由档案推演的全 29 项**只有 A、零 B…` | **不该改** | 它说的是"由档案推演那一段"＝**仍是 29**，与参数表项数不是同一集合 |
| `app/selfcheck/check-q004.mjs` **L106-108** | `// \`task-164\` R-031：改前「项数 29」→ 改后「项数 31」…` ／ `Number(q004.counts?.initialParamCount) === 31 && …=== 28` | **该改，已改** | `stage97-q004.json` 的 `_counts` 确为 31／28（①-e 实跑） |
| `app/selfcheck/check-compile-determinism.mjs` **L195-199** | `'口径 · 29(由档案推演) + 3(框架常数) = 32(总口径)', countsAreConsistent() && DERIVED_FROM_ARCHIVE_COUNT === 29 && …` | **不该改** | 核的是**口径 32 的分解**（`scope.ts` L18／L21）；29＝由档案推演，**+2 不改它**（②实跑：DERIVED=29、自洽=true） |
| `app/verify/check-mobile-package-prep.mjs` | —— **无该支** | **无可判** | 全文 125 行，`29`／`INITIAL_PARAM_COUNT` 命中 **0**（`task-176` 清单里列了它，与实际不符） |
| `app/selfcheck/check-stage3b.mjs` **L446** | `…&& chain.PARAM_VALUE_RULE.includes('29 项参数')` | **不该改** | `chain.ts` L176-177 的 `PARAM_VALUE_RULE` 仍写「**不得出现 29 项参数的取值**」——该句是**引 `档案编译规范` §2.7 第①条的原文口径**；改它＝改引文。**注：该支归"写操作"被总闸跳过，本单未跑（DF-010：推读）** |

---

## 4 · ⑪ `task-172` 接线 ＋ 三条残余（逐条核）

- **两维真落会话＋可读回（实跑，非看文案）**：`POST /init/archive{world}` → `GET /init/world` 读回 `{"nature":"山地","civ":"孤居"}`（`stored=true`）；`POST /init/confirm` 回显同值 ⇒ **三路一致**。
- **残余①承载体＝会话内存、重启不保留** — **属实**。机械证据：**新建会话**后立刻 `GET /init/world` ⇒ `stored=false,world=null`；`ui-api.ts` 内 `writeFileSync|writeFile|createWriteStream|appendFileSync|mkdirSync` 命中 **0**；`InitSession.world` 为**可选字段**（`world?: WorldSelection | null`）。
- **残余②`GET /init/world` 未进 `LANDS_ON`** — **属实**。`LANDS_ON` 端点集＝`["GET /present/self","GET /plugins","GET /state/self","GET /init/type","GET /init/radar"]`，**无** `GET /init/world`。
- **残余③`kind='enum'` 未新增** — **属实**。`app/dist/types/evidence.d.ts` 命中 `kind: 'number-cell' | 'rule'`，**无** `'enum'`。
- **边界如实（⑥ 的附加观察，非新判据）**：**整块 `world` 省略**时服务端 `status=200;world.provided=false;world.ok=null` ⇒ 「强制必选」在**服务端只对"带了的 world"生效**，**省略整块可绕过**（既有调用方兼容所致）。两页 UI 侧**始终发送**该块（`worldSelection()` 恒返回对象）⇒ **用户面不受影响**。

---

## 5 · ⑩ 两件仪器的 R-031 处置（改前 → 改后）

**⑩-A `app/verify/check-stage101.mjs`**（`9305 B / 703469b8293c128b` → `10439 B / 52262a743ba2a2f5`）
```
改前：EXIT=1  [summary] FAIL 项 = ①a `aff_drift_band` **仍在 29 项内**（未移除） | ②a 常量已分开：`INITIAL_PARAM_COUNT=29`… | ②c 三处 `_counts` 齐…均为 29＋28
改后：EXIT=0  [summary] FAIL 项 = 无
```
改动 5 处（**只让期望数跟随事实，判据形态未动**）：①a `params.length === 29→31`（并改标签"仍在 29 项内"→"仍在参数表内（31 项）"）；②a `INITIAL_PARAM_COUNT === 29→31`（含标签）；②b **标签**"29 项中"→"31 项中"（**判定式未动**）；②c 三处 `_counts.initialParamCount === 29→31`（含标签）；GUARD 串"29 项清单解析"→"参数表清单解析"。另加首部 **R-031 登记块**。**②d（29+3=32）与 ②a 的 `NUMBERED===28` 未动**。

**⑩-B `app/verify/check-param-ranges.mjs`**（`13755 B / d0827b7ed8d80e9f` → `14930 B / 4772ecd7864a32db`）
```
改前：EXIT=1  FAIL  解析覆盖  —  spec-param-29 行=29／parameters.json 项=31／bands=26／gaps=5（预期 29／29／26／3）
改后：EXIT=0  PASS  解析覆盖  —  spec-param-29 行=29／parameters.json 项=31／bands=26／gaps=3（预期 29／31／26／3）
     [summary] 项=10 PASS=10 FAIL=0 无法判定=0 无效=0
```
改动 2 处：**①切片锚** L70 `slice(indexOf('export const PARAM_RANGE_GAPS'))` → 补右界 `, indexOf('export const PARAM_RANGE_ENUMS')`（原锚取到文件末尾，把 `task-164` 新增的枚举段一并吃进 ⇒ `gaps` 由 3 误得 **5**）；**②期望数** `pjRows.size === 29 → 31` 与预期串 `29／29／26／3 → 29／31／26／3`。另加首部 **R-031 登记块**。**G1–G9 九条判定式与三条负控制样本未动**。

**⑩-C 判别力实测（真 FAIL ⇒ 非 0 退出）**——用**该仪器自带 CLI** ＋ `%TEMP%` 构造样本（**不改产品、不入库**）：
```
真表：              EXIT=0  [summary] 项=10 PASS=10 FAIL=0
29 项临时样本：      EXIT=1  FAIL  解析覆盖  —  spec-param-29 行=29／parameters.json 项=29／bands=26／gaps=3（预期 29／31／26／3）
                    [summary] 项=10 PASS=9 FAIL=1
```
**⇒ "FAIL 反映到退出码"这一条：改前＝改后，本来就成立（本单实测 exit 1）。**
**要件偏差（照实报）**：`task-176` 追加条称"实测 `FAIL 解析覆盖（gaps=5）` 但 exit 0"——**我方不可复现**。可能成因已复现＝**管道退出码陷阱**：`node … | tail -1; echo $?` ⇒ `$?`＝`tail` 的 **0**（原样行：`PIPELINE_EXIT=$?=0`）。**我的处置＝不改代码**（无需改），仅给上式判别力证据。
**同类盲区扫描（只读，110 个 `.mjs`）**：`打印 FAIL 但从不影响退出码（静默红候选）=0`；同时有 FAIL 与显式退出码者＝93。扫描模式原文＝`FAIL` 且无 `process.exit(|process.exitCode =|throw new Error|.exit(`。

---

## 6 · 照实报的其它发现（**处置归 Lead**）

1. **第 3 件过时仪器**（本单第⑤项过程中实测发现，**不在第⑩项授权范围，未改**）：`app/verify/check-mobile-package-prep.mjs`
```
FAIL  ② 写入口仍恰 5 ＋ 服务端 GET 侧含 /pair/qr（读=9）  —  服务端 GET 路由（buildUiRoutes，解析数=10）…
FAIL  ⑦ 既有 8 读/5 写未变（只多一条只读 GET）  —  新增=["GET /init/world","GET /pair/qr"]（解析数=2，须恰 1 条 GET /pair/qr）
[summary] mode=real 项=6 PASS=4 FAIL=2 无效=0   EXIT=1
```
成因＝`task-172` 新增 `GET /init/world`（GET 路由 **9→10**）⇒ **判据未动、基线过期**。**不得据此断言产品回归**（第 25 条）。
2. **APK 载荷（整包不可复现 ⇒ 逐条比）**：载荷 9 条，`AndroidManifest.xml b0ece676a5411780 / resources.arsc 847f8123476bd9e2 / assets/www/client.js 8aceaf20007c6c52 / assets/www/index.html fce17c4bee3f374d / assets/www/transport-fetch.js 318fa79c2d80d499 / classes.dex cfa7f2be1822d443 / META-INF/{ANDROIDD.SF 830dc4be92459b6a, ANDROIDD.RSA 8aaaf9f8cb13a8c9, MANIFEST.MF bc7e27c3e90f22ff}`。
3. **⑫ 的被验方原样行未刷新**：因 `check-code-health` **会写 `app/data/code-health.json`**，而该留档**在冻结集内** ⇒ 我**未跑**（若需原样行请先授权并把该留档显式排除）。

---

## 7 · 效力边界与纪律

- **本报告只对 §0 的 20 个指纹 、在开单/收尾两个刻度之间成立**（两侧同值）。
- **未核／受限**：`check-stage3b.mjs`（含写操作、总闸跳过）与 `check-code-health`（同上）**未跑**；APK **未重建**（`phone/**` 全部未触碰）；`app/src/**`、`app/data/**`、`check-all` 既有判据**未改**。
- **三态纪律**：⑥ 的"给拒绝码"子项判 **部分通过**（未写成"通过"）；⑤ 的 `check-mobile-package-prep` 判 **该支不存在**（未硬凑判定）；⑫ 的原样行标 **转引**（未冒充实跑）。
- **负控制**：⑥ 1 条真报错；⑩-C 1 条判别力实测；⑧ 6/6；③ 4/4。**每节先断解析数 > 0（DF-013）**。
