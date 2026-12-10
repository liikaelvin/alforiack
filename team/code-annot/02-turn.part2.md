# 第 2 站 · `app/src/core/turn.ts` · 第 2 段（这段干了什么）

- 站号：第 2 站（`app/src/core/turn.ts`，一次回合调了谁）；站序对齐 `team/CODE-WALK.md`。
- 本文件**只有第 2 段**：只讲行为（输入 → 处理 → 输出 → 调用关系 → 异常面），**不引理论、不评价好坏、不重抄代码**。
- 分块＝第 1 段（`02-turn.part1.md`）的同一套 20 块，块头逐字沿用其 `文件:起-止` 与 `sha256_16`，便于第 4 段逐块对齐。
- 源文件 sha256 ＝ `a22563625582703e14674b2ac81844aab1c1149fb83ac1f351c9d1f7c03cbcd3`（405 行）。

## 全局：这个文件一共调了谁

| 被调模块（运行时 import） | 用到的导出 | 在哪一块被调用 |
|---|---|---|
| `./numeric/window-stats.js` | `computeWindowStats` | 块 16 |
| `./numeric/window-drift.js` | `evaluateWindowDrift`、`isHelplessnessPattern` | 块 16 |
| `./injection.js` | `assembleInjection` | 块 19 |
| `./expression-derivation.js` | `deriveExpressionProfile`、`emotionStrengthOf` | 块 18 |
| `./perception/world-brief.js` | `worldBriefOf`（该文件本身只是把 `../world/context-brief.js` 的 `worldBriefOf` 转出口） | 块 19 |
| `./numeric/affection-impact.js` | `detectImpact`、`affectionStep` | 块 17 |
| `./numeric/affection-state.js` | `loadAffectionState` | 块 17 |
| `./memory/forgetting-state.js` | `forgettingOfLibrary`、`loadForgettingCurve` | 块 19 |
| `./time.js` | `DeltaT`（静态方法 `between`） | 块 19 |
| `./protection/dimension-wall.js` | `createSemanticFilterFromModel` | 块 20 |
| `./protection/refusal-turn-gate.js` | `gateUserTurn`（内部再转 `gateRefusedTurn` → `crossDimensionWall`） | 块 20 |
| `./protection/refusal-visibility.js` | 常量 `REFUSAL_CARRIER` | 块 20 |
| 端口 `../ports/clock.js` | `deps.clock.now()`（由宿主注入） | 块 19 |
| 端口 `../ports/llm.js` | `deps.llm.complete(request)`（由宿主注入） | 块 16；另在块 20 被 `createSemanticFilterFromModel` 拿去建语义过滤 |

其余 `import`（块 2 中的 `import type`）只参与编译期类型检查，编译后不产生运行时依赖。

---

### 块 1 · app/src/core/turn.ts:1-12（sha256_16=ca01fcddde49d751）

#### 2 这段干了什么
- 输入 → 无。本块是文件头注释，不含可执行语句。
- 做了什么（≤5 条，人话）→ ① 声明本模块职责＝「一句话进来 → 注入 → 一次模型调用 → 一句话出去」；② 声明本模块只使用 `Llm` 与 `ClockSource` 两个端口；③ 声明不使用定时端口与存储端口；④ 声明时间输入只有两个来源：`ClockSource.now()` 与宿主给的 `TurnInput.deadline`。
- 输出 → 无返回值、无副作用。
- 谁调用它 / 它调用谁 → 不被调用、不调用任何模块；内容只供人读。
- 异常面：无（注释不参与执行）。

### 块 2 · app/src/core/turn.ts:14-38（sha256_16=3e07c2a691ecc1e0）

