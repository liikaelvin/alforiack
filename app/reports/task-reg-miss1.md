# reg-miss1：未见 211 第一批＋刷新一页（入账报告）

状态：**完成**（2026-10-16）。本单＝档案官账务单：**只入账、只追加**；不做实现、不取数值、不改被入账件一字。

## 〇、回答（三行）

1. **报告路径＋指纹**＝`app/reports/task-reg-miss1.md`（本件）；自指纹**写后复算存 `_tmp/reg-miss1/report-fp.txt`**（不嵌正文，避免自指失效）。
2. **台账／write-log 末号**＝`team/theory-ledger.md` 末号 **`T-390`**（标题落 **L7178**，件 **7199** 行）／`team/write-log.md` 末号 **`B-431`**（落 **L747**）。
3. **一页是否刷新**＝**已刷新**：`app/reports/owner-return-brief.md`（§一 **19→20 件**、§三总闸读数、页首「本页刷新」行）。

## 一、被入账物（五件；全系他单产出，只登记指针与指纹）

| 件 | 行／字节 | `sha256_16` | 备注 |
|---|---|---|---|
| `app/reports/impl-miss-emo-aff.md` | 91／9161 | `27e66ac4465fb1a8` | 全文 sha256 与件自陈**逐字符相同** |
| `app/reports/impl-miss-world.md` | 127／11524 | `44d7065647541f43` | 与其自报 16 位相同 |
| `app/reports/impl-miss-mem.md` | 150／14683 | `7408125efb2e0d9b` | 其表格五项 `sha256_16` 本单复核全对 |
| `app/reports/impl-miss-safety.md` | 65／9464 | `8a7202e8240fadad` | — |
| `app/reports/verify-miss-batch1.md`（核验） | 121／12320 | `7a7773d428b40874` | 自指纹 `SEAL:53241673…4bf`（占位法，复核 `ok:true`） |

机检件四件（本单当场复算）＝`check-miss-emo-aff.mjs`（222／10501／`c70cba1bba0e5408`）／`check-miss-world.mjs`（128／7920／`1eda08a20542c66c`）／`check-miss-mem.mjs`（210／12677／`145d55519a036b1e`）／`check-miss-safety.mjs`（113／9569／`55b662b02cfada1c`）。

## 二、核验结论（转登 `verify-miss-batch1.md`，不采用被验方自检）

- **通过**：六条「文件＋行号＋原样句」回查全一致；未动数值 0 例；放宽 0 例；**写入口仍恰 5 条**（`ui-api.ts` L100 实读 5）；负控制 10 条直调＋5 条沙盒改坏**逐条真抛**。
- **不一致（只登记、不代为处置）**：出处行号漂移 **7 处**（`世界系统.md` 引 L500／实读 L501；`记忆系统.md` 引 L405／实读 L406；`理论总纲.md` 引 L506／实读 L507 等）／安全件 **SEAL 口径措辞差一行**（哈希自洽）／`check-invariants-world.mjs` **对 7 类违反无分辨力**（不在本批交付面内）／四件**不下「无损失／等价」结论**、接线层仍缺。

## 三、本单动作（只追加）

- `team/theory-ledger.md`：末尾追加 `T-390`；改前 1143488 B／7177 行 → 改后 1150950 B／7199 行；**`PREFIX_INTACT=true`**（备份 `_tmp/reg-miss1/bak/theory-ledger.md.pre-t390`）。
- `team/write-log.md`：末尾追加 `B-431`；改前 884787 B／746 行 → 改后 890190 B／747 行；**`PREFIX_INTACT=true`**（备份 `_tmp/reg-miss1/bak/write-log.pre-b431`）。
- `app/reports/owner-return-brief.md`：只替换档案官自有块；改前 5208 B／48 行（备份 `_tmp/reg-miss1/bak/owner-return-brief.md.pre`）。
- 新增 `_tmp/reg-miss1/**`（`bak/**`＋`entry-t390.md`／`row-b431.md`／`append.mjs`）。

## 四、证据（本单自跑）

- `"$n" app/selfcheck/check-all.mjs` ⇒ `{"total":69,"passed":54,"failed":0,"skipped":15,"exit":0,"failures":[]}`，`exit 0`（四件新检件不在 `skipList`）。
- `test -s app/reports/task-reg-miss1.md` ⇒ `ARTIFACT_OK`、`exit 0`。
- `"$n" _tmp/reg-miss1/append.mjs` ⇒ `exit 0`，两处 `PREFIX_INTACT=true`、`t390HeadingLines=[7178]`、`b431Lines=[747]`。

## 五、边界与残留

- **边界**：未改被入账五件一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未改工作区根资产正文一字；`team/INDEX.md` 不在本单写域（未挂行、未动）；**未命中凭据类行段**。
- **残留**：① 行号漂移 7 处＋SEAL 口径措辞差一行**待一次认账**；② `check-invariants-world.mjs` 无分辨力，修复归各自派单；③ 四件接线层（消费者／调用点）仍缺；④ 四件与核验件**回溯合规性未扫（`未载`）**；⑤ 账本一改行号即漂，引用前复算指纹与行号。
- **权限**：本单只有检索权与建议权；解释权在所有者——四件是否算「已实现」由所有者确认。
