# 工作摘出 · 三方形状（规格 v1）

> 所有者 2026-11-28 裁定（逐字）：
> 「把工作这块完整的摘出来。不用她干活，专注于陪伴这种的任务。干活，让 DSH 中的一个 agent 跟她对话，像是请老师帮忙这样的」
> 「worker 直接整个删掉。不要了。用哪个 agent 也无所谓，谁来了都能胜任。」
> 「形状很简单：把角色，用户，还有那个会话当成完全独立的三个人去看」
> 「她当然可以在和用户的对话界面上留下一句：你等一下我找人帮帮忙。转头给挂接在 dsh 中的一个会话（用户提前指定）。当然，用户想看也是能看到的。」

本件取代：`spec-worker-protocol.md`／`spec-worker-protocol-v2.md`／`spec-hands-workmemory.md`（都作废，见 §六）。

---

## §一 · 三方

| 方 | 是谁 | 自己有什么 | 与别人 |
|---|---|---|---|
| **用户** | 人 | 自己的界面 | 跟她说话 |
| **她** | 角色，只做陪伴 | 心云／认知层／此刻状态（三块地方） | 跟用户说，也跟第三方说 |
| **第三方** | 挂接的会话里的 agent | 自己的会话、自己的工具、自己的上下文 | 只说，不共享任何数据 |

三条铁则：

```
① 三方各自独立，**只靠说话传递信息**：没有共享上下文，没有"她的手"这种吞并关系
② 她不做工作：活的执行、步骤、失败，一律与她无关（她只需要知道"办没办成"）
③ 用户面只有她的话；第三方那侧**产品既不显示、也不做「展开看」**——用户想看就自己打开 DSH，那会话本来就在那里（与"我们自己不看日志"同一个道理）
```

## §二 · 交接那一刻

```
她说一句（例：「你等一下，我找人帮帮忙。」）
  ⇒ 平台把她要说的事转给**挂接的那个会话**
  ⇒ 对方的回话，像用户说话一样成为一条消息进她的对话
  ⇒ 她按当时的状态决定怎么说、说不说
```

四条口径：

```
① **转述**，不转发：她用自己的话说一遍（人请人帮忙本来就会说一遍）。
② **先说再做**：那句话先出，不等对方；不阻塞她的对话轮。
③ 回话的形状＝一条消息（与用户说话同性质，不需要新的"上报管道"）。
④ **可以来回几轮**：她与第三方在同一个会话里对话，可以先问、再追问（见 §七）。
```

## §三 · 会话挂接

```
① 由**用户提前指定**：配置项＝一个会话（换人＝改配置，不改代码）。
② 用哪个 agent 无所谓：不要求专门 preset、不要求专门协议、不要求它会吐 JSONL。
③ 因此 `dsh-xinyun-worker` 插件、`preset-worker`、19388 端口**全部删除**。
```

## §四 · 摘出清单（实现时一件不留）

| 类 | 对象 |
|---|---|
| 代码 | `app/src/adapters/worker-client.ts`／`worker-dispatch.ts`／`worker-dispatch-wire.ts`／`worker-events.ts`；`app/src/core/worker/**`（protocol／dispatch-decide） |
| 插件 | `product/desktop/worker-plugin/` 整包；`cordis.patch.yml` 三条 insert；`~/.dsh/profiles/desktop/node_modules/dsh-xinyun-worker/` 整目录 |
| 运行残留 | `product/app/runtime/worker/`（progress／worklog） |
| 数据与函数 | `app/data/self-act-weights.json`；`core/memory-free/self-act.ts`；`core/init/self-act-data.ts` |
| 规格 | `spec-worker-protocol.md`／`spec-worker-protocol-v2.md`／`spec-hands-workmemory.md`／`spec-async-parallel.md` |
| 看板 | B-03（异步并行）、`t-mx092814-tuu2x7`（worker 事件推送）随之作废 |

**执行状态（2026-11-28，逐项已落地并复查）**

```
代码     ✅ 7 个文件已删（adapters/worker-*×4、core/worker/**×3）；app/src＋app/scripts 里
        worker-dispatch|worker-client|worker-events|PRODUCT_WORKER_URL|19388|core/worker/ ⇒ 0 命中
插件     ✅ product/desktop/worker-plugin/ 整包已删；~/.dsh/.../dsh-xinyun-worker/ 已删
        ⚠ profile 的 package.json 里还留着两处死引用（L25 依赖、L42 bundles），属 ~/.dsh 仅供所有者改
运行残留 ✅ product/app/runtime/worker/ 已删
数据函数 ✅ 三个文件已删；self-act-weights|selfActPush|pushOfSelfAct|judgeSelfAct ⇒ 0 命中
        （「自主行动」触发器 core/self-act.ts 等一件未动）
规格     ✅ 四份顶部已标作废并指向本件
看板     ✅ 两张卡 canceled ＋ 作废评论（卡都留着）
门铃     ✅ product/desktop/handoff-plugin/ 已写、离线自检 14/14；已复制到插件目录（同哈希）
        ⚠ 差所有者：profile package.json 注册两行 ＋ 重载宿主 ⇒ 才有 19390 与真机读数
```

