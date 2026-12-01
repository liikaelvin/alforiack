# REVIEW-R105-tidy — 仓库整理（文档归位，不碰软件）

**一句话：母文档进 `docs/origin/`、任务单进 `archive/plans/`、垃圾进 `archive/{tmp,reports}/`；代码只改一条路径；门禁绿、成品零变化、页面原地。**

## 一、布局

| 目标 | 内容 | 数量 | 状态 |
|---|---|---|---|
| `docs/origin/` | 母文档（三部分架构／初始化清单／参数清单／感情更新机制／人格三份／世界三份／修订档案／memory_brain_notes） | 12 | 已到位 |
| `archive/plans/` | 全部 `PLAN-run-*.md` | 135 | 已到位 |
| `archive/tmp/` | 原 `_tmp/` 整目录（保留内部结构） | 766,870 文件 | 已到位 |
| `archive/reports/` | 原 `app/reports/` 历史报告（摊平到根，原名不变） | 1,873 | 已到位 |
| `docs/` 设计文档（`DESIGN/LEDGER/DECISIONS-xinyun`、`spec-*`、`value-*`） | **未移动**（原因见下） | 163 | 留 `team/` |
| 不动 | `product/`、`team/ui/*.html`(10)、`app/src`、`app/data`、`app/scripts`、`AGENTS.md` | — | 未动 |

**为什么 `team/*.md` 不挪**：被 `app/src`／`app/scripts`／`app/data` 以 `team/xxx.md` 引用 **85 份**（单件最高
`team/spec-param-basis.md` **253 处**）；`r30-l0-check.mjs:66` 读 `team/spec-prompt-l0.md`、`gen-param-table.mjs:24`
写 `team/param-table.md` 是**运行时真读写**。搬走要同步改上百处源码 ⇒ 违「不碰软件」，按纪律③留原位。

## 二、移动全表摘要（全表 `_tmp/r105/map.md`）

- 母文档 12：`<名>.md` → `docs/origin/<名>.md`（11 份 `git mv`，`memory_brain_notes.md` 原未跟踪→`mv`）；任务单 135：`PLAN-run-<id>.md` → `archive/plans/PLAN-run-<id>.md`（4 份 `git mv`，131 份 `mv`）。
- `_tmp/` → `archive/tmp/`（`mv`）；`app/reports/` → `archive/reports/`（`git mv` 后摊平，避免 `reports/reports` 套层）；`ORIGIN-xinyun.md` **仓内不存在**，无从移动。

## 三、改引用（逐处）

1. `app/scripts/l7-refusal.mjs:35`：`join(ROOT,'世界系统.md')` → `join(ROOT,'docs/origin/世界系统.md')`；同件第 5、33 行注释同步。
   真跑复核：`node app/scripts/l7-refusal.mjs` ⇒ ①②③ 全 true，控制项 4/4 成立（读到 L841「就这一句」）。
2. 另 2 处运行时调用点指向 `team/*.md`（未移动）⇒ 无需改。
3. 历史报告／台账旧路径不改；`team/write-log.md:914`（B-559 行）作为历史台账保留，此处登记「路径已变」。
4. `.gitignore` 加 `archive/tmp/`（原 `_tmp/` 即忽略项；否则 76 万文件进 index）。

## 四、四份读数

- 引用：`_tmp/r105/refs.md`（移动前 312 路径逐条 + 移动后全仓 39,306 文本文件复检）⇒ **运行时解析 0 处残留**；
  剩余命中全是名称引用/历史件：母文档 21,586 行、PLAN 585 行、`_tmp/` 152、`app/reports/` 158（含台账 `team/write-log.md:914`）。
- 门禁：移动前 `GATE PASS`、移动后 `GATE PASS`，S1–S6 全 exit 0（`_tmp/r105/gate-before.log`、`gate.log`）。
- product 对账：2660 文件／21,294,492 B／清单指纹 `1dfee3b7…20ab4d2d` —— 移动前后三次读数**逐项相同**。
- 根目录：`_tmp/r105/after.md`：非目录项 71 个、根 .md **29 份**（原 176）；`team/ui/*.html` 10 份原位。

## 五、风险与遗留

- **名称引用变「过期指路」**：注释里仍写裸文档名（如「见 `三部分架构.md`」）——名字仍对，位置看 `docs/origin/`；已给 `docs/README.md` 对照表。逐条改名＝改软件，本轮不做。
- `_tmp/` 由门禁**重建**（`_tmp/g4/**`）、`app/reports/` 保留为活目录（收到 README 说明）——「目录仍在」属预期。
- 根上仍留 29 份 .md 与散件（`EqualizerAPO-*.exe`、`**v1`、`参数清单.md.bak` 等）：不在本轮移动清单内，未动；与本单无关的既有脏状态（`app/data/**` 的 M/D、`app/selfcheck/check-init-world.mjs` 在 HEAD 跟踪但工作区缺失）**未处理**，属写域外。