#### 2 这段干了什么
- 输入 → 无入参；本块是模块的 import 区，ESM 加载时执行。
- 做了什么（≤5 条，人话）→ ① 绑定 12 个模块的**值**导出（`computeWindowStats`、`evaluateWindowDrift`／`isHelplessnessPattern`、`assembleInjection`、`deriveExpressionProfile`／`emotionStrengthOf`、`worldBriefOf`、`affectionStep`／`detectImpact`、`loadAffectionState`、`forgettingOfLibrary`／`loadForgettingCurve`、`DeltaT`、`createSemanticFilterFromModel`、`gateUserTurn`、`REFUSAL_CARRIER`）；② 其余 20 余条是 `import type`，只在类型层生效，编译后擦除；③ 模块加载时**不执行**这些模块里除顶层以外的工作（只取导出引用）。
- 输出 → 无返回值；效果是本模块作用域里出现上述绑定。
- 谁调用它 / 它调用谁 → Node/打包器解析本文件时执行；它把上表 12 个模块拉进依赖图。
- 异常面：任一相对路径解析失败 ⇒ 加载期抛 `ERR_MODULE_NOT_FOUND`（含 `import type` 的解析同样在编译期要求路径存在）。

### 块 3 · app/src/core/turn.ts:40-63（sha256_16=913e901e8d02f33f）

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明「一轮窗口样本的入参」形状：`emotionValues`（十维取值）、`history`（旧样本，旧的在前）、`atEpochSeconds`（本回合事件的真实时刻，秒）、`config`（窗口配置）、`levels`（判定线，可为 `null`）；② 全部字段 `readonly`；③ `levels` 类型写成 `WindowLevels | null`，即允许显式「没有判定线」；④ 无默认值、无运行时校验。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被本文件 `TurnInput.window` 用作字段类型；其实例字段在块 11（`collectWindowSamples`）与块 16（`computeWindowStats` 等）被读取。
- 异常面：无运行时行为，不会抛。

### 块 4 · app/src/core/turn.ts:65-71（sha256_16=2fd2d632b5b3c7c6）

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明窗口步的产出形状：`samples`（本轮样本串）、`stats`、`effects`、`helplessness`；② 后三者都是 `Resolved<…>`，即「已定／未定」二态包装；③ `effects` 的元素是 `{target, direction: 1 | -1}`；④ 不携带历史。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被块 16 的 `modelStep` 返回值与块 14 的 `TurnResult.window` 使用；`window` 为 `undefined` 时表示窗口步没跑。
- 异常面：无运行时行为。

### 块 5 · app/src/core/turn.ts:73-88（sha256_16=37ca52410a140aec）

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明感情步的入参：`emotion`（十维取值）、`resting`（静息值）、可选 `paths`（`s4`／`approved` 两个数据件路径覆盖）；② 注明这两个数值字段由调用方提供；③ `paths` 省略时由下游 `loadAffectionState` 回落到 `app/data/*`。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被 `TurnInput.affection`（块 9）引用，实例传给块 17 的 `affectionStepOf`。
- 异常面：无运行时行为。

### 块 6 · app/src/core/turn.ts:89-99（sha256_16=3c0627a7157dbaea）

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明感情步的读数：`classId`、`current`（前）、`after`（后）、`changed`、`impact`、`deltas`、`consolidation`、`gaps`；② 三个字段直接复用下游类型（`AffectionStepResult['changed']`／`['consolidation']`、`ImpactFinding`），不另立结构。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 是块 17 `affectionStepOf` 的返回类型，也是块 15 `TurnResult.affection` 的类型。
- 异常面：无运行时行为。

### 块 7 · app/src/core/turn.ts:101-127（sha256_16=c935afc92e135486）

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明表达派生的入参：必填 `upstream`（上游取值表），可选 `weights`（`null` 也允许）、`apprImportance`、`perceptionLandingE`、`addressThresholds`、`emotionStrength`、`fuse`；② 每个可选字段都写明「省略时下游用什么」——`weights` 省略／`null` ⇒ 等分权重、`fuse` 真 ⇒ 六维取基线、`emotionStrength` 省略 ⇒ 取十维最大值；③ 本块不写死任何阈值。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被 `TurnInput.expression`（块 10）引用，实例在块 18 `expressionOf` 中按键读取。
- 异常面：无运行时行为。

