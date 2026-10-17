# 未见211·世界（第十九组）实现报告

任务：`miss-world19` —— 从 `世界系统.md` 取 **2 条**「未见」（既有 `app/src` 判据文本／行号引用均未覆盖）且**不需要取值**的判据，
落成源码常量＋守卫，配机检与负控制。只改 world 侧。

## 一、落了哪两条（引用逐字，剥 Markdown 记号后对齐）

| # | 出处 | 判据（逐字） | 落点 |
|---|---|---|---|
| 1 | `世界系统.md` §9.6 L813 | 「**写入被拒绝了,而说话本身通过了。**」 | `WRITE_REJECTED_SPEECH_PASSED_RULE`、`assertWriteRejectedButSpeechPassed` |
| 2 | `世界系统.md` §9.6 L811 | 「**但她不会因此变成另一个人。**」 | `SHE_DOES_NOT_BECOME_ANOTHER_RULE`、`assertSheDoesNotBecomeAnother` |

### 条一 §9.6 L813：写入被拒／说话通过，是两件事

主表锚：`design-code-pending-master.md` 的 **WS 行**含「`§9.2／9.4／9.6 次元壁`：两过滤器＋三种结果」条目——
§9.6 在**主表里被点名**（本单由机检 C1 直接断言该串在主表存在，不是只在报告里声明）。

该行全文为「### 写入被拒绝了,而说话本身通过了。」（`>` 与 `###` 为 Markdown 记号，剥记号后常量与之逐字相等）。
守卫拒斥两种把两件事压成一件事的说法：「说话也被拒绝了」（把拒绝扩展到说话本身）、「写入通过了」（把放行扩展到写入）。
该条**不需取值**：判据是**处置归属**（拒的是写入、过的是说话），无阈值／无样本量／无 ASCII 数字。

### 条二 §9.6 L811：她听到了、会反应，但不因此改变

主表锚：同上 WS 行（§9.6 被点名）。

该行全文为「> **但她不会因此变成另一个人。**」，紧跟 L810「她听到了。她可能生气、可能困惑、可能笑一下反问"今天怎么了"。」——
即「一句否认她身份的话」＝**听到了、会反应、但不变**。守卫拒斥两种把它写成会变的说法：
「她会因此变成另一个人」、「她被那句话改写了」。
该条**不需取值**：判据是**变／不变**的归类，无数字。

**与既有各单的区隔**（逐单核对 `grep -n "依据" app/src/core/world/miss-world*.ts`）：
`miss-world14` §3.1／§6.3／§9.1；`miss-world15` §9.2 L709–L710／§9.5 L787–L788／§9.7 丙；
`miss-world16` §3.1／§5.1.2／§9.7 甲；`miss-world17` §2.3.1／§7.1／§9.7 L911；
`miss-world18` §9.3 L734／§9.4 L750／§9.7 戊 L906。本单取 §9.6 的 L811／L813，两行号在以上任何一单均**未被引用**。

与 `miss-world18` L734（「说话是一次写入尝试,而它必须过这堵墙」）的口径关系：L734 说说话要过墙，L813 说墙**拒的是写入内容、放行的是说话本身**——
文档同一节内的两句，不是互否；本单不改、不覆盖 L734。

## 二、「未见」怎么查的（改前实测，不是推定）

探针 `_tmp/miss-world19/find-candidates.mjs`（只读）：扫 `app/src/**/*.ts`（剔 `node_modules`／`dist`／`.git`），
取**已占用的 `L<行号>` 集合**，再要求候选行**整行剥记号后**在 `app/src` 全文不出现，并排除
`世界系统.md` 末尾「时间口径标注（2026-10-16 裁定）」块内 16 个「不得作依据」行号。

改前读数（同一行内给出）：

```
$n _tmp/miss-world19/find-candidates.mjs
-- candidates=89 usedLRef=730 srcFiles=365 docEnd=930
```

候选里 §9.6 段的命中行为 L805／L807／L808／L810／L811／L813——本单取其中**纯定性且互不重复**的 L811、L813
（L810 含示例引号、L805／L807／L808 是同一命题的前置句，未取）。

改后：机检 D4 把两句对 `app/src`（剔本单新件）重扫，要求**零出现**，当前读数 2 项／扫 365 件
（末次复跑因并行单新增源件涨到 366 件，结论不变）。

## 三、改动（补，不是替换）

- **新增** `app/src/core/world/miss-world19.ts`（**33 行**；零 import／零写路径／零真实时钟／数据位零 ASCII 数字／零阈值零样本量）。
- **新增** `app/selfcheck/check-miss-world19.mjs`（**123 行**；9 项机检；零写操作、零子进程）。
- **加行** `app/src/core/world/index.ts`：末尾追加「未见 211 · 世界（第十九组）」导出块（文件现 **334 行**；追加 **7 行**，纯加行、未改既有行）。
- **新增** `_tmp/miss-world19/find-candidates.mjs`（选条探针，只读）、`_tmp/miss-world19/run-nc.mjs`（负控制驱动器）＋
  `_tmp/miss-world19/sandbox-{NC0..NC3}/`（沙盒副本，驱动器自动重建）。

