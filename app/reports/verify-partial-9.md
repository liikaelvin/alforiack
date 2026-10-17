判据（逐字移植自被验方冻结清单 `_tmp/partial-9/criteria-frozen.md`，动手前冻结，本报告不改一字）——J1 结构检查**恰 2 条**、id 次序 `一`→`二`｜J2 每条 `title` 与资产 L109／L114 **整行全等**；`quotes` 与 L111／L112／L116／L117 整行全等；行号互异有序｜J3 节标题 L107、L119 整行全等；主表锚行可检索｜J4 材料**恰三类**、名称逐字＝L111「环境、记忆、或用户说过的话」｜J5 行为①：指导含任一材料片段 ⇒ 违例且点名类别；干净上下文 ⇒ 0 违例｜J6 行为②：只留指导为空／只留材料为空 ⇒ 各自违例；两侧都非空 ⇒ 0 违例｜J7 `assertStructuralChecks` 对违例**真抛**，报错文本按条区分｜J8 结构校验：砍成 1 条／次序对调／引文拼接／行号 L999 ⇒ 各抛**不同**文本｜J9 写入口仍**恰 5 条**（本单不改 `adapters/ui-api.ts`，只核读数）；新件写盘符号 0｜J10 构建 exit 0；`app/dist` 与源一一对应。

# verify-partial-9 —— 独立核验 C 类第 9 条（`刺激与接口.md` §2 两条结构检查）

