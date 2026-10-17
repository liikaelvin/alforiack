# mem18-anchor-fix —— mem18 两条的锚定处置（降级为「未覆盖」＋主表登记新条）

> 单号 `mem18-anchor`｜写域：本文件／`app/reports/design-code-pending-master.md`／`app/reports/impl-miss-mem18.md`／`_tmp/mem18-anchor/**`｜**未碰 `app/src/**`、未改任何既有判据**。
> 判据（逐字引自本任务简报）：「① 主表**真有**对应条 ⇒ 改声称到正确编号（给编号与资产行号）；② 主表**真没有** ⇒ 降级为“**未覆盖**”并在主表登记新条」；依 `verify-mem18.md` §2 的两条不通过读数。
> 工作约束（逐字）：① 先建骨架；② ≤60 行；③ 不改判据不放宽。骨架先落（本文件首版／`_tmp/mem18-anchor/instr.mjs` 首版）再填。

## 1 · 逐条判定（两条同归 ②）

仪器 `_tmp/mem18-anchor/instr.mjs` 只读主表，按 `<tr>` 的 `片` ＋ `L号段` 建索引，**把新登记段（`## 未覆盖登记 · mem18` 之后）排除在外**，只看 455 条明细体：

| 条 | 资产行号（`记忆系统.md`） | 455 体内 MEM 片交集 | 判定 |
|---|---|---|---|
| A §4.3 噪声参数 `s` 两端语义 | L277–L279 | **0**（最近两条 `L266~L272︱P｜检索概率 sigmoid 公式`／`L280~L290︱N｜四种触发条件…` 均不含 277–279） | **主表真没有** ⇒ ② |
| B §一·五 内部通路 | L143–L148 | **1**：主表 L66 条 `L145·L476~L477·L725~L727︱N｜核心记忆表 ≤5 条`，仅 L145 单行交集 | 该条缺的是「≤5 条上限」，B 缺的是「内部通路归属／不是跨模块输入边」⇒ 主题不符＝**主表真没有** ⇒ ② |

- **不「改声称」的另两条依据**（两条都不许挂错编号）：① MEM 片 21 条中无 §4.3 节号、无「噪声 s 两端」、无「内部通路」字样；
  ② `检索噪声 s` 在 455 条内**只**出现于 PC 片（`参数清单` 资产 `L275｜N｜检索噪声 s`），那条缺的是「参数本身」，而 A 显式**不取 `s` 的量值**（只判两端语义与 `s≠τ`）⇒ 不是同一条要求，挂过去即假声称。
- 判定与 `verify-mem18.md` §2 一致（该件判「不通过＝锚不回」；本件不重判，只按口径给出路）。

## 2 · 处置（降级 ＋ 主表登记新条）

1. **主表新登记 1 行 2 条**（`design-code-pending-master.md` **L132**，MEM 片，态＝`未覆盖`，带代码落点）：
   `L277~L279︱未覆盖｜§4.3 噪声参数 s 的两端语义…｜app/src/core/memory/retrieval-noise-ends.ts`；
   `L143~L148︱未覆盖｜§一·五 内部通路…｜app/src/core/memory/internal-path-not-cross-edge.ts`。
2. **只加行**：追加 11 行（改前 125 行／49894B／`sha16=007eb068a557e008` ⇒ 改后 136 行／52123B／`sha16=119d1e8a027bd169`）；
   仪器实测「改前全文是改后文本的前缀」＝旧行零改动。**455 口径不变**（244／210／未覆盖 1），新登记 +2 **不入分母**。
3. **声称侧**：`impl-miss-mem18.md` 末尾追加 §5（降级说明 ＋ 行锚 L132 ＋ 片锚 MEM `L277~L279`／`L143~L148`），并把原 §4 的 **O-A 收口**（不再列未决）。
4. **未碰**：`app/src/**`、`app/selfcheck/**`、资产 `记忆系统.md`；未改 `/` 之类旧行、未放宽任何判据、未新增写入口。

## 3 · 重跑读数（本单实跑；cwd＝工作区根；`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`）

| # | 命令 | rc | 尾部（原文） |
|---|---|---|---|
| 1 | `$n _tmp/mem18-anchor/instr.mjs` | **0** | `SUMMARY mode=normal fails=0 master_lines=137 sha16=119d1e8a027bd169`（9 条断言全 PASS） |
| 2 | `$n _tmp/mem18-anchor/instr.mjs --nc` | **1**（负控制真红） | `FAIL 主表已登记 A 新条（MEM 片 Lundefined…）`／`SUMMARY mode=nc fails=2` |
| 3 | `$n app/selfcheck/check-master-anchor.mjs` | **0** | `报告级：锚上=29 未锚=55`／`报告=84 条目=184 锚上=56 锚不回=125 无法判定=3`／`nc=6 failed=0` |
| 4 | `$n app/selfcheck/check-miss-init6.mjs`（另读主表行 87–90） | **0** | `failed=0（断言 12 条负控制真报错）` |
| 5 | `$n app/selfcheck/check-partial-4.mjs`（读主表串） | **0** | `27/27 通过` |
| 6 | `$n app/selfcheck/check-miss-world19.mjs`（读主表串） | **0** | `total=9 failed=0` |

- `check-master-anchor` 前后对照：**报告级** 锚上 28→**29**、未锚 56→**55**；**条目级** 锚上 55→**56**、锚不回 126→**125**、无法判定 3（不变）；
  `impl-miss-mem18.md` 由「`[锚不回] …（全文）… 无主表锚引`」转为**锚上**（不再出现在未锚清单）。
- 命令 3–6 均在本单**最后一次写盘之后**跑；未为跳过去改任何断言。

## 4 · 指纹（本单当场自算：字节／行／sha256_16／mtime）

| 文件 | 字节 | 行 | sha16 | mtime |
|---|---|---|---|---|
| `app/reports/design-code-pending-master.md`（改后） | 52123 | 136 | `119d1e8a027bd169` | 05:49:39Z |
| `_tmp/mem18-anchor/master-before.md`（改前副本） | 49894 | 124 | `007eb068a557e008` | 05:49:35Z |
| `app/reports/impl-miss-mem18.md`（改后） | 12401 | 116 | `f9fe16d3f3f88692` | 05:49:49Z |
| `_tmp/mem18-anchor/instr.mjs` | 3809 | 46 | `76b74c45e7abe3f0` | 05:50:16Z |
| `app/reports/verify-mem18.md`（只读判据源） | 8044 | 67 | `96dc0c97cfecddce` | 05:43:42Z |

## 5 · 未决与不自证项

- **未决（交所有者）**：「未覆盖」是否并入 455 分母／是否立长期桶、两条是否另编 #号；本单只给登记与新条，**不改分母**。
- **不自证**：不写「无损失／无影响／等价」一类断言；主表追加对其他 84 件报告的锚定读数**由核验方复跑判**，本单只记自己的前后读数（命令 3）。
- 本文件自身指纹**以复算为准**（写入本行后必变）：`$n -e "…createHash('sha256').update(readFileSync('app/reports/mem18-anchor-fix.md')).digest('hex')"`。
