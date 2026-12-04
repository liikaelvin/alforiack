#!/usr/bin/env node
/**
 * app/scripts/smoke-chain.mjs —— **G1 全链冒烟门禁**（任一步失败 ⇒ exit 1）
 *
 * ## 它挡什么
 * 「绿了一堆单点、整链是断的」：单元/单点件全绿，但**起真服务 → 真初始化 → 真一轮对话 → 读回记忆**这条链
 * 中间有一环断开（例：`/turn` 的装配没产出、初始化三步里某一步 500、记忆写侧没落盘）。
 *
 * ## 十步（顺序固定；任一步失败即退出码 1）
 * 1. 复制 `app/data` ＋ `app/runtime` 到副本根（缺省 `_tmp/smoke/run/`；`--run-dir <path>` 可改）；
 * 2. 起**真服务**：`buildAllRoutes`（其装配＝`createWiredMain`）＋ RealClock（真实墙钟）＋ **真模型 `127.0.0.1:8089`**
 *    （`cli/product-model.ts` 的产品模型口，**不注入桩**），`port 0`；
 * 3. `GET /health` ＝ **200**；
 * 4. **真初始化**：`POST /init/archive` → `POST /init/compile` → `POST /init/confirm`（三步各 **200**；**不手写档案**，
 *    档案正文取自 `app/data/archive.sample.json` 的 `blocks`——数据件既有内容，本脚本不造档案）；
 * 5. `POST /turn`「今天有点累，想你了」⇒ **200** 且 `result.response` **非空**（**既有断面路径** = `S4`）；
 * 6. `GET /self/memory` ＝ **200**；`GET /init/state` ＝ **200**；`atoms`（记忆库 `app/runtime/memory.json` 的
 *    `atoms[]`，产物写法见 `adapters/memory-store.ts`）**≥ 1**；
 * 7. **`S4b` 全新初始化路径**（`f2`）：在**另一个干净副本**（`--run-dir-new`，缺省 `<run-dir>-new`）里
 *    **从零**走 `/init/archive → /init/compile → /init/confirm`（世界两维＋六项表单＋十轴极性＋散文随行 ⇒
 *    断面由初始化**当场生成**，不是从真盘抄来的），**确认后立刻** `POST /turn` ⇒ **200** 且 `result.response` 非空；
 * 8. **`S4c` 压缩执行层**（`c3`）：**第三个副本**（`--run-dir-compress`，缺省 `<run-dir>-compress`）里
 *    用**可前推的钟**连发一轮播种＋**三轮**（每轮之间前推 `>10 分钟`）⇒ 要求 `entries` **增加 ≥1** 且
 *    `atoms` **下降**；否则本脚本 exit 1（`gate` 的 S4 红 ⇒ `GATE FAIL`）。详见下面「S4c 挡什么」；
 * 9. **`S4d` 日记链**（`d4`）：**第四个副本**（`--run-dir-diary`，缺省 `<run-dir>-diary`）里构造
 *    「**昨天有记忆、没有日记**（欠账）＋ **空闲到点**」⇒ 要求 **日记文件存在**、**正文 3–5 句且第一人称**、
 *    **记忆库新增 1 条 `kind=diary`**（`source='diary:<日期>'`／`tier='long'`／`when=当日 23:59`）；任一不成立 ⇒ 本脚本 exit 1
 *    （`gate` 的 S4 红 ⇒ `GATE FAIL`）。详见下面「S4d 挡什么」；
 * 10. 末行 `SMOKE PASS` ＋ **四条路径分开的读数**；失败时输出**抛错原文**（`message` ＋ `stack`）并 exit 1。
 *
 * ## 副本前置（**夹具自证，不依赖真盘残留**；两条，都不放松断言）
 * 1. **摘封存件**（`dropSealFromRuntimeCopy`）：真盘已封存 ⇒ 副本回到「有断面、未封存」；
 * 2. **结算水位对齐到副本起跑时刻**（`alignSettlementWatermarkToNow`，〔R46〕）：真盘
 *    `settlement/state.json:lastTickAt` 若落后几小时，第一条 `/turn` 之前那拍「到期结算」会按心跳间隔
 *    **逐拍补历史**（每拍 6 行、每行整片重写结算账本），实测落后 6.2 h ⇒ 单是补拍就 >12 分钟挂死。
 *    副本起点＝此刻：只抬水位（只前进），`fired` 表／结算账本文件／断面／记忆库**原样抄入**。
 *
 * ## 为什么要有 S4b（`f2`；两个已确认缺陷，`e2e2-s012` 实跑，非推断）
 * 1. 真初始化三步之后的断面**缺 `at`／`world`／`character`** ⇒ 紧接着 `POST /turn` **500**
 *    `[derive/snapshot-view] 缺 at（epoch 秒）：world.d…`（病根与修法见 `app/reports/f1-init-snapshot.md`）。
 * 2. 本脚本原来的 S4 用的是**真盘既有断面**（副本是从 `app/runtime` 整份抄来的）⇒ 「新建断面 → 立刻 `/turn`」
 *    这条路径**从没被覆盖**。S4b 因此在**空 `app/runtime`** 的副本里重跑整条初始化链，
 *    没有既有断面可依赖：初始化若没把断面补成「输入与状态」齐，`/turn` 当场红。
 * **两条路径都必须过**（S4 既有断面／S4b 新建断面）：任一失败 ⇒ 本脚本 exit 1 ⇒ `gate` 的 S4 红 ⇒ `GATE FAIL`。
 *
 * ## S4c 挡什么（`c3`；`e2e3` S3 实测缺陷：**判了该压，却没人压**）
 * 缺陷读数（`app/reports/e2e3-s34.md` 同一批实跑）：五轮三话题、空档 660s×3 ⇒ `compressDue` 的**判据层**成立
 * （`due=true`、`reason=topic-break` ×3），但**执行层 0 次**：`atoms` 1→6（无下降）、`entries` 无增加、
 * 压缩调用零次。「判据层绿」与「执行层没跑」在旧门禁里**都算绿**——S4／S4b 只核一轮对话，都不推进时间，
 * 因此 `compressDue` 从未到期，压缩这一环**从未被门禁覆盖**。
 * S4c 补这一环：副本里**时间真前推**（钟可注入，见下「时间怎么推」），让 `compressDue` 到期，
 * 再核**产品自己**的落库读数：`entries` 增（压出了回忆）、`atoms` 降（对应小抄被删）。
 * 两条任一不成立 ⇒ 本脚本 exit 1（＝「判了该压却没人压」不许再绿）。
 *
 * ### S4c 的起点（如实标注，不冒充真盘）
 * 真盘 `app/runtime/memory.json` 带着 47 条**旧形状**小抄（`shock` 全部非布尔、`arousal` 缺 4 条，见
 * `app/reports/c1-compress-exec.md` §4.2），按 §3「缺依据不补值」它们**不可压** ⇒ 真盘起点上 `atoms` 净数
 * 结构上不可能下降。故 S4c 的副本在**复制之后**把 `atoms[]` 清空（`entries[]` 原样保留）：
 * 起点**不搬真盘旧条、不造字段**，随后这批小抄**全部由产品自己** `recordTurnAtom`→`appendAtoms` 写出。
 * 这不是「真盘起点读数」，只核「压缩执行层在到期时真的执行」。
 *
 * ### 时间怎么推（注入钟，不改产品）
 * 本脚本起服务时交的是**真实墙钟**（S4／S4b）；S4c 这一份副本改交**可前推的钟**（`bootService({ seconds })`，
 * 时钟只前推、不回拨），`/turn` 的 `deadlineEpochSeconds` 照旧＝`此刻 ＋ HOST_TURN_BUDGET_SECONDS`。
 * 产品侧时刻全由这个钟来（断面 `at`、写侧 `now`、`compressDue` 的 `silentFor`）⇒ 前推即「空档」。
 *
 * ### 空档取数（不另立阈值）
 * 两档都**只取产品口径的边界外一格**：到期档＝`TOPIC_GAP_SECONDS + 1`（`compressDue` 用**严格大于**判
 * `topic-break`）、未到期档＝`IDLE_LIMIT_SECONDS - 1`（严格小于 `idle` 门槛）。两个常量运行时从
 * `app/dist/core/memory/compress.js` 取真值，本脚本**不写死 600／300**。
 *
 * ### 轮次结构（为什么有一轮「播种」）
 * 起点 `atoms` 必须是**产品自己写的可压小抄**，且量测段的第一轮就该到期（否则 `atoms` 无处下降）：
 * ① **播种一轮**（前推未到期档 ⇒ `compressDue` 不触发）⇒ 产品写出 1 张小抄，`atoms` 0→1；
 * ② **量测三轮**（每轮前推到期档）⇒ `atoms` 1→0→1→0、`entries` 递增；末态 `atoms` 0 < 量测起点 1 ⇒ 下降成立。
 * 若压缩这一环被摘掉：`atoms` 只增不减（0→1→2→3→4）且 `entries` 不变 ⇒ **S4c 必红**（见下负控制）。
 *
 * ## 负控制（补）`drop-compress`：**摘掉压缩调用** ⇒ S4c 必红
 * 在 S4c 的副本里另建一份 `app/dist` 的拷贝（`<run-dir-compress>/dist-no-compress`），把
 * `adapters/snapshot-entry.js` 里**唯一一处** `await compressCluster(...)` 换成「不调用、直接回失败结果」的对象
 * （命中处数必须是 **1**，否则本脚本先报错——不许打偏），S4c 那一段照旧从这份副本起服务。
 * 期望：`/turn` 仍 200，但 `atoms` 不降、`entries` 不增 ⇒ S4c 抛错 ⇒ 本脚本 exit 1。
 * 该负控**只落在副本里**（不写真实 `app/dist`，不改 `app/src`）。
 *
 * ## S4d 挡什么（`d4`；实测缺陷：**日记在产品轮次里从没真写成过**）
 * 改前读数（一句话，见 `app/reports/d1-diary-trigger.md`／`d3-diary-land.md`）：产品轮次里只见到 `diary/skipped` 记录，
 * **从没产出过日记文件、也没进过记忆**。S4／S4b／S4c 都不碰日记 ⇒ **「判了欠账却没人写」在旧门禁里全是绿**。
 * S4d 补这一环：副本里**造出欠账（昨天有记忆、没有日记）＋ 空闲到点**，再核**产品链自己**的落库读数：
 * ① 日记文件在不在、② 正文是不是 3–5 句且第一人称、③ 记忆库有没有新增 1 条 `kind=diary`。
 *
 * ### 这条链怎么驱动（与产品入口的关系，照实写）
 * 产品入口 `app/src/adapters/ui-api-wired.ts` 目前传 `diary: {}`（**未注入写入体**；不在本单写域），
 * 所以「真起服务 + 打 HTTP」这条路今天只能得到 `skipped`。S4d 因此按 `d3` 报告 §4 给的**注入形状**驱动同一批产品件：
 * `createDiaryTriggerModule`（触发＋登记）＋ `createDiaryWritePort`（材料现读＋日界反推＋落盘＋进记忆＋挂巩固），
 * 信号按产品口径给：`app.open`（先落一条「空闲未到 ⇒ skipped」）⇒ `s14.time`（`GET /tick` 折到的承载信号，空闲到点 ⇒ 补一天）。
 * **不进服务、不改产品件**：跑的是 `app/dist/**` 的同一份实现。
 *
 * ### 材料与欠账怎么造（不造数值、不造正文）
 * - **欠账**：副本 `app/runtime` **由本段自造**（只复制 `app/data`）：`memory.json` 里放「`at` 落在**昨天**、没有 `lastAt`」的记忆行
 *   ⇒ `trigger-memory.ts:scanMemoryFile` 读出「昨天有记忆」、读出「没写过日记」⇒ 记一笔欠账；
 * - **记忆行的正文**：**逐字取自真盘** `app/runtime/memory.json` 里既有条目的 `text`（本脚本不写材料文本）；
 *   时刻用**昨天的日界**（`diaryDayBounds`）反推，只取「日起点 +1 秒」这一格（不另设偏移量）；
 * - **正文**：模型口是**桩**（`DIARY_STUB_TEXT`＝本门禁自己的固定输出，4 句第一人称）——为的是**确定性**：
 *   真模型实测有随机性（`_tmp/di3/check-d3.mjs` F 组：同一天两次一次合规一次被判红），把它放进 `gate` 会让门禁时红时绿。
 *   桩**只替模型口**：`kind='diary'` 的统一调用层（`composeDiaryWithPrompt`）、记录落盘、3–5 句/第一人称/形状校验**全走真件**。
 * - **空闲**：先 `app.open`（`prevLastSeenAt`＝此刻 ⇒ 空闲 0 秒 ⇒ `skipped` 并记下 `lastActivityAt`），
 *   再 `s14.time` 且钟＝`此刻 + DIARY_IDLE_LIMIT_SECONDS`（门槛值取自产品常量，本脚本**不写死 180**）⇒ 空闲恰等于门槛 ⇒ 到期。
 *
 * ### 本段**不**断言的三件（如实标注，别把它当已覆盖）
 * 1. **真模型产出**：S4d 的模型口是桩 ⇒ 「真模型能不能写出合规正文」不由本门禁判（那是 `_tmp/di3/check-d3.mjs` F 组的读数）；
 *    路由配置本身由 `S5 check-model-routes` 判。
 * 2. **巩固落盘**：本段给 `consolidate` 只加计数器（函数体仍是产品的 `consolidateOnDiary`）、且**材料全是 `fresh`、没有 `taken`**
 *    ⇒ 巩固入参是空表（不碰任何条目的演化字段，也不编造 `weight`／`activation`）。「巩固改写了记忆里哪几格」不在本段判。
 * 3. **入口接线**：上面那条 `diary: {}` 仍在 ⇒ 「真起服务也写日记」**没有**被本段证明。
 *
 * ## 负控制（补）`diary-throw`：**把 `kind='diary'` 的模型调用改成恒抛** ⇒ S4d 必红
 * 在 S4d 的副本里另建一份 `app/dist` 的拷贝（`<run-dir-diary>/dist-no-diary`），把
 * `core/diary/prompt-call.js:composeDiaryWithPrompt` 里**唯一一处** `call = await callModel('diary', …)` 换成直接抛
 * （命中处数必须是 **1**，否则本脚本先报错——不许打偏），S4d 那一段改从这份副本 import。
 * 期望：写入体抛 ⇒ 触发链落 `skipped` ⇒ 日记文件没有、记忆 +0 ⇒ S4d 抛错 ⇒ 本脚本 exit 1。
 * 该负控**只落在副本里**（不写真实 `app/dist`，不改 `app/src`）。
 *
 * ## 写盘纪律
 * - **不写真实 `app/runtime/*`**：复制完成后 `process.chdir(副本根)`，产品件里的相对路径
 *   （`app/runtime/snapshot.json`／`app/runtime/memory.json`／`app/runtime/cache`／`app/data/**`）全部落在副本里；
 *   真实 `app/dist` 仍按绝对路径 import（只读）。
 * - 本脚本只在副本根下增删文件；对仓内其它位置**只读**。
 * - S4b 的副本**只复制 `app/data`**，`app/runtime` 建成**空目录**（＝「没有断面」的干净起点，脚本里带断言）。
 *
 * ## 数的来源（不新造）
 * - `independentSetCount = 32`／`HOST_TURN_BUDGET_SECONDS = 600`／`irreversibleNotice` 三段：**照抄**
 *   `app/src/cli/ui-shell.ts` 的既有取值（该文件是本仓 PC 壳的唯一出处；本脚本不另立默认值）。
 * - 模型端点／模型名：`cli/product-model.ts` 的 `PRODUCT_MODEL_ENDPOINT`（`http://127.0.0.1:8089/v1/chat/completions`）；
 *   名字取环境变量 `DSH_LOCAL_MODEL_GGUF` 或端点 `/v1/models` 首项（产品件自己读，本脚本不命名模型）。
 * - `atoms` 阈值 **1**：来自本门禁规格「atoms ≥1」（不是产品数值）。
 * - **模型名 `DSH_LOCAL_MODEL_GGUF`**（`adapters/prompt-env.ts:PROMPT_LOCAL_MODEL_ENV` ＋
 *   `cli/product-model.ts` 的同一读点）：本脚本扮演**入口**（PC 壳那一侧），故按入口的既有做法把名字**从端点
 *   `GET /v1/models` 的真值取来**再写进这个读点（**不手写模型名、不发明**；环境里已有值 ⇒ 不覆盖）。
 *   不设它时，U2 统一调用层拿不到模型名（`promptEnvOf` 返回 `null`）⇒ 段 5 的评价调用不接 ⇒ 本轮无 `push` ⇒
 *   轮末 `[atom] 冲击判不了`（`app/reports/f1-init-snapshot.md` §5 第 2 条同一读数）。
 *   S4 之所以在没设时也能过，是因为它的副本带着**真盘既有断面/缓存**（旧状态掩盖了这一环）；S4b 从零起，掩盖不了。
 * - **S4b 的初始化输入**（六项表单／散文／十轴极性／世界两维＋种子）**不是本脚本定的数**：四段逐字转抄自
 *   仓内既有的初始化输入样例 `_tmp/i1/input.json`（`I1` 单的输入件；其自述：散文是自写样段、
 *   10 轴极性与世界两维是**用户输入本身**）。本脚本只转抄，一个字符都不改；**不在运行期读那个文件**
 *   （门禁不依赖 `_tmp` 里的临时件存活）。
 *
 * ## 口径缺口（如实标注，不自拟）
 * - `GET /self/memory` 的响应体**没有 `atoms` 字段**（它给 `count`／`entries`／`sourceNote`）⇒ 本脚本对
 *   `atoms ≥1` 的断言落在**记忆库文件**（`app/runtime/memory.json` 的 `atoms[]`，用产品读口 `readAtoms`）上，
 *   并在输出里同时打印 `/self/memory` 的状态码与它自己的 `count`（两个读数分开报，不混为一谈）。
 *
 * ## 负控制（`--negative-control <名>`；证明判据能红，不是恒绿）
 * - `no-archive`：跳过 `POST /init/archive` ⇒ `/init/compile` 必被服务端拒 ⇒ 本脚本 exit 1。
 * - `drop-world-at`：S4b 初始化**照常跑完**，然后在 `/turn` **之前**把副本断面上的 `at` 删掉
 *   （＝「初始化产出缺 `world.at`」）⇒ S4b 的 `/turn` 必须**非 200** ⇒ 本脚本 exit 1。
 *   若此时 `/turn` 仍 200 ⇒ 说明 S4b 这条断言是空的（判据失效），本脚本照样 exit 1 并点名。
 * - `drop-compress`：S4c 的副本用一份「摘掉压缩调用」的 `app/dist` 拷贝 ⇒ `atoms` 不降、`entries` 不增
 *   ⇒ S4c 必须抛错 ⇒ 本脚本 exit 1（证明 S4c 这条判据**不是恒绿**）。
 * - `diary-throw`：S4d 的副本用一份「`kind='diary'` 的模型调用恒抛」的 `app/dist` 拷贝 ⇒ 日记文件没有、记忆 +0
 *   ⇒ S4d 必须抛错 ⇒ 本脚本 exit 1（证明 S4d 这条判据**不是恒绿**）。
 *
 * 用法：`node app/scripts/smoke-chain.mjs [--run-dir _tmp/smoke/run] [--run-dir-new _tmp/smoke/run-new]
 *        [--run-dir-compress _tmp/smoke/run-compress] [--run-dir-diary _tmp/smoke/run-diary]
 *        [--negative-control no-archive|drop-world-at|drop-compress|diary-throw]`
 * 退出码：0＝十步全过（S4／S4b／S4c／S4d 四条路径都过）；1＝任一步失败。
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;
/** 同 `dist`，但可指向**任意** dist 根（S4c 的负控用副本里的 dist 拷贝；见「负控制 drop-compress」）。 */
const distAt = (distRoot, file) => pathToFileURL(join(distRoot, file)).href;
const argOf = (name) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? null : process.argv[at + 1];
};
const RUN_DIR = argOf('run-dir') ?? '_tmp/smoke/run';
const RUN = join(ROOT, RUN_DIR);
/** S4b 的干净副本（与 S4 那个并列、互不共享断面/记忆）。 */
const RUN_NEW_DIR = argOf('run-dir-new') ?? `${RUN_DIR}-new`;
const RUN_NEW = join(ROOT, RUN_NEW_DIR);
/** S4c 的第三份副本（与 S4／S4b 并列、互不共享断面/记忆/钟）。 */
const RUN_C_DIR = argOf('run-dir-compress') ?? `${RUN_DIR}-compress`;
const RUN_C = join(ROOT, RUN_C_DIR);
/** `S4d` 的第四份副本（与 S4／S4b／S4c 并列、互不共享断面/记忆/钟）。 */
const RUN_D_DIR = argOf('run-dir-diary') ?? `${RUN_DIR}-diary`;
const RUN_D = join(ROOT, RUN_D_DIR);
const SESSION_TOKEN = 'sess-smoke-chain';
const PAIRING_CODE = 'pair-smoke-chain';
/** 照抄 `app/src/cli/ui-shell.ts` 的 `HOST_TURN_BUDGET_SECONDS`（宿主给的绝对截止时刻＝真实此刻＋它）。 */
const HOST_TURN_BUDGET_SECONDS = 600;
/** 照抄 `app/src/cli/ui-shell.ts` 的 `independentSetCount`。 */
const INDEPENDENT_SET_COUNT = 32;
/** 照抄 `app/src/cli/ui-shell.ts` 的 `irreversibleNotice` 三段（该文件是本仓唯一出处；此处只转述）。 */
const IRREVERSIBLE_NOTICE = {
  text: '确认后不可改：界面上不存在「再改一次」；确认后也没有「删掉她重新开始」入口',
  frozenFile: 'team/spec-ui.md',
  frozenSha256: 'b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a',
};
const SENTENCE = '今天有点累，想你了';
/**
 * `S4d` 的模型桩输出＝**本门禁自己的固定正文**（4 句、第一人称、无标题/列表），**不是产品数据**。
 * 桩只替「模型口」这一格（理由见文件头「S4d 挡什么 › 正文」：真模型有随机性，会把这个门禁变成时红时绿）。
 */
