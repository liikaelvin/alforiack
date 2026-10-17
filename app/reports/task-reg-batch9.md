# task-reg-batch9 —— 入账：C 类第九批＋UI 线

- 单号：`reg-batch9`；执行：archivist（团队唯一旧资产入口与台账维护者）；run `run-mvammomv-ek73`；写域：`team/theory-ledger.md`、`team/write-log.md`、`app/reports/owner-return-brief.md`、本件、`_tmp/reg-batch9/**`。
- **本单性质**＝**只入账、只追加**。被入账两件系他单产出：本单只登记指针与指纹、不搬正文、不改其文件一字。
- **骨架次序**＝本件**先以骨架落盘**（标题＋「先落盘、后填」标注），随后填入以下各节。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
- **「一字未改」的机械证据**＝只读复算指纹（`sha256sum`／`wc -l`／`stat -c%s`）＋只运行自检；未对被登记件开任何写入。

## 一、被入账两件的指针与指纹（本单当场只读复算）

| 件 | 行 | 字节 | `sha256_16` | 与派单自陈 |
|---|---|---|---|---|
| `app/reports/impl-c-batch9.md`（C 类第九批） | 166 | 16239 | `5d8c733737626c2e` | 指纹一致；**字节自陈 16112 ≠ 当场 16239**（该件自指） |
| `app/selfcheck/check-c-batch9.mjs`（第九批新检件） | 174 | 7928 | `c398f78d049fac52` | 一致 |
| `app/reports/impl-ui-line.md`（UI 线） | 108 | 11408 | `dc0c9b35e740fbc7` | **自陈 11258 B／`8b321196…1930e59` ≠ 当场**（该件 L93 自陈为「改动前一刻读数」） |
| `app/src/cli/ui-shell.ts`（UI 线源） | 438 | 31915 | `9f3209cac67a4dd0` | 一致（前 8 位） |
| `app/selfcheck/check-ui-line.mjs`（UI 线新检件） | 187 | 12632 | `01174622411e9e92` | 一致（前 8 位） |

**第九批三新件（本单当场复算、与该件自陈指纹表逐条一致）**：`app/src/core/plugin/shell-template.ts`（新）82／3852／`d364e3e56d8677c8`；`app/src/core/init/sentinel-block.ts`（新）76／3372／`4ca365d5a1d920ba`；`app/src/core/observable-dependency.ts`（新）79／4185／`29d7fb9c3093ddbd`。

**要目照登（非本单自跑）**：
- **第九批三态**＝三条**全是「补」**（原落点 `/`、无一处「替换」，既有正文一字未改）＝`功能模块.md` §8.4 **L279–L288** 空壳十行字段表＋**L257** 判据二／`初始化清单.md` **L284–L295** 定界符哨兵「**取最后一对**」／`变量关系表.md` 观测量八个＋依赖输出文本；**不动数值**、新增数值 0。
- **UI 线三态**＝三条全为**只读呈现**、**未新增路由／`WRITE_ACTIONS` 一字未动**＝① **U-02** 界面四类（C3）页上清单，类别名照抄 `team/spec-ui.md` §2.2，锚 `data-dsh-category`（`ui-shell.ts` L273–L282／L318–L322／L393–L397）；② **U-07**「装了什么看得见」逐项呈现 `GET /plugins` 实读（读不到如实写「(读不到)」；L284–L286／L328–L336／L390）；③ **U-06** 退出／退潮＝UI 动作的**读面陈述**（**不放按钮**，免新增写入口；L323–L327）。负控制 3 条（删四类渲染行／删条目锚／塞 `POST /exit`）**均真报错**；单跑 `14/14 通过` `exit 0`、`tsc` `exit 0`（**未由本单复跑**）。
- **盘点件**＝`app/reports/gap-ui-surface.md` 68／8818／`b0b8463f278d4e2f`（**只登记指针，三态判读归属所有者／Lead**）。
- **写入口（本单只读复算，未改任何源码）**＝`app/src/adapters/ui-api.ts` **L100** `WRITE_ACTIONS` 逐项计数＝**5**（`POST /init/archive`／`/compile`／`/confirm`／`/restart`／`POST /turn`）⇒ **仍恰 5 条**。

