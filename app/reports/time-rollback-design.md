# 设计：时间贯穿处处留痕 ＋ 防回滚＝提高犯罪成本

**性质**：只设计、**不改任何代码**（本单写域＝本件 ＋ `_tmp/time-rb/**`）。每条给「**文件 L行号 原样句**」；拿不准入 §4「待所有者审」，不猜。
**所有者口径（逐字，本件展开它）**：「**时间应该贯穿始终，处处留痕。**」／「**与其严防死守，不如增加犯罪成本。系统时间同步会让试图回滚的用户很难受。**」
**已载前提**：时间与现实同步（`世界系统.md` L518）／空闲静默、被触发才更新（`app/reports/rebuild-blueprint.md` §1／§2）／tick 已删（`app/src/types/time.ts` L53–L55）。

---

## §1 时间贯穿清单（12 处：哪些写入／状态变化必须带时刻与来源）

**最小字段（全表统一，记作 M）**：`at`（本次时刻，真实 epoch 秒）／`source`（写入口 id，如 `POST /init/confirm`）／`prevFingerprint`（本处上一次的指纹）／`actor`（谁：`使用者`／`宿主`／`系统`）。**纯新增字段，不改既有键**（`world-persist.ts` L13–L15 已定「其余字节逐字不动」的口径）。

| # | 点位（出处） | 现状（原样句） | 该记的最小字段 |
|---|---|---|---|
| 1 | `app/src/adapters/ui-api.ts` **L307** 确认落盘 | 「`const worldPersisted = persistWorldAtConfirm(config.session, config.statePath);`」 | M ＋ `spliceKind` |
| 2 | `app/src/adapters/ui-api.ts` **L308** 确认时刻 | 「`config.session.confirmedAtEpochSeconds = Number.isFinite(at) && at > 0 ? at : 0;`」 | M；⚠️ 该时刻**只活在内存**（`ui-api.ts` L100「初始化会话（**内存态**…）」）⇒ **重启即丢** |
| 3 | `app/src/adapters/world-persist.ts` **L150** 唯一产品落盘 | 「`writeFileSync(statePath, hasBom ? `\uFEFF${next}` : next, 'utf8');`」 | M ＋ `sha256(before)`／`sha256(after)` ＋ L152 回读结论 |
| 4 | `app/src/adapters/record-file.ts` **L13–L14** 留档写出 | 「`writeFileSync(path, `${JSON.stringify(record, null, 2)}\n`, 'utf8');`」 | M（记录内已有 `at` 的场合不重复） |
| 5 | `app/src/adapters/ui-api.ts` **L244／L257／L267** 三个内存态写入 | 「`config.session.archive = archive;`」／「`config.session.compileFingerprint = fingerprint;`」／「`config.session.archive = null;`」 | M（**内存也要留痕**：回滚常表现为"重来一次"） |
| 6 | `app/src/adapters/ui-api.ts` **L256** 产物指纹 | 「`const fingerprint = createHash('sha256').update(text, 'utf8').digest('hex');`」 | M ＋ `fingerprint`（**确定性指纹不含时刻**，故必须并记 `at`） |
| 7 | `app/src/core/event/entry.ts` **L45** 事件入口读钟 | 「`const at = clock.now();`」 | M ＋ `anchorBefore`／`anchorAfter`／`elapsed`（`null` **不是 0**，L31–L32） |
| 8 | `app/src/core/event/anchor.ts` **L33–L34** 锚点推进 | 「`return now.epochSeconds >= previous.epochSeconds ? now : previous;`」 | **三次留痕**：正常推进／**倒流被吞**（`now < previous` 原样返回）／跨停机（`World系统.md` L353「离线期间可以由锚点精确重放」） |
| 9 | `app/src/adapters/local-service.ts` **L167–L170** 未鉴权拒绝 | 「`send(response, 401, { code: 'unauthenticated', reason: '未鉴权：拒绝（拒绝可见，且不留痕）' });`」 | M（⚠️ 与「处处留痕」正面冲突 ⇒ **§4-①**） |
| 10 | `app/src/core/authority/permissions.ts` **L134–L147** 开闸与拒 | 「`gate／reason 缺失 ⇒ 拒(不设默认值)`」／凭据「**真一次性**」 | M ＋ 结论文本；凭据**已有** `atEpochSeconds`（L113）**但一次性写不落账** |
| 11 | `app/src/core/numeric/dynamics.ts` **L95–L98** 幅度封顶 | 「`export function capImpactMagnitude(value: number, capC: number | null | undefined): Resolved<number> {`」 | **越限留痕** `clamp_trace{at, dim, raw, capped, rule}`（现「**只钳不留痕**」，`rebuild-blueprint.md` §6） |
| 12 | `app/src/core/shell/trace.ts` **L30／L47** 痕迹账本 | 「`usedAtEpochSeconds: input.atEpochSeconds`」／「`present: false, removedAtEpochSeconds: input.atEpochSeconds`」 | **已合规样本**（只增不删）；⛔ 缺**持久化**——`grep writeFileSync` 在 `core/shell/**` **0 命中** ⇒ 账本随进程消失 |