### 块 8 · app/src/core/turn.ts:129-154（sha256_16=1f3c22953f2e74af）

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明 `TurnInput` 的前半：`archive`、`state`、`sentence`、`constraint`、`deadline`、可选 `window`（类型为块 3 的 `TurnWindowInput`）；② 明确 `deadline` 收的是**绝对时刻**（`Timestamp`），不收秒数；③ 全部 `readonly`。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 是 `runTurn`（块 19／20）的第二入参类型。
- 异常面：无运行时行为（字段缺失是编译期错误，不是运行时抛错）。

### 块 9 · app/src/core/turn.ts:155-184（sha256_16=b506015bfce7f319）

#### 2 这段干了什么
- 输入 → 无（类型声明；本块是 `TurnInput` 的续体）。
- 做了什么（≤5 条，人话）→ ① 追加可选字段 `world`（`WorldBriefInput`）、`affection`（块 5 类型）、`forgetting`（内联对象：`library` 必填、`threshold` 可选、`curve` 可选）；② `forgetting.curve` 省略 ⇒ 运行时由块 19 调 `loadForgettingCurve()` 读批准文件；③ `threshold` 省略 ⇒ 下游只给遗忘度数、模糊判定留未定。
- 输出 → 无；只产生类型片段。
- 谁调用它 / 它调用谁 → 同块 8，属 `TurnInput`。
- 异常面：无运行时行为。

### 块 10 · app/src/core/turn.ts:185-198（sha256_16=107fd1f4b17e3bb3）

#### 2 这段干了什么
- 输入 → 无（类型声明；本块收尾 `TurnInput` 并闭合接口）。
- 做了什么（≤5 条，人话）→ ① 追加可选 `expression`（块 7 类型）与可选 `wall`（`{category?: WallCategory, passphrase?: string}`）；② `wall` 只是「声明类别与口令」，**不是开关**：省略也要过壁；③ 声明 `passphrase` 一出现即被拒的行为落在被调方（块 20 透传，判定在 `dimension-wall`）。
- 输出 → 无；只产生类型片段。
- 谁调用它 / 它调用谁 → 同块 8；其 `wall` 字段只在块 20 被读取。
- 异常面：无运行时行为。

### 块 11 · app/src/core/turn.ts:200-207（sha256_16=1347686dd778cdc0）

#### 2 这段干了什么
- 输入 → `TurnWindowInput`（`history` 数组、`atEpochSeconds`、`emotionValues`）。
- 做了什么（≤5 条，人话）→ ① 取 `history` 最后一项；② 没有历史 ⇒ 轮号取 `1`，否则取 `last.roundIndex + 1`；③ 新样本的 `atEpochSeconds` 直接取入参 `input.atEpochSeconds`，**不做任何加一**；④ 用展开运算返回「旧样本串 + 新样本」的新数组，不改原数组。
- 输出 → 新的 `readonly WindowSample[]`，长度＝`history.length + 1`。
- 谁调用它 / 它调用谁 → 只被块 16 的 `modelStep` 调用；自身不调用别的模块（纯内存运算）。
- 异常面：不抛。`history` 为空数组时走 `undefined` 分支；`history` 缺失（`undefined`）会因取 `.length` 抛 `TypeError`，但类型上不允许。

### 块 12 · app/src/core/turn.ts:209-221（sha256_16=a340dad2cc3a9f44）

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明 `TurnDeps`：必填 `llm`、必填 `clock`、可选 `semantic`；② 三个字段全 `readonly`；③ 不引入任何实现，端口实现由宿主注入。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被 `runTurn`／`modelStep` 用作第一入参类型；运行时实际读取点是 `deps.clock.now()`（块 19）、`deps.llm.complete`（块 16）、`deps.semantic ?? createSemanticFilterFromModel(...)`（块 20）。
- 异常面：无运行时行为。

