# A1 独立核验报告（补写版 · 复用上轮证据）

判据原文（动手前冻结，逐字引自本单任务简报「您的任务」段）：
「① 搬迁保真（主件前 281 行差异＝0 ＋ derived 搬迁块与备份 L282–585 逐字节相同）② `check-code-health` exit 0 与 `越线=[]` ③ 导出面运行期等价（9 个值导出全命中；类型不在运行期属正常，需旧 dist 备份作旁证）④ 判据文件未被改动 ⑤ 六项回归（`check-all`／`check-dist-sync`／`check-param-ranges`／`check-init-world`／`check-ui-shell`／`tsc --noEmit`）⑥ 负控制真报错 ⑦ A6 点名条数自己复算 ⑧ `49`／`60`／`45` 三集合口径句未互换。」

三态取值只有：通过／部分通过／不通过／无法判定。本报告只读证据，未加试、未换词表、未改样本量。

## A · 结论表

| 条 | 判据一句话 | 三态 | 关键读数（一行） | 证据文件（`_tmp/task-verify-a1/`） |
|---|---|---|---|---|
| ① | 搬迁保真：主件前 281 行差异＝0 ＋ derived 搬迁块与备份 L282–585 逐字节相同 | 通过 | 差异行数=0；前 281 行 sha16 双 c4027fe1fc8ce256 相同；.bak L282–585=304 行，新件内逐字节包含=true（偏移 735／行 20），顺序子序列缺失=0 | `vf-a1.out`、`vf-a1.js`、`snap-before.txt` |
| ② | `check-code-health` exit 0 且 `越线=[]` | 通过 | 六条全 PASS；文件=134；函数=305；越线=[]；债额=3；新超线=[]；陈旧例外=[] | `out-health-final.txt`（＝`r-health.txt`，逐字节同）、`snap-before.txt` |
| ③ | 导出面运行期等价（9 个值导出全命中＋旧 dist 备份作旁证） | 部分通过 | 9 值导出命中 9/9（缺失=[]）；旧 dist 备份值导出名去重=6 且与 9 命中一致；类型 interface/type 6 个在 dist `^export` 行出现=[] | `vf-surface.out`、`vf-surface.js` |
| ④ | 判据文件未被改动 | 通过 | 本单窗口复算 sha256 与 `snap-before.txt` 逐字同：`check-param-ranges.mjs`=379a452d23aa5f4f；`check-code-health.mjs`=68374ac4d6f33350 | `snap-before.txt`、`a1-verify-surface-note.txt` |
| ⑤ | 六项回归全过 | 通过 | `check-all` failed=0/exit=0（38 项，passed=28，skipped=10）；`check-dist-sync` PASS 一一对应=true（134/134/134/134）；`check-param-ranges` 9/9；`check-init-world` 12/12；`check-ui-shell` 7/7；`tsc --noEmit` 本单实跑 exit=0 | `out-check-all.txt`、`out-check-dist-sync.txt`、`out-check-param-ranges.txt`、`out-check-init-world.txt`、`out-check-ui-shell.txt`、`_tmp/task-verify-a1-report/tsc-v.out` |
| ⑥ | 负控制真报错（且配正样本） | 部分通过 | 负控 500 行样本 exit=1／`越线=["…/bad/sample.ts:501"]` ⇒ 变红有效；正控 399 行 exit=1 但 ①`越线=[]` 已真跑并变绿 | `vf-nc.out`、`out-nc-bad.txt`、`out-nc-good.txt` |
| ⑦ | A6 点名条数自己复算 | 部分通过 | 独立复算 §2.2（L78–129）点名=38 个 `#NN`（口径 A/B/C 均 38；区间内所有 `#NN` 唯一点名=59）；件内标题自称 39、正文自称 38、`grep -c` 38 | `vf-a6.out`、`vf-a6.js` |
| ⑧ | `49`／`60`／`45` 三集合口径句未互换 | 通过 | L12 条目总数 49（列 30，余 19）；L19 `参数清单` ⚠️ 标记=60（标记总数，非可定位缺口）；L20 历史早期计数=45（已作废）——三句各归其位 | `vf-a6.out`、`vf-a6.js` |

## B · 无法判定项与非「通过」明细

1. **③ 部分通过** —— 9 个**值**导出在运行期全命中（9/9），此部分通过。核不到的部分：6 个类型名（`ParamRangeBasisKind` 等）无法在运行期校验，这是语言事实而非缺陷；「旧 dist 备份作旁证」只覆盖了 6 个值导出名（备份构建早于 A1，未含 derived 三件），对派生件的等价性只能由形状读数支撑（主件与 derived 的 `PARAM_RANGE_DERIVED` 同引用=true）。缺什么：一份与 A1 后源码同源的旧 dist 全量导出清单。为什么补不上：该备份天然不存在（A1 前不存在 derived 件），重造即等于篡改证据。
2. **⑥ 部分通过** —— 负控制确实真报错（500 行样本使 ① 变红，`越线` 非空、exit=1），此部分通过。核不到的部分：**正样本只证明了 ① 能变绿**，②⑤ 在正样本里因「函数=0／core 文件=0」被结构性跳过（两者都报 FAIL，属仪器口径而非被测样本缺陷），故其余五条「能通过」的正面证据只有全量主跑 `out-health-final.txt`。缺什么：一个 core 目录非空、含超 80 行函数的干净正样本。为什么补不上：造它需要向 `app/src/**` 或 core 目录写文件，超出本单写域（边界见 D）。
3. **⑦ 部分通过** —— 「自己复算」已完成（38／59／39／38 四个读数均有行号与 ID 列表），此部分通过。核不到的部分：复算结果（38）与 A6 件内标题自称（39）**不一致**，差 1 条。缺什么：A6 作者对 39 vs 38 的解释或修正记录。为什么补不上：`team/**` 不在本单写域，也无第三方裁定记录可引用；本报告只报「读数＝38、自称＝39，差额 1」，不替作者判定谁对。

