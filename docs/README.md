# docs/ —— 设计文档区（R105 仓库整理建立）

本目录是**文档**的家，不含软件（`app/`、`team/ui/`、`product/` 一律不动）。

## 现在有什么

- `origin/` —— **母文档 12 份**（2026 R105 从仓库根移来，内容一字未改）：

  | 当前路径 | 原路径 |
  |---|---|
  | `docs/origin/三部分架构.md` | `三部分架构.md` |
  | `docs/origin/初始化清单.md` | `初始化清单.md` |
  | `docs/origin/参数清单.md` | `参数清单.md` |
  | `docs/origin/感情更新机制.md` | `感情更新机制.md` |
  | `docs/origin/人格分类.md` | `人格分类.md` |
  | `docs/origin/人格分类学调研.md` | `人格分类学调研.md` |
  | `docs/origin/人格原型库.md` | `人格原型库.md` |
  | `docs/origin/世界系统.md` | `世界系统.md` |
  | `docs/origin/世界标签库.md` | `世界标签库.md` |
  | `docs/origin/世界预设库.md` | `世界预设库.md` |
  | `docs/origin/修订档案.md` | `修订档案.md` |
  | `docs/origin/memory_brain_notes.md` | `memory_brain_notes.md` |

## 为什么 team/*.md 没有搬进来

`team/` 下的设计文档（`DESIGN-xinyun.md`／`LEDGER-xinyun.md`／`DECISIONS-xinyun.md`／`spec-*.md` 共 163 份）
**被代码按 `team/xxx.md` 路径引用**：`app/src`、`app/scripts`、`app/data` 里有 85 份命中，
单件最高 `team/spec-param-basis.md` 253 处（含 `app/scripts/r30-l0-check.mjs:66` 这类**运行时真读**）。
搬走就必须同步改上百处源码引用 ⇒ 违背本轮「文档归位、不碰软件」。
故 `team/*.md` **留在原位**，逐条读数见 `_tmp/r105/refs.md`。

## 引用约定（移动后）

- 代码/脚本里**按路径读写**的只有一处：`app/scripts/l7-refusal.mjs:35` 读 `docs/origin/世界系统.md`（已改）。
- 其余对母文档的提及是**名称引用**（注释里写「见 `三部分架构.md`」），不含目录，不必改；
  找文件请到本目录 `origin/` 下。
- 历史报告（`archive/reports/`）里写的 `app/reports/xxx.md` **一律不改**：它们描述当时的路径。

## legal/ —— 源码公开发布前的对外文本（2026-12-08 建立）

`docs/legal/` 收两份要随源码一起发布的文本，以及把正文接进「开始之前」那一屏的片段：

| 文件 | 说明 |
|---|---|
| `legal/用户须知.md` | 使用条款、AI 生成内容责任、免责与许可口径 |
| `legal/隐私声明.md` | 本机数据落盘位置、联网情形、凭据与删除方式 |
| `legal/ui-legal.js` | 屏幕版正文（HTML 片段），粘进 `team/ui/app.js` 即可 |
| `legal/README.md` | 待填占位符清单、事实核对表（声明 ↔ 代码）、接入三步 |

事实核对表是维护要点：新增联网端点、新增落盘文件、改变默认值或删除方式时，**声明要同步改**，否则文本就与代码不符。
