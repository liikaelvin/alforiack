# 情绪熔断（甲）· 设计与实现方案（v2：用角色状态算，不加旋钮）

> 状态：**设计稿**（未实现）
> 日期：2026-12-06
> 修正：v1 加了 5 个可调参数，等于给产品加旋钮。v2 改为**全部从角色状态派生**，零新增配置。

---

## 一、它是什么

**熔断甲 = 情绪冲击的拮抗机制**：她情绪冲得太猛时，先冷一冷；温和几轮才退出，退到基线。

依据：`理论总纲.md` 第六章四「熔断：防她拉不回来」／`术语表.md` L466。

**与熔断乙区分**：`core/fuse.ts` 是乙（模型失败退基线），工程容错；本设计是甲（情绪安全阀），心理机制。

---

## 二、原则：不加旋钮，用她自己的数

**新增配置文件 = 0 个，新增参数 = 0 个。**

熔断的每一个判断，都从她**已经有的状态**推出来：

| 判断 | 从哪来（现有状态） |
|---|---|
| 该不该进熔断 | 本轮 `shock`（`shock.ts` 已有结论）＋ 她的情绪**离基线多远**（`character.emotion` vs `resting`，两样都在断面里） |
| 多近算"回到基线" | 她自己的**静息带宽**（静息值本身；断面 `resting` 已有） |
| 几次冲击进入 | 她自己的**惯性**（`inertia.beta_emo`，已在册；β 大＝反应慢＝要连几次冲击才进） |
| 几轮温和退出 | 由她的**衰减率**派生的回弹轮数（衰减慢＝回弹慢＝要更多轮温和） |
| 熔断期间回多快 | 用她**自己的衰减率**（`emo.decay_rate` 十维在册），熔断时**提前进入更快的回落档**，不新造数 |
| 什么算"温和" | 本轮推动量 **≤ 她的静息带宽**（即：这一句没把她推离静息超过她自己的带宽） |

**一句话**：熔断不靠配置，靠"她是谁、她现在在哪、她平时多慢/多快"。

---

## 三、机制（在她状态的坐标系里）

```
① 进入：本轮 shock == true
         且 她的情绪偏离基线 > 她自己的静息带宽
         （β 大的人：要连续 enterShocks 次才进，见下）

② 冷却：熔断中，情绪按她自己的衰减率「加速回落」（衰减率 × 回落加速档，
         加速档由 β 派生，不是常数）

③ 退出：连续 W 轮「温和」（推动量 ≤ 她的静息带宽）
         W = 从 decay_rate 派生（衰减越慢，W 越大）
         中途被打断 ⇒ 计数归零

④ 退出后：她的值落在基线附近（不瞬间归零，按衰减走到带宽内）
```

**不对称仍保留**（进入快、退出慢），但快慢由**她自己的 β / λ** 决定，不是配置。

---

## 四、状态放哪（现有文件，不新建）

**`character.fuse`**（断面 `snapshot.json` 的 `character` 块里加一格）

```json
"fuse": {
  "on": true,
  "enteredAt": 1796472000,
  "shockStreak": 1,
  "mildStreak": 2
}
```

| 字段 | 含义 |
|---|---|
| `on` | 是否在熔断 |
| `enteredAt` | 进入时刻 |
| `shockStreak` | 连续冲击计数（进熔断用） |
| `mildStreak` | 连续温和计数（退出用） |

**不新建文件**、不新建数据件——断面本来就有存状态的位置。

---

## 五、算法（每轮，纯函数）

