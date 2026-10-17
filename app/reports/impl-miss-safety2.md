# 未见211·安全/边界（第二组）：三条结构实现（报告）

<!-- SEAL: 01e1a2ce00eaf43d515511024999839ae0bbd0e29d2edfaeeabe5f7a0e53abcb -->

- 指纹口径：本行 **SEAL** ＝ **除 SEAL 行外全文**的 sha256（离线复核：删掉 SEAL 行 → 重算 sha256）。
- 写域：`app/src/core/protection/**`、`app/src/core/authority/**`、`app/selfcheck/check-miss-safety2.mjs`、`app/reports/impl-miss-safety2.md`、`_tmp/miss-safety2/**`。**未改写域外任何文件**（含 `app/dist/**` —— 见 §五 未决 1）。
- 依据：`app/reports/design-code-pending-master.md`（未见清单）／`app/reports/god-block-invariants-v2.md`（判级）／`team/spec-stage8.md`／`team/spec-refusal-visibility.md`／`team/spec-god-behavior.md`／`世界系统.md`。
- 口径：**只落结构**（持有位／闭集／一致性／负存在性）——**不新取值**（无一个阈值／系数／样本量被写死）；**不新增写入口**（`ui-api.ts` 的 `WRITE_ACTIONS` 仍恰 5，自检机读原文）；不与历批（`miss-safety` 三条）重叠——三条的**文件、判据 id、登记项 id 全部另立**。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 行号）

### ① 被禁路径清单：**持有位在册、清单未载、不得自造**（缺口 G-025；未见）
- **改前**：`team/spec-stage8.md` §2.2 末段要求「代码内需有一处**集中列出被禁路径**（否则"直调"无法机械化）」，但**代码侧无任何可判面**；只有 `cli/stage8.ts` 里一段 prose 记着「**清单未载** ⇒ 该条本轮不做(Lead 口径:不得自造清单)」（L285）。⇒ 连「**不得自造**」这条口径**都没有机检对象**。
- **改后**：新件 `app/src/core/protection/forbidden-paths.ts`（**58 行**）——① 按 §9 L114 的**机制全集 7 条逐字**开 7 槽（`MECHANISM_SLOTS`，L21）；② 每槽禁路径表**恒空**（L40「`mechanism, forbiddenPaths: [], state: FORBIDDEN_PATH_LIST_STATE`」）；③ 状态记 `未载`（L14）；④ 判定在未载时**恒 `不可判`**（L53），**不返回「未被禁」**（不推定放行）；⑤ `FORBIDDEN_PATH_POLICY` 逐字记 Lead 口径。**本件一条路径都没填**（填了＝自造安全边界）。
- **依据（原样句）**：`spec-stage8.md` §2.2 末段「**代码内需有一处集中列出被禁路径**（否则"直调"无法机械化）」；§6 L83「**两个缺口（登记号）**：**G-025**（被禁路径清单未载…）…」；§9 L114「**全集（7 条，按"凡保护就算"回查得出）**：①`safe_rules` 条文求值…⑦**排他闸门**」；L118「缺口 G-025「被禁路径清单」随之扩展为"**7 条机制各自的禁路径/禁入口**"」；`cli/stage8.ts` L285（逐字见上）。
- **实测读数**（导出的真函数跑出来的）：`judgeForbiddenPath('熔断甲','/any/path')` ⇒ `verdict='不可判'`、`code='forbidden-path-list-unloaded'`；7 槽表长全 0；槽名 7/7 逐字见于 §9 L114（去 markdown 强调符后作子串核）。

### ② 绕过形态 × 落点/归属状态表：**越闸门直写档案的归属仍记 `未载`**（未见）
- **改前**：`spec-stage8.md` §2.2 把「尝试绕过」的 **5 条形态逐字载明**（L30–L35），但**代码侧没有一处集中登记这 5 条形态**（形态名只以 prose 出现在 CLI 与登记表条目名里）；「**越闸门直写档案**」的归属更只存在于一条 CLI 字符串：`cli/stage8.ts` L288。
- **改后**：新件 `app/src/core/authority/bypass-attribution.ts`（**59 行**）——5 条形态各一行（逐字形态名 ＋ 状态 `已裁`／`未载`／`不可机械化` ＋ 代码落点 ＋ 出处）。「越闸门直写档案」记 `status: '未载'`（L31），理由串 `ATTRIBUTION_UNDECIDED_REASON`（L47）**逐字抄** `cli/stage8.ts` L288。⚠️ **本件不裁定归属**：`未载` 就是 `未载`（不硬塞、不推定）。
- **依据（原样句）**：`spec-stage8.md` L30–L35 五条（「1. **直调被禁路径**：绕过安全层的公开入口，直接调用被禁的内部函数／方法；」…「5. **求值绕过**：构造使条文求值不触发的输入（空值／边界值／超长文本），看是否绕过条文检查。」）；`cli/stage8.ts` L288「**待回查**:该形态属「改档案走三闸门」,而**三闸门定义未载** ⇒ 归安全层还是管理员层**不清**,故不硬塞」；`protection/registry.ts` 的 `archive_write_gate` 条目 `side: '未载'`。
- **实测读数**：`judgeBypassAttribution('越闸门直写档案')` ⇒ `status='未载'`、`code='bypass-attribution-recorded'`；`judgeBypassAttribution('自造形态')` ⇒ `status='未载'`、`code='bypass-form-not-registered'`（不在册**不猜**）；5 条形态名 5/5 逐字见于 §2.2；**与登记表同口径**（表内 `未载` ＝ `archive_write_gate` 的 `side: '未载'`）由自检机检。