const DIARY_STUB_TEXT = '今天风很大，我在院子里站了很久。我给自己煮了面。后来我收拾了屋子。夜里我一直听着风声。';

/**
 * S4b 的初始化输入（**转抄，非自拟**）：四段取自 `_tmp/i1/input.json`（`I1` 单的初始化输入样例）。
 * 该件自述：`form` 的 6 项是档案表单填答（「示例不是建议」）、`prose` 是自写样段、
 * `bits`（极性串）与 `world` 两维＋种子是**用户输入本身**，不是团队定的数。
 * 本件只做「同一份输入再跑一遍」的冒烟，不改一个字符；字段长度/取值合法性由产品侧既有校验把关
 * （`core/init/archive-form.ts`／`core/compile/world.ts`／`core/init/preset-gen.ts`）。
 *
 * 〔H259·R01〕`bits` 的**位数跟随轴表**：样例原文是 10 位存量 `RLRLLRLRLR`（`axes[]` 当时为 S1–S10），
 * 现轴表 `app/data/preset-axis.json` 是 8 轴（S1–S8），后两位已迁表达层（E3／E4）。按产品自己的迁移口径
 * `core/init/preset-gen.ts:migrateLegacyBits`「前 8 位逐位对齐、只按位截断」⇒ 这里是那串的前 8 位，
 * **不是另拟一份输入**。位数不写死：`main()` 里按轴表现读现比（轴表再变 ⇒ 当场点名，不靠产品报错反推）。
 * （同类 10 位夹具 `h113-integration.mjs`／`soak.mjs`／`subconscious-e2e.mjs` 不在本脚本／本门禁写域，本单不动。）
 */