## C · 窗口与指纹

- 取数时点：2026-10-14T14:18:53Z（UTC）＝本地 2026-10-14 22:18:53（+0800）；本单窗口＝该时点前对证据文件与 5 件被检件的全部读盘。
- 被检件在本单窗口内**未被改动**（窗口内复算 sha256，与 `snap-before.txt` 逐字相同；mtime 全为本地 21:53–21:54，早于本单窗口开始）：

| 被检件 | sha256 前 16 | 字节 | 窗口内是否变化 |
|---|---|---|---|
| `app/src/core/compile/param-ranges.ts` | de68ba2daaaf1641 | 18707 | 否（＝snap-before） |
| `app/src/core/compile/param-ranges-derived.ts` | f7c1885dd7420fdd | 19807 | 否（＝snap-before） |
| `app/dist/core/compile/param-ranges.js` | 190477445e3555b0 | 17646 | 否（＝snap-before） |
| `app/dist/core/compile/param-ranges-derived.js` | ee99ea45c5c35922 | 19344 | 否（＝snap-before） |
| `team/pending-numbers.md` | cb6567e5d62e13ea | 17352 | 否（＝snap-before） |

- 本单读过的证据文件（sha256 前 16 / 字节）：`vf-a1.out`=1694f7ddaae622dc/906；`vf-surface.out`=04a1c6194afe5b0d/2098；`vf-a6.out`=effac95f0ab7a5d7/2152；`vf-nc.out`=2c664605488e66d7/416；`snap-before.txt`=87900d9c9b82a3d0/1041；`a1-verify-surface-note.txt`=f6fc44b640d7d312/411；`out-health-final.txt`=4fdf3e7ac92cbad3/1181；`out-check-all.txt`=f65f48b5702219de/895；`out-check-dist-sync.txt`=7c2f490f1a8a838e/101；`out-check-init-world.txt`=7fe9f8d754551a8e/6744；`out-check-param-ranges.txt`=c96408e09c7845db/1698；`out-check-ui-shell.txt`=812af09ef57b575a/1983；`out-nc-bad.txt`=1c51170be4a323b3/1286；`out-nc-good.txt`=f656d90abeb9f240/1244；`r-tsc.txt`=e3b0c44298fc1c14/**0 字节**（空文件，故 ⑤ 的 tsc 项以本单实跑替代）。
- 复跑一致性：上轮重跑的 `r-checkall.txt`／`r-distsync.txt`／`r-health.txt`／`r-initworld.txt`／`r-paramranges.txt`／`r-uishell.txt` 与同源 `out-*` 六份 sha256 前 16 **逐一相同**（f65f48b5702219de／7c2f490f1a8a838e／4fdf3e7ac92cbad3／7fe9f8d754551a8e／c96408e09c7845db／812af09ef57b575a），两次独立运行读数一致。
- 窗口观察（规约第 25 条）：本单窗口内**未观察到第三方写入**这 5 件被检件或 2 份判据文件（指纹全部与 `snap-before.txt` 相同，且 mtime 均早于本单窗口开始）⇒ 无需据此改判。
- 本单唯一新增动作：`$n app/node_modules/typescript/lib/tsc.js --noEmit -p app/tsconfig.json`，exit=0，输出 0 字节（`_tmp/task-verify-a1-report/tsc-v.out`，sha256 前 16＝e3b0c44298fc1c14）；该命令只读不写被测件。

## D · 边界声明

本单只做两件事：读 `_tmp/task-verify-a1/**` 既有证据 ＋ 写本报告（外加 1 项 tsc 只读复跑，输出落在 `_tmp/task-verify-a1-report/`）。未修改 `app/src/**`、未修改 `team/**`、未修改 `app/dist/**`、未修改任何 `check-*.mjs` 判据；未删除任何文件；未重跑整套仪器。因而不动的证据仍然有效。

## E · 给 Lead 的一句话

8 条中 6 条通过、2 条部分通过（③ 导出面、⑥ 负控制）、0 条不通过、0 条无法判定：③ 的缺口只是「类型无运行期形态＋旧 dist 备份不含 derived 件」这类旁证强度问题，⑥ 的缺口只是正样本对 ②⑤ 结构性跳过，两者都不指向 A1 产物本身有错；但 ⑦ 附带暴露一处**口径差额**——A6 §2.2 标题自称 39 条、独立复算口径 A/B/C 一致得 38 条（差 1），请 Lead 找 A6 作者确认是标题笔误还是漏点一条（这不改变 A1 搬迁保真的结论）。
