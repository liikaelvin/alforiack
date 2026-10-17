# 实现：隐藏预设三条机检（`app/selfcheck/check-hidden-preset.mjs`）

单：`hidden-checks`｜写域＝本件 ＋ `app/selfcheck/check-hidden-preset.mjs` ＋ `_tmp/hidden-checks/**`。
**只加检、不产品化**：未改 `app/src/**`／`app/dist/**`／`app/data/**`／任何资产正文；未新增写入口（仍恰 5 条）；判据未放宽。
口径来源＝设计件 §5 断言面（`我方推演`：形状与分格）＋ §6 未拍板项 ⇒ **本检不钉任何产品点值、不判量级**。

## 1 · 三条断言（机检面 ／ 通过线 ／ 现有读数）

| # | 断言（设计件原文词） | 机检面（实读入口） | 通过线 | 本次读数 |
|---|---|---|---|---|
| **M1** | 预设不露 | `app/src/adapters/**`＋`app/src/cli/**` 全量扫（58 件 `.ts`）；禁用词＝「预设」「分类」＋`preset-library.json` 里 `nameZh`／`refLabel` 的**全部值**（4 个名＋8 个标签） | 豁免后 0 命中 | **pass**｜命中 1（豁免后 0）＝`app/src/adapters/ui-api-debug-dict.ts`:55 |
| **M2** | 未拖即阻 | 渲染产物 `_tmp/hidden-preset/rendered/step1.html`：取 `input[type=range]` 的 `value`／`min`／`max`；下一步按钮 `disabled`；回退字样 | 每条 range 的 `value`＝(min+max)/2 且≠两端；中线态下一步 `disabled`＋旁注；无「默认档／接受该值」 | **pass**｜range 4 条，起手＝中线 **4/4**；`disabled=true`；无默认档回退 `true` |
| **M3** | 映射幂等 | 区间取自 `app/src/core/compile/param-ranges.ts`（同行为 `low`／`high` 的 **17 维**）；停位取该维**区间两端**（非中线）；两遍独立计算比对 | 两遍**逐位相同**；`u＝中线` 返回**未定（`null`）且≠0** | **pass**｜两遍相同 `true`；中线⇒未定非0 `true`；向量指纹 `7a4dc941572d4670` |

**M1 的唯一命中不隐藏不吞**：调试字典那处按设计件 §6 `Q3`（「界面层」判定面）**未拍板**，本检**只登记、不打勾**——
命中逐条打屏并标「§6 Q3 未拍板，登记不判」；若该字出现在**其他**用户面源件，同一判据立刻转红（负控制 ① 验过）。

## 2 · 三条负控制（都先跑；负控制不红 ⇒ 本检自己红）

| # | 注入 | 期望 | 实测 |
|---|---|---|---|
| ① | 往用户面条目里塞一行 `<p>预设：安全型</p>`（非豁免件） | M1 红 | **红** |
| ② | 把产物里所有 `value=` 改为 `0` 并删掉 `disabled`（＝拖动与未拖动同结果／中线可提交） | M2 红 | **红** |
| ③ | 给映射注入调用计数（`() => (tick += 1)`） | 两遍不再逐位相同 ⇒ M3 红 | **红** |

## 3 · 本检的已知边界（不自证「无损失」）

- **M2 的判定面是设计件给出的渲染样例，不是产品代码产物**：`app/src` 全库**无** `type="range"` 渲染器（实扫 0 命中）⇒ 滑块尚未产品化，M2 只能验样例层。
  产物缺失时本检**报红**（缺产物≠通过），不静默过。
- **M3 的基准取中线、刻度不出**：`档→数` 依赖未载的 `B`／`δ` ⇒ 本检只验「两次相等 ＋ 中线⇒未定」，**不给系数、不判量级**；因此 M3 **不构成**「初值数值正确」的证据。
- 本检不判定设计件 §6 的 `Q1`–`Q7`；`Q2`（「不拖动＝接受该值」是否作废）与 `Q3` 一日不裁，M1／M2 的通过线就仍有一处口径分歧。
- 回归读数（总闸 `app/selfcheck/check-all.mjs`，本检**未被跳过**、计入通过）：首读 `total=125 passed=103 failed=2`（`check-dist-sync`＋`check-miss-mem9`）；数十秒后复读 `total=125 passed=104 failed=1`（只剩 `check-dist-sync`）——**并跑期间他人单改动了 `check-miss-mem9` 的判定对象**，故两次读数不同，本单未动这两件的任何输入。
- `failed=1` 的 `check-dist-sync` 实读：源 `.ts`＝278、dist `.js`＝269，**缺 9 组**（`core/init/first-recall-route` 等）；**不在本单写域**（本单不建 dist）。

## 3.1 · 引用器读数（只读跑在镜像根，不写共享件 `app/reports/citation-audit.md`）

`"$n" app/selfcheck/check-citations.mjs _tmp/hidden-checks/mirror` → **exit 0**｜`CITATIONS total=18 exact=4 lineoff=0 textmismatch=0 undecided=14`；
本件 4 条引用**全 exact**；`undecided=14` 全部来自镜像里被顺带扫到的 `design-hidden-preset.md`，非本件。


## 4 · 引用（逐字）

- `app/reports/design-hidden-preset.md`:65「预设不露」
- `app/reports/design-hidden-preset.md`:66「未拖即阻」
- `app/reports/design-hidden-preset.md`:67「映射幂等」
- `app/reports/design-hidden-preset.md`:69「必须先跑负控制」

**指纹**：`app/selfcheck/check-hidden-preset.mjs` sha256[0:16]＝`3d450ed18dd531e0`（6020B／60 行）；本件不写自指指纹。