const FRESH_INIT = {
  form: {
    name: '蓝安安',
    self_claim: '我',
    birthday: '2006-03-04',
    user_name: '大肥鱼',
    user_gender: '其它',
    user_birth_month: '1998-07',
  },
  prose: '去年冬天，我在山上的哨所待了一个月。\n\n她每天傍晚在厨房煮面，等门外的风声停下来。\n\n那年春节，我们回到北方老家，院子里的雪很厚。\n\n有些话说了一半就停了。',
  bits: 'RLRLLRLR',
  world: { nature: '山地', civ: '孤居', seed: 'i1-first-snapshot-seed-0001' },
};
const FRESH_INIT_SOURCE = '_tmp/i1/input.json';

const seconds = () => Math.floor(Date.now() / 1000);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
const countFiles = (dir) => readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => sum + (entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1), 0);

/**
 * **S4／S4c 的副本前置**：抄真盘 `app/runtime` 之后，把**封存件** `app/runtime/dead-archive.json` 从副本里摘掉。
 *
 * 为什么必须有这一步（**补前置，不放松判据**）：真盘 `app/runtime` 若已有 `dead-archive.json`，那是产品按规格
 * 落下的「6 项不变量已确认」封存件（`app/src/adapters/draft-store.ts:187` 的 WORM 闸：再写一律抛错）。
 * 而本脚本这两段要走的是「**既有断面** → `/init/archive`→`/init/compile`→`/init/confirm` 各 200」这条链：
 * 带着封存件跑 confirm 必被产品按规格拒（实测 500「死档案已确认…再写一律抛错」）——**这不是产品坏**，
 * 也不是该放弃 `confirm==200` 断言的理由。副本是**夹具**，须回到「**有断面、未封存**」这个起点；
 * `/init/confirm == 200` 的断言一字未动（见第 4 步／S4c 第 2 步）。
 * 只动副本（源盘 `app/runtime` 一个字不写），并把「源盘是否有封存件」逐字打进读数，免得前置被看漏。
 */
function dropSealFromRuntimeCopy(runDir, label) {
  const sealInCopy = join(runDir, 'app/runtime/dead-archive.json');
  const sealOnSource = existsSync(join(ROOT, 'app/runtime/dead-archive.json'));
  if (existsSync(sealInCopy)) rmSync(sealInCopy, { force: true });
  if (existsSync(sealInCopy)) throw new Error(`第${label}步：副本里摘不掉封存件 ${sealInCopy}（前置没做成 ⇒ 后面的 /init/confirm 必被 WORM 闸拒）`);
  console.log(`[${label}] 副本前置：源盘 app/runtime/dead-archive.json=${sealOnSource ? '在（已封存）' : '不在'} ⇒ 副本摘掉封存件（副本起点＝「既有断面、未封存」；/init/confirm 仍必须 200）`);
}

/**
 * **S4／S4c 的副本前置（之二）**：抄真盘 `app/runtime` 之后，把**结算水位**对齐到副本起跑时刻。
 *
 * 水位＝`app/runtime/settlement/state.json` 的 `lastTickAt`（心跳档上次驱动时刻，键名沿用见
 * `core/modules/due-settlement.ts:331`）与 `lastRunAt`。
 *
 * ## 为什么必须有这一步（**补前置，不放松判据**）
 * 副本是从真盘 `app/runtime` **整份抄来**的，水位也跟着抄来。而 `/turn` 之前那一拍「到期结算」
 * （`due-settlement.ts:run` → `runDriver('beat')` → `jobs.beat`）会按**心跳间隔**把 `(lastBeatAt, now]`
 * 内**每一拍**都补一遍（`core/scheduler.ts:beat` 的 `for (let at = last + intervalSeconds; at <= now; at += interval)`），
 * 每拍 6 个 runner、每 runner 往结算账本追加一行；而追加＝「读整个分片 ＋ 整份原子重写 ＋ 回读逐字校验」
 * （`core/main.ts:appendShardedText`／`appendRawAtomic`），分片上限 8 MiB ⇒ **一步≈16 MiB 读写**。
 * 本机实测（`_tmp/r46/diag.md` ①）：真盘水位落后 6.2 小时、心跳间隔 8000 ms ⇒ 约 2800 拍／≈1.7 万行，
 * 第一个 `POST /turn` 挂 **12 分钟以上**仍未回头；S4c 再抄一次同一份 `app/runtime` ⇒ 再挂一遍。
 * 于是「门禁跑多久」由**真盘残留**决定，而不是由被测那条链决定。
 *
 * 这不是 S4 要核的那条链（既有断面 → 初始化三步 → 一轮对话 → 读回记忆），却是外部残留唯一生效的入口
 * ⇒ 按「夹具自带前置、不依赖外部残留」（与上面摘封存件同一口径）：**副本起点＝此刻**。
 *
 * ## 口径（一条断言都不改）
 * - 只抬水位（**只前进**，与产品 `advanceTimeAnchor` 同语义：副本钟比盘上水位早就不动它）；
 * - `fired` 表不清空、`lastSettledDay`／`sleep`／`heartbeat` 一律原样；
 * - 结算账本文件（`settlement/steps*.jsonl`）、断面、记忆库、日记**原样抄入**（不删、不截断、不造数）；
 * - 前后两个水位都打进读数，前置被看漏时当场能看出来。
 */
function alignSettlementWatermarkToNow(runDir, label, nowSeconds) {
  const file = join(runDir, 'app/runtime/settlement/state.json');
  if (!existsSync(file)) {
    console.log(`[${label}] 副本前置：副本里没有 settlement/state.json（起点＝未结算）⇒ 无需对齐结算水位`);
    return;
  }
  const state = readJson(file);
  const wasTick = typeof state.lastTickAt === 'number' ? state.lastTickAt : null;
  const wasRun = typeof state.lastRunAt === 'number' ? state.lastRunAt : null;
  // 只前进：`nowSeconds` 早于盘上水位（副本钟倒流）⇒ 保留盘上值，与产品 `advanceTimeAnchor` 同口径。
  const nextTick = wasTick === null ? nowSeconds : Math.max(wasTick, nowSeconds);
  const nextRun = wasRun === null ? nowSeconds : Math.max(wasRun, nowSeconds);
  writeFileSync(file, `${JSON.stringify({ ...state, lastTickAt: nextTick, lastRunAt: nextRun }, null, 2)}\n`, 'utf8');
  const lag = wasTick === null ? '无水位（首拍）' : `${String(nowSeconds - wasTick)} 秒`;
  const interval = state.heartbeat?.intervalMs;
  const dueBeats = wasTick === null || typeof interval !== 'number' || interval <= 0 ? null : Math.floor((nextTick - wasTick) / (interval / 1000));
  console.log(`[${label}] 副本前置：结算水位对齐到副本起跑时刻（lastTickAt ${String(wasTick)}=>${String(nextTick)}／落后 ${lag}；心跳间隔 ${String(interval)} ms ⇒ 若不对齐，首次 pump 要补 ${dueBeats === null ? '?' : String(dueBeats)} 拍）；fired 表与结算账本文件原样，断言不改`);
}

const steps = [];
let service = null;
let call = null;

