# task-reg-miss6 —— 入账：未见 211 第六批＋引用订正＋dist 教训

**单号** `reg-miss6`｜run `run-mvapjinv-kjca`｜2026-10-16（`date` 实测 `Fri Oct 16 16:41:54 2026`）｜**只入账、只追加、不改码**（团队唯一旧资产入口与台账维护者）。

**三步**：**读盘**（台账末号＝`T-394`（标题落第 7277 行；属他单 `reg-miss5`）／`write-log` 末号＝`B-435`（落第 751 行）／`INDEX` §2 读数 `561/561`；四件均先落改前备份 `_tmp/reg-miss6/bak/**`）→ **写入** → **回读**。

## 一、入账对象（五件，均他单产出；只登指针与指纹、不搬正文、不改其一字）

| 件 | 行 | 字节 | `sha256_16` |
|---|---|---|---|
| `app/reports/impl-miss-world3.md` | 108 | 12135 | `f3f9c02221db0f39` |
| `app/reports/impl-miss-mem3.md` | 120 | 11488 | `c363b285a3a85e79` |
| `app/reports/impl-miss-safety3.md` | 80 | 13982 | `ca6ceff168a37b65` |
| `app/reports/rebuild-gate2.md`（统一重建 dist） | 81 | 3426 | `575d22565b8b123a` |
| `app/reports/verify-miss-batch6.md`（核验） | 65 | 9535 | `37484ed6d02e196a` |

核验件指纹**本单当场复算，与派单自陈逐字相符**。源码落点 13 件／机检件 3 件的行数·字节·指纹一并登入 `T-395`（本单当场只读复算）。
## 二、核验转登（总判**部分通过**；不采信被验方自检）

- **通过**＝① 抽 20 条回查 `hit=19`／`miss=1`（`--nc` 3/3 真 MISS、`exit 1`）② 未动数值 ③ **写入口仍恰 5 条**（`ui-api.ts:100` 与冻结五条逐字相同、`method:'POST'`＝5）④ 断言真报错（16 探针 pristine `fail=0`；变异致死 **3/3 真变红**）⑤ 自跑 `check-all` `exit 0` ⑥ 交付物在且非空。
- **未通过／未核到（只登记）**＝(a) 引文改字 1 例（`记忆系统.md:503` 半角 ↔ `impl-miss-mem3.md:48` 自陈「已订正为全角」）；(b) **`fix-cite4` 交付物缺失**＝`app/reports/fix-citations-miss4.md` **不存在**（本单当场复核仍不存在；`_tmp/fix-cite4/**` mtime 16:30 在）⇒ 第四批 11 处订正**未落成交付物**；(c) 位置映射 2 条（`first-utterance.ts:31/38`）**无法判定**；(d) 行数口径不一致；(e)「≤60 行」超线（89／65）归属待裁；(f) 渲染面与跳过 16 条**未核**。
- **第四批 11 处订正的独立复核**＝**行号订正方向全部成立 10/10**；第 11 条（`日记系统.md:33`「写」应为「醒来」）**属引文改字、原行号本无错**。

## 三、dist 教训（按派单要求写入台账 `T-395` 第 ⑧ 条）

**新增源文件必须收尾重建 `dist`**：触发＝第四批总闸 `81/64/1` 唯一红件 `check-dist-sync.mjs`（源 `.ts`=193 ↔ dist `.js`=190、缺 9 件）；做法＝本批 `rebuild-gate2` **单点收尾**（新增源文件的单只提交 `src/`、**不得自建 `dist`**），重建后 `205/205/205/205` 一一对应=true。待裁＝`outDir` 未配 `clean`。**本单亦未自建 `dist`。**

## 四、总闸与写入口（本单自跑／只读复算）
- `$n app/selfcheck/check-all.mjs` ⇒ **`{"total":87,"passed":71,"failed":0,"skipped":16,"exit":0,"failures":[]}`、`exit 0`**（上一版 `84/68/0/16`；`+3` 项／`+3` 过＝三件新机检件）。**本单未改任何检查件**；跑后 `find app team -newermt` **零命中**（总闸不改盘）。
- `ui-api.ts` **L100** `WRITE_ACTIONS` 实读 **5** ⇒ **仍恰 5 条**。
## 五、本单改动（四件修改 ＋ 两处新增；改前备份 `_tmp/reg-miss6/bak/**`）

| 文件 | 变化 | 改后 行／字节／`sha256_16` |
|---|---|---|
| `team/theory-ledger.md` | 末尾追加 `T-395`（编号＝读末号＋1） | 7331／1199160／`ce7fa72eb2481625` |
| `team/write-log.md` | 末尾追加 `B-436`（落第 752 行；编号＝读末号＋1） | 752／926410／`2ef416e2b714a15d` |
| `team/INDEX.md` | §2 机器段三步 `--check`→写盘→`--check` | 810／185939／`c51ff2a2eea2e08f` |
| `app/reports/owner-return-brief.md` | 只换自有块（§一首行 24→**25 件**／新增第 25 行／§三读数／刷新行） | 54／8942／`6dca3ec4f7470fe2` |
| `app/reports/task-reg-miss6.md` | 新增（本件） | 本件 |
| `_tmp/reg-miss6/**` | 备份＋entry／row／脚本＋三次读数 | — |

- **旧行未改证据**＝`cmp -n 1188050 team/theory-ledger.md <备份>` ⇒ `PREFIX-INTACT=YES`；`cmp -n 917298 team/write-log.md <备份>` ⇒ `PREFIX-INTACT=YES`。
- **INDEX §2 幂等**＝`ledgerHeadings=562 rows=562`；三步 `exit` 全 **0**，末次「**段内容不变（已幂等）**」；`check-index.mjs` ⇒ **`ONLY-BLOCK-CHANGED`**（标记 `BEGIN=1/END=1`，标记外一字未改）。
- **证据合约（于最终改动之后自跑）**＝`test -s app/reports/task-reg-miss6.md` ⇒ `ARTIFACT_OK`、`exit 0`。

## 六、边界与残留

- **边界**＝只入账、只追加；未改被入账五件一字；未改工作区根任何资产正文；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；**未自建 `dist`**；未碰他单写域；**未命中凭据类行段**。
- **残留**＝① `fix-cite4` 交付物缺失待补／裁；② 引文改字 1 例只登记；③ 行数口径不一致待一次认账；④「≤60 行」超线归属待裁；⑤ `outDir` 无 `clean` 待裁；⑥ 位置映射 2 条无法判定、渲染面与跳过 16 条未核；⑦ 三件接线层仍缺、回溯合规性**未载**；⑧ 上一单 `reg-miss5` 遗留：`T-394` 第 ⑧／⑨ 条与 `B-435` 行内留占位 `0000000`／`0000`（**本单不改旧行**，只登记）；⑨ 待所有者条目仍全部未拍（解释权在所有者）；⑩ 账本一改行号即漂，引用前复算指纹与行号。
- **权限声明**＝本单只有检索权与建议权；**解释权在所有者**。
