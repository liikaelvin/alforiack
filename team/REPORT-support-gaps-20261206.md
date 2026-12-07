# 执行报告 · 补两个洞（门禁 ＋ 扩展点真用一次）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-SUPPORT-GAPS-20261206` |
| 执行 | **Lead**（G 组与 H 组均由 Lead 实现，独立自验） |
| 提交 | `d5c0c06`（G：两检进门禁 24→27）／`f98d12d`（H：T2 生命周期模块改走扩展点） |
| 裁决 | 所有者选**路 A**：允许 `main.ts` 为保住报告面多加几行 |
| 结论 | **G1–G3 通过；H1–H6 通过**（H3 的字面按 A 路放开，实际 `main.ts` 7 增 8 删，见 §三） |

---

## 一 · G 组（门禁）

| # | 判据 | 结果 | 证据 |
|---|---|---|---|
| G1 | 两检接进 `gate-fast`（24→26），全绿，<5s | **通过** | `GATE-FAST PASS（88.3s；26 步）`；新增两步 `check-support-extension（399ms）`＋`check-scheduler-boundary（105ms）`＝**504ms** |
| G2 | 负控制仍真红 | **通过** | `check-support-extension`：8 条 `NEG OK`（缺 binding／未知 id／重复 binding／空 on／handle 非函数／非扩展点条目被绑／`main.register` 自抛／**同一模块两条 binding**）；`check-scheduler-boundary`：3 条边界负控全红 |
| G3 | 文档步数 24→26 | **通过** | `gate-fast` 头注写明 26 步（〔TASK-REMEASURE-P0〕后为 27）；`REPORT-structure-support-batch1` 三处、`REVIEW-structure-support` 两处同步；历史运行输出保留并标「当时口径」 |

## 二 · H 组（扩展点真用一次）

**迁的模块**：`core/lifecycle.ts:createLifecycleModule`（T2 生命周期），目录条目 **`S07`「main.register(module)」**。
理由：零依赖、`on=['turn.open','turn.close']` 全是信号 id（`wireTriggerModule` 的折叠对它是恒等）、`emits: []`——54 条里最干净的。

**做法（A 路）**：

1. 目录 `S07` 加 `extensible: true`；
2. `core/support-dispatch.ts`：`SupportHandlerBinding` 增 `note?`／`enabled?(options)`；生产 `SUPPORT_BINDINGS = [S07→lifecycle]`（`enabled` 保留 `triggers.lifecycle === false` 的旧语义）；
3. `main.ts`：删掉 T2 的内联 `register`＋`notes`，改为 `registerSupportEntries(main, SUPPORT_BINDINGS, SUPPORT_ACTIONS, options)`；把扩展点条目**并进 `specs` 的报告面**（`wiring()`／`dispatch` 仍由 `specs` 现算，不另造第二张表）；登记循环跳过已由扩展点登记的项（按**模块 id**，不是目录 id）；
4. `ui-api-wired.ts`：撤掉上一批那个钩子（登记回到 `createWiredMain` 里，保证 lifecycle 仍是**第一个**登记、顺序不变）。

### 证据

```
$ git diff --numstat HEAD~1 HEAD -- app/src/core/main.ts
7	8	app/src/core/main.ts

$ node app/scripts/check-support-extension.mjs
  POS 假 main：register 调用=1；调度表 turn.open=["S99"]
  POS 真 createMain：dispatchTable=["S99","lifecycle"]；pump stopped=drained；handler 次数=1；lifecycle 片区已写=true
  POS 生产绑定：["S07→lifecycle"]
  NEG OK 同一模块两条 binding：[support] 条目「S99」的处理者登记失败：模块 id 重复登记
  POS lifecycle:false：不登记、也不进报告面
SUPPORT-EXTENSION PASS

$ node app/scripts/gate-fast.mjs
GATE-FAST PASS（88.3s；26 步）

$ node app/scripts/build-product.mjs
[10/10] 冒烟通过（三步：/health 200 → /v1/models 200 → /app/open 200）；服务已杀
[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。
```