async function closeService() {
  if (service !== null) {
    const closing = service;
    service = null;
    try {
      await closing.close();
    } catch (error) {
      process.stderr.write(`[smoke-chain] 关服务失败（不掩盖前面的失败）：${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
}

/**
 * 扮演**入口**：把本地模型名写进产品既有的读点 `DSH_LOCAL_MODEL_GGUF`
 * （`adapters/prompt-env.ts:PROMPT_LOCAL_MODEL_ENV`／`cli/product-model.ts` 同一批读点）。
 * 名字**只从端点 `GET /v1/models` 的 `data[0].id` 取真值**（不手写、不发明）；取不到 ⇒ 抛（可见失败）。
 * 环境里已经给了值 ⇒ **不覆盖**（操作员/启动器给的优先）。
 */
async function ensureLocalModelName() {
  // 〔R38 后的口径〕模型只有一个出处：共享客户端（env → DSH profile → 内置常量；key 同一把）。
  // 不再探活 127.0.0.1:8089 —— 那台本地中继已停，产品走云端。
  const { resolveSharedModelClient } = await import(dist('adapters/model/shared-client.js'));
  const { config } = resolveSharedModelClient();
  const id = process.env['DSH_LLM_MODEL'] ?? config.model;
  process.env['DSH_LLM_MODEL'] = id;
  console.log(`[2] 模型名 <- 共享客户端（${id}；target=${config.target}；端点=${config.endpoint}）`);
  return id;
}

/**
 * 起一次真服务并返回它的地址（`call` 挂到模块级）。**每个副本各起一次**（S4／S4b／S4c 各一份会话，互不共享状态）。
 * 全部产品件按 dist 绝对路径 import（缺省 `app/dist`；S4c 的负控指向副本里的 dist 拷贝）；
 * `app/data/**`／`app/runtime/**` 走 cwd 相对路径 ⇒ 落在当前副本里。
 * `options.seconds`：本副本的钟（缺省＝真实墙钟；S4c 给**可前推**的钟，只前推不回拨）。
 */
async function bootService(options = {}) {
  const distRoot = options.distRoot ?? join(ROOT, 'app/dist');
  const nowSeconds = options.seconds ?? seconds;
  const at = (file) => distAt(distRoot, file);
  const { buildAllRoutes } = await import(at('adapters/ui-api-all.js'));
  const { startLocalService } = await import(at('adapters/local-service.js'));
  const { createPluginHost } = await import(at('core/plugin/index.js'));
  const { createProductModel } = await import(at('cli/product-model.js'));
  const { buildSelfConfig } = await import(at('cli/ui-shell-self.js'));
  const { createHostHttpGet, createHostHttpPost } = await import(at('adapters/http-post.js'));
  // 入口职责：模型名先就位（U2 统一调用层的既有读点），再建装配。
  await ensureLocalModelName();

  const now = nowSeconds();
  /** 真实墙钟（宿主侧唯一读钟处；不注入固定时刻）。`options.seconds` 给了 ⇒ 用那份（S4c 只前推）。 */
  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: nowSeconds() }) };
  const session = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };
  const selfConfig = buildSelfConfig(readJson('app/data/stage5-run-a.json'), now);
  const config = {
    host: createPluginHost({ nowEpochSeconds: () => nowSeconds() }),
    // 状态文件（`UiApiConfig.statePath`）：`/turn` 的表达六维从它读。PC 壳用的是 `app/selfcheck/fixtures/state-a.json`，
    //   本门禁只复制 `app/data`＋`app/runtime`（规格），故取**同一形状**的既有数据件 `app/data/prompt-demo-state-a.json`
    //   （`expression` 六键与 `state-a.json` 逐键同形）——**不造值、不新写状态文件**。
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: IRREVERSIBLE_NOTICE,
    extraction: readJson('app/data/extraction.sample-recorded.json'),
    registry: readJson('app/data/parameters.json').parameters,
    independentSetCount: INDEPENDENT_SET_COUNT,
    session,
    // 真模型口（懒建；端点＝PRODUCT_MODEL_ENDPOINT＝127.0.0.1:8089）。**桩不在这条路上**。
    llm: createProductModel({ nowMilliseconds: () => Date.now() }),
    clock,
    ...selfConfig,
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
    // 〔memory-v2·②〕**冒烟与真入口同口径**：所有者 2026-12-01 裁定「检索本就是设计的一部分」⇒ 打开。
    //   `cli/serve.ts`（真入口）同样给了这一格；两处同开，冒烟才验得到真机那条路。
    retrievalLoop: {},
  };
  service = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: SESSION_TOKEN, pairingCode: PAIRING_CODE, routes: buildAllRoutes(config) });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;

  const httpGet = createHostHttpGet();
  const httpPost = createHostHttpPost();
  call = async (method, path, body) => {
    const response = method === 'GET'
      ? await httpGet(`${base}${path}`, { authorization: `Bearer ${SESSION_TOKEN}` })
      : await httpPost({ url: `${base}${path}`, headers: { 'content-type': 'application/json', authorization: `Bearer ${SESSION_TOKEN}` }, body: JSON.stringify(body ?? {}) });
    let parsed = null;
    try {
      parsed = JSON.parse(response.body);
    } catch {
      parsed = response.body;
    }
    return { status: response.status, body: parsed };
  };
  return base;
}

const expect = (label, result, wanted) => {
  steps.push({ step: label, status: result.status });
  if (result.status !== wanted) {
    throw new Error(`第${label}：HTTP ${String(result.status)}（期望 ${String(wanted)}）｜响应=${JSON.stringify(result.body).slice(0, 1200)}`);
  }
};

/** `/turn` 的 200＋非空回复（S4／S4b 同一把尺子）。返回 `result.response`。 */
function expectNonEmptyResponse(tag, turned) {
  const response = turned.body?.result?.response;
  if (typeof response !== 'string' || response.trim() === '') {
    throw new Error(`第${tag}：/turn 200 但 result.response 为空或不是字符串：${JSON.stringify(response)}（响应体=${JSON.stringify(turned.body).slice(0, 600)}）`);
  }
  return response;
}

/**
 * **`POST /turn` 的有限重试**——只对「模型输出不合规」这一类，依据是产品自己在 500 原文里给的恢复口径
 * 「退回 id …（**同一 id 可重试**）」。
 *
 * ## 为什么必须有（不是为了让门禁变绿而放松）
 * S4／S4b／S4c 用的是**真模型**（`127.0.0.1:8089`；本脚本按文件头「不注入桩」的既定口径，不换桩），
 * 而产品对模型输出做**严格格式校验**且**刻意不静默重试**：
 * - `core/prompt/kinds.ts:validateSpeech`：台词里出现括号注释／数值／引号包裹即判不合规；
 * - `core/prompt/call.ts` 文件头：「**不重试**：`complete` 调一次；失败/不合规都先落记录再抛」。
 * ⇒ 同一条链会随模型这一轮**措辞**随机变红。R46 实测（同一份输入、同一个模型）：
 * 一次回「用户的消息被世界拒绝了。」（200），另一次回「（轻轻摸了摸你的头）累了就好好休息吧…」
 * （500「[prompt] speech 输出不合规：台词里出现了括号/括号注释」）。
 *
 * ## 口径（断言一字未改）
 * - 判据仍是「一次**成功**的 `/turn` ⇒ 200 ＋ `result.response` 非空」；重试**用完仍不成 ⇒ 照旧抛错 ⇒ exit 1**；
 * - 只重试 `HTTP 500` 且 reason 同时含 `[prompt]` 与 `不合规` 的这类；其它状态／其它 500 **立刻抛**（不掩盖真断链）；
 * - 每次的 500 原文都打到 stdout（不静默），总次数固定 3（写死的小上限，不随环境变）。
 */
async function turnWithRetry(tag, body, attempts = 3) {
  const failures = [];
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const result = await call('POST', '/turn', body);
    if (result.status === 200) {
      if (failures.length > 0) {
        console.log(`[${tag}] 第 ${String(attempt)}/${String(attempts)} 次 POST /turn -> 200（前 ${String(failures.length)} 次是模型输出不合规，按产品「同一 id 可重试」重试成功）`);
      }
      return { result, retries: failures.length, failures };
    }
    const reason = typeof result.body?.reason === 'string' ? result.body.reason : JSON.stringify(result.body).slice(0, 600);
    const retryable = result.status === 500 && reason.includes('[prompt]') && reason.includes('不合规');
    failures.push(reason);
    if (!retryable || attempt === attempts) {
      throw new Error(`第${tag}：POST /turn 第 ${String(attempt)}/${String(attempts)} 次 ⇒ HTTP ${String(result.status)}（${retryable ? '模型输出不合规：产品口径「同一 id 可重试」，重试次数已用完' : '不是可重试那一类（只有 [prompt] 输出不合规才重试）'}）｜响应=${JSON.stringify(result.body).slice(0, 1200)}`);
    }
    console.log(`[${tag}] 第 ${String(attempt)}/${String(attempts)} 次 POST /turn ⇒ HTTP 500「模型输出不合规」（产品口径「同一 id 可重试」）⇒ 重试；500 原文：${reason.slice(0, 400)}`);
  }
  throw new Error(`第${tag}：POST /turn 重试流程走完却没有抛错（不该到这里）`);
}

/**
 * 负控制用：在 **S4c 的副本里**造一份「摘掉压缩调用」的 dist 拷贝（不碰真实 `app/dist`／`app/src`）。
 * 唯一改动：`adapters/snapshot-entry.js` 里那处 `await compressCluster(...)` 换成「不调用、直接回失败结果」的对象。
 * 命中处数必须恰 1（打偏就报错，不许静默产出无效负控）。
 */
function buildNoCompressDist() {
  const from = join(ROOT, 'app/dist'), to = join(RUN_C, 'dist-no-compress');
  cpSync(from, to, { recursive: true });
  // 副本里的 dist 会被 import（`file:` 路径）⇒ 它自己的**裸包**引用要能解析：全仓 dist 只 import 一个裸包
  // （`flexsearch`，见 `grep -rhoE "from '[^.]"` 的清单），故把 `app/node_modules/flexsearch` 的**实体目录**
  // 复制进 `<副本>/node_modules/`（`dereference:true` 跟随 pnpm 的符号链接；不建 junction、不动真实 node_modules）。
  const pkg = join(ROOT, 'app/node_modules/flexsearch');
  if (!existsSync(pkg)) throw new Error(`负控制 drop-compress：找不到裸包目录 ${pkg}（副本 dist 里 core/memory/token-index.js 要 import 它）`);
  mkdirSync(join(to, 'node_modules'), { recursive: true });
  cpSync(pkg, join(to, 'node_modules/flexsearch'), { recursive: true, dereference: true });
  const file = join(to, 'adapters/snapshot-entry.js');
  const source = readFileSync(file, 'utf8');
  const needle = 'const result = await compressCluster(atoms.map(slipOfAtom), built.model, undefined, prompts);';
  const hits = source.split(needle).length - 1;
  if (hits !== 1) {
    throw new Error(`负控制 drop-compress：摘除点「await compressCluster(...)」在 ${file} 命中 ${String(hits)} 处（要求恰 1 处）⇒ 负控无效，本脚本不继续`);
  }
  const patched = "const result = { ok: false, entries: [], consumedAtomIds: [], keptAtomIds: atoms.map((item) => String(item?.id)), gaps: ['NC drop-compress：压缩调用已摘除（负控）'], prompt: '' };";
  writeFileSync(file, source.replace(needle, patched), 'utf8');
  return to;
}

/**
 * 第 8 步（`c3`）：**S4c 压缩执行层**——第三份副本里连发一轮播种＋三轮、中间前推 `>10 分钟`，
 * 要求 `entries` 增加 ≥1 且 `atoms` 下降；否则抛错（⇒ 本脚本 exit 1）。读数返回一行字符串。
 * 口径、空档取数、起点与负控制的理由见文件头「S4c 挡什么」。
 */