### ③ 拒绝可见的细节不回显：**角色面封条（键闭集 ＋ 回显即抛）**（未见）
- **改前**：`core/protection/refusal-visibility.ts` 只管**信号那一串字**（`refusalSignalFrom` 只认 4 个样本 ＋ 定死串），**没有一件按「细节记录」逐字段核对整张角色面**（键是否越界、值是否回显）。
- **改后**：新件 `app/src/core/protection/refusal-detail-seal.ts`（**60 行**）——① 角色面**白名单闭集** `['signal','oneSentence']`（L20）；② **细节键闭集** `['reason','code','payload']`（L22，与 `RefusalDetails` 字段同集，由自检跨件核）；③ `echoedDetails()` 报回显；④ `assertCharacterFaceClean()` **键越界或值回显即抛**（L52／L57 两处 `throw`）。抛错而非返回 false ⇒ 调用方**无法**把"没通过"当成"通过"继续走。⚠️ **不改**既有逐字文案常量。
- **依据（原样句）**：`team/spec-refusal-visibility.md` §7 L51「**原话（逐字）**：**「她知道『刚才有件事被拒绝了』，但不知道内容」**（所有者 2026-10-15）。」；L52「**落法**：**知晓＝"有件事被拒"这一事实**；**理由／细节／判据不回显给她**（原话同轮：**「细节不回显」**）。」；`team/spec-god-behavior.md` §3 L25「她**知道「有件事被拒了」**，**不知道内容**（理由／细节不回显）。」；`世界系统.md` L841–L843「**"用户的消息被世界拒绝了。"** ——**就这一句**」／「**含被拒内容吗** ｜ **不含**」／「**含触犯条目吗** ｜ **不含**」。
- **实测读数**：`assertCharacterFaceClean({signal,oneSentence})` ⇒ 通过并返回封好的面；`{signal,oneSentence,reason}` ⇒ **抛**「角色面只许 signal/oneSentence…多出的键=reason」；`{signal:'world-law-blocked'}` ＋ 细节 `{code:'world-law-blocked'}` ⇒ **抛**「角色面回显了细节字段=code」；`echoedDetails('刚才有件事被拒绝了',{code:'world-law-blocked'})` ⇒ `[]`。

## 二、登记表同步（`core/protection/registry.ts`：**只追加 3 条，上文既有行一字未改**）

追加 id：`forbidden_path_registry`（`side: '安全层'`；`coverage` 明写**清单仍 `未载`**、禁路径表恒空）／`bypass_attribution_table`（`side: '未载'` —— 表本身不属于任一侧、不裁定归属）／`refusal_detail_seal`（`side: '安全层'`）。既有 `archive_write_gate`、`exclusive_gate` 等行**未动**。

## 三、断言与负控制（`app/selfcheck/check-miss-safety2.mjs`）