- 核验者：verifier（独立仪器）。**未使用被验方脚本 `app/selfcheck/check-partial-9.mjs` 作为判据**；自写仪器 `_tmp/verify-partial-9/verify.mjs`（sha16 `907994762d266448`）。
- 捆绑 Node：`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（`$n`）。
- 核验时刻：判据在原清单里已冻结（`_tmp/partial-9/criteria-frozen.md`，29 行／sha16 `862cc6e7a55c13c7`）；本核验**只跑不改**，**未碰 `app/src/**`、未写 `app/dist/**`**。

## 〇、被核物指纹（每条读数都与这些指纹同刻）

| 件 | 行／量 | sha16 | 与被验方声称 |
|---|---|---|---|
| `app/reports/impl-partial-9.md` | 101 行／12705 B | `51459c940517439d` | 一致 |
| `_tmp/partial-9/criteria-frozen.md` | 29 行 | `862cc6e7a55c13c7` | 一致（落码后订正版） |
| `app/src/core/stimulus/guide-self-containment.ts` | 60 行 | `ce52f54932606ec7` | 一致 |
| `app/dist/core/stimulus/guide-self-containment.js` | 75 行 | `e16f9837885ffdba` | 一致 |
| `app/selfcheck/check-partial-9.mjs` | 116 行 | `197823babe530759` | 一致（**仅核指纹，不采其结论**） |
| 资产 `刺激与接口.md` | — | `195209b5798e3778`（mtime 2026-10-16 13:52） | 未被本单改 |
| 主表 `app/reports/design-code-pending-master.md` | — | `19d84a424029c5b3`（mtime 2026-10-17 14:30:30） | 见 §四 |

## 一、判据逐条（全部由**自写仪器**跑；命令：`$n _tmp/verify-partial-9/verify.mjs` → `fails=0`，exit 0）

| # | 我的读数（实跑，非推读） | 态 |
|---|---|---|
| J1 | `PASS J1 恰2条 id一→二`（`STRUCTURAL_CHECKS.length===2`、`map(id).join('')==='一二'`，读 `app/dist` 产物） | 通过 |
| J2 | `PASS J2 title 整行全等`（`title===asset[109-1].trim()`／`[114-1]`）；`PASS J2 quotes 整行全等+行号互异有序`（四条 quote 与 L111/L112/L116/L117 逐行 trim 全等；六行号 `L109,L111,L112,L114,L116,L117` 有序且 `Set.size===6`） | 通过 |
| J3 | `PASS J3 节标题/用途整行全等`（`SECTION_TITLE===L107`、`MUTUAL_EMBEDDING_QUOTE===L119`）；主表锚另行 `grep -n 'L107~L119' app/reports/design-code-pending-master.md` → 第 67 行命中（见 §四） | 通过 |
| J4 | `PASS J4 材料恰三类逐字`（`['环境','记忆','用户说过的话']`，三类均为 L111 子串，L111 整行核对为「> 逐条看指导里有没有出现环境、记忆、或用户说过的话。」） | 通过 |
| J5 | `PASS J5 干净上下文 0 违例`／`环境命中点名`／`记忆命中点名`／`用户原话命中点名`／`空片段不命中`（三类各自 `结构违例` 文案含「环境」「记忆」「用户说过的话」；`materials:['','有材料']` ⇒ 0 违例） | 通过 |
| J6 | `PASS J6 指导空⇒违例`（含「只留指导」）／`材料空⇒违例`（含「只留材料」）／`两侧非空⇒0`／`两侧都空⇒双违例` | 通过 |
| J7 | `PASS J7 assert 真抛且区分`（4 个样本 4 条非空且互异；一=含「一：」，二=含「二：」） | 通过 |
| J8 | `PASS J8 五种破坏各抛不同文本`（砍 1 条／id 对调／引文拼接／`L99999` 越界／同行号重复 → 5 条文本互异，分别含「跨行」「trace 断开」「trace 重复」）＋`PASS J8 正样本 0 违例` | 通过 |
| J9 | `PASS J9 写入口=5 且新件无写盘`（自解析 `ui-api.ts` 的 `WRITE_ACTIONS`：`POST /init/archive,compile,confirm,restart,/turn` ＝5；新件无 `import`／`require(`／`node:fs`／`writeFileSync`／`appendFileSync`／`mkdirSync`／`createWriteStream`；60 行 ≤60） | 通过 |
| J10 | 构建：`$n .../tsc.js -p app/tsconfig.build.json --noEmit` → **exit 0**；另 `--outDir _tmp/verify-partial-9/out` 真发一版 → exit 0，且与 `app/dist` 现件 `diff`（去 `sourceMappingURL` 行）**完全相同** ⇒ dist 非陈旧、确由现源生成。dist 一一对应自数：`src.ts(非d.ts)=374 dist.js=374 dist.d.ts=374 dist.js.map=374；缺js=0 多js=0 缺d.ts=0 缺map=0` | 通过 |

## 二、破坏实验（负控制必须真报错；不红则判该检查无效）

仪器支持 `P9_DIST` 指向改名副本，**`app/dist` 一字未动**（副本在 `_tmp/verify-partial-9/mut/`）：

| 变异 | 预期红 | 实跑 |
|---|---|---|
| m1 `title` 改一字（材料→资料） | J2 | `FAIL J2 title 整行全等`、`fails=2`，exit 1 |
| m2b id `二`→`三` | J1 | `FAIL J1 恰2条 id一→二`、`fails=2`，exit 1 |
| m3 材料类改名（`用户说过的话`→`用户原话`） | J4 | `FAIL J4 材料恰三类逐字`、`fails=1`，exit 1 |
| m4 泄漏判定短路（`if(false)`） | J5／J7 | `FAIL J5 环境/记忆/用户原话命中点名`＋`FAIL J7`、`fails=4`，exit 1 |
| 正样本（原 dist） | 全绿 | `fails=0`，exit 0 |

- **作废样本 1 条**：m2 首版用字符串切片砍条，产出重复声明 ⇒ 模块加载即 `SyntaxError`（不是 J1 变红），**不计为负控制**，已换 m2b。
- 我自己的仪器也订正过两处**样本/正则错误**（不是判据放宽）：① 重复行号样本首版复制的是「文本不符」的 pair，落在「引文跨行」分支而非「trace 重复」，改为复制同文同行的 pair 后才真落重复分支；② 新件 `import` 检测首版用 `\b(import|require)\b`，被源码注释「零 import」误命中，改为行首 `import` 语句＋`require(`。

## 三、被验方自跑读数（**只作对照，不作证据**）

`check-partial-9.mjs 36/36`、`check-code-health`、`check-dist-sync`、`pre-measure` 的 5 条 exit 0 **未采信**——我的 J1–J10 全部由自写仪器重跑；其中 J10 的「一一对应」与「构建」也是自数自跑（374/374）。

## 四、锚回主表

- `grep -n 'L107~L119' app/reports/design-code-pending-master.md` → **第 67 行**，片内逐字：`L107~L119︱N｜两条结构检查（指导不引用材料／删材料指导仍完整）｜src/`（`sed -n '67p'` 复核同文）。
- 标记仍 **`N`**，落点仍 `src/`（未指件）。被验方自报「不改主表标记」——**与 mtime 次序一致**（主表 14:30:30 早于新件 14:32:14），但 14:30:30 的改动**无法归因**（并行单/记账单皆可能），故只报读数、不判归因。
- 结论：主表可锚、标记未变；**本条在总闸里仍应记 `N`**，除非所有者另授记账。

## 五、完整性评审（判据之外，逐项如实记）

| 项 | 我的判定 | 依据 |
|---|---|---|
| 判据覆盖度 | 够用 | J1–J8 覆盖「两条」的结构面与两个行为方向；J9/J10 覆盖写入口与构建 |
| 判据完备性 | **未闭合**（被验方自己也未声称完备） | 「指导里有没有出现材料」只做**字面子串命中**；同义改写／指代（「刚才那句」）不判——这是 L111 的最小机械读法，不是全语义 |
| 选条口径 | **不可由证据判定** | 主表态 `N`＋落点 `src/`；「本条＝C 类第 9 条」的解释权在所有者，被验方未自认，我也无法据此判「是」 |
| 新件可用性 | 仅深路径 | `app/src/core/stimulus/` 下只有本件、无 `index.ts` ⇒ 无桶面导出（自报，已核 `ls`） |
| 破坏 dist 实验 | 未做（也不在我写域） | 我用「临时 outDir 真发一版 + diff」替代，证明 dist 非陈旧；不声称「检查器不会空跑已被产物层证明」 |
| 既有文件是否被改 | 未见本单改动 | `ui-api.ts` mtime 2026-10-16 23:09（早于本单）；主表/资产 mtime 均早于或等于 14:30；**并行单造成的噪声不归因** |

## 六、三态结论

- **J1–J10：10/10 通过**（自写仪器 `fails=0`；四条破坏变异全部真红；正样本全绿）。
- **条目完整性：部分**——判据层全过，但「本条即 C 类第 9 条正确选条」不可判定、「材料命中」仅字面语义、无桶面导出、主表仍 `N`；四项均为被验方已如实登记的未决项，**不构成判据失败**。
- 未核到即不写通过：被验方的 `36/36`、`写入口=5`（其脚本读数）、总闸读数，均**未采信**；总闸未跑，我也不跑（全量会动他人产物）。

## 七、命令与退出码（本报告落盘前最后一遍）

| # | 命令（绝对/根相对） | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n _tmp/verify-partial-9/verify.mjs` | **0** | `PASS J9 写入口=5 且新件无写盘` → `fails=0` |
| 2 | `$n .../tsc.js -p app/tsconfig.build.json --noEmit` | **0** | 无输出 |
| 3 | `$n .../tsc.js -p app/tsconfig.build.json --outDir _tmp/verify-partial-9/out --declaration false --sourceMap false` | **0** | 无输出；随后 `diff` 输出 `DIST_MATCHES_CURRENT_SRC` |
| 4 | dist 一一对应自数（node walk） | **0** | `src.ts(非d.ts)=374 dist.js=374 dist.d.ts=374 dist.js.map=374；缺js=0 多js=0` |
| 5 | 主表锚 `grep -n 'L107~L119' <master>` | **0** | `67:<tr><td>SA</td>…L107~L119︱N｜两条结构检查…` |
