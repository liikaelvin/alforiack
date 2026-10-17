# 入账报告 —— 未见 211 第三批＋刷新一页（`reg-miss3`）

**骨架先落（2026-10-16）；正文后填。** 本单只入账、只追加：登记指针与指纹，不搬正文、不改被入账件一字。
**时钟**：本会话 `date` 实测＝`Fri Oct 16 16:01:38 2026`。**三步**：读盘 → 写入 → 回读。

## 0 · 状态
- [x] 读盘：台账末号 `T-391`（标题落第 7201 行）／write-log 末号 `B-432`（落第 748 行）
- [x] 改前备份：`_tmp/reg-miss3/bak/{theory-ledger.md.pre-t392,write-log.md.pre-b433,owner-return-brief.md.pre}`
- [x] 追加台账 `T-392`（标题落第 7224 行）／追加 write-log `B-433`（落第 749 行）
- [x] 刷新返回一页 `app/reports/owner-return-brief.md`
- [x] 本单自跑总闸 `check-all.mjs`

## 1 · 被入账件（本单当场只读复算，未改一字；行数／字节／`sha256_16`）
| 件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/reports/impl-miss-emo2.md` | 73 | 10706 | `ed5f31278d2c4214` |
| `app/reports/impl-miss-world2.md` | 89 | 10578 | `f75428d329374492` |
| `app/reports/impl-miss-mem2.md` | 132 | 12846 | `136a152c23bf5db6` |
| `app/reports/impl-miss-cli.md` | 76 | 9042 | `40ea043893b365fc` |
| `app/reports/verify-miss-batch3.md` | 51 | 6973 | `4245745ec6c9fe26` |
| `app/selfcheck/check-miss-emo2.mjs` | 152 | 7679 | `b1ad7bc8f84518d5` |
| `app/selfcheck/check-miss-world2.mjs` | 145 | 9339 | `2aaa2858988235ae` |
| `app/selfcheck/check-miss-mem2.mjs` | 186 | 11098 | `7c43a6df09e7c526` |
| `app/selfcheck/check-miss-cli.mjs` | 139 | 7301 | `9670c91c94da2a6e` |

**四件实现**＝每件 ≤3 条、均取自「未见 211」、均不需新取值；**四份报告指纹与核验件 §1 所载逐条相符**。
**源码落点 17 件指纹本单当场复算**（详见台账 `T-392` §②）；其中 `cli/miss-cli.ts` `9183e14140c4a89d`／`cli/read-only-canvases.ts` `b7e8a608769bc28e` 与核验件 §1 相同。
**写入口（只读复算）**＝`app/src/adapters/ui-api.ts` **L100** `WRITE_ACTIONS` 实读 **5** ⇒ 仍恰 5 条。

## 2 · 核验结论（转登 `verify-miss-batch3.md`，本单不代判）
**总判＝部分通过**：写入口 5＝通过／断言真报错（负控制 9 条全真报错或变红）＝通过／不动数值＝通过／与历批不重复＝通过／**「文件＋行号＋原样句」＝不通过（部分）**。
**行号引用错位 4 条**（抽样 29 条：在位 21／错位 8）：`世界系统.md` 声明 `:243`→实句 `:241`、`:476`→`:477`、`:470`→`:465`；`team/spec-ui.md` 声明 `:31`→空行（该句实为 `:97`、且属 C3 行）。**关键词均在资产里 ⇒ 引用错位、非编造；本单只登记、不代改。**
**无法判定 1 项**＝`check-miss-world2` 首跑 `failed=1` 未能复现（核验方自跑 3 次 `exit 0`）。

## 3 · 本单落盘与自跑读数
- `team/theory-ledger.md`：改前 **1158488** B／**7222** 行 → 追加 `T-392`（标题落第 **7224** 行）；`cmp -n 1158488` 前缀逐字节 **`PREFIX-INTACT=YES`** ⇒ 旧行一字未改。
- `team/write-log.md`：改前 **895921** B／**748** 行／`13eee8ee4e209c21` → 改后 **902442** B／**749** 行／`1de6247a6e58d063`；`B-433` 落在末行第 **749** 行；前缀 `PREFIX-INTACT=YES`。
- `app/reports/owner-return-brief.md`：只替换档案官自有块（页首「本页刷新」行／§一新增第 22 行／§三总闸读数）；改前 **6217** B／**50** 行 → 改后 **6688** B／**51** 行；备份 `_tmp/reg-miss3/bak/owner-return-brief.md.pre`。
- **总闸（本单自跑，非转抄）**：`$n app/selfcheck/check-all.mjs` ⇒ `{"total":77,"passed":61,"failed":0,"skipped":16,"exit":0,"failures":[]}`、`exit 0`（改前基线 `73／57／0／16`）。本单未改任何检查件；`team/INDEX.md` 不在本单写域 ⇒ 未挂行、未动。

## 4 · 边界与残留（照登）
**边界**＝只入账、只追加：未改被入账五件一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未改工作区根任何资产正文一字；**未命中凭据类行段**。
**唯一非纯追加动作照实**＝`T-392` 写入后，本单对**本条自身已追加行的行号字面**做一处订正（`7225`→`7224`，`sed -i` 1 处；旧行内容＝本条自产、非上游资产），订正后 `cmp -n` 前缀仍 `PREFIX-INTACT=YES`。
**残留**＝① 4 条行号错位待一次认账、修复归各自派单；② `check-miss-world2` 首跑 `failed=1` 无法判定；③ 核验方仪器 `instr-D` `exit 1`（行号引用文本误报）⇒ 该件「数值」判定需连人工判定读；④ 四件接线层仍缺、自陈不下「无损失／等价」结论；⑤ 四件与核验件回溯合规性未扫（`未载`）；⑥ 待所有者条目仍全部未拍（解释权在所有者）；⑦ 账本一改行号即漂，引用前复算指纹与行号。
**权限声明**＝本单只有检索权与建议权，解释权在所有者；未裁实现好坏、未取任何数值。