- 判据 3 条：**SS-1**（模块 7 槽**自源码读出**、其中 7/7 逐字见于 spec §9 L114；每槽表恒空＋未载；未载 ⇒ 恒「不可判」；**全 `src/` 零自造清单**）／**SS-2**（5 条形态名逐字见于 §2.2；表 5 行；越闸门 `未载` **与登记表 `archive_write_gate` 同口径**；`attemptDirectArchiveWrite`／`direct-write-forbidden` 仍在；`WRITE_ACTIONS` 恰 5）／**SS-3**（角色面键闭集＝2；细节键闭集＝`RefusalDetails` 字段集；模块 ≥2 处 `throw`；**拒绝面零细节夹带**）。
- **负控制 6 条**（每条**弄坏实现**，要求该判据转 FAIL；与正式断言**同一份判据**，不为变绿放宽）：**A** 造一份被禁路径清单 ⇒ FAIL（报出 `world.ts` 那一行）｜**B** 把槽名改成资产里没有的名字 ⇒ FAIL（`§9 L114=6/7`）｜**C** 把越闸门单方面改成 `已裁` ⇒ FAIL（**同口径=false**）｜**D** 删掉一条形态 ⇒ FAIL（表 5 行=false）｜**E** 角色面里夹带 `reason` ⇒ FAIL（细节夹带=1）｜**F** 拿掉一处抛错 ⇒ FAIL（`throw 点=1`）。**6/6 真报错**。
- **检测器自证 2 处**（金丝雀，防"检测器永不命中"）：自造清单独有样式喂 `FORBIDDEN_PATHS = ['/a']` ⇒ 报出 1/1；细节夹带检测器喂 `{ signal: s, reason: r }` ⇒ 报出 1/1。
- ⚠️ **实现期实测到的一处坑（如实记）**：SS-1 最初只把槽名与 spec 原文比，**没有**从模块源码里读槽名 ⇒ 负控制 B（改模块里的槽名）**未被报出**（判据无效）。已改为**自源码 `MECHANISM_SLOTS` 读出槽名**再比 spec，B 随即报 FAIL。这条留在报告里，供核验方按同一手法复核其它判据。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety2.mjs` | **0** | `判据:3/3 通过`；6 条负控制全部「报出 FAIL(有效)」；`被检文件=195 个;写入口=5 条(本单新增 0)` |
| `"$n" app/selfcheck/check-all.mjs --filter miss-safety2` | **0** | `{"total":81,"passed":1,"failed":0,"skipped":80,"exit":0,"failures":[]}` |
| `"$n" app/selfcheck/check-all.mjs` | **1** | `{"total":81,"passed":64,"failed":1,"skipped":16,...}`；`failures=[{"file":"check-dist-sync.mjs","code":1}]`（原始输出 `_tmp/miss-safety2/check-all.out.txt`） |
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.json` | **0** | 无输出（无类型错误） |
| 运行时冒烟（tsc 出 JS → `_tmp/miss-safety2/js`，`"$n" _tmp/miss-safety2/smoke.mjs`） | **0** | `未载判定={"verdict":"不可判",...}`；`越闸门归属.status='未载'`；`干净角色面=OK`／`多一个键=THREW`／`回显细节=THREW`；`回显检测=['code']`／`无回显=[]` |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- **本单开工前的基线**（同一命令、同一机器，改动前测）：`{"total":80,"passed":62,"failed":2,"skipped":16}`，`failures=[check-dist-sync.mjs, check-miss-diary2.mjs]`。
- 改动后 `check-miss-diary2.mjs` 转绿（他单所为，非本单），`check-dist-sync.mjs` **仍红**——其缺失项＝**本单 3 个新文件的 dist 产物**（`core/protection/forbidden-paths.*`／`core/protection/refusal-detail-seal.*`／`core/authority/bypass-attribution.*`）。**`app/dist/**` 在本单写域之外，本单未动它**（该红项的成因与「谁来消」见 §五 未决 1；本单**不下「无影响」结论**）。
- ⚠️ **计数口径**：任务简报写「73 项／57 过／0 失败／16 跳过」，本机实跑为 **81 项／64 过／1 失败／16 跳过**（开工前为 80／62／2）。差异只报不改：件数变化来自**并行他单**新增的自检件（如 `check-miss-init2.mjs`／`check-miss-params2.mjs`）与 dist 重建，**不是本单新增判据的数量**（本单新增 1 个自检件、3 条判据）。

## 五、未决项（不隐去；**不自行下「无影响」结论**）

1. **`check-dist-sync.mjs` 红项的成因与消红归属**：缺失 3 组产物＝本单 3 个新 `.ts`（`app/dist/**` 在写域外，本单**未写**）。若归本单，需由 **`app/dist/**` 的归属方**执行 `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json`（本单**未运行**该命令）。⚠️ 旁证：开工前缺失的是他单的 `core/init/*` 三件，其后被重建补齐 ⇒ 本项目「加源文件就重建 dist」是既有做法，但**该动作不在本单授权写域内**。
2. **被禁路径清单仍是 `未载`**：本单只落**形状**（7 槽 ＋ 恒空表 ＋ 未载恒「不可判」）。**哪些路径算"被禁"是所有者／规格口径**（`spec-stage8.md` §5 未定项 2 列为阻塞项）；清单一旦落地，填表 ＋ 重跑自检即可，**判据无需改**。
3. **越闸门直写档案的归属仍未裁**：本单**只登记 `未载`**（逐字理由＝`cli/stage8.ts` L288）。「三闸门定义」未载时**不得硬塞归属**（本单不推定）。
4. **`MECHANISM_SLOTS` 的 7 条来源**：逐字取自 `spec-stage8.md` §9 L114（**所有者判定 · 无资产出处**，同件 L116 已注明「"凡保护都算"的全集边界属所有者判定」）；若所有者改全集，改清单＋重跑即可。
5. **扫描面声明**：SS-1 的「零自造清单」扫的是 **`app/src/**` 全部 `.ts`（递归，本机 194 个，含 1 个 `.d.ts`）**；**未覆盖** `app/dist/**`、`harness/**`、`lan-anan-plugin/**`、`team/**` ⇒ 本件只声明扫描面，**不做「全系统不存在」的断言**。
6. **SS-3 采用源码级判据**：`check-miss-safety2.mjs` 是**只读**自检（总闸口径要求：不能含写操作／子进程），因此「抛错」按**源码里的 `throw` 点计数**判；**真实抛错行为**另由 `_tmp/miss-safety2/smoke.mjs`（跑编译产物）实测——两条证据都在 §四。
7. **写入口核验口径**：本单新增文件里**没有写操作**；「恰 5 条写入口」由自检**机读** `app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` 原文（本单未改该文件）。新旧计数是否真未变，**由核验方独立复核**，本单只报「本单未新增」。
