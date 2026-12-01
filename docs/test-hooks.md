# 测试入口清单（只在验证时用，默认不启）

产品代码里**只允许**存在下面这些"测试专用入口"。加新的必须满足三条：
① 不设变量时行为与改前**逐字相同**；② 命名直白、带 `PRODUCT_` 前缀；③ 写进本文件。

## 1. `PRODUCT_FAKE_FINISH_REASON`

| 项 | 说明 |
|---|---|
| 位置 | `app/src/adapters/model-local-endpoint.ts` |
| 作用 | 把一次模型调用的 `finish_reason` **替换**成给定值（如 `refusal`） |
| 为什么需要 | 「供应商拦截」这件事我们**不能命令它发生**；但"拦截发生之后我们怎么表现"必须可验。次元壁（`s15`）在模型调用之前，会把它拦掉，于是"次元壁放行 ∩ 供应商拒绝"这个窗口永远等不到 ⇒ 不注入就测不了 |
| 验证用例 | `PRODUCT_FAKE_FINISH_REASON=refusal` 起后端 ⇒ 真实一轮 `/turn` 应得：`messages` 为空、`refusalNotice = 用户的消息被世界拒绝了。`（＝`core/protection/refusal-visibility.ts:REFUSAL_ONE_SENTENCE`，单一出处）、`reply.refusal = true`、`gaps` 含 `refusal:refusal` |
| 口径 | 供应商拦截**归入次元壁**（所有者 2026-11-27）：对外只有次元壁那一句，不出现"服务商拒绝"这种第三类文案；提示走 `refusalNotice` 单独一格，**不塞进她的气泡** |

## 2. 不启服务、只跑判据的脚本（不属产品代码，但同样只用于验证）

| 脚本 | 验什么 |
|---|---|
| `app/scripts/creed-sim.mjs` | 信念链 ①征兆→②推荐→③选举→④计票→⑤升核心→⑥成长（两个场景，7/7） |
| `app/scripts/gate.mjs` | S1..S6 全面体检 |
| `_tmp/*-sim.mjs`（临时） | 解析器／窗口／编辑计划／拒答判据／标题等纯函数（各自带通过数） |

## 3. 明确**不做**的测试手段

- **不改世界状态来凑测试**：`snapshot.json` 的 `gates.wall` 等属于角色状态，改它等于改产品行为（曾尝试用副本绕开，因服务起不来而放弃）；
- **不造假数据**：夹具缺字段就补字段来源，补不出来就明说"验不了"，不用 0 或臆造值顶。