```
输入：
  shock       本轮冲击结论（shock.ts）
  levels      她的十维情绪（断面 character.emotion）
  resting     她的静息（断面 resting）
  beta        她的惯性（在册 inertia.beta_emo）
  decay       她的衰减率（在册 emo.decay_rate）
  prev        上一轮 fuse 状态
  maxPush     本轮十维推动量的最大绝对值

派生（全部从输入算，不读配置）：
  bandwidth = |resting 距 0 的距离|            // 她自己的静息带宽
  enterShocks = ceil(beta / bandwidth)          // β 大 ⇒ 要多几次冲击
  mildRounds = ceil(1 / decay)                  // 衰减慢 ⇒ 要多几轮温和

一、shock == true 且 |level − resting| > bandwidth：
    shockStreak += 1；mildStreak = 0
    若 shockStreak >= enterShocks ⇒ on = true
   否则：
    shockStreak = 0
    若 on：
      maxPush <= bandwidth ⇒ mildStreak += 1，否则 mildStreak = 0
      若 mildStreak >= mildRounds ⇒ on = false

二、on == true 时：本轮情绪回落用 decay × (1 + beta)（她自己的两个数组合，不加新系数）
    否则：常态 decay

输出：{ on, entered, exited, shockStreak, mildStreak, bandwidth, enterShocks, mildRounds }
```

**注**：`ceil(beta / bandwidth)`、`ceil(1 / decay)`、`decay × (1 + beta)` 三个式子都是**团队构造·可调**（写在注释里），但它们**只吃已有数**，不新增可调项。

---

## 六、接线点

| # | 位置 | 做什么 | 改动量 |
|---|---|---|---|
| 1 | `app/src/core/numeric/fuse-emotion.ts` | 纯函数：上节算法（零 I/O） | 新建 |
| 2 | `app/src/core/pipeline.ts` s6 | 读 fuse 状态 → 回落速率用熔断档 | 小改 |
| 3 | `app/src/core/pipeline.ts`（s5→s6） | 每轮调判定 → 写回断面 | 小改 |
| 4 | `app/src/adapters/snapshot-entry.ts` | `character.fuse` 落盘/读取（断面本来就有写回路径） | 小改 |
| 5 | `app/src/adapters/prompt-layers-wire.ts`（可选） | 熔断状态要不要进提示词 | 待定 |
| 6 | `app/scripts/check-fuse-emotion.mjs` | 自检 | 新建 |

**不新建数据件、不新建配置文件。**

---

## 七、与现有模块的关系

| 模块 | 关系 |
|---|---|
| `shock.ts` | 熔断读它的结论（`shock` 布尔），不自己判冲击 |
| s6 情绪推进 | 熔断中回落速率换档（用她自己的 β/λ） |
| 记忆原子 / 信念门 | 不受影响 |

---

## 八、验收（自检要覆盖）

1. **零新增配置**：全仓 `fuse-emotion.json` 不存在；算法只吃现有状态（静态扫描：本模块不读数据件）
2. **进入**：β 小的角色 1 次冲击进；β 大的要 `enterShocks` 次
3. **温和累积**：连续 `mildRounds` 轮温和 ⇒ 退出；中途打断 ⇒ 归零
4. **退出落点**：退出那轮值在基线带宽内
5. **回落速度**：熔断中衰减 > 常态（同输入数值比）
6. **状态往返**：`character.fuse` 落盘可往返；缺 ⇒ 视为未熔断且记 gap
7. **确定性**：同输入同状态 ⇒ 逐位相同
8. **纯函数**：`fuse-emotion.ts` 零 I/O、零 `Math.random`

---

## 九、待你定的（只剩这些，不是数值旋钮）

1. **熔断状态要不要写进提示词**（让她"表现得缓过来"）——写的话文本怎么说？
2. **要不要在界面/日志可视**（排查用）
3. **`ceil(beta / bandwidth)` 这类派生式**你认不认；不认的话，你给一条你想要的式子（仍然只吃现有数）

---

## 十、工作量

| 部分 | 估时 |
|---|---|
| 纯函数 + 派生式 | 1–2 小时 |
| 接 s6 + 断面写回 | 1–2 小时 |
| 自检 8 条 | 1 小时 |
| 门禁 + 构建 + 端到端 | 1 小时 |

**半天。**