**计点口径（供独立核验）**：写入＝#1／#3／#4（3 处落盘）；状态变化＝#2／#5／#6／#7／#8／#10／#11（7 处）；拒绝面＝#9（1 处）；现成合规样本＝#12（1 处）⇒ **合计 12 处**。

## §2 「犯罪成本」三招（每招：怎么检测 ／ 检测到后什么现象）

**共同前提**：三招**全用 `fnv1a64` 链**（`core/compile/fingerprint.ts` L21／L78）——它自标「**这不是密码学哈希**」（L12–L13）⇒ 本设计**不承诺抗伪造**，只承诺「**伪造要动手，动手必留差**」（这正是「提高犯罪成本」而非「堵死」）。

**① 链式指纹**：每条留痕 `h_n = fnv1a64(canonicalize({...,prev: h_{n-1}}))`（`canonicalize` 见 L50）。
- **怎么检测**：从盘上账本**顺序重算整条链**，逐步比 `h_n`。
- **现象**：链在**第 k 条断** ⇒ 可指名「**回滚发生在第 k 条之后**」；**回滚的判据＝时刻回退或链断，不是文件被改**。

**② 只增计数器**：账本条目数 `n` 只增（现成口径 `core/shell/trace.ts` L10「条目**只增不删**；移走时**只把 `present` 置 false**」）。
- **怎么检测**：读 `n` ↔ 与链长比对；`n` 变小 ⇒ 回滚。
- **现象**：`n` 倒退＝**确定回滚**；`n` 同而链断＝**局部篡改**（两种处置不同，见 §4）。

**③ 外部时间锚**：每次事件入口（`event/entry.ts` L45 那一处）把 `{at, h_n}` 追加到**一份独立于状态文件之外**的锚记录（落点见 §3-机械项）。
- **怎么检测**：锚里最大 `at` ↔ 盘上账本最大 `at`；前者更大而后者变小 ⇒ **盘被回滚到锚之前**。系统时间与现实同步（`世界系统.md` L518）⇒ 锚只增，回滚**必然**与锚冲突。
- **现象**：这是**最贵的一招**——回滚者要同时改盘上账本、链、计数器、外部锚**四处且互相对上**。

## §3 不做的事（留证据 优于 堵死）

**明确不做**：① **不加密锁死用户自己的文件**——状态文件是用户的，加密锁死＝把所有权从他手里拿走（同族既有口径：`三部分架构.md` L741「**没有回滚,没有撤回,没有"我后悔了"。**」是**产品承诺**，不是文件权限）；② **不做隐写**（不把证据藏在图片/时序噪声里）——隐写要求「她知情不知细节」，而**藏起来的东西连所有者自己也读不到**，等于把审计能力一起藏掉；③ **不搞严防死守**（不拒绝启动、不熔断、不自动覆盖回用户的修改）。
**为什么「留证据」更优**：堵死是**单向门**——一次误判就把用户锁在自己的历史外面，且他一定会找到绕过（换机、改系统时间、重装），**绕过之后你连他知道什么都不知道**；留痕是**双向的**：正常使用零成本，只有「回滚」这一个动作会留下可见的差，而且**差是可解释的**（能说出第 k 条之后被动过）。⇒ 压力落在**证据**上，不落在**障碍**上。

## §4 发现回滚后的处置（**全部入待所有者审**）

**① 系统侧如何记账（机械可做）**：只记账、不惩罚、不自动修复。追加一条 `rollback_trace{at, detectedAt, kind: 链断/计数回退/锚越界, atEntry, expected, found}`；**账本本身只增不删**（同一口径 `trace.ts` L10）。**明写不在本单裁定**：发现回滚后**是否接受**这次回滚（保留在案＋继续）还是**拒绝启动**——两者都要所有者点头；判例参照 `team/spec-funcmod-outline.md` L83「**清掉＝替她删掉一段过去＝另一种读档**」。
**② 是否及如何让角色知晓（符合「知情不知细节」）**：**默认＝不告知、不注入**——机械层不替她说话（同族：`dimension-wall.ts` L170「留给她自己拒绝」）。**可选一条（需语义）**：把「这段空白**有多长**」作为**自然的 `Δt` 事实**交给她（`记忆系统.md` L383 的睡眠巩固本就吃 `Δt`），**不说"有人回滚了"** ⇒ 她知道**发生过间隔**，不知道**细节**。**是否需要开口判断＝未载 ⇒ 待所有者审**（§4-③）。