### 块 13 · app/src/core/turn.ts:223-237（sha256_16=ba379fddfcfa3103）

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明被拒时对外暴露的四条字符串：`userText`、`signal`、`carrier`、`oneSentence`；② 四个字段都是 `string`，不含 `reason`／`code`／`payload` 之类的细节字段。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 是块 14 `TurnResult.refusal` 的类型；实例在块 20 被构造（`carrier` 取自 `REFUSAL_CARRIER`，另三条取自 `gateUserTurn` 的返回）。
- 异常面：无运行时行为。

### 块 14 · app/src/core/turn.ts:239-256（sha256_16=1b2422ea89e45800）

#### 2 这段干了什么
- 输入 → 无（类型声明；本块是 `TurnResult` 前半）。
- 做了什么（≤5 条，人话）→ ① 声明结果前 8 个字段：`startedAt`、`deadline`、`budget`（`DeltaT`）、`injection`、`request`、`response`、`refusal`（`TurnRefusal | null`）、`window`（`TurnWindowResult | undefined`）；② 把注入内容、下传请求、模型回答都留在返回值里，供调用方取证；③ 注明被拒时 `response` 放的是用户可见那一句。
- 输出 → 无；只产生类型片段。
- 谁调用它 / 它调用谁 → 是 `runTurn` 的返回类型；字段值在块 19（`startedAt`／`budget`／`injection`／`request`）与块 20（`response`／`refusal`／`window`）填充。
- 异常面：无运行时行为。

### 块 15 · app/src/core/turn.ts:257-271（sha256_16=2a103a6cf66dee6d）

#### 2 这段干了什么
- 输入 → 无（类型声明；`TurnResult` 后半，闭合接口）。
- 做了什么（≤5 条，人话）→ ① 追加四个可选读数：`world`、`forgetting`、`affection`、`expression`，类型都是 `X | undefined`；② 四个字段分别对应块 19／17／18 的产出；③ 被拒时 `affection` 也为 `undefined`（块 20 的赋值条件）。
- 输出 → 无；只产生类型片段。
- 谁调用它 / 它调用谁 → 同块 14，属 `TurnResult`。
- 异常面：无运行时行为。

### 块 16 · app/src/core/turn.ts:273-296（sha256_16=76ce63eab210c607）

#### 2 这段干了什么
- 输入 → `deps: TurnDeps`（用 `deps.llm`）、`input: TurnInput`（用 `input.window`）、已构造好的 `request: LlmRequest`。
- 做了什么（≤5 条，人话）→ ① 先 `await deps.llm.complete(request)`，拿到 `response`（**这是本轮唯一一次模型调用**）；② 若 `input.window` 为 `undefined`，`window` 直接是 `undefined`，跳过整个窗口步；③ 给了窗口 ⇒ 先 `collectWindowSamples(input.window)` 追加本轮样本，再 `computeWindowStats(samples, input.window.config)` 算统计；④ 判 `usable = stats.status === 'resolved' && levels !== null`：可算 ⇒ 调 `evaluateWindowDrift(stats.value, levels)` 与 `isHelplessnessPattern(stats.value, levels)`，不可算 ⇒ 两处都填同一个 `{status:'undetermined', reason:…}` 对象；⑤ 返回 `{ response, window }`。
- 输出 → `Promise<{ response: string; window: TurnWindowResult | undefined }>`。
- 谁调用它 / 它调用谁 → 只被块 20 以回调 `() => modelStep(deps, input, request)` 交给 `gateUserTurn`；它调 `deps.llm.complete`、`collectWindowSamples`（块 11）、`computeWindowStats`、`evaluateWindowDrift`、`isHelplessnessPattern`。
- 异常面：`deps.llm.complete` 被 reject ⇒ 本函数无 `try`，拒绝原样上抛给 `gateUserTurn` → `runTurn` 的调用方；`computeWindowStats`／`evaluateWindowDrift`／`isHelplessnessPattern` 抛错同样上抛。模型失败时窗口步不执行（先 await 后判 `input.window`）。

