# 交接文档：提示词分层（prompt-layers）

> 给接手的 agent/人。当前状态、已定原则、未完成项、隐藏问题都写在这里；先读 `docs/prompt-layers-plan.md`，再读本文件。

## 1. 任务与提交

- 任务卡：`t-mwzy6h11-ya3thm`（状态 `in_progress`）
- 主题：表达层构建／提示词工程；本轮只做 **提示词分层与缓存边界**
- 当前提交：`475c5a3`（分层修 V2 日志块；前序 cutover `71e9ccf`）
- 工作区：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`
- 产品代码：`app/src/**`；运行数据：`app/runtime/**`、`product/archives/**`

## 2. 已定原则

1. **两个对象**：TurnBase（一轮组装一次）与 StepLog（同一轮每步追加）。返回区是 StepLog 的视图，不拼回 TurnBase。
2. **缓存最大化**：稳定层在前、动态层在后；稳定前缀逐字不变；`stableHash` 只覆盖稳定层。
3. **常态静默**：没有内容的层/子块/条目不渲染，不写“（本轮无）”。
4. **直接镜像**：库里的正文原样搬入；只有标题、分隔、介绍由本层写；不概括、不改写、不补全。
5. **多链槽位**：块/信念/期待/返回各在自己的位置追加；不得插进已缓存前缀中间。
6. **必要介绍**：面对没有本项目背景的模型，明确告诉它每层是什么、哪些是材料、哪些不是指令。

## 3. 当前实现

### 已落

- `docs/prompt-layers-plan.md`：四层、缓存边界、正式介绍文案。
- `app/src/core/prompt/layers.ts`：TurnBase 分层器。
  - 输入 `PromptBlock[]`；按 `stability` 降序，同层按 `order`。
  - 空 id/空正文/重复 id/重复正文丢弃。
  - 层标题只在有内容时出现。
  - `stableHash` 只算稳定层。
  - `renderStepReturn` 只渲染 StepLog 视图。
- `app/scripts/check-prompt-layers.mjs`：纯夹具；覆盖空段、排序、hash、镜像、去重、返回区。PASS。
- `app/scripts/preview-prompt-layers.mjs`：从真实运行目录直接镜像。
  - 样本 `_tmp/rm-cut/app/runtime`：总 1198 字，稳定层 393 字，`stableHash de2ef84e…`。
  - 预览产物：`_tmp/prompt-layers-preview.txt`。

### 实验接入（默认关）

- `app/src/adapters/prompt-layers-wire.ts` 已实现：读运行目录，镜像出 `PromptBlock[]`；缺/坏文件只记 gaps，不编内容。
- `app/src/core/reply.ts` 新增 `systemPrompt` 覆盖：只换 system，messages 仍原路。
- `app/src/adapters/ui-api.ts` 在 `PRODUCT_LAYERS_V1=1` 时构建分层 system 并传入；默认关，旧八段逐字不变。
- 仍是**实验接入**：只覆盖 system，不改检索循环/工具协议；未跑真机，未做缓存/质量读数。
- 当前工具说明是通用检索说明，不是真实工具注册表；上线前必须替换。
- 分层器自检还没进 `gate-fast.mjs`；需要 build 后运行 `app/scripts/check-prompt-layers.mjs`。

## 4. 关键代码与数据

### 旧路径（不要误当已接）

- `app/src/core/prompt/render.ts`：八段骨架、`memoryText`、裁剪；默认路径仍用。
- `app/src/core/cycle-materials.ts`：第一轮无 `memory`；检索后只给 `memory.long`；`short`/`creed` 空。
- `app/src/adapters/ui-api.ts:buildPromptLogBlock`：读旧 `topic-store` 的 `summary/types/rawRecords`，不是 V2 块正文。
- `app/src/core/reply.ts`：H106 第一轮密封；`emergent`/`cognition` 目前没有稳定来源。

### 新路径

- `app/src/core/prompt/layers.ts`：分层器，纯函数。
- `app/src/adapters/prompt-layers-wire.ts`：运行目录 → `PromptBlock[]`；只镜像，不解释。
- `app/src/core/reply.ts:systemPrompt`：实验覆盖；`app/src/adapters/ui-api.ts` 用 `PRODUCT_LAYERS_V1=1` 打开。

### 数据形状（真实样本）

- `snapshot.json`：`character.archive`（客观身份）、`character.emotion`（10 维）、`character.affection`（5 维）、`character.derived`、`character.expression`、`world.section`。
- `topic-store.json` v8：`blocks[]` 每块有 `id/level/seg/entries[]/mergedFrom`；`entries[].text` 是原文，`at` 是秒。
- `beliefs.json`：`beliefs[]` 有 `text/peg/replacedBy`；`replacedBy === null` 是当前生效；历史沿革靠 `replacedBy`。
- `expectation-chains.json`：`chains[]` 有 `topic/points[]/status`；`open` 才是当前期待。
- `cognition.json`：`slots.self/user/world[]`，每项有 `text`；`cognition-lexicon.json` 是词表，不直接当常驻认知。
- `chat-log.json`：`lines[]` 有 `at/who/text`；当前未整理原文从这里取。
- 稳定层身份只取 `archive` 的客观字段；不要混主观人设/情绪。

## 5. 下一步（主线程）

### 2026-12-03 口径落定（所有者）

- **身份**：只把不可变事实放稳定层——生理性别、种族、生理外貌（若初始化有）；**名字、自称可改，不进稳定身份**；对方信息是君子协定、未经确认，不能冒充客观事实；性格体系是画蛇添足，不进身份卡。
- **动作记忆**：折叠区不再逐块摆块头，只写一句「这部分记忆被折叠，需要的话请回忆检索。」；没有折叠就不出现；未整理原文仍直接给。
- **信念**：稳定层只放当前结论，平时不展示沿革；沿革只在涌现区（与当前/往期信念高度一致时）。
- **初始化对不上（已确认）**：初始化界面有 `name/sex/race/ageAtBirth/bornAt` 等；但运行目录只持久化 `dead-archive.json` 六项（name/self_claim/birthday/user_name/user_gender/user_birth_month），**sex/race/ageAtBirth 没有落点**；`{blocks}.identity` 不持久化。⇒ 稳定身份卡缺源，必须先补初始化落点或裁决替代源。
- **外包装配已交付并合并**：`d10b2a1`；假模型 e2e 证明 `PRODUCT_LAYERS_V1=1` 时 system 真的分层、同轮两次逐字相同；默认关仍走旧路。成品已重打包。
- **2026-12-03 追加**：稳定层留 system；状态/动作/涌现进首条 user 上下文（`8e83ecb`）；e2e 开/关都过；成品已重镜像（`6e26e79`）。
- **用量读数**：产品模型与 `gatedLlm` 保留 `takeUsage`；`model-remote`/`model-local-endpoint` 解析 `cacheReadInputTokens`（`prompt_cache_hit_tokens`/`cache_read_input_tokens`/`cached_tokens`）；`readings.promptLayers` 回填 input/output/cache；e2e A6 验证（`2d66594`/`d8f7b4c`）。
- **成品**：usage/上下文拆分后已重镜像（`6007e0f`）。

### 2026-12-03 已落实（本轮）

- **身份落点**：`/init/archive` 现在把不可变 `sex/race/bornAt/ageAtBirth/appearance`（有则收）写成 `app/runtime/identity.json`；`prompt-layers-wire` 只读该件，不再拿 `name/self_claim` 冒充。旧档案无此件 ⇒ 身份卡不出现并记 gap（`c9bd7dd`）。
- **折叠提示**：`v2LogBlockOf` 与分层适配器只写一句「这部分记忆被折叠，需要的话请回忆检索。」；无折叠不写；`1fe4c41`。
- **信念沿革**：`prompt-layers-wire` 按 `peg` 分组、按 `at` 排序；查询与任一当前/旧信念 char-bigram Jaccard ≥0.35 时，才把整条沿革进涌现；稳定层仍只放当前结论（`37887f0`）。
- **外包装配**：`d10b2a1` 已合；e2e 10/10；`readings.promptLayers` 可核对 `applied/stableHash/systemChars/systemSha256`。

### 下一步

1. **补旧档案身份**：默认留空记 gap；要补填需所有者给字段值（不凭空补）。
2. **信念沿革阈值**：Jaccard 0.35 是首版默认；要不要按“同一桩/同一事件”优先，待实测。
3. **turn context 拆分**：当前动态层仍在 system 内（稳定前缀在最前）；如要严格 system 只放稳定层，需把状态/动作/涌现拆成首条 user 消息。
4. **量测**：用 `readings.promptLayers` 的 `stableHash/systemChars/systemSha256` 记缓存边界；再补 `cache_read_input_tokens`。
5. **成品**：所有改动生效前跑 `build-product`，再用真实窗口验收。

### 旧下一步（保留）

1. **`prompt-layers-wire.ts`**：已完成首版；空文件/坏文件记 gaps，不编内容。仍需真实运行夹具覆盖缺/坏/重复块。
2. **产品接入**：
   - `PRODUCT_LAYERS_V1=1` 的 system 覆盖已由外包装配验证；
   - 动态层仍在 system 里，如要“状态/动作/涌现放 turn context”，需下一步拆；
   - 旧四块保留回退。
3. **工具说明**：从真实工具注册表生成；当前通用说明不能上线。
4. **自检**：`check-prompt-layers` 进 gate-fast；加真实运行目录夹具，验证空值/缺文件/重复块。
5. **量测**：`cache_read_input_tokens / input_tokens`、每轮/每步输入 token、回答质量；没有读数不算优化。

## 6. 已知隐藏问题（会“顺手冒出来”的）

**外包审计已交**：`docs/prompt-audit/REPORT.md`（2026-12-03）。以下 P0 按审计报告为准：

- **产品日志块丢失 V2 块（已修首刀）**：`buildPromptLogBlock` 现在先走 `v2LogBlockOf`：有 `blocks[]` 就输出块头（label｜level｜条数）＋当前时段原文，不再把空 summary 误判成「想不起来了」；旧 pools 只在无 blocks 时回退。实测样本输出 5 行块头＋当前原文。
- **块正文进提示词**：折叠区只给块头，当前未整理/当前时段给原文；旧块正文仍需检索（符合设计）。审计要求“直接镜像块正文或明确折叠头”，本刀走后者，需要在 README/口径里写死。
- **身份卡双源**：仍未裁（archive vs `{blocks}`）；分层器当前取 archive 客观字段，产品默认仍走旧 speech。
- **生效信念无入口**：仍未接；`beliefs.json` 空时不出现。
- **工具说明三份**：分层适配器已改成“以 system 末尾检索段为准”，不再写死 `memory.search`；产品旧路径是否还有三份待审计后的统一。
- **涌现三源全不可达**：仍未接；适配器只读 open 期待链，且记 gap「记忆/认知涌现未接」。
- **空值四态不一致**：适配器记 gaps，但产品读口未统一。
- **stableHash 未接产品**：仍未接；实验 `systemPrompt` 覆盖开关在沙盒未打出诊断，不能算已接。

按审计建议的修复顺序：统一读口 → 定空值语义 → 补身份/信念来源 → 建涌现来源 → 接 TurnBase → 量测。

### 旧清单（保留）

按 P0/P1/P2：

- **P0 旧八段与 V2 数据错位**：`buildPromptLogBlock` 还读旧 summary/types；V2 块正文没进提示词。接分层器前必须先绕过/替换。
- **P0 稳定层内容来源不全**：`beliefs.json` 为空时不要写“生效信念”；`cognition` 目前没有稳定/状态分层；`emergent/cognition` 被密封。
- **P0 工具说明是通用文本**：真实工具/检索协议未注册；不能把 `memory.search`/`memory.fetch` 当成已存在工具写死。
- **P1 块层级重复**：同一段原文在 `时段/天/周/月/年` 多块里重复；预览按“每层最新一块”去重，但真实读取要定口径（展示层选哪一级）。
- **P1 未整理原文边界**：`chat-log` 与 `records` 的关系、最后一块之后的边界、跨时段怎么切，还没定。
- **P1 稳定层 hash 与信念变化**：信念一变 `stableHash` 变；可以接受，但要有版本/失效记录，不能静默。
- **P1 空值语义**：空数组、`null`、缺文件、坏 JSON 四种情况要分开；不能都当“无内容”。
- **P2 预览与产品分叉**：`preview-prompt-layers.mjs` 复制了读取逻辑；接 `prompt-layers-wire` 后必须删重复，避免两套口径。
- **P2 自检未进快速门禁**：`check-prompt-layers` 依赖 `app/dist`；接入后要补 build/检查顺序。

## 7. 协作边界

- 主线程 owns：`app/src/core/prompt/layers.ts`、`app/src/adapters/prompt-layers-wire.ts`、`app/src/core/reply.ts`、`app/src/adapters/ui-api.ts`、`docs/prompt-layers-plan.md`。
- 外包只写 `docs/prompt-audit/**`（见 `docs/outsourcing-prompt-layers.md`），不改产品文件、不碰运行数据。
- 外包用独立 worktree/分支，避免抢工作区；不要在同一工作区直接改 `app/src`。
- 任何“已修好”的结论都要带文件:行或读数；没有证据的不要写。

## 8. 命令

```bash
# 类型
./product/desktop/runtime/node.exe app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json

# 纯夹具
./product/desktop/runtime/node.exe app/scripts/check-prompt-layers.mjs

# 真实运行目录预览（不启服务、不写盘）
./product/desktop/runtime/node.exe app/scripts/preview-prompt-layers.mjs _tmp/rm-cut/app/runtime

# 实验开关（产品 turn 仍走旧八段，除非显式打开）
PRODUCT_LAYERS_V1=1 ./product/desktop/runtime/node.exe app/dist/cli/serve.js --port 18099
```

## 9. 验收口径（本层）

- 稳定层逐字稳定；`stableHash` 只随稳定层变。
- 空层/空块/空正文不出现；不写“（本轮无）”。
- 动作记忆正文与库原文逐字一致；块头只是头，不是摘要。
- 信念/期待只给当前/开启项；空则不出现。
- 返回区只在 StepLog；不拼回 TurnBase。
- 接入产品后：同一轮普通工具步不重拼 TurnBase；只有 StepLog 追加。

## 10. 真实 cloud 验收（2026-12-03 深夜）

- 根因不是 cloud 分支覆盖 readings，而是**旧 serve 进程/旧运行状态**：多个 `serve.js` 早于当前 dist 启动，且测试运行目录残留 `subconscious/settlement/signals/cache`，触发「时钟不得倒退」早退；答请求的是旧进程。
- 清理后，用**一个**新进程 + `PRODUCT_LAYERS_V1=1` + 干净测试运行目录跑真实 cloud：
  - `readings.promptLayers.applied=true`，`blocks=8`；
  - `stableHash=8121c414…`，`systemChars=1364`，`contextChars=520`；
  - `marks=["entry","layer-built","reply-sent","reply-done"]`；
  - `inputTokens=1383`，`outputTokens=96`，`cacheReadInputTokens=1152`；
  - 运行目录 `prompt-layers.json` 同格落盘；
  - 回复正常。
- 启动器现在默认 `PRODUCT_LAYERS_V1=1`（可用 0 关）。
- 旧档案无 `identity.json` 时仍按 gap 处理；不是这次验收的阻塞。
