# 修 C2：雷达图「动力学」组恒为空（`fix-radar`）

- 任务 `fix-radar`｜执行 dev-core｜2026-10-16｜**单进程脚本取证**，读数落在 `_tmp/fix-radar/proof.txt`
- **本件只写 UI 侧的组层**；`core/compile/param-ranges.ts` **一字未改**（见 §六）
- 指纹（sha256，本件定稿时的源）：

| 文件 | 行数 | sha256（前 16） |
|---|---|---|
| `app/src/adapters/radar-groups.ts` | 130 | `0a829e6883261517` |
| `app/src/adapters/ui-api.ts` | 359 | `a6e4c0cedd793729` |
| `app/src/core/compile/param-ranges.ts` | 296 | `de68ba2daaaf1641`（**未改**） |
| `app/dist/adapters/radar-groups.js` | — | `174823f49b662b81` |
| `app/dist/adapters/ui-api.js` | — | `af2ef63e47e0e175` |

## 一、症状与定位

`GET /init/radar` 的 `data.groups` 里「动力学」组 `items` **恒为 `[]`**。

定位（**证据逐条可追**）：

1. 参数表 `app/data/parameters.json` 的 `group` 字段把 **#20 `aff_drift_band`** 归到「动力学」（该行 L312 原样句 `"group": "动力学"`，成员声明在 L310–L325）。
2. **#20 不是区间项**：它 `range: null`（L316 原样句 `"range": null`）、`rangeStatus: "undetermined"`，属 `PARAM_RANGE_GAPS`（缺口桶；`team/spec-param-basis.md` L93 原样句「**需要"漂移分维"的档位定义**时（它**不是区间量**，是**档位/位置**）」）。
3. 而 `/init/radar` 的 `items` **只从 `PARAM_RANGE_BANDS`（区间桶 26 项）出**，桶里**恰恰没有 #20** ⇒ 该组**没有可画的项**。
4. **改前的组归属**还错一格：`adapters/ui-api.ts` 的 `groupOf` 把范围写成 `22–24`（丢掉了参数表里同属「依恋机制」的 #21），末行 `return '动力学'` 作**兜底** ⇒ 参数表 #21（`appr_asem_weight`，L327–L328 原样句 `"index": 21` / `"group": "依恋机制"`）被**静默塞进**「动力学」——**表面看"动力学非空"，实际塞错人；区间面上它仍是 0 项**。

## 二、选了哪条（二选一）

**选 (b)：界面如实画 0 项并标注**（(a)「把兜底组并掉」**不选**，理由如下）。

- 「动力学」是**参数表自己声明的组**（L312），不是实现里的假组 ⇒ 从六组名单里删掉会**改动对外口径**（`GROUPS`／`/init/radar` 的 `groups` 长度），超出本单 C2 的范围。
- C2 的原文要求就是「**如实画 0 项**并标注（不许偷填）」；本单据此落地，**不给 #20／#21 补一行数**。
- **同时把兜底去掉**（(a) 的正当内核）：`groupOf` 落不进任何范围**当场抛**，`assertGroupRangesCover` 在出图前先核「区间桶 26 项逐项恰落 1 组」⇒ **不再有静默归组**。

## 三、改前 → 改后

| 面 | 改前 | 改后 |
|---|---|---|
| 组归属来源 | `groupOf` 里**按行硬写** `1–6/7–9/10–19/**22–24**/25–28` ＋ 末行 `return '动力学'` **兜底** | `radar-groups.ts` 的 `GROUP_INDEX_RANGES`（**成员面**，逐组引参数表行号）＋ `GROUP_RANGE_BOUNDS`（**区间面**）；**取消兜底**，落空即抛 |
| 「依恋机制」 | `22–24` ⇒ 参数表 #21 不落此组 | `22–24`（**区间面**正确）＋成员面 `[21,22,23,24]` ⇒ #21 归位 |
| 「调制」 | `25–28`（#29 落兜底） | 区间面 `25–28`，成员面含 #29（缺口项，归位） |
| 「动力学」组 | `items: []`，**无任何说明**（界面像"漏了"） | `items: []` ＋ **`zeroNote`**：写明参数表里恰有 `#20`、它是缺口项、触发条件原文、**区间面恰 0 项** |
| `figure`（SVG） | 该行右侧恒写「位置：未定」（**与 0 项矛盾**） | 该行写「**0 项（见「零项注」）**」；表头加「空组＝0 项」 |
| `description` | 未提空组 | 补一句「空组＝该组在本接口的区间面恰 0 项（`zeroNote` 写明归属）——**不是遗漏、不是 0 值**」 |
| 写入口 | 恰 5 条 | **仍恰 5 条**（未新增；断言 R1） |

改动文件与性质：

- **替换**：`app/src/adapters/ui-api.ts` 的 `groupOf`／`labelOf`／`radarFigure`／`GROUPS` 由本地定义**改为**从新件导入；`/init/radar` 的 handler 增加前置断言与 `zeroNote` 面。
- **新增**：`app/src/adapters/radar-groups.ts`（组层：成员面／区间面／归属／图）。**为 400 行红线而拆**：拆前 `ui-api.ts`＝477 行（越线，`check-code-health` ① 报 `adapters/ui-api.ts:477`），拆后＝359 行。
- **未改**：`app/src/core/compile/param-ranges.ts`（见 §六）。

## 四、断言与负控制（脚本 `_tmp/fix-radar/proof.mjs`，12 条全 PASS）

命令（工作区根）：

```
"C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe" _tmp/fix-radar/proof.mjs
```