### 块 17 · app/src/core/turn.ts:298-317（sha256_16=e73d34c8b08c05f1）

#### 2 这段干了什么
- 输入 → `TurnAffectionInput`：`emotion`、`resting`、可选 `paths`。
- 做了什么（≤5 条，人话）→ ① `loadAffectionState(input.resting, input.paths ?? {})` 取初值／基线／区间／`theta`／`capC`／`regressionRate`／`beta`／`gain`／`classId`；② `detectImpact(...)`：传 `emotion`、`theta`、`capC`、当前 `aff_attach_anx`／`aff_attach_avo`，并把 `shift`／`rise`／`steps` 三个调制入参写死为 `null`；③ 冲击结果非 `resolved` ⇒ `throw new Error('冲击检测未定:…')`；④ `affectionStep(...)` 算六维一步（`push` 传 `null`）；⑤ 非 `resolved` ⇒ `throw new Error('感情六维一步未定:…')`；⑥ 组装 8 字段读数返回，`deltas` 缺省取 `{}`。
- 输出 → `TurnAffectionResult`（同步返回，非 Promise）。
- 谁调用它 / 它调用谁 → 只被块 20 的 `runTurn` 调用；它调 `loadAffectionState`、`detectImpact`、`affectionStep`。
- 异常面：两处显式 `throw`（信息里带下游 `reason`）；`loadAffectionState` 读文件失败（路径不存在／JSON 坏）时其自身错误上抛；本函数不吞任何异常。

### 块 18 · app/src/core/turn.ts:319-345（sha256_16=c258ef1e0d270aec）

#### 2 这段干了什么
- 输入 → `TurnInput`：读 `input.state.emotion`、`input.state.expression`、`input.expression`（`upstream`／`weights`／`apprImportance`／`perceptionLandingE`／`addressThresholds`／`emotionStrength`／`fuse`）。
- 做了什么（≤5 条，人话）→ ① 合并上游：`{...state.emotion, ...input.expression?.upstream}`，显式入参覆盖状态文件那份；② 合并结果为空对象 ⇒ 立即返回 `undefined`（调用方沿用落盘六维）；③ `fuse === true` ⇒ 直接返回 `profile: state.expression` ＋ `addressRoute {hit: 3, reason: …}` ＋ 一条 `gaps`，**不调** `deriveExpressionProfile`；④ 否则调 `deriveExpressionProfile`，`weights` 用 `?? null`，`emotionStrength` 用 `?? emotionStrengthOf(upstream)`。
- 输出 → `ExpressionDerivationResult | undefined`。
- 谁调用它 / 它调用谁 → 只被块 19 的 `runTurn` 调用；它调 `deriveExpressionProfile`、`emotionStrengthOf`（熔断分支下两者都不调）。
- 异常面：不显式抛；`deriveExpressionProfile`／`emotionStrengthOf` 的异常原样上抛。

### 块 19 · app/src/core/turn.ts:347-374（sha256_16=d3bf6864a3e5c6e0）

