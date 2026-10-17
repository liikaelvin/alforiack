# impl-refusal-visible — 拒绝可见（拦住＋给提示；角色知情不知细节）

- **状态**：骨架已落盘；实现与自验结果见下方「§4 自验」。
- **判据来源**（逐字，不转述改写）：
  - `team/spec-god-behavior.md` **L3**（所有者裁定）：「**只要按照当前核心理论被认为越界了，都叫上帝行为，拦住，给提示。**」
  - 同件 **L16**：「**处置＝拦住（拦下该次写入）＋ 给提示**；**提示对用户可见**」。
  - 同件 **L25**：「她**知道「有件事被拒了」**，**不知道内容**（理由／细节不回显）」。
  - `team/spec-refusal-visibility.md` **L51**（逐字）：「**她知道『刚才有件事被拒绝了』，但不知道内容**」；**L52**「**细节不回显**」。

## 1 · 改动（骨架构想 → 实做）

- **新增** `app/src/core/protection/refusal-visibility.ts`（实现：由壁的结论产出「①用户提示 ②角色信号」）。
- **新增** `app/src/core/protection/index.ts` 的导出行（只增行，未改既有导出）。
- **新增** `app/selfcheck/check-refusal-visible.mjs`（断言＋负控制）。
- **未改** `dimension-wall.ts`（一字未动）；**未新增写入口**。

## 2 · 两条不变量（本件口径）

| # | 不变量 | 出处 | 判据（机检） |
|---|---|---|---|
| ① | 被拒 ⇒ **用户可见提示在场**，且**不宣称她受伤** | `spec-god-behavior` L16 | 「拒绝」⇒ `userText` 非空；不含「受伤／疼／痛／难过／伤心／委屈」 |
| ② | 被拒 ⇒ **角色知晓（信号在场）但不知细节** | `spec-god-behavior` L25／`spec-refusal-visibility` L51–L52 | `signal` 非空；不含 `reason`／`code`／`payload`／`越界`／`世界法则级`／`口令`／`semantic`／`拦截` |
| ③ | **不是拒绝就不挂** | `spec-god-behavior` §2（「拒绝 vs 不生效」之分） | `不生效`／`通过` ⇒ 两条都空 |

## 3 · 待核（**不得当已定**）

- **提示文案「你越界了」**＝本条规则定死的**用户侧**文案（落在源码常量里）；`spec-god-behavior` §2 只定「给提示、对用户可见」，**未给逐字文案**。**是否与所有者口吻一致 ⇒ 待所有者审**（本件不自称已对齐）。
- **一线信号的落点形态**（进回合上下文／写成世界事件）＝`spec-refusal-visibility` **§3 N2「原话未载」** ⇒ 本件**只产出信号对象，不选落点**。
- **`不生效` 的出提示口径**：`spec-refusal-visibility` §6（所有者 2026-10-15：「任何一次点了取消就等同于被拒绝了」）指向「不生效亦算拒绝」，与 `spec-god-behavior` §2 末段「落回常规『拒绝／不生效』」**是否同指一事 ⇒ 待核**；本件按 **`result==='不生效'` 不挂拒绝提示**执行，**该分歧不作断言**。

## 4 · 自验（本件亲自跑；命令＋退出码＋尾巴）

**构建**：`node app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` ⇒ **exit 0**（`dist/core/protection/refusal-visibility.js` 已生成，36 行）。

**① 本单自检**：

```
$ node app/selfcheck/check-refusal-visible.mjs
PASS ①-1 被拒 ⇒ 用户可见提示在场（非空） — refused=true;userText="你越界了"
PASS ②-1 被拒 ⇒ 角色一线信号在场（非空；不得静默） — signal="刚才有件事被拒绝了"
PASS ②-2 角色信号不含细节 — 泄露命中=[]
PASS ③-1 `不生效`/`通过` ⇒ 不挂拒绝提示 — 两条都空
[check-refusal-visible] 判据：8/8 通过
负控制A「拦下却不给提示」⇒ 报出 FAIL（有效）
负控制B「拦下但静默」⇒ 报出 FAIL（有效）
负控制C「把细节泄露给角色」⇒ 报出 FAIL（有效）
```

**exit 0**（`EXIT=0`）。

**② 代码体检**：`node app/selfcheck/check-code-health.mjs` ⇒ **exit 0**；尾巴：

```
PASS ① 单文件 ≤ 400 行 — 文件=148;越线=[]
PASS ② 单函数 ≤ 80 行 ＋ 棘轮 — 函数=382;债额=3;新超线=[];陈旧例外=[]
PASS ⑹ 写入口恰 5 条 — 条数=5;期望=5
```

**指纹**（`sha256sum` 前 16 位）：`refusal-visibility.ts` ＝ `4ef21863a4091bb9`；`check-refusal-visible.mjs` ＝ `c33137652d9fc9cb`。
**行数**：`refusal-visibility.ts` 58 行（≤80）。

## 5 · 边界

- 本件**只碰保护侧件**（`app/src/core/protection/**`）；**未改** 资产文档、**未写账本**、**未动他单写域**。
