判据原文（逐字抄录被验方 `_tmp/partial-12/criteria-frozen.md` L9–L17，本核验**只**按此九条，不加试、不换词表、不改样本量）：J1 新件行数 ≤60；零 import 之外的写盘符号 0｜`wc -l app/src/core/world/weather-modulation.ts`；`grep -cE 'node:fs\|writeFileSync\|appendFileSync\|mkdirSync' …`；J2 表恰七行、次序＝资产表（晴/雨/雾/雪/风暴/阴/多云）、名字集合＝`WEATHER_NAMES` 集合｜`"$N" app/selfcheck/check-partial-12.mjs`（P1）；J3 每行三列（调制/落点/实现方式）逐字取自资产行；`多云` 行＝无调制/——/——；其余行落点 ∈ 资产四字面｜同上（P2）；J4 内容锚：资产七串各存在；主表内容锚可检索（不带行号）｜同上（P3）；J5 行为：`weatherModulationOf` 七名各命中；表外名抛；重复登记抛｜同上（P4／NC5／NC6）；J6 真表零违例且 `assert` 不抛；五类坏形状各自具名报错（数字幅度／未知落点／缺行／多余行／名字不在七名）｜同上（P5／NC1–NC4／NC7）；J7 反空跑：合法克隆零违例；空表报「恰七行」｜同上（NC8／NC9）；J8 写入口仍恰 5 条（`adapters/ui-api.ts` 未碰）｜同上（P6）；J9 构建 exit 0；dist 与源一一对应｜`"$N" '…/typescript/lib/tsc.js' -p app/tsconfig.build.json`；`"$N" app/selfcheck/check-dist-sync.mjs`。

## 一、指纹（读数时自算 sha256 前 16 位）
- 被核件：`impl-partial-12.md` 102 行/10873B/`bf6cb3822307bb73`（＝其自报）；`criteria-frozen.md` 20 行/`ce8c99858a89a4d3`；`weather-modulation.ts` **60 行**/`361226b8aa6475bc`；`index.ts` **369 行**/`34f295df98f3867a`；`check-partial-12.mjs` 116 行/`38718e6cb8007966`；`dist/core/world/weather-modulation.js` 73 行/`90ec5068c5d46480`。
- 参照件：资产 `世界系统.md` 948 行/`9a386f2f5b585f68`（表头在 L177）；主表 `design-code-pending-master.md` 136 行/`19d84a424029c5b3`；`ui-api.ts` 359 行/`a6e4c0cedd793729`（mtime 10-16 23:09，早于本单）。
- 我方仪器（另写，不 import 被验方脚本，只读）：`_tmp/verify-partial-12/verify.mjs`；实跑 **31/31 通过、exit 0**。

## 二、判据逐条（读数＋三态）
| 判据 | 我的读数 | 三态 |
|---|---|---|
| J1 | `wc -l`=60（≤60）；`grep -cE 'node:fs\|writeFileSync\|appendFileSync\|mkdirSync'`=0（exit 1＝无命中） | 通过 |
| J2 | 表 7 行、`WEATHER_MODULATION_COUNT`=7、次序 `晴/雨/雾/雪/风暴/阴/多云`＝资产行序（自解析，不写死行号）、名字集合＝`WEATHER_NAMES`（晴/多云/雨/雾/雪/风暴/阴） | 通过 |
| J3 | 七行三列与资产逐字相等（`JSON` 比对首差=null）；`多云`=`无调制/——/——`；落点集＝评价/衰减/评价 / 阈值/基线 + 表达/——；表头四列相等 | 通过（附注：资产单元格含 Markdown 粗体 `**`，模块存裸字，须先剥 `**` 再比；「逐字」严格读需写明此归一化） |
| J4 | 七个调制串在资产各恰 1 行（1,1,1,1,1,1,1）；主表 `七种天气调制表` 恰 1 行命中（L74） | 通过 |
| J5 | 七名各命中；表外名抛「不是七种天气」；查询遇重复抛「重复登记」 | 通过（编号不符，见 D2） |
| J6 | 真表 0 违例且 `assert` 不抛；我自建 8 例全部真抛并点中：数字幅度→「出现数字」、未知落点→「不在资产四值」、6 行→「实得 6」、8 行→「实得 8」、表外名→「不是七种天气」、重复→「重复登记」、无调制行给落点→「都须为 ——」、有调制行留 `——`→「留成 ——」 | 通过（「多余行」无专用 NC，见 D3） |
| J7 | 合法克隆 0 违例；空表抛且含「恰 7 行…实得 0」 | 通过（编号不符，见 D2） |
| J8 | 自读 `ui-api.ts:112` `WRITE_ACTIONS` 恰 5 条；新件写盘符号 0；`grep` 全 `app/src`：新符号无生产调用点（未接线） | 通过 |
| J9 | `tsc -p app/tsconfig.build.json` exit 0（3.6s，无输出）；我自建 src↔dist 名单对照：src 377／dist 377，`comm` 双向空差 | 通过 |

## 三、判据清单完整性（评价）
9/9 条都写了可执行命令，形式完整、无缺项；但 J2–J7 一律指向「同上（`check-partial-12` 的 P/NC 编号）」，不是独立命令（可执行，非独立）。**结论：形式完整，指涉失准**——见 D2/D3。

## 四、缺陷（记账用）
- D1 **「桶追加 14 行」不实**：实测 359→369＝**11 行**（`index.ts` L359 起：1 行注释＋9 行 `export {}`＋1 行 `export type`）。报告 L7／L31／L85 与交接单三处复述 14。append-only 本身为真：`head -358 | sha256` 前 16 位＝`eec730c3ce425044`，与 `impl-partial-7.md:92` 留痕一致。
- D2 **判据引用的 NC 编号与最终仪器不符**：frozen 引 NC5/NC6（J5）、NC1–NC4/NC7（J6）、NC8/NC9（J7）；最终仪器为 NC1 数字、NC2 落点、NC3 6 行、NC4 重复、NC5 表外名违例、NC6 实现方式空、NC7 无调制行给落点、NC8 有调制行留 `——`、NC9 查询表外名、NC10 查询重复、NC11 末行、NC0 合法克隆。报告 §二 静默改映射（J5→NC9/NC10、J6→NC1–NC8/NC11、J7→NC0），无变更记录。
- D3 frozen J6 的「多余行」无专用 NC 用例；8 行只与「缺行」共用「恰 7 行」文本（可凭「实得 8」分辨），报告未申报。

## 五、未核 / 无法判定
- 「改前 9 探针 0 命中」（`_tmp/partial-12/pre-measure.txt`）＝历史状态，**无法判定**（现态自然命中，不可回溯）。
- 「写域外一字未改」无 VCS 基线（工作区非 git 仓），**无法判定**；旁证：`ui-api.ts` mtime 早于本单、新符号无生产调用点。
- 其自跑读数：我复跑其命令得 `check-partial-12` 37/37 exit 0、负控制文本 11/11 互异、`check-all` `{"total":178,"passed":151,"failed":0,"skipped":27}`（skipList 确含 `check-partial-12.mjs`「含写操作」，与其 §六-3 申报一致）——仅核「读数可复现」，不作我方证据。

## 六、三态
**部分通过**：J1–J9 实体全部通过（我方独立仪器 31/31）；但证据件含 1 处读数不实（D1，14↔11）与 2 处判据-仪器编号失准（D2/D3）。