#### 2 这段干了什么
- 输入 → `deps: TurnDeps`（`clock`）、`input: TurnInput`（`archive`／`state`／`sentence`／`constraint`／`deadline`／`world`／`forgetting`）。
- 做了什么（≤5 条，人话）→ ① `startedAt = deps.clock.now()`，`budget = DeltaT.between(startedAt, input.deadline)`（两个绝对时刻相减）；② `input.world` 有 ⇒ `worldBriefOf(input.world)`，无 ⇒ `undefined`；③ `input.forgetting` 有 ⇒ `forgettingOfLibrary(library, startedAt.epochSeconds, curve ?? loadForgettingCurve(), threshold)`，无 ⇒ `undefined`；④ `expressionOf(input)` 得 `expression`，非空则把 `{...input.state, expression: expression.profile}` 作为注入用的状态，空则原样用 `input.state`；⑤ `assembleInjection(archive, injectedState, constraint, world?.section)` 得 `injection`，再拼 `request = { system: injection.text, messages:[{role:'user', content: sentence}], deadline }`。
- 输出 → 本块只算局部变量，函数体在块 20 继续；本块结束时还没有任何模型调用、也没有过壁。
- 谁调用它 / 它调用谁 → 由宿主／上层调用 `runTurn` 时执行；本块调 `deps.clock.now`、`DeltaT.between`、`worldBriefOf`、`forgettingOfLibrary`、`loadForgettingCurve`、`expressionOf`（块 18）、`assembleInjection`。
- 异常面：`clock.now()` 抛错 ⇒ 直接上抛；`worldBriefOf`／`forgettingOfLibrary`／`loadForgettingCurve`／`assembleInjection`／`expressionOf` 的异常均未捕获，原样上抛（`loadForgettingCurve` 只在 `forgetting.curve` 省略时才会读文件）。

### 块 20 · app/src/core/turn.ts:375-404（sha256_16=824c619b8453c01c）

#### 2 这段干了什么
- 输入 → 块 19 算出的 `request`／`injection`／`world`／`forgetting`／`expression`／`startedAt`／`budget`，以及 `input.wall`、`deps.semantic`、`input.affection`。
- 做了什么（≤5 条，人话）→ ① `await gateUserTurn(壁请求, 壁依赖, () => modelStep(deps, input, request))`：壁请求的 `category` 取 `input.wall?.category ?? '其它'`、`payload`＝`sentence`、`atEpochSeconds`＝`deadline.epochSeconds`，`passphrase` **仅当非 `undefined` 时**才放进对象；壁依赖的 `semantic` 取 `deps.semantic ?? createSemanticFilterFromModel(deps.llm, deadline.epochSeconds)`；② 得 `gated`（`{decision, refused, userText, face, turn}`）；③ `affection`：`gated.turn === null`（被拒）或 `input.affection === undefined` ⇒ `undefined`，否则调 `affectionStepOf(input.affection)`；④ 先拼 `base`（`startedAt`／`deadline`／`budget`／`injection`／`request`／`world`／`forgetting`／`affection`／`expression`）；⑤ 被拒 ⇒ 构造 `refusal`（`userText`＝`gated.userText`，`signal`／`oneSentence` 从 `gated.face` 取、`face === null` 时给 `''`，`carrier`＝`REFUSAL_CARRIER`），返回 `{...base, response: gated.userText, window: undefined, refusal}`；放行 ⇒ 返回 `{...base, ...gated.turn, refusal: null}`（`response`／`window` 来自 `modelStep`）。
- 输出 → `Promise<TurnResult>`；两条互斥出口：被拒时 `refusal` 有值、`window` 恒为 `undefined`、`response` 是那句用户可见文案；放行时 `refusal` 为 `null`。
- 谁调用它 / 它调用谁 → 本块属 `runTurn` 函数体（`export async function`，由宿主调用）；调 `gateUserTurn`（其内转 `crossDimensionWall`，壁内可能调 `deps.llm`）、`createSemanticFilterFromModel`、`modelStep`（块 16，仅放行时）、`affectionStepOf`（块 17，仅放行且给了 `affection` 时）、常量 `REFUSAL_CARRIER`。
- 异常面：壁或语义过滤抛错 ⇒ 从 `gateUserTurn` 上抛，`runTurn` 拒绝；`modelStep` 内 `llm.complete` 拒绝同样冒到 `runTurn` 调用方；`affectionStepOf` 的两处 `throw` 在放行路径上会把整个 `runTurn` 打掉（不在 `try` 内）。