断言（对 `/init/radar` 的**实际**输出求值，不是读源码自证）：

| # | 断言 | 读数 |
|---|---|---|
| A1 | 每个 item 的 index 在参数表里的 `group` ＝它被画进的那个组 | 六组共 26 项；**不符 0 项** |
| A1b | 六组名单都出现在参数表 | 感情基础值,称呼阈值,情绪静息值,依恋机制,调制,动力学 |
| A2 | 区间桶逐项**恰落 1 组**、无重复 | 落位 26／桶 26；唯一 26 |
| A3 | 空组的参数表成员**全是缺口项**且带 `zeroNote` | 空组＝动力学；成员 `[#20]` 全为缺口=true；zeroNote=true |
| A4 | 「动力学」`items.length === 0` ＋ `zeroNote` 为非空串 | `#20:aff_drift_band`；items=0 |
| A4b | `figure` 里该组行右侧＝`0 项（见「零项注」）` | 读到＝`0 项（见「零项注」）` |
| A5 | #20 **只在 GAPS 不在 BANDS**（定位读数） | GAPS#20=true；BANDS#20=false |
| R1 | 写入口仍恰 5 条 | `["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]` |

负控制（**必须真报错**；每条都在**同一条判据**上求值）：

| # | 变异 | 结果 |
|---|---|---|
| N1 | 数据侧把 **#21 塞进「动力学」** | 判据 A1 报错项＝`#21(表=依恋机制/组=动力学)`（有效） |
| N2 | 抹掉 `radar-groups.js` 里的 `zeroNote:` 字段名 | 探针先证原样存在=true；变文本仍含 `zeroNote:`=false（有效） |
| N3 | 按**改前口径**重建（范围 `22–24` ＋ 末行兜底、六组硬名单） | 「空组」判据报错＝动力学（有效） |
| N4 | 按**改前的 `groupOf` 函数体**判 #21 | 判 `#21＝「动力学」`（表＝依恋机制）⇒ 判据 A1 报错 1 项；改后源码含「不设兜底组」锚=true（有效） |

每组区间项数（读数，未改数值）：`感情基础值=6 称呼阈值=3 情绪静息值=10 依恋机制=3 调制=4 动力学=0`。

**未决／存疑（如实记）**：`动力学` 组**在本接口的区间面**上是空的，但**参数表把它列为组**（L312）——「空组是否该留在六组名单里」属**对外口径**，本单按 C2 原文「如实画 0 项＋标注」落地，**不替所有者改六组名单**。若所有者要删组或把 #20 改成区间量，那是另一件事（后者需要「漂移分维」的档位定义，属缺口项的触发条件）。

## 五、自验命令与读数

| 命令 | 退出码 | 末尾读数 |
|---|---|---|
| `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | 0 | 无输出（**零错误**） |
| `"$n" _tmp/fix-radar/proof.mjs` | 0 | `SUMMARY pass=12 fail=0` |
| `"$n" app/selfcheck/check-code-health.mjs` | 1 | ① 仍报越线（`ui-api-mobile.ts:426`／`core/protection/registry.ts:408`，**均非本单文件**）；`adapters/ui-api.ts` **不再在越线名单里**；②③④⑤⑥ 全 PASS（写入口 5） |
| `"$n" app/selfcheck/check-dist-sync.mjs` | 0 | `源 .ts=269;dist .js=269;.d.ts=269;.js.map=269`；`PASS —— 一一对应=true` |
| `"$n" app/selfcheck/check-ui-shell.mjs` | 0 | `判据：7/7 通过`（smoke 五步全 200，含 radar；写入口 5） |
| `"$n" app/selfcheck/check-debug-page.mjs` | 0 | 全 PASS（含 ④ 五条只读路由覆盖且全 200，含 `/init/radar`） |
| `"$n" app/selfcheck/check-citations.mjs` | 0 | 见 §七（本件引用逐条验真） |

⚠️ `check-ui-shell.mjs`／`check-debug-page.mjs` 会**顺带写**它们的留档（`app/data/ui-shell-session.json` 等）——那是检查脚本自身的行为，不是本单的改动。

## 六、为什么 `core/compile/param-ranges.ts` 一字未改

- 该件是**三桶数据的唯一真相源**（`PARAM_RANGE_BANDS` 26 ／ `PARAM_RANGE_GAPS` 3 ／ `PARAM_RANGE_ENUMS` 2），
  「动力学为空」不是它的错：**它没有把 #20 当区间**是对的（#20 的处置＝`team/spec-param-basis.md` L93 的那句「**需要"漂移分维"的档位定义**时」）。
- 缺的是**组归属**与**空组呈现**，两者都属适配层 ⇒ 改动落在 `adapters/`，**不动桶、不动判据强度**。
- 本单**没有**新增 `PARAM_RANGE_*` 导出，也没有改 `PARAM_RANGE_TOTAL` 口径（26／3／2 一字未动）。

## 七、引用验真

本件所有「文件＋行号＋引文」引用按 `app/selfcheck/check-citations.mjs` 的口径自检：

- `app/data/parameters.json` **L312**＝`"group": "动力学"`；
- `app/data/parameters.json` **L316**＝`"range": null`；
- `app/data/parameters.json` **L453**＝`"group": "调制"`（#29 归组）；
- `team/spec-param-basis.md` **L93**＝`| 20 | \`aff_drift_band\` | **待定** | **需要"漂移分维"的档位定义**时（它**不是区间量**，是**档位/位置**） |`；
- 源码侧不引行号（避免与并行改单的行号漂移打架），只引文件名与函数名。
