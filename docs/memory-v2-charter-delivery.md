# 记忆 V2 交付状态（2026-12-02 · 章程版）

> 给下一次接手的人看：代码到哪、数据到哪、验过什么、还差什么。
> 设计权威仍是 `docs/memory-v2.md`；执行模型计划是 `docs/plan-memory-v2-mainline.md`。
> 旧的一页（2026-12-01 · R1–R10）在 `docs/memory-v2-delivery-status.md`，已被本页取代。

## 0. 一句话

记忆 V2 已按“三条独立链 ＋ 信念汇总”落地；产品已重新打包，启动器默认走 charter；
live 档案已按所有者要求**清掉旧数据、只留角色初始化**；整条 gate 27/27。

## 1. 代码交付（提交）

| 提交 | 内容 |
|---|---|
| `9c49148` | B2 tidy/maintain、B3 只读回忆支持库、B4 常驻 runtime 起停（早期五步版） |
| `acddaa6` | B5 三条独立链：期待不读桩、整理挂桩不产摘要、信念独立汇总 |
| `0a6613c` | B6 修 8 条黄项（信念不等 blocked 前置、空块点名、旧台账版本闸、gaps/标签/提示词清单等） |
| `4a0f452` | B7 三个过期 check 对齐三链架构 |
| `74a1227` | 真机修复：CLI `process.on` 启动、合并块同 ref 去重 |
| `b70d18b` | 启动器默认 `MEMORY_RUNTIME=charter`；档案清理后收口 |

镜像：`E:/xinyun-git-backup/xinyun.git` 已同步到 `b70d18b`。

## 2. 三条链（当前实现）

```
抄写链       对话/记录 ───────────────→ 抄写产物（cognition-lexicon 等）
整理挂桩链   块/记录 ──→ 指定条目挂桩 ──→ 索引（无摘要）
期待链       块原文/记录 ──→ 事件/蛛丝马迹 ──→ 期待链（不读桩）
信念         继承：挂桩产物 ＋ 期待链结构；回源：块原文/索引细节/链段点 ──→ 信念库
```

- 期待判据：是不是同一件事的后续发展；模型把材料当客观事实做阅读理解；闭合只在原文体现“角色被满足”。
- 期待不读 peg／index／summary；段点带原始 `entryRefs`。
- 信念只继承无损事实（peg/ref/链 id/状态），需要内容时回块原文。
- 章程/台账/幂等/断电续跑在 `app/src/core/charter/**` 与 `app/src/adapters/charter-runtime.ts`。

## 3. 数据状态

- live 档案：`product/archives/a-mww1xwbeh5t4/app/runtime`（`product/app/runtime` 联接指向它）。
- **旧数据已删**：chat-log、records、turns、topic-store、memory-index、beliefs、expectation-chains、expectations、cache、readings、settlement、signals、trace、subconscious、diary、handoff、logs。
- **只留角色初始化**：
  - `snapshot.json`：角色/世界/预设/情绪/感情/初始记忆；`at` 归到 2026-12-02，`turn=0`，`lastTidyAt=null`，旧窗口清空；
  - `dead-archive.json`、`.vault`、`draft.json`、`ui-profile`；
  - `memory.json` 已替换为 `memory-library.json` 的出生种子（1 条）；
  - `cognition.json`、`cognition-lexicon.json` 保留（词表是语言底座；不要旧词就单独删）。
- 清理前身份件备份：`_tmp/runtime-identity-backup-2026-12-02T06-48-50`。
- 另一个旧档案 `a-mww4uypg05pj` **未动**。

注意：`snapshot.character.lastTidyAt` 只能是 `null` 或 `{at,atEpochSeconds,daypartKey}`；写成数字 `0` 会让 `/turn` 在 `window-boundary` 抛错（清理脚本踩过）。

## 4. 验证读数

### 4.1 门禁

- `tsc --noEmit`：0
- `gate.mjs`：**27/27 PASS**
- charter 自检：contract 69、memory-write 76、tidy-maintain 96、recall 50、integration 56、yellows 36、three-chains 63、expectation-e2e 56、expectation 28，全过。

### 4.2 真机沙盒（空档案，`MEMORY_RUNTIME=charter`）

- 初始化三步 200；两轮 `/turn` 200。
- `charter-runtime start`：能力 10、章程 5。
- 写链：`memory-write completed（3 步）`。
- 收尾：`挂桩 → 期待` 独立入队；`memory-tidy completed（2 步）`。
- **期待链独立 completed（1 步）**，链段点 refs 是块原文，不是 peg。
- 两条前置 completed 后才入队信念：`memory-belief completed（2 步）`。
- 块链 v8：7 块（时段/天/周/月/年，mergedFrom 逐级）。
- 信念库有门备忘；该轮模型判“保持”，没有新信念（不是没跑）。