- **只跑一次**：扩展点检查断言 `turn.open` 上 `lifecycle` 出现次数恰 1；负向「同一模块两条 binding」真拒。
- **真实产品路径**：`build-product` 第 10 步冒烟走的就是 `/app/open`，它**抓到过一次真 bug**——第一版循环用目录 id（`S07`）去跳过，而 `spec.id` 是模块 id（`lifecycle`）⇒ 双登记、冒烟 `HTTP 500 模块 id 重复登记：「lifecycle」`。改成按模块 id 跳过之后冒烟 200。这条出在真实装配路径上，`gate-fast` 抓不到，只有冒烟能抓。
- **顺序不变**：`registerSupportEntries` 在 `specs` 循环之前调用，扩展点条目在 `specs` 里仍排在原 T2 的位置（`specs` 第一项）⇒ `buildDispatch`／`carrierDispatch` 的次序与原实现一致。
- **H5**：`git diff --stat -- app/data` 空；`check-code-health ⑥`＝5 条写入口 PASS；`product/archives/index.json` 仍 `{current:null,list:[]}`。

### H6 基线（只收紧；唯一一次上调有据）

| 条目 | 改前 | 改后 | 方向 |
|---|---|---|---|
| `core/main.ts` | 3138 | **3137** | 收紧 |
| `adapters/ui-api-wired.ts` | 2242 | **2240** | 收紧（撤掉上一批的钩子） |
| `adapters/ui-api-wired.ts:createSignalBridge` | 480 | **479** | 收紧 |
| `core/support-catalog.ts` | 733 | **734** | **+1（S07 加 `extensible: true`）**——这是 H1 的必要动作，不是顺手放宽；阈值与判据未动 |

## 三 · 与派单 H3 的偏差（所有者已批 A 路）

H3 原文「`main.ts` 只允许删掉该模块原来那一处 `register`」。实际 `main.ts` 是 **7 增 / 8 删**：

- 删：T2 的内联 `register`（`specs.push`）＋`notes.set`（5 行）；
- 增：`registerSupportEntries(...)`（1 行）＋把扩展点条目并进 `specs` 报告面（1 行）＋import 调整（1 行）＋登记循环的跳过条件（改 1 行）。

原因在上一轮已核：`wiring()` 的四张表全由 `specs`／`registered` 现算，只删不加会丢 T2 那一行（`checklist` 可选列、`/app/open` 读数都会变）。
A 路只把"丢的那行"补回来，**pump／dispatch／io 一行未改，也没有第二张分派表**。

## 四 · 改动面

```
app/src/core/main.ts                   | 15 +++++----
app/src/core/support-dispatch.ts       | 40 +++++++++++++++----
app/src/core/support-catalog.ts        |  1 +
app/src/adapters/ui-api-wired.ts       |  2 --
app/scripts/check-support-extension.mjs | 60 +++++++++++++++++++++---
app/selfcheck/code-health-baseline.json| 16 +++++-----
```

## 五 · 残留

1. **`check-wiring.ts` 现在是红的（既存，与本单无关）**：它建库时没给 `MainDeps.cacheRoot` ⇒ `W1.6/W1.7/W2.3` 三条 FAIL（错误发生在 `createMain` 的注入校验，早于本单改的那一段）。它不在 `gate-fast`，需要另一单修。
2. 扩展点目前只有 1 条真实条目（T2）；其余 53 条仍内联。**不要**顺手迁第二条（派单 §三.1）。
3. `check-support-extension` 覆盖的是 `createMain` 路径，`createWiredMain` 的装配路径目前只有 `build-product` 冒烟在守——这次那个双登记 bug 正是它抓到的。若以后要进 `gate-fast` 常态守，得给 `check-wiring`／冒烟补一条轻量装配断言。

## 六 · 回滚

```bash
git revert f98d12d   # H：T2 回到内联登记
git revert d5c0c06   # G：两检退回手跑（gate 回 24 步）
```