## §5 与现有机制的接合（机械 ／ 需语义）

| 现有机制（出处） | 接合方式 | 机械还是需语义 |
|---|---|---|
| 事件驱动更新（`core/event/entry.ts` L44–L50；`anchor.ts` L33） | 留痕写点**就在这一处**：`openEvent` 返回前追加锚记录 | **机械**（纯函数＋一次追加） |
| 空闲静默（`rebuild-blueprint.md` §1「无事件期间不计算、不写盘、不轮询」） | 三招都**只在事件到达时**跑；不给外部锚加任何定时器（该件 L11 已禁自走定时器） | **机械**（与静默不冲突） |
| 次元壁（`core/protection/dimension-wall.ts` L135／L159） | 回滚检测**不进次元壁**：它不是「世界法则级」事项；次元壁只管交互越界 | **机械**（不接；避免把两件事混成一件） |
| 「是否需要让她知晓」（§4-② 可选那条） | 语义过滤只给**参数**（`dimension-wall.ts` L47–L50「**它不决定拦不拦**」） | **需语义**（模型只给类别，规则决定） |
| 安全层 fail-closed（`core/safety/rules.ts` L15／L35–L44） | 「无条文／异常 ⇒ 一律拒」的既有口径**不得**被留痕路径放宽；账本读不到 ⇒ **如实报读不到**（`ui-api-world.ts` L33 的 `reason` 形状） | **机械** |
| 痕迹账本（`core/shell/trace.ts` L13–L24） | **正样本**：接口形状照用；缺的只是**落盘**＋`prevFingerprint` | **机械** |
| 产物指纹（`core/compile/fingerprint.ts` L12–L13 自标非密码学） | 链式指纹复用同一函数；**不升级为密码学哈希**（升级＝引依赖＝权限问题） | **机械** |

## §6 「时间铁则」草案（6 条，供所有者逐条裁）

1. **处处留痕**：任何写入与状态变化都必须带 `at` ＋ `source` ＋ `prevFingerprint`（§1 的 M）；**没有时刻的变化不存在**（沿用 `core/state.ts` L17–L19「**每一次状态更新都必须带时间戳**」）。
2. **只增不删**：账本条目与计数器**只增**；撤回只把 `present` 置 false（`core/shell/trace.ts` L10）。
3. **时间同步**：时刻一律取**事件到达时的真实钟**（`世界系统.md` L518）；**每次事件只读一次钟**（`event/entry.ts` L40「**钟只读一次**」）。
4. **倒流即留痕**：时刻倒退**不得静默吞掉**——`advanceAnchor`（`anchor.ts` L33）现在「原样返回」不记账 ⇒ 铁则要求**另记一条**。
5. **回滚不改写过去**：发现回滚 ⇒ **记一条 `rollback_trace`**，**不得自动修复、不得清零**（引 `team/spec-funcmod-outline.md` L83 判例）。
6. **不留痕的边界（未载，待裁）**：`local-service.ts` L7／L158／L168 的「**拒绝可见、且不留痕**」与第 1 条正面冲突 ⇒ **是"鉴权失败也不留痕"，还是"凡拒绝必留痕"**——本单不裁。

---

## 待所有者审（本单 5 处，全部未裁）

| # | 事项 | 为什么必须由所有者定 |
|---|---|---|
| ① | 「拒绝不留痕」vs「处处留痕」正面冲突（`local-service.ts` L7／L158／L168） | 两条都是已定口径，本单无权改任一条 |
| ② | 外部时间锚放在哪（状态文件内？旁挂文件？）与「空闲静默」的分寸 | 涉及**新建文件**与「不新增写入口」的既有约束（`ui-api.ts` L97）；且第 ③ 招是本设计里最贵的一招 |
| ③ | 发现回滚后**是否接受**这次回滚（保留在案＋继续）还是拒绝启动 | 谁为不可逆负责＝所有者 |
| ④ | 是否让角色知晓、以及**由谁判定**（机械默认不告知 vs 语义过滤） | 「知情不知细节」的**分寸**，且以不为代价（不以"引命案"为代价） |
| ⑤ | 链式指纹留痕的**存放位置**（沿用既有 `statePath` 的既有键，还是新建账本文件） | 触碰「不新建状态文件」的既有裁定（`world-persist.ts` L12） |

**证据等级**：全部为**代码实读＋资产原文**；**无外部文献**；**未跑任何改码**（本单只落文）。**计数口径**：时间贯穿点位 **12 处**、待审 **5 处**（见 `_tmp/time-rb/points-count.txt`，含负对照）。
