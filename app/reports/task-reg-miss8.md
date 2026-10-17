# 入账：未见 211 第八批（`reg-miss8`）

> 档案官自办｜**只入账、只追加**：只登记指针与指纹，**不搬正文、不改被入账件一字**（未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未自建 `dist`；未碰他单写域）。
> 工作区根＝`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记作 `$n`）。时钟：本会话 `date` 实测 `Fri Oct 16 17:16:20 2026`。
> 三步：读盘（台账末号 `T-396`／本文件末号 `B-437`）→ 落改前备份 → 写入 → 回读。

## 1 · 被入账物（六件，均系他单产出；指纹本单当场复算）

| 件 | 行 | 字节 | `sha256_16` | 备注 |
|---|---|---|---|---|
| `app/reports/impl-miss-world4.md` | 97 | 12223 | `ea014a1bff441779` | 与核验件 §1 相符 |
| `impl-miss-mem4.md` | 149 | 13756 | `bb00fd8b5b23efff` | 同上 |
| `impl-miss-params3.md` | 56 | 7657 | `16dbba36d865eb3f` | 同上 |
| `impl-miss-safety4.md` | 86 | 17509 | `b5ea4e793345da57` | 含 SEAL 行；核验方离线复算 `c005f161…794df` |
| `app/reports/rebuild-gate4.md` | 48 | 3060 | `a66e28fe14680e09` | 含 SEAL；复算 `9902c27d…a30d3`（输入 2936 B） |
| `app/reports/verify-miss-batch8.md` | 89 | 11855 | `4b20847b670f0b9f` | 与派单自陈逐字相符 |

机检件四件（当场复算）：`check-miss-world4.mjs` 208／11693／`572d781aca4c037d`；`check-miss-mem4.mjs` 318／19485／`5a364d53f90af2cd`；`check-miss-params3.mjs` 53／4560／`0281bdae38929d4e`；`check-miss-safety4.mjs` 149／16215／`13c57b759d5dcc0a`。
源码落点**转登**核验件 §1（本单未复算该批源码指纹）：world4 三件＋桶、mem4 三件＋桶、`param-variable-tables.ts` 111、safety4 三件＋桶＋`registry.ts` 326。

## 2 · 核验结论（转登，不采信被验方自检）

**总判＝部分通过**。通过：抽 19 条回查**18 条逐字命中**（world 5／mem 5／params 3／safety 5）／未动数值／写入口恰 5／断言真报错（负控制 5/5 真变红、正控制 4 件全绿）／不重复（10 个新源文件名历史 0 占用）／自跑 `check-all` `exit 0`。
未通过／未核到（照登、本单不代裁）：(a) **引用非逐字 1 类 4 行**（`impl-miss-safety4.md` §一① 改写 `刺激与接口.md` L144~L147 为两列、去序号列、`|`→`｜`，标题写「原样句」；语义未变）；(b) 行数口径差 1（mem4 用 `split('\n').length`，5 处）；(c) `TableViolation` 两处同名异形定义（未进桶 ⇒ `tsc` 退 0）；(d) 疑似与 `world2` C 条同题重叠 1 处待所有者裁；(e) 超「≤60 行」3 件（98／108／76，检件 149）；(f) 各桶「只追加未删」无基线、`app/dist/**` 产物内容新旧**未核**、`check-code-health.mjs` 未跑。

## 3 · 本单改动（只追加／只替换自有块）

- `team/theory-ledger.md`：**末尾追加 `T-397`**（标题落第 **7356** 行）；编号＝读末号 `T-396`＋1；改前 1208521 B／7355 行 ⇒ 改后 1216480 B／7373 行；`cmp -n 1208521` ⇒ `PREFIX-INTACT=YES`；备份 `_tmp/reg-miss8/bak/theory-ledger.pre-t397`。
- `team/write-log.md`：**追加 `B-438`**（第 754 行）；编号＝读末号 `B-437`＋1；写后回读该行；改前 933074 B／753 行；`cmp -n 933074` ⇒ `PREFIX-INTACT=YES`；备份 `_tmp/reg-miss8/bak/write-log.pre-b438`。
- `team/INDEX.md`：§2 机器段三步 `--check` → 写盘 → `--check`；**末次「段内容不变（已幂等）」，三 `exit` 全 0**；`ledgerHeadings=rows` **563 ⇒ 564**；块外逐字节 `ONLY-BLOCK-CHANGED`；备份 `_tmp/reg-miss8/bak/INDEX.pre`。
- `app/reports/owner-return-brief.md`：**只替换自有块**（页首刷新行／§一标题 26→27 ＋ 第 27 行／§三读数）；§二 `SECTION2-INTACT=YES`；55 ⇒ 56 行；备份 `_tmp/reg-miss8/bak/owner-return-brief.pre`。
- 新增：本件 `app/reports/task-reg-miss8.md`（先落骨架、后填）＋ `_tmp/reg-miss8/**`（四件备份 `bak/**`＋`entry-t397.md`／`row-b438.md`＋INDEX 三次读数、总闸与 dist-sync 读数）。

## 4 · 总闸与写入口（本单自跑，非转抄）

- `$n app/selfcheck/check-all.mjs` ⇒ `{"total":93,"passed":77,"failed":0,"skipped":16,"exit":0,"failures":[]}`、`exit 0`（上一版 `89／73／0／16`；+4 项／+4 过＝本批四件新机检）。
- `$n app/selfcheck/check-dist-sync.mjs` ⇒ `源 .ts=221;dist .js=221;.d.ts=221;.js.map=221`、`PASS —— 一一对应=true`、`exit 0`。
- 写入口（只读复算）：`app/src/adapters/ui-api.ts` L100 `WRITE_ACTIONS` 实读 **5** ⇒ **仍恰 5 条**。
- 证据合约（最终改动之后）：`test -s app/reports/task-reg-miss8.md` ⇒ `ARTIFACT_OK`、`exit 0`。

## 5 · 残留（照登）

① 第八批五类偏差只登记、不改被入账件（解释权在所有者）；② 各桶只追加未删、`app/dist/**` 产物内容、跳过 **16** 条 ⇒ 未核到／无法判定（**跳过≠通过**）；③ 四件接线层仍缺、核验件不下「无损失／等价」结论；④ 四件与核验件**回溯合规性未扫（`未载`）**；⑤ 待所有者条目仍全部未拍；⑥ 账本一改行号即漂，引用前复算指纹与行号。
本件指纹**自指不可闭合**（回填本行即改本件）⇒ 终值以交付时复算为准。