## §五 · 保留

```
她的工具四件：查心云／查认知层／查日记／贴便签
三块地方（心云／认知层／此刻状态）、三层语域、读写走请求（`spec-tool-gateway.md` 保留，删「手」那两列）
陪伴侧一切：情绪、关系、主动开口
```

## §六 · 与旧规格的冲突（明说，不悄悄改）

| 旧件 | 处理 |
|---|---|
| `spec-worker-protocol`（v1／v2） | **作废**：执行器协议不存在了 |
| `spec-hands-workmemory` | **作废**：「她的手」与工作记忆窗口都不存在了 |
| `spec-async-parallel` | **作废**：没有多任务在跑；"她边等对方回话边说话"是另一件事，未载 |
| `self-act`（五个终态推动） | **作废**：没人替她干活 ⇒ 没有"她干完的感受"。（她自己的自我行为是否另有用途＝未载） |
| `spec-tool-gateway` | **保留**，但权限矩阵里删掉「手读／手写」两列，只剩她 |
| `spec-her-tools` | 六件 → **四件** |

## §七 · 已定（所有者 2026-11-28，一次性定完）

```
① 回话**可以来回几轮**：她与第三方在同一个会话里对话，可以先问、再追问；
   不设"一次委托只回一条"，也不为多轮另加机制（就是同一个会话里继续说话）。
② **她可以主动去找第三方**：不限于用户提了要求；她觉得需要帮忙就去。
   每次去找之前仍**先在界面上留一句**（所以用户看得见她在找人）。
③ **一档案一套**：每个档案指定自己的那个会话；不同档案**不共用**同一个第三方
   （否则"老师"会把别人家的事记混）。换人＝改该档案的配置，不改代码。
```

本件范围内**无未定项**。

---

## §八 · 接法（2026-11-29 落地，逐处可查）

三方形状没变；这一节只写**线怎么接**，给下一轮省掉重新摸索。

```
① 她的那一行（协议，字面唯一出处 `core/handoff-request.ts`）
   台词里单独一行：〔找人〕要办的那件事         ← 当「字」
                  〔找人〕D:\某个\文件.png      ← 形状像绝对路径 ⇒ 当「位置」（相对路径不猜，按字）
   这一行**不念给用户听**（说完从台词里剔掉）；用户看到的是她另外留的那句「你等一下，我找人帮帮忙」。

② 教她怎么写（`core/retrieval-loop.ts:handoffAskSection`）
   **只在通道接上时**追加进本轮 system；没接 ⇒ system 逐字＝改前那一份（负控制见 `check-handoff.mjs` ⑧）。
   补这一段的原因：工具表只写「找人／写 一句话，或者一个位置」，**没教字面标记** ⇒ 模型不可能写对。

③ 送（`core/reply.ts` → `core/retrieval-loop.ts` → `adapters/handoff-wire.ts` → `adapters/handoff-doorbell.ts`）
   只送不等：`POST 127.0.0.1:19390/handoff/say {sessionId, text|path}`，202 即完事；
   读数两格进 `/turn` 的 `readings.retrievalLoop`：`handoffSent`（真送出去几条）、`handoffGap`（缺口，null＝没问题）。
   送失败**不影响这一轮**：台词照说，原因进读数。

④ 收（门铃主动推）
   DSH 那一轮 `end` ⇒ 门铃推成品到产品 `/turn` ⇒ 当作用户说的一句话，起一轮 ⇒ 她开口。
   太长（>1200 字）⇒ 落 `app/runtime/handoff/` 只推路径。

⑤ 每档案指定会话（`product/archives/index.json` 的 `list[*].handoffSessionId`）
   写入口：`product/desktop/launch.mjs` 的 `POST /__handoff {id, sessionId}`（纯函数在 `archive-index.mjs`）；
   界面：产品档案栏每行右端的小字「找人」（配了常显，没配悬停出现）；
   读：`adapters/handoff-wire.ts` **每轮现读**（共享数据文件不留内存副本）。
   没配／索引不在／坏 JSON ⇒ **不给端口** ⇒ 她那行按普通台词留在对话里（可见，不静默丢），缺口进 stderr 一行 `[handoff] …`。
```

**离线判据**：`app/scripts/check-handoff.mjs`（45 条，含 ⑨ 写入口）。
**真机读数（历史）**：门铃推回 `ok:true attempt:1 status:200`；产品 `chat-log 251→253`（她的送话 → DSH 干完 → 成品当用户消息 → 她开口）。