## 二、账改动（本单自身动作，只追加）

- `team/theory-ledger.md`：末尾追加整条 **`T-389`**（标题落第 **7161** 行；台账 **7177** 行）。改前 **1137142** B／**7160** 行 → 改后 **7177** 行。**纯追加**；旧行未改证据＝`head -c 1137142` 与改前备份逐字节相同，**`PREFIX-INTACT ledger=YES`**（`_tmp/reg-batch9/append.sh` 实测）。备份 `_tmp/reg-batch9/bak/theory-ledger.md.pre-reg9`。**编号＝读末号 `T-388`（标题落第 7145 行）＋ 1**。
- `team/write-log.md`：末尾追加 **`B-430`**（落第 **746** 行）。改前 **879091** B／**745** 行 → 改后 **746** 行。**`PREFIX-INTACT writelog=YES`**；`NEW-ROW-ONCE=YES`（旧文件 `B-430` 命中 0）。备份 `_tmp/reg-batch9/bak/write-log.md.pre-reg9`。**编号＝读末号 `B-429`（落第 745 行）＋ 1**；行内自陈台账行数已按回读校正为 **7177**。

## 三、`app/reports/owner-return-brief.md` 一页刷新（只动档案官自有块）

- **只替换自有块**：页首「本页刷新」行 ＋ §一「已干完」（**16 件 → 19 件**，新增第 17／18／19 行＝C 类第八批／C 类第九批／UI 线三条）＋ §三总闸读数；**§二「要你拍」与「另 13 条」段一字未动**（`diff` 仅命中上述 6 处）。
- 改前 **4534** B／**45** 行 → 改后 **48** 行；备份 `_tmp/reg-batch9/bak/owner-brief.pre`；待所有者口径照实＝`team/pending-owners.md` 表内 **28** 行 `^| PO-`＝**21 条待拍 ＋ 7 条已闭 `PO-C1～C7`**。

## 四、证据合约与总闸（本单自跑，改动后）

| 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|
| `test -s app/reports/task-reg-batch9.md && echo ARTIFACT_OK` | 0 | `ARTIFACT_OK` |
| `$n app/selfcheck/check-all.mjs` | 0 | `{"total":65,"passed":50,"failed":0,"skipped":15,"exit":0,"failures":[]}` |

**基线口径（照实记）**＝派单所载 `63 项／49 过／0 失败／14 跳过`；当下 `65／50／0／15`（`+2` 项＝第九批＋UI 线两条新检件；`+1` 过＝`check-c-batch9.mjs`；`+1` 跳过＝`check-ui-line.mjs` 含 `child_process`／`spawn`）。**本单未改任何检查件**。

## 五、边界与残留

- **边界**＝只入账、只追加：未改被入账两件一字（只读复算指纹）；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未碰他单写域；**未命中凭据类行段**；**未新增写入口**。
- **残留（照登，不代为处置）**＝① **21 条待所有者仍全部未拍**（解释权在所有者）；② `c-batch9` 三件**均超「≤60 行」**（82／76／79）＋检件 174 行，且该单自陈 **`app/dist/**` 被重建（写域偏离）未获授权**，待所有者／Lead 裁；③ 该单自陈 `check-code-health` ① 报 `越线=["cli/ui-shell.ts:439"]`＝**归属并行 UI 线**，本单未改该件（该件含写操作、被总闸跳过，**本单未自跑**）；④ 第九批三新件与 UI 线三条**是否接消费方**、`gap-ui-surface.md` 三态判读，归属所有者／Lead；⑤ **账本一改行号即漂**，引用前复算指纹与行号。
- **本单只做上述几件事**：不加试、不换词表、不改样本量；**条款解释权在所有者**。