未触及写域外任何既有文件；本单**未新增任何写入口**（新增源件零写路径，由机检 D1 覆盖）；未放宽任何既有判据；资产 `世界系统.md` 一字未动（只读引用）。

## 四、机检项（9 项，可机检行为）

| 项 | 断言 |
|---|---|
| A1 | `WRITE_REJECTED_SPEECH_PASSED_RULE` 剥记号后逐字包含于 `世界系统.md:813` |
| A2 | 正例原样返回；「说话也被拒绝了」「写入通过了」各**真抛**，文案含「而说话本身通过了」 |
| B1 | `SHE_DOES_NOT_BECOME_ANOTHER_RULE` 剥记号后逐字包含于 `世界系统.md:811` |
| B2 | 正例原样返回；「她会因此变成另一个人」「她被那句话改写了」各**真抛**，文案含「变成另一个人」 |
| C1 | 主表 `design-code-pending-master.md` 含「§9.2／9.4／9.6 次元壁」（锚回主表，机检不是声明） |
| D1 | 源件零 `import`、零写路径记号、零 `Date.now`／`Math.random` |
| D2 | 桶 `index.ts` 导出本件 4 个符号 |
| D3 | 两条判据文本零 ASCII 数字 |
| D4 | 两条判据文本在本件之外的 `app/src` **零出现**（未见自证） |

## 五、负控制（1 基线 + 3 注入，注入项要求**真报错**）

驱动器把 `miss-world19.ts`／`index.ts` 复制进沙盒，注入一处改动后用 `MISS_WORLD19_SRC` 指过去跑同一机检：

| 编号 | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC0 | 无（基线） | exit 0 | exit 0（无红项） |
| NC1 | A 常量「而说话本身通过了」→「而说话也被拒了」 | exit 1 | exit 1（红 A1） |
| NC2 | A 守卫列表删「说话也被拒绝了」 | exit 1 | exit 1（红 A2） |
| NC3 | B 守卫列表删「她被那句话改写了」 | exit 1 | exit 1（红 B2） |

## 六、跑过的命令与读数

```
$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
```

| # | 命令 | 退出码 | 尾部读数 |
|---|---|---|---|
| 1 | `"$n" app/selfcheck/check-miss-world19.mjs` | 0 | `[check-miss-world19] total=9 failed=0`（D4：2 项／扫 365 件） |
| 2 | `"$n" _tmp/miss-world19/run-nc.mjs` | 0 | `[miss-world19-nc] total=4 failed=0`（NC0 绿、NC1–NC3 真红） |
| 3 | `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | 0 | 无输出；产出 `app/dist/core/world/miss-world19.js`（1922 字节） |
| 4 | `"$n" app/selfcheck/check-all.mjs --filter miss-world19` | 0 | `{"total":168,"passed":1,"failed":0,"skipped":167,"exit":0}`（本件未进 skipList ⇒ 未被总闸跳过） |

## 七、指纹

| 文件 | 行数 | sha256 前 16 位 |
|---|---|---|
| `app/src/core/world/miss-world19.ts` | 33 | `f900af87f2fc9892` |
| `app/selfcheck/check-miss-world19.mjs` | 123 | `ee088a188ba79cf9` |
| `_tmp/miss-world19/run-nc.mjs` | 52 | `d436cadeab60ce0a` |
| `app/src/core/world/index.ts` | 334 | `dcb0112928ce084e` |

## 八、未决／风险

1. **逐字引用随资产位移**：两条判据按行号 813／811 对齐；`世界系统.md` 若在这些行**之前**加行，机检 A1／B1 会红（判据本身不失效，只是行号漂）。
2. **主表枚举区间**：主表 WS 行的 `L689~L713` 数值区间止于 §9.3 起处，§9.6 在该行**被点名**但无独立数值区间；
   本单以主表该行的「§9.2／9.4／9.6 次元壁」文本为锚（与 `miss-world15/16/17/18` 同法）。若核验方要求逐条落在数值区间内，本单需整体改选——请裁决。
3. **并行写入导致的读数漂移**：`usedLRef`／`srcFiles` 在并行单写 `app/src` 时会变；D4 的扫描件数本单读到 365，且要求这两句在本件之外零出现，
   若有并行单引用同一句则 D4 会红。
4. 本单**不宣称**任何「无影响／无损失」结论；以上读数是本单当场跑出来的观测值，跨单影响由核验方判定。
