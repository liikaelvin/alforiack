# task-reg-runT —— 入账本轮 ＋ 刷新债务表

- 单号：`reg-runT`｜角色：档案官｜**只入账、只追加、只登记指针、不搬正文**｜依据 `R-007`＋`R-012`＋`R-014`＋`R-015`＋`R-031`｜run `run-mvby94un-o06f`
- 时钟：本会话 `date` 实测＝`Sat Oct 17 13:26:42 2026`｜写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／本件／`_tmp/reg-runT/**`

## 一、改前读数（当场复算；备份 `_tmp/reg-runT/bak/**`，读数 `pre.fp.txt`）

`team/theory-ledger.md` 1416064／7863／`ad08cd9b43117d77`｜`team/write-log.md` 1093972／787／`d2261fb15144b012`｜`team/INDEX.md` 198012／842／`d6641f30e7bde408`｜`app/reports/debt-ledger.md` 41957／429／`7932a66d21f6ecf4`。
末号实读：台账 `T-427`（属他单 `reg-runS`，标题落 7850 行）／write-log `B-461`（落 786 行）。

## 二、登记指针（字节／行／sha256 前 16；未改被登记件一字）

`impl-miss-init16.md` 9551／132／`f0b40c001ccaafa1`＋`check-miss-init16.mjs` 12168／186／`a56a51d0d9f51a94`｜`impl-miss-mem17.md` 13141／111／`44a572497ef4c245`＋`check-miss-mem17.mjs` 6112／57／`2a4a10f578bb8bc5`｜`impl-miss-world18.md` 8668／122／`436b6840235c709f`＋`check-miss-world18.mjs` 7658／125／`eed8a832e26717a3`｜`impl-miss-safety15.md` 13800／86／`6b591f02a42a4c40`＋`check-miss-safety15.mjs` 11956／133／`462f1e8c9ecc801f`｜`impl-partial-3.md` 9050／72／`c7f492ceecf1a620`＋`check-partial-3.mjs` 6638／92／`f8968f674ab4232c`｜`rebuild-gate21.md` 3174／33／`dac9b03f770c65b3`（与前置交接申报逐位一致）。

## 三、转登读数（**未载我方复跑**；只登记、不代判）

- 未见四组：初始化十六 `failed=0`（自陈 14 条负控制真报错）／记忆十七 断言 7·负控制 3／世界十八 NC0 基线 `exit 0`＋NC1–NC3 注入 `exit 1` 真红／安全十五 判据 3/3·负控制报出 9／未报出 0。**四组均无独立核验件 ⇒ 未经独立复核、不下通过结论**；接线层未核；只落结构、数值未取。
- C 类第 3 条：主表 `L43` 行内 `L66︱P｜六基础值＝I…`／源片 `design-code-variables.md` `L25`／资产 `变量关系表.md` `L67`（自陈主表 `L66` 为表头分隔行 ⇒ 只登记错位、未改主表）；动 4 文件；选条口径由执行单自定 ⇒ 不计完成、不并入 599。
- `rebuild-gate21`：`tsc` **0**（日志 0 行、无诊断、dist 364 个 `.js` 重生成）｜总闸 `total=167 passed=144 failed=0 skipped=23 exit=0`（`failures=[]`；较背景基线 `162／139／0／23` ⇒ **+5／+5**，增量归属未核）｜单跑八件全 `exit 0`。

## 四、债务表刷新

`app/reports/debt-ledger.md` 只追加 §15（旧行一字未改，`cmp -n 41957` ⇒ `PREFIX-INTACT=YES`；41957→45062 B、429→466 行、`8bfb5ae2d6d7c85d`）：**未核件 0 份／账面 599 条／未判通过 28 份（单列）／本轮新增债务 0 条／实质变化 0 条**；未见四组 4 份＋C 类第 3 条 1 份**不按债务计**，另单列「未经独立复核／待所有者认账」。

## 五、本单自跑读数（非转抄；均在最终改动之后）

- `"$n" app/selfcheck/check-ts-refs.mjs`（无参数直跑）⇒ `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、`exit 0`。
- `"$n" app/selfcheck/check-source-newer-than-dist.mjs` ⇒ `源 .ts=364；stale=0；missing=0`／`PASS`、`exit 0`。
- `"$n" team/tools/ledger-index.mjs` 三步（`--check` → 写盘 → 再 `--check`）**三 `exit` 全 0**、`ledgerHeadings=595 rows=595`（T 组 425）、写盘 `bytes=198477`、末次「**段内容不变（已幂等）**」。
- 写入口只读复算 `app/src/adapters/ui-api.ts`:`L112` `WRITE_ACTIONS` 实读 **5** 条 ⇒ **仍恰 5、无新增写入口**。
- 证据合约：`test -s app/reports/task-reg-runT.md` ⇒ `ARTIFACT_OK`、`exit 0`。

## 六、修改件与边界

- 修改三件：`team/theory-ledger.md`（追加 `T-428`，标题落 7865 行；1416064→1422793 B、7863→7878 行、`0cd782499fa1ccc4`；`cmp -n 1416064` ⇒ `PREFIX-INTACT=YES`）／`team/write-log.md`（追加 `B-462`，787→788 行、`69631ed0fda9af11`，写后已回读该行）／`team/INDEX.md`（§2 机器段重建；198012→198477 B、842→843 行、`aa0d34cc76e032d4`）／`app/reports/debt-ledger.md`（§15）。**新增**本件＋`_tmp/reg-runT/**`（`bak/**` 四件改前备份＋日志与片段）。
- 边界：未改被登记件一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 `dist`**；**未跑总闸**（会重写 `citation-audit.md`，非本单写域）；未改源 ⇒ 无构建义务；未碰他单写域；**未命中凭据类内容**。

## 七、残留（照登，不代裁）

① 未见四组**无独立核验件**、接线层未闭、逐件断言数未逐件核；② C 类第 3 条选条口径由执行单自定（`R-031` ⇒ 待所有者认账）＋主表 `L66`／资产 `L67` 错位只登记未改；③ 总闸 `+5／+5` 增量归属未核；④ **跳过 23 项 ≠ 通过**；⑤ 未判通过 28 份仍单列、补核 C 组 12 件逐件三态、行动表 23 行、未处置 15 行（推演）本轮全部未变；⑥ 待所有者条目仍全部未拍；⑦ 账本一改行号即漂，引用前复算指纹与行号。