### 4.3 成品档案

- 清完后 `serve.js` 起在 18098：`/health` 200，`/turn` 200（回“嗯，在。”）。
- 测试轮已再次清掉，档案回到 `turn=0`、只有角色初始化。

## 5. 已知残余风险（别当“全绿”）

1. **期待判词质量没有离线判据**：check 只能验形状/幂等/不读桩；“同一件事/角色被满足”靠提示词，需真模型跑几段人工抽读。
2. **常驻 loop 没跨天实跑**：沙盒是用 `/dev/clock` 逼出时段边界；产品真实时间跨天/跨周的维护循环还没跑过。
3. **全量 gate 不跑 charter 自检**：`gate.mjs` 27 步没含 `check-charter-*`；已加 `gate-fast.mjs`（约 50s）在提交前覆盖这一组。发版仍要跑全量 gate，但全量不含 charter，需与 gate-fast 组合。
4. **launcher 默认 charter，但直接 `serve.js` 默认仍是 legacy**：环境变量由 `product/desktop/launch.mjs` 给；命令行直起要手动带 `MEMORY_RUNTIME=charter`。
5. **旧期待摘要腿**（`expectation-wire`）在沙盒因人格轴缺失报错；新期待链不依赖它，但真档案若轴也缺，这条旧腿会继续报。
6. `cognition-lexicon.json` 保留了旧词表；要“连词表也归零”需单独删。
7. `YEL-6` 旧 v1 五步台账会 blocked/点名，不会静默完成；升级前留下的旧台账不会自动补。

## 6. 复核/真机命令

```powershell
# 提交前快速门禁（约 50s；不启服务、不调模型）
.\product\desktop\runtime\node.exe .\app\scripts\gate-fast.mjs

# 发版/大改全量门禁（27 步；S3/S4 真起服务、真调模型，几分钟）
.\product\desktop\runtime\node.exe .\app\scripts\gate.mjs

# charter 自检（产品 node）
.\product\desktop\runtime\node.exe .\app\scripts\check-charter-yellows.mjs
.\product\desktop\runtime\node.exe .\app\scripts\check-charter-three-chains.mjs
.\product\desktop\runtime\node.exe .\app\scripts\check-charter-expectation-e2e.mjs

# 成品
.\product\desktop\runtime\node.exe .\app\scripts\build-product.mjs
```

启动产品：双击 `product/启动.bat`（`launch.mjs` 会给后端 `MEMORY_RUNTIME=charter`）。

## 7. 下一步（按优先级）

1. **真机 GUI 验收**：双击启动，看清干净档案、charter runtime、一轮对话；过一个时段边界看三条链落盘。
2. **提交前跑 `gate-fast.mjs`（约 50s）**：已加；发版时再跑全量 `gate.mjs`，两者组合覆盖。
3. **真模型抽读期待链**：跑几段有“事件后续/被满足”的对话，人工读段点与闭合。
4. 跨天/跨周常驻 loop 观察；第二个旧档案处置。

## 8. cutover 与代码图（2026-12-02 追加）

- **cutover 提交 `71e9ccf`**：
  - charter 模式旧 `creed.post` 停写（后台日志明示“旧信念链停写”）；
  - 旧期待生产（原话/摘要识别）停写；`expectations.json` 改为 `expectation-chains.json` 的**单向投影**，旧兑现/信任/渴望反馈照旧读它；
  - 维护章程改走常驻 `enqueue`；`serve` 起 60s 有界 loop，只扫 `running` 台账，不自动重试 blocked。
  - 真机沙盒读数：`memory-expectation completed`、projection 落盘、`maintain completed`、旧 creed 停写。
- **整个软件代码图**：`docs/code-map/index.html`（离线自包含；Edge headless 截图验证过）。
  - 生成器：`app/scripts/build-code-map.mjs`；重跑：`node app/scripts/build-code-map.mjs`。
  - 覆盖 1084 文件、6832 函数、45 条路由、23 信号/5 章程、154 数据件、30 提示词；8 个关键 CFG；真实一轮文件高亮。
  - 盲区：动态装配/字符串调用只画唯一可解析的边；CFG 是 statement-level；运行高亮到文件级，不到分支。详见 `docs/code-map/README.md`。