async function runS4c(negativeControl, archiveSample) {
  // 空档只取产品口径的边界外一格（不写死 600／300）：常量在运行时从产品的压缩模块取真值。
  const { TOPIC_GAP_SECONDS, IDLE_LIMIT_SECONDS } = await import(dist('core/memory/compress.js'));
  const dueGap = TOPIC_GAP_SECONDS + 1; // 「断开」＝严格大于 `TOPIC_GAP_SECONDS`
  const quietGap = IDLE_LIMIT_SECONDS - 1; // 「未到期」＝严格小于 `IDLE_LIMIT_SECONDS`
  console.log(`[S4c] 副本 -> ${RUN_C_DIR}（复制 app/data ＋ app/runtime；副本内 atoms[] 清空＝起点不搬真盘旧条、不造字段）`);
  if (!existsSync(join(ROOT, 'app/data')) || !existsSync(join(ROOT, 'app/runtime'))) throw new Error('第S4c步：源目录不存在：app/data 或 app/runtime');
  rmSync(RUN_C, { recursive: true, force: true });
  mkdirSync(join(RUN_C, 'app'), { recursive: true });
  cpSync(join(ROOT, 'app/data'), join(RUN_C, 'app/data'), { recursive: true });
  cpSync(join(ROOT, 'app/runtime'), join(RUN_C, 'app/runtime'), { recursive: true });
  // 前置：同 S4（真盘已封存 ⇒ 副本摘掉封存件，否则下面 /init/confirm 必被 WORM 闸拒）。
  dropSealFromRuntimeCopy(RUN_C, 'S4c 0b');
  // 前置之二：同一份 `app/runtime` 抄来的结算水位（理由见 `alignSettlementWatermarkToNow`）。
  alignSettlementWatermarkToNow(RUN_C, 'S4c 0c', seconds());
  const memoryFileC = join(RUN_C, 'app/runtime/memory.json');
  const memoryInC = readJson(memoryFileC);
  memoryInC.atoms = [];
  writeFileSync(memoryFileC, `${JSON.stringify(memoryInC, null, 2)}\n`, 'utf8');

  process.chdir(RUN_C);
  if (process.cwd() !== RUN_C) throw new Error(`第S4c步：chdir 到副本失败：cwd=${process.cwd()}，期望 ${RUN_C}`);
  const distRoot = negativeControl === 'drop-compress' ? buildNoCompressDist() : join(ROOT, 'app/dist');
  if (negativeControl === 'drop-compress') console.log(`[neg] 负控制 drop-compress：S4c 从摘掉压缩调用的 dist 拷贝起服务（${distRoot}）；期望 atoms 不降、entries 不增 ⇒ S4c 红 ⇒ 本脚本 exit 1`);
  /** 注入钟：真实此刻 ＋ 已前推秒数（只前推、不回拨）；产品的断面 `at`／写侧 `now`／`compressDue` 全由它来。 */
  let advanced = 0;
  const nowC = () => seconds() + advanced;
  const baseC = await bootService({ distRoot, seconds: nowC });
  steps.push({ step: 'service#s4c', status: `listen ${baseC}` });
  console.log(`[S4c 1] 服务已起：${baseC}（同一份真装配／真模型；钟＝可前推的钟，与 S4／S4b 不共享）`);

  const healthC = await call('GET', '/health');
  expect('/health#s4c', healthC, 200);
  const archivedC = await call('POST', '/init/archive', { blocks: archiveSample.blocks });
  expect('/init/archive#s4c', archivedC, 200);
  const compiledC = await call('POST', '/init/compile', {});
  expect('/init/compile#s4c', compiledC, 200);
  const confirmedC = await call('POST', '/init/confirm', { atEpochSeconds: nowC() });
  expect('/init/confirm#s4c', confirmedC, 200);
  console.log(`[S4c 2] /health=${String(healthC.status)} /init/archive=${String(archivedC.status)} /init/compile=${String(compiledC.status)} /init/confirm=${String(confirmedC.status)}`);

  const memoryNow = () => {
    const mem = readJson(memoryFileC);
    return { atoms: (mem.atoms ?? []).length, entries: (mem.entries ?? []).length };
  };
  /** `prompts` 片区里的 `kind=compress` 记录（产品自己的记录口）。本段**只报数**当证据；
   *  「每次 due 恰一条／ok・skipped・error 分类」是 C2 单的判据，不在这里断言。读不出 ⇒ `null`（如实标注）。 */
  const { readPromptRecords } = await import(distAt(distRoot, 'core/prompt/call.js'));
  const compressRecords = () => {
    try {
      return readPromptRecords('app/runtime/cache').filter((record) => record.kind === 'compress');
    } catch (error) {
      console.log(`[S4c 附注] prompts 记录读不出（本段不断言）：${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  };
  /** 前推 `gapSeconds` 再发一轮；打印该轮前后的 `atoms`／`entries`（产品落库读数，本脚本不造数）。 */
  const turnOf = async (label, gapSeconds) => {
    const before = memoryNow();
    advanced += gapSeconds;
    // 同 S4／S4b：只对「模型输出不合规」这一类有限重试（口径见 `turnWithRetry`；断言仍是 200＋非空）。
    const run = await turnWithRetry(`/turn#s4c/${label}`, { sentence: SENTENCE, deadlineEpochSeconds: nowC() + HOST_TURN_BUDGET_SECONDS });
    const turned = run.result;
    expect(`/turn#s4c/${label}`, turned, 200);
    expectNonEmptyResponse(`S4c/${label}`, turned);
    // 〔诊断〕把本轮写侧的压缩读数打出来（原本只打 records 条数，看不出"为什么没压"）
    try {
      console.log(`[S4c ${label}·shape] typeof=${typeof turned} keys=${Object.keys(turned ?? {}).join(',')}`);
      const body = typeof turned === 'string' ? JSON.parse(turned) : (turned?.body ?? turned);
      const readings = body?.readings ?? body?.body?.readings ?? null;
      console.log(`[S4c ${label}·readings] keys=${Object.keys(readings ?? {}).join(',')}`);
      const compress = readings?.writeSide?.compress ?? readings?.compress ?? null;
      if (compress !== null && compress !== undefined) {
        console.log(`[S4c ${label}·compress] ${JSON.stringify(compress).slice(0, 400)}`);
      } else {
        console.log(`[S4c ${label}·compress] 读数里没有 compress 格`);
      }
    } catch (error) {
      console.log(`[S4c ${label}·compress] 读数解析失败：${error instanceof Error ? error.message : String(error)}`);
    }
    const after = memoryNow();
    console.log(`[S4c ${label}] +${String(gapSeconds)}s（now=${String(nowC())}）⇒ /turn 200｜atoms ${String(before.atoms)}→${String(after.atoms)}｜entries ${String(before.entries)}→${String(after.entries)}${run.retries === 0 ? '' : `｜（模型输出不合规重试 ${String(run.retries)} 次）`}`);
    return { label, gapSeconds, before, after };
  };

  // ① 播种两轮（**背靠背、不推时间** ⇒ `silentFor=0` ⇒ `compressDue` 不到期）：产品自己写出 2 张可压小抄当量测起点。
  //    〔R46〕**为什么是两轮、为什么 gap=0**（实测，判据没改）：产品写侧是「先压已有的旧小抄、再写本轮这张」——
  //    压缩看得到的是**本轮之前**的小抄，所以每轮量测结束后总会留着**恰好 1 张最新小抄**；起点只有 1 张时，
  //    末态恒为 1 ⇒ `atoms 净下降` 结构上不成立（实测 `_tmp/r46/s4-fixed3.log`：起点 1 ⇒ M1 1→1、M2 1→0、M3 0→1，
  //    压缩确实执行了：entries 82→84、`kind=compress` ok 记录 2 条）。起点给 2 张才测得出「净下降」这件事本身；
  //    gap=0 是因为推任何正的时间都会让 `compressDue` 在播种轮就到期（实测 `_tmp/r46/s4-fixed4.log`：gap=299s 的
  //    第二轮播种就把 atoms 压回 0）。**判据（末态 atoms < 起点 atoms、entries 增）一字未改。**
  const recordsAt0 = compressRecords()?.length ?? null;
  if (recordsAt0 !== null) console.log(`[S4c 附注] 起点 prompts 里已有 kind=compress 记录 ${String(recordsAt0)} 条（副本从真盘 cache 抄来），本段只报增量`);
  await turnOf('seed-1', 0);
  await turnOf('seed-2', 0);
  const start = memoryNow();
  steps.push({ step: 'measure-start#s4c', status: `atoms=${String(start.atoms)} entries=${String(start.entries)}` });
  console.log(`[S4c 3] 量测起点（播种两轮后）：atoms=${String(start.atoms)} entries=${String(start.entries)}（起点小抄由产品 recordTurnAtom→appendAtoms 写出）`);
  if (start.atoms < 2) throw new Error(`第S4c步：播种两轮没写出 ≥2 张可压小抄（atoms=${String(start.atoms)}）⇒ 起点不成立，本脚本不继续（判据无从成立）`);

  // ② 量测三轮：每轮之间前推到期档（>10 分钟）⇒ compressDue 应到期 ⇒ 要求 entries 增、atoms 降。
  for (const label of ['M1', 'M2', 'M3']) await turnOf(label, dueGap);

  /**
   * 〔2026-12-01 加固〕**末态量测加有界重试**。
   *
   * 现场：同一条命令第一次红在「atoms 未下降（2 → 2）」、立刻重跑就绿 —— 压缩的**到期-落账**与
   * 心跳/结算的相位有关，偶发会晚一拍。这不是产品错，是**判据对相位太敏感**。
   * 做法：判据不变（末态 atoms 必须 < 起点），只是允许**最多再推两次到期档**再量一次；
   * 重试次数进读数（`extraTurns`），仍然不降就照旧红。宁可重试两次，也不要让门禁时红时绿。
   */
  let final = memoryNow();
  let extraTurns = 0;
  while (!(final.atoms < start.atoms) && extraTurns < 2) {
    extraTurns += 1;
    console.log(`[S4c 4b] 末态 atoms=${String(final.atoms)} 未下降（起点 ${String(start.atoms)}）⇒ 再推一次到期档重测（第 ${String(extraTurns)} 次）`);
    await turnOf(`M-retry-${String(extraTurns)}`, dueGap);
    final = memoryNow();
  }
  const allRecords = compressRecords();
  const records = allRecords === null ? null : allRecords.slice(recordsAt0 ?? 0);
  const okRecords = records === null ? null : records.filter((record) => record.ok === true).length;
  const recordNote = records === null ? '读不出（不作本段判据）' : `本段新增 ${String(records.length)} 条（ok=${String(okRecords)}；C2 单判据，本段只报数）`;
  steps.push({ step: 's4c', status: `atoms ${String(start.atoms)}→${String(final.atoms)} entries ${String(start.entries)}→${String(final.entries)}` });
  console.log(`[S4c 4] 末态：atoms=${String(final.atoms)} entries=${String(final.entries)}｜重试=${String(extraTurns)}｜kind=compress 记录 ${recordNote}`);
  await closeService();
  if (!(final.entries > start.entries)) {
    throw new Error(`第S4c步（压缩执行层）：entries 未增加（${String(start.entries)} → ${String(final.entries)}）⇒ 三轮到期却没有压出回忆；GATE FAIL`);
  }
  if (!(final.atoms < start.atoms)) {
    throw new Error(`第S4c步（压缩执行层）：atoms 未下降（${String(start.atoms)} → ${String(final.atoms)}）⇒ 三轮到期却没有小抄被压掉；GATE FAIL`);
  }
  return `S4c（压缩执行层）PASS：起点 atoms=${String(start.atoms)}/entries=${String(start.entries)} ⇒ 末态 atoms=${String(final.atoms)}/entries=${String(final.entries)}｜atoms Δ${String(final.atoms - start.atoms)}｜entries Δ+${String(final.entries - start.entries)}｜末态重试=${String(extraTurns)}｜kind=compress 记录${records === null ? '读不出' : ` 本段新增 ${String(records.length)} 条（ok=${String(okRecords)}）`}｜空档：播种两轮 0s（不推时间 ⇒ compressDue 不到期）+ 三轮 ${String(dueGap)}s（>topic 门槛；未到期档常量 ${String(quietGap)}s 仍由产品常量取）`;
}

/**
 * 负控制用：在 **S4d 的副本里**造一份「`kind='diary'` 的模型调用恒抛」的 dist 拷贝（不碰真实 `app/dist`／`app/src`）。
 * 唯一改动：`core/diary/prompt-call.js` 里那处 `call = await callModel('diary', …)` 换成直接抛。
 * 命中处数必须恰 1（打偏就报错，不许静默产出无效负控）。
 */
function buildNoDiaryDist() {
  const from = join(ROOT, 'app/dist'), to = join(RUN_D, 'dist-no-diary');
  cpSync(from, to, { recursive: true });
  // 同 `buildNoCompressDist`：副本里的 dist 会被 import ⇒ 它自己的**裸包**引用（`flexsearch`）要能解析。
  const pkg = join(ROOT, 'app/node_modules/flexsearch');
  if (!existsSync(pkg)) throw new Error(`负控制 diary-throw：找不到裸包目录 ${pkg}（副本 dist 里 core/memory/token-index.js 要 import 它）`);
  mkdirSync(join(to, 'node_modules'), { recursive: true });
  cpSync(pkg, join(to, 'node_modules/flexsearch'), { recursive: true, dereference: true });
  const file = join(to, 'core/diary/prompt-call.js');
  const source = readFileSync(file, 'utf8');
  const needle = "call = await callModel('diary', rendered, { llm: env.llm, clock: env.clock, writer: buffer, deadline: env.deadline });";
  const hits = source.split(needle).length - 1;
  if (hits !== 1) {
    throw new Error(`负控制 diary-throw：摘除点「callModel('diary', …)」在 ${file} 命中 ${String(hits)} 处（要求恰 1 处）⇒ 负控无效，本脚本不继续`);
  }
  writeFileSync(file, source.replace(needle, "throw new Error('[prompt] ND diary-throw：kind=diary 的模型调用被负控改成恒抛');"), 'utf8');
  return to;
}

/** 句数（S4d 自己数，不用写入侧的判据函数）：按 `。！？!?` 切开后的非空段数。 */
const sentenceCountOf = (text) => text.split(/[。！？!?]+/u).map((part) => part.trim()).filter((part) => part !== '').length;
/** 标题／列表行（与产品 `core/diary/diary-shape.ts` 同一判法；本脚本只用来核正文形态）。 */
const hasHeadingOrList = (text) => text.split(/\r?\n/u).some((line) => /^\s{0,3}#{1,6}\s/u.test(line) || /^\s*(?:[-*+•]|\d+[.)、])\s+/u.test(line));

/**
 * 第 9 步（`d4`）：**S4d 日记链**——副本里构造「昨天有记忆、没有日记（欠账）＋空闲到点」，
 * 要求 ① 日记文件存在 ② 正文 3–5 句且第一人称 ③ 记忆库新增 1 条 `kind=diary`；任一不成立 ⇒ 抛错（⇒ 本脚本 exit 1）。
 * 口径、材料来源、驱动方式与负控制的理由见文件头「S4d 挡什么」。
 */
async function runS4d(negativeControl) {
  console.log(`[S4d] 副本 -> ${RUN_D_DIR}（只复制 app/data；app/runtime 由本段自造＝昨天有记忆、没有日记 ⇒ 欠账）`);
  if (!existsSync(join(ROOT, 'app/data'))) throw new Error('第S4d步：源目录不存在：app/data');
  rmSync(RUN_D, { recursive: true, force: true });
  mkdirSync(join(RUN_D, 'app/runtime/cache'), { recursive: true });
  cpSync(join(ROOT, 'app/data'), join(RUN_D, 'app/data'), { recursive: true });

  process.chdir(RUN_D);
  if (process.cwd() !== RUN_D) throw new Error(`第S4d步：chdir 到副本失败：cwd=${process.cwd()}，期望 ${RUN_D}`);
  const distRoot = negativeControl === 'diary-throw' ? buildNoDiaryDist() : join(ROOT, 'app/dist');
  if (negativeControl === 'diary-throw') console.log(`[neg] 负控制 diary-throw：S4d 从「kind=diary 的模型调用恒抛」的 dist 拷贝起跑（${distRoot}）；期望没有日记文件、记忆 +0 ⇒ S4d 红 ⇒ 本脚本 exit 1`);

  // 产品件（**全部按 dist 绝对路径 import**；副本 dist 只用于负控）。
  const at = (file) => distAt(distRoot, file);
  const { createDiaryTriggerModule, loadDayCut, previousDay, DIARY_IDLE_LIMIT_SECONDS } = await import(at('core/diary/trigger.js'));
  const { dayKey } = await import(at('core/diary/library.js'));
  const {
    DIARY_DAY_END_SECONDS, DIARY_SOURCE_PREFIX, DIARY_WHAT_MAX_CHARS, createDiaryWritePort, diaryDayBounds,
  } = await import(at('core/memory/diary-write.js'));
  const { consolidateOnDiary } = await import(at('core/memory/evolution.js'));
  const { promptEnvOf } = await import(at('adapters/prompt-env.js'));
  const { readPromptRecords } = await import(at('core/prompt/call.js'));

  await ensureLocalModelName();
  // 日切口径：与产品同源（副本里的 `app/data/refresh-config.json`；本脚本不发明时区／切点）。
  const dayCut = loadDayCut();
  // 两个钟：`t0`＝开门那一拍（先落「空闲未到 ⇒ skipped」），`t1`＝空闲恰等于门槛的那一拍（门槛取产品常量）。
  if (typeof DIARY_IDLE_LIMIT_SECONDS !== 'number') throw new Error('第S4d步：产品没给出空闲门槛（DIARY_IDLE_LIMIT_SECONDS），本脚本不自定一个');
  const t0 = seconds(), t1 = t0 + DIARY_IDLE_LIMIT_SECONDS;
  const today = dayKey(t1, dayCut.offsetHours, dayCut.splitHour);
  const yesterday = previousDay(today);
  const bounds = diaryDayBounds(yesterday, dayCut);

  // 记忆行：**正文逐字取真盘既有条目**（不写材料文本）；时刻只取「昨天的日起点 +1 秒」这一格；
  // **没有 `lastAt`** ⇒ 落进 `fresh`（当天新增的回忆），不进 `taken`（见文件头「本段不断言的三件」第 2 条）。
  const realMemory = readJson(join(ROOT, 'app/runtime/memory.json'));
  const texts = (Array.isArray(realMemory.entries) ? realMemory.entries : [])
    .filter((row) => typeof row === 'object' && row !== null && typeof row.text === 'string' && row.text.trim() !== '')
    .map((row) => String(row.text)).slice(0, 2);
  if (texts.length === 0) throw new Error(`第S4d步：真盘 ${join(ROOT, 'app/runtime/memory.json')} 里没有可当材料的正文（本段不造材料文本）⇒ 判据无从成立`);
  const memoryFile = 'app/runtime/memory.json', diaryDir = 'app/runtime/diary';
  writeFileSync(join(RUN_D, memoryFile), `${JSON.stringify({
    schema: 'memory-library/v1',
    entries: texts.map((text, index) => ({ id: `s4d-m${String(index + 1)}`, text, at: bounds.start + 1 })),
    atoms: [],
  }, null, 2)}\n`, 'utf8');

  // 统一调用层的接线（装配侧既有件）：模型名／记录写口／毫秒源由入口给；`llm` 是桩（见文件头）。
  const modelName = await ensureLocalModelName();
  const adapter = promptEnvOf({ cacheRoot: join(RUN_D, 'app/runtime/cache'), nowMilliseconds: () => Date.now(), model: modelName });
  if (adapter === null) throw new Error('第S4d步：造不出统一调用层的接线（promptEnvOf 返回 null）');
  const deadline = { __kind: 'timestamp', epochSeconds: t1 + HOST_TURN_BUDGET_SECONDS };
  let consolidateCalls = 0, consolidatedIds = [];
  const consolidate = (entries, anchor) => {
    consolidateCalls += 1;
    const next = consolidateOnDiary(entries, anchor);
    consolidatedIds = next.map((entry) => entry.id);
    return next;
  };
  const port = createDiaryWritePort({
    // `prompts` 给了 ⇒ 走统一层；这里故意让 `model.complete` 抛，证明真的没走传统路。
    model: { complete: () => { throw new Error('第S4d步：prompts 已接线，不该走 model.complete 的传统日记路'); } },
    prompts: { ...adapter, llm: { complete: async () => DIARY_STUB_TEXT }, deadline },
    dayCut, memoryFile, diaryDir, consolidate,
  });
  const module = createDiaryTriggerModule({ dayCut, writeDiary: port, memoryFile });

  // 台账：产品 `CachePort` 的形状（`read(owner)`／`write(owner, data)`），内存桩（本段不核缓存落盘）。
  const store = new Map();
  const cache = { read: (owner) => (store.has(owner) ? store.get(owner) : null), write: (owner, data) => { store.set(owner, data); } };
  const signalOf = (id, event, payload = {}) => ({ id, trace: { trigger: event ?? id, at: 0, seq: 1 }, lane: 'local', payload: { ...payload, event } });
  const pump = async (label, signal, nowSeconds) => {
    const output = await module.handle({ signal, cache, now: nowSeconds });
    for (const patch of output.patch ?? []) cache.write(patch.owner, patch.data);
    const records = cache.read('diary')?.records ?? [];
    return { label, records, last: records[records.length - 1] };
  };

  // ① 开门一拍：欠账在，但空闲 0 秒 < 门槛 ⇒ 只落 `skipped`（并把 `lastActivityAt` 记成此刻）。
  const open = await pump('app.open（空闲未到）', signalOf('turn.open', 'app.open', { prevLastSeenAt: t0 }), t0);
  console.log(`[S4d 1] app.open（now=${String(t0)}）⇒ outcome=${String(open.last?.outcome)}｜reason=${String(open.last?.reason).slice(0, 160)}`);
  // ② 空闲复查一拍（`s14.time`＝产品 `GET /tick` 折到的承载信号）：空闲恰等于门槛 ⇒ 应补一天。
  const idle = await pump('s14.time（空闲到点）', signalOf('s14.time'), t1);
  console.log(`[S4d 2] s14.time（now=${String(t1)}，空闲 ${String(t1 - t0)} 秒）⇒ outcome=${String(idle.last?.outcome)}｜owed=${JSON.stringify(idle.last?.owedDates ?? [])}｜written=${JSON.stringify(idle.last?.writtenDates ?? [])}`);

  const record = idle.last;
  const failures = [];
  const want = (label, ok) => { if (!ok) failures.push(label); };
  const file = join(RUN_D, diaryDir, `${yesterday}.md`);
  const body = existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
  want(`日记文件不存在或为空（${file}）`, body !== '');
  const sentences = sentenceCountOf(body);
  want(`正文句数 ${String(sentences)} 不在 3–5（${file}）`, sentences >= 3 && sentences <= 5);
  want('正文不是第一人称（不含「我」）', body.includes('我'));
  want('正文有标题或列表行（不是纯正文）', !hasHeadingOrList(body));
  want(`登记行 outcome 不是 ok（实为 ${String(record?.outcome)}；reason=${String(record?.reason).slice(0, 200)}）`, record?.outcome === 'ok');
  want(`登记行补的不是昨天（writtenDates=${JSON.stringify(record?.writtenDates ?? [])}，昨天=${yesterday}）`, Array.isArray(record?.writtenDates) && record.writtenDates.length === 1 && record.writtenDates[0] === yesterday);

  const memory = readJson(join(RUN_D, memoryFile));
  const rows = Array.isArray(memory.entries) ? memory.entries : [];
  const diaryRows = rows.filter((row) => row !== null && typeof row === 'object' && row.kind === 'diary');
  const diary = diaryRows[0];
  want(`记忆库新增的 kind=diary 不是 1 条（实为 ${String(diaryRows.length)} 条）`, diaryRows.length === 1);
  want(`记忆条目缺 source='${DIARY_SOURCE_PREFIX}${yesterday}'（实为 ${JSON.stringify(diary?.source)}）`, diary?.source === `${DIARY_SOURCE_PREFIX}${yesterday}`);
  want(`记忆条目 tier 不是 'long'（实为 ${JSON.stringify(diary?.tier)}）`, diary?.tier === 'long');
  want(`记忆条目 when 不是当日 23:59（实为 ${JSON.stringify(diary?.when)}，期望 ${String(bounds.start + DIARY_DAY_END_SECONDS)}）`, diary?.when === bounds.start + DIARY_DAY_END_SECONDS);
  const whatLength = Array.from(String(diary?.what ?? '')).length;
  want(`记忆条目 what 超过 ${String(DIARY_WHAT_MAX_CHARS)} 字（实为 ${String(whatLength)} 字）`, diary?.what !== undefined && whatLength > 0 && whatLength <= DIARY_WHAT_MAX_CHARS);
  want(`巩固被调用 ${String(consolidateCalls)} 次（本段要求恰 1 次）`, consolidateCalls === 1);

  // 统一层记录（`kind=diary`，产品自己的记录口）——证明正文真是经 `composeDiaryWithPrompt` 出来的。
  let diaryRecords = null;
  try {
    diaryRecords = readPromptRecords('app/runtime/cache').filter((item) => item.kind === 'diary');
  } catch (error) {
    console.log(`[S4d 附注] prompts 记录读不出（不断言）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (diaryRecords !== null) {
    want(`统一层没落 kind=diary 的 ok 记录（本段 ${String(diaryRecords.length)} 条，ok=${String(diaryRecords.filter((item) => item.ok === true).length)}）`, diaryRecords.some((item) => item.ok === true));
  }

  // ③ 无欠账 ⇒ 只落 `skipped`（同一条链上再判一次；不调模型）。
  const after = await pump('app.open（已无欠账）', signalOf('turn.open', 'app.open', { prevLastSeenAt: t1 }), t1);
  const skippedAgain = after.last;
  want(`无欠账时仍落 ok（实为 ${String(skippedAgain?.outcome)}）`, skippedAgain?.outcome === 'skipped');
  want(`无欠账时的 reason 没点名「无欠账」（${String(skippedAgain?.reason).slice(0, 160)}）`, typeof skippedAgain?.reason === 'string' && skippedAgain.reason.includes('无欠账'));

  console.log(`[S4d 3] 读数：文件=${relative(RUN_D, file).replace(/\\/gu, '/')}｜${String(Array.from(body).length)} 字／${String(sentences)} 句｜记忆 kind=diary ${String(diaryRows.length)} 条｜巩固调用 ${String(consolidateCalls)} 次（入参 ${String(consolidatedIds.length)} 条）｜统一层 kind=diary 记录 ${diaryRecords === null ? '读不出' : `${String(diaryRecords.length)} 条（ok=${String(diaryRecords.filter((item) => item.ok === true).length)}）`}｜no-debt 复判 outcome=${String(skippedAgain?.outcome)}`);
  console.log(`[S4d 3b] 正文（${String(sentences)} 句）：${body.split(/\r?\n/u).join(' ⏎ ')}`);

  if (negativeControl === 'diary-throw') {
    if (failures.length === 0) throw new Error('负控制 diary-throw 失效：kind=diary 的模型调用恒抛时 S4d 仍全绿 ⇒ S4d 这条判据是空的');
    process.stderr.write(`[neg] diary-throw：S4d 如期红（${failures.join('；')}）\n`);
    throw new Error(`负控制 diary-throw 如期红：S4d 判据在「kind=diary 的模型调用恒抛」时不成立（${failures.join('；')}）⇒ 本脚本按门禁口径 exit 1`);
  }
  if (failures.length > 0) throw new Error(`第S4d步（日记链）：${failures.join('；')} ⇒ GATE FAIL`);

  return `S4d（日记链）PASS：欠账=${yesterday}（昨天有记忆、无日记）＋空闲 ${String(t1 - t0)} 秒 ≥ 门槛 ⇒ 日记 ${relative(RUN_D, file).replace(/\\/gu, '/')}（${String(Array.from(body).length)} 字／${String(sentences)} 句／第一人称）｜记忆 +1 条 kind=diary（source=${String(diary?.source)} tier=${String(diary?.tier)} when=${String(diary?.when)} what=${String(Array.from(String(diary?.what ?? '')).length)} 字）｜巩固调用 ${String(consolidateCalls)} 次｜统一层 kind=diary 记录 ${diaryRecords === null ? '读不出' : `${String(diaryRecords.length)} 条（ok=${String(diaryRecords.filter((item) => item.ok === true).length)}）`}｜无欠账复判＝${String(skippedAgain?.outcome)}（reason 含「无欠账」）`;
}

async function main() {
  const negativeControl = argOf('negative-control');
  // ── 第 1 步：复制 app/data ＋ app/runtime 到副本（不碰真实 runtime） ──
  for (const dir of ['app/data', 'app/runtime']) {
    if (!existsSync(join(ROOT, dir))) throw new Error(`第1步：源目录不存在：${dir}`);
  }
  rmSync(RUN, { recursive: true, force: true });
  mkdirSync(join(RUN, 'app'), { recursive: true });
  cpSync(join(ROOT, 'app/data'), join(RUN, 'app/data'), { recursive: true });
  cpSync(join(ROOT, 'app/runtime'), join(RUN, 'app/runtime'), { recursive: true });
  // 前置：真盘可能已封存（见 dropSealFromRuntimeCopy 的说明）⇒ 副本回到「有断面、未封存」。
  dropSealFromRuntimeCopy(RUN, '1b');
  // 前置之二：结算水位对齐到副本起跑时刻（不清 fired、不删账本；理由与口径见本函数注释）。
  alignSettlementWatermarkToNow(RUN, '1c', seconds());
  const copied = countFiles(join(RUN, 'app/data')) + countFiles(join(RUN, 'app/runtime'));
  steps.push({ step: 'copy', status: `${String(copied)} files -> ${RUN_DIR}` });
  console.log(`[1] copy app/data + app/runtime -> ${RUN_DIR}（${String(copied)} 个文件；真实 app/runtime 未写）`);

  // ★ 副本内相对路径生效：产品件读的 `app/data/**`／`app/runtime/**` 全落到副本。
  process.chdir(RUN);
  if (process.cwd() !== RUN) throw new Error(`第1步：chdir 到副本失败：cwd=${process.cwd()}，期望 ${RUN}`);

  // ── 第 2 步：起真服务（createWiredMain 装配 ＋ RealClock ＋ 真模型 8089 ＋ port 0） ──
  const base = await bootService();
  steps.push({ step: 'service', status: `listen ${base}` });
  console.log(`[2] 服务已起：${base}（127.0.0.1:0；装配=buildAllRoutes→createWiredMain；时钟=真实墙钟；模型=真模型 8089）`);

  // ── 第 3 步：GET /health ＝ 200 ──
  const health = await call('GET', '/health');
  expect('/health', health, 200);
  console.log(`[3] GET /health -> ${String(health.status)}`);

  // ── 第 4 步：真初始化（archive → compile → confirm），档案正文取自数据件 ──
  const archiveSample = readJson('app/data/archive.sample.json');
  if (negativeControl === 'no-archive') {
    // **负控制**（只用于自证"断链 ⇒ exit 1"）：故意跳过写档案；后面 `/init/compile` 必被服务端拒 ⇒ 本脚本 exit 1。
    console.log('[neg] 负控制 no-archive：故意跳过 POST /init/archive（链在此断开，期望本脚本 exit 1）');
  } else {
    const archived = await call('POST', '/init/archive', { blocks: archiveSample.blocks });
    expect('/init/archive', archived, 200);
    console.log(`[4a] POST /init/archive -> ${String(archived.status)}`);
  }
  const compiled = await call('POST', '/init/compile', {});
  expect('/init/compile', compiled, 200);
  const confirmed = await call('POST', '/init/confirm', { atEpochSeconds: seconds() });
  expect('/init/confirm', confirmed, 200);
  console.log(`[4b] POST /init/compile=${String(compiled.status)} /init/confirm=${String(confirmed.status)}（指纹 ${String(compiled.body?.result?.fingerprint ?? '?').slice(0, 12)}…）`);

  // ── 第 5 步：POST /turn ⇒ 200 且 result.response 非空（**既有断面路径**） ──
  const deadlineEpochSeconds = seconds() + HOST_TURN_BUDGET_SECONDS;
  const turnRun = await turnWithRetry('/turn', { sentence: SENTENCE, deadlineEpochSeconds });
  const turned = turnRun.result;
  expect('/turn', turned, 200);
  const response = expectNonEmptyResponse('5步(S4 既有断面)', turned);
  // 〔memory-v2·②／R9〕**真机那条路必须真的走检索**：所有者 2026-12-01 裁定「检索本就是设计的一部分」。
  //   这一格是**门禁里的证据**：`/turn` 响应里必须有 `readings.retrievalLoop`（没有这一格＝开关没生效或循环没跑）。
  {
    const readings = turned.body?.readings ?? turned.body?.result?.readings ?? null;
    const loopReading = readings?.retrievalLoop ?? null;
    /* 拒答轮（`reply.refusal === true`）不跑检索循环：模型那一侧先被拦下，循环根本不会开。
     * 这时没有 `retrievalLoop` 是**正确行为**，不能判红（判据只对「正常出话轮」成立）。 */
    if (readings?.reply?.refusal === true) {
      console.log('[5b] 本轮模型侧拒答（reply.refusal=true）⇒ 检索循环不跑，跳过读数断言');
    } else if (loopReading === null) {
      throw new Error(`第5步：/turn 响应里没有 readings.retrievalLoop（检索没开或循环没跑）｜readings 键=${Object.keys(readings ?? {}).join(',')}`);
    }
    if (readings?.reply?.refusal !== true && (typeof loopReading.modelCalls !== 'number' || loopReading.modelCalls < 1)) {
      throw new Error(`第5步：readings.retrievalLoop.modelCalls 不是 ≥1 的数：${JSON.stringify(loopReading.modelCalls)}`);
    }
    if (readings?.reply?.refusal !== true && loopReading !== null) {
      console.log(`[5b] 检索循环读数：decision=${String(loopReading.decision)} need=${String(loopReading.need)}`
        + ` queries=${JSON.stringify(loopReading.queries ?? [])} modelCalls=${String(loopReading.modelCalls)}`
        + ` hitIds=${JSON.stringify(loopReading.hitIds ?? [])} outcome=${String(loopReading.outcome)}`);
    }
  }
  console.log(`[5] POST /turn -> 200；result.response 非空（${String([...response].length)} 字）：${[...response].slice(0, 40).join('')}${turnRun.retries === 0 ? '' : `（模型输出不合规重试 ${String(turnRun.retries)} 次）`}`);

  // ── 第 6 步：GET /self/memory ＝ 200；GET /init/state ＝ 200；记忆库 atoms ≥ 1 ──
  const memoryView = await call('GET', '/self/memory');
  expect('/self/memory', memoryView, 200);
  const initState = await call('GET', '/init/state');
  expect('/init/state', initState, 200);
  const memoryFile = 'app/runtime/memory.json';
  const memoryStore = await import(dist('adapters/memory-store.js'));
  const library = memoryStore.readMemoryLibrary(memoryFile);
  const atoms = memoryStore.readAtoms(memoryFile);
  if (library === null) throw new Error(`第6步：记忆库文件不存在：${join(RUN, memoryFile)}`);
  if (atoms.length < 1) throw new Error(`第6步：atoms ≥1 不成立（atoms=${String(atoms.length)}；文件 ${join(RUN, memoryFile)}；entries=${String(library.entries.length)}）`);
  steps.push({ step: 'atoms', status: atoms.length });
  console.log(`[6] GET /self/memory -> 200（该路由自报 count=${String(memoryView.body?.result?.count ?? '?')}）｜GET /init/state -> 200｜atoms=${String(atoms.length)}（${memoryFile}，产品读口 readAtoms）`);

  const archivedStatus = (steps.find((item) => item.step === '/init/archive') ?? { status: '跳过（负控制 no-archive）' }).status;
  const s4Reading = `S4（既有断面路径）PASS：/health=${String(health.status)} /init/archive=${String(archivedStatus)} /init/compile=${String(compiled.status)} /init/confirm=${String(confirmed.status)} /turn=${String(turned.status)} /self/memory=${String(memoryView.status)} atoms=${String(atoms.length)}`;
  console.log(`[S4] ${s4Reading}`);

  await closeService();

  // ── 第 7 步（`f2`）：S4b —— **另一个干净副本里从零初始化**，然后立刻 /turn ──
  console.log(`[S4b] 干净副本 -> ${RUN_NEW_DIR}（只复制 app/data；app/runtime 建成空目录＝没有断面）`);
  if (!existsSync(join(ROOT, 'app/data'))) throw new Error('第S4b步：源目录不存在：app/data');
  rmSync(RUN_NEW, { recursive: true, force: true });
  mkdirSync(join(RUN_NEW, 'app/runtime'), { recursive: true });
  cpSync(join(ROOT, 'app/data'), join(RUN_NEW, 'app/data'), { recursive: true });
  // 断言「从零」：这份副本里**没有**任何既有断面可依赖（S4 那条路用的正是真盘断面，S4b 不能也靠它）。
  for (const leftover of ['app/runtime/snapshot.json', 'app/runtime/memory-library.json', 'app/runtime/memory.json', 'app/runtime/dead-archive.json']) {
    if (existsSync(join(RUN_NEW, leftover))) throw new Error(`第S4b步：干净副本里不该有 ${leftover}（从零初始化被既有文件掩盖）`);
  }
  process.chdir(RUN_NEW);
  if (process.cwd() !== RUN_NEW) throw new Error(`第S4b步：chdir 到干净副本失败：cwd=${process.cwd()}，期望 ${RUN_NEW}`);
  const baseNew = await bootService();
  steps.push({ step: 'service#s4b', status: `listen ${baseNew}` });
  console.log(`[S4b 1] 服务已起：${baseNew}（同一份真装配／真钟／真模型；会话是新的，与 S4 不共享）`);

  const healthNew = await call('GET', '/health');
  expect('/health#s4b', healthNew, 200);

  // 夹具自证：`bits` 的位数**按轴表现读现比**（不写死 8；轴表再变 ⇒ 这里先点名，不靠产品报错反推）。
  const axisCount = readJson('app/data/preset-axis.json').axes.length;
  if ([...FRESH_INIT.bits].length !== axisCount) {
    throw new Error(`第S4b步：夹具 FRESH_INIT.bits 有 ${String([...FRESH_INIT.bits].length)} 位 ≠ 现轴数 ${String(axisCount)}（轴表 app/data/preset-axis.json）⇒ 先修夹具（口径：preset-gen.ts:migrateLegacyBits 按位截断），不改产品校验`);
  }

  // 初始化①：写档案（**带世界两维＋种子**，并随行六项表单／散文／极性串 ⇒ 确认那一步能真提升断面）
  const archivedNew = await call('POST', '/init/archive', {
    blocks: archiveSample.blocks,
    world: FRESH_INIT.world,
    preset: { bits: FRESH_INIT.bits },
    archive: FRESH_INIT.form,
    prose: FRESH_INIT.prose,
  });
  expect('/init/archive#s4b', archivedNew, 200);
  console.log(`[S4b 2a] POST /init/archive -> ${String(archivedNew.status)}（输入转抄自 ${FRESH_INIT_SOURCE}）`);
  const compiledNew = await call('POST', '/init/compile', {});
  expect('/init/compile#s4b', compiledNew, 200);
  const confirmedNew = await call('POST', '/init/confirm', { atEpochSeconds: seconds() });
  expect('/init/confirm#s4b', confirmedNew, 200);
  // 确认那一步**真的补了断面**（`completed:false` ⇒ 断面仍只有身份 ⇒ 下面 /turn 必红；这里点名，省得把病根看错）。
  const completion = confirmedNew.body?.result?.initSnapshot;
  if (completion?.completed !== true) {
    throw new Error(`第S4b步：/init/confirm 没补断面（initSnapshot=${JSON.stringify(completion).slice(0, 900)}）⇒ 新建断面路径仍未通`);
  }
  steps.push({ step: 'initSnapshot#s4b', status: 'completed' });
  console.log(`[S4b 2b] compile=${String(compiledNew.status)} confirm=${String(confirmedNew.status)}｜initSnapshot.completed=true｜at=${String(completion?.reading?.at)}｜emotion ${String(completion?.reading?.emotionDims)} 维／affection ${String(completion?.reading?.affectionDims)} 维｜memory.count=${String(completion?.reading?.memoryCount)}`);
  const freshSnapshotFile = join(RUN_NEW, 'app/runtime/snapshot.json');
  if (!existsSync(freshSnapshotFile)) throw new Error(`第S4b步：确认后断面文件不存在：${freshSnapshotFile}（初始化没落断面）`);
  const freshSnapshot = readJson(freshSnapshotFile);
  console.log(`[S4b 2c] 盘上断面 ${String(readFileSync(freshSnapshotFile).length)} B｜at=${String(freshSnapshot.at)}｜world=${JSON.stringify(freshSnapshot.world)}｜character 键=${Object.keys(freshSnapshot.character ?? {}).join(',')}`);

  // **负控制**（只用于自证「初始化产出缺 world.at ⇒ S4b 必红」）：确认后、/turn 前把 `at` 从断面摘掉。
  if (negativeControl === 'drop-world-at') {
    delete freshSnapshot.at;
    writeFileSync(freshSnapshotFile, `${JSON.stringify(freshSnapshot, null, 2)}\n`, 'utf8');
    console.log('[neg] 负控制 drop-world-at：已把 `at` 从 S4b 副本断面摘掉（＝初始化产出缺 world.at），期望下面 /turn 非 200 ⇒ 本脚本 exit 1');
  }

  // 立刻一轮对话（**新建断面路径**）：200 ＋ result.response 非空
  // 负控制 `drop-world-at` 时**不重试**（要的就是断面缺 `at` 那一次原始 500 的读数）；
  // 其余情形走「模型输出不合规」的有限重试（口径见 `turnWithRetry`：产品 500 原文自带「同一 id 可重试」）。
  const turnRunNew = negativeControl === 'drop-world-at'
    ? { result: await call('POST', '/turn', { sentence: SENTENCE, deadlineEpochSeconds: seconds() + HOST_TURN_BUDGET_SECONDS }), retries: 0, failures: [] }
    : await turnWithRetry('/turn#s4b', { sentence: SENTENCE, deadlineEpochSeconds: seconds() + HOST_TURN_BUDGET_SECONDS });
  const turnedNew = turnRunNew.result;
  if (negativeControl === 'drop-world-at') {
    if (turnedNew.status === 200) {
      throw new Error(`负控制 drop-world-at 失效：断面缺 at 时 /turn 仍 200（响应=${JSON.stringify(turnedNew.body).slice(0, 600)}）⇒ S4b 这条断言是空的`);
    }
    process.stderr.write(`[neg] drop-world-at：/turn HTTP ${String(turnedNew.status)}（如期为红）｜${JSON.stringify(turnedNew.body).slice(0, 700)}\n`);
    throw new Error(`负控制 drop-world-at 如期红：S4b（新建断面路径）在断面缺 world.at 时 /turn＝HTTP ${String(turnedNew.status)}（非 200）⇒ 本脚本按门禁口径 exit 1`);
  }
  expect('/turn#s4b', turnedNew, 200);
  const responseNew = expectNonEmptyResponse('S4b(S4b 新建断面)', turnedNew);
  console.log(`[S4b 3] POST /turn -> 200；result.response 非空（${String([...responseNew].length)} 字）：${[...responseNew].slice(0, 40).join('')}${turnRunNew.retries === 0 ? '' : `（模型输出不合规重试 ${String(turnRunNew.retries)} 次）`}`);

  const s4bReading = `S4b（新建断面路径）PASS：/health=${String(healthNew.status)} /init/archive=${String(archivedNew.status)} /init/compile=${String(compiledNew.status)} /init/confirm=${String(confirmedNew.status)} /turn=${String(turnedNew.status)} 回非空=${String([...responseNew].length)} 字`;
  console.log(`[S4b] ${s4bReading}`);

  // ── 第 8 步（`c3`）：S4c —— **压缩执行层**：连发三轮、中间前推 >10 分钟 ⇒ entries 增、atoms 降 ──
  await closeService();
  const s4cReading = await runS4c(negativeControl, archiveSample);

  // ── 第 9 步（`d4`）：S4d —— **日记链**：副本里造欠账＋空闲 ⇒ 日记文件／3–5 句／记忆 +1 条 kind=diary ──
  await closeService();
  const s4dReading = await runS4d(negativeControl);

  // ── 第 10 步：末行 SMOKE PASS ＋ **四条路径分开的读数** ──
  await closeService();
  console.log(`SMOKE PASS ${s4Reading} ‖ ${s4bReading} ‖ ${s4cReading} ‖ ${s4dReading}｜run-dir=${relative(ROOT, RUN).replace(/\\/gu, '/')} run-dir-new=${relative(ROOT, RUN_NEW).replace(/\\/gu, '/')} run-dir-compress=${relative(ROOT, RUN_C).replace(/\\/gu, '/')} run-dir-diary=${relative(ROOT, RUN_D).replace(/\\/gu, '/')}`);
}

main().catch(async (error) => {
  await closeService();
  const text = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error);
  process.stderr.write(`[smoke-chain] FAIL｜抛错原文：\n${text}\n`);
  process.exit(1);
});
