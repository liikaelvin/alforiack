# 复核：`chain.ts` 形态判定处加注 · verifier · task-103

**范围**：只核三条 ＋ 一条负控制。**R-020**：Node v24.21.0（未变）。**R-009**：`GUARD 注释三要素齐（见下）`。
**板状态**：`task-102`＝**`completed`（rev 3）**；`task-103`＝claim 时 `in_progress`(rev 2) → 交件后 **`completed`**。
**命令／退出码**：`tsc --noEmit` → **0**；`tsc -p tsconfig.build.json` → **0**；自检 `check-q004`／`check-shell`／`check-stage3`／`check-stage9`／`check-dist-sync` → **全 0**。

**1 · 注释在位 — 通过（三要素齐，逐字）**：`chain.ts` **L542–544**：
> `// ⚠️ **这里是「形态判定」,不是「计数」**:\`kind\` 只由**规则表**(\`RULE_PARAM_IDS\`)决定,`
> `//    与 \`INITIAL_PARAM_COUNT\`(29,项数)／\`NUMBERED_PARAM_COUNT\`(28,有编号项)**无关** ——`
> `//    本行既不增删项、也不改变任何计数口径(计数常量在 \`./scope.js\`)。`
⇒ ①「形态判定，不是计数」✓ ②**点明与 29／28 无关** ✓ ③明说**不改变任何计数口径** ✓。

**2 · 逻辑未动 — 通过（逐项哈希）**
| 文件 | 当前 | 期望 | 判 |
|---|---|---|---|
| `core/compile/scope.ts`（计数常量） | `FF337E82992B3C53A798A97E69F8DFEF25CB36112D07620530450469E8327443` | 与 `task-100` 时**同值** | **一致** ✓ |
| `core/diary/library.ts` | `144049DA…F7830DE6E` | 既有值 | 未变 ✓ |
| `core/memory/library.ts` | `DD84F08E…5D8F3863` | 既有值 | 未变 ✓ |
| `core/compile/chain.ts` | `8B88709977357D66A274D34C40CEB227448525E070486E1A35D6AF6AE670ED49` | 与申报同值 | 一致 ✓ |
**另（我方窄口径补证）**：被注的**两行逻辑**（现 `L545`／`L546`）与我 **task-101 记录**的逐字一致（`kind: RULE_PARAM_IDS.includes(spec.id) ? ('rule' as const) : ('number-cell' as const),`／`ruleSource: … ? ('参数清单 §6.2' as const) : null,`）⇒ 该两行未被触及。
**如实限定**：**「整文件只加注释」无法逐字节判定**（我手上**没有 `task-102` 前的 `chain.ts` 样本**）；上表四项 ＋ 两行逐字比对是我能给出的最强证据。

**3 · 回归不退化 — 通过**：`tsc` **0／0**；5 个自检全 **0**（dev-core 报 16 自检＋`import-graph`＋转换器＋抽取器＋`check-dist-sync` 全 0，我按抽样复核一致）。

**负控制（一条，实测有效）**：**把这三行注释删掉**（合成副本）⇒ 我的判据**报出「注释缺位」**（判据要求三要素齐：`形态判定`＋`不是计数`＋`INITIAL_PARAM_COUNT`／`NUMBERED_PARAM_COUNT`＋`无关`）。
