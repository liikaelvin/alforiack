/**
 * core/model/sources.ts —— **两个模型来源的接线状态与「待前置」清单**(阶段 6)
 *
 * 出处:`team/spec-stage6.md` §3(两个来源与前置)、§4(可行性＝前置)、§7(未定项);
 * **口径变更(Lead,2026-10-12)**:所有者原话「这只是测试,本地模型是一个选择。
 * **保留本地模型和 API 接口两个方案**」⇒ **本阶段不取舍**:
 * `Llm` 端口抽象不变,**本地与 API 各做一个适配器**(适配器可换正是端口设计的用途)。
 * ⇒ 可行性①**降级**为「**本地这一路可用**」的事实,**不再是阶段 6 的门**
 *   (不取舍 ⇒ 不存在"非它不可")。
 *
 * ★ **本文件只陈述「能不能接、还缺什么」;不含任何阈值**,也不做真实调用。
 */

import type { SourceWiringStatus, WiringThresholds } from '../../types/model-wiring.js';

/** ① **本地 llama.cpp**(两条实施路径之一;**不做取舍**)。 */
export const LOCAL_SOURCE_STATUS: SourceWiringStatus = {
  source: 'local-llama-cpp',
  // 本环境下的**接线形态**＝「一次性外部运行 → 读留档」(见 adapters/model-local-recorded.ts);
  // 留档尚未产出(由谁跑、怎么跑**待裁**)⇒ 尚不可端到端执行。
  executable: false,
  facts: [
    '**本地这一路可用**(不再当阶段 6 的门):`51.8 t/s` · 墙钟 `5.710 s` · 显存峰值 `6148 MiB`(**出处:Lead 转述的验证读数**,非本文件测得)',
    '模型:`Qwen2.5-7B-Instruct-Q5_K_M`(已登记本机 SHA-256);运行时 `llama-cli`／`llama-server`',
  ],
  pending: [
    '**待裁**:团队规则 **R6 禁止 spawn 子进程**,而直接调 llama.cpp 需要起进程 ⇒ 本仓接线形态采用「**外部一次性运行 → 读留档**」,' +
      '「由谁跑、怎么跑」**待裁定**(见 adapters/model-local-recorded.ts)',
    '**待裁**:超时策略应由适配器执行,而 R4 要求新增代码零真实定时器 ⇒ 在途超时的执行形态待定' +
      '(当前实现只在**发起前**检查绝对截止时刻,不起定时器)',
  ],
};

/** ② **远端 API**(两条实施路径之二;**不做取舍**;本环境不执行)。 */
export const REMOTE_SOURCE_STATUS: SourceWiringStatus = {
  source: 'remote-api',
  executable: false,
  pending: [
    '**待前置**:本机直连外网不通(只选择性放行少数端点)⇒ 本环境不执行,留给产品机',
    '**待前置**:凭证走**环境变量**(`credentialEnvName` 由宿主给;凭证格式未载)⇒ 未接真实凭证',
  ],
};

/** **本地那套阈值**(Lead 裁定,2026-10-12)。 */
export const LOCAL_THRESHOLDS: WiringThresholds = {
  // ★ **本地那套判定式 ＝ 延迟 ≤ 10 秒(单一条件)**;成本**只属 API 那套**。
  criteria: 'latency-only',
  p95LatencyMsMax: 10_000,
  // 本地**不产生成本**(事实,不是"阈值未载")⇒ 本地判定式里没有成本项;此字段对本地无意义。
  tokensPerCallMax: null,
  kind: '本地那套:**判定式只含延迟**(上限 **10 秒**;Lead 裁定,来源含"Lead 解读"标注,所有者可更正);**本地不产生成本**是事实 ⇒ 无成本项',
};

/** **API 那套阈值**(判定式＝**延迟 ＋ 成本**):**不落**(Lead 裁定:待真接入时定)⇒ `null`。 */
export const REMOTE_THRESHOLDS: WiringThresholds | null = null;

/** **待前置项清单**(收官后应**只剩远端凭证**;其余不得留尾巴)。 */
export const WIRING_PENDING_ITEMS: readonly { readonly id: string; readonly reason: string }[] = [
  {
    id: '远端凭证',
    reason:
      '**待前置**:远端 API 的**凭证格式未载**(走环境变量,`credentialEnvName` 由宿主给)、且**本机直连外网不通** ⇒ 本环境不执行;' +
      '另:**API 那套阈值不落**(判定式＝延迟 ＋ 成本;Lead 裁定:待真接入时定)',
  },
];

/** **已知限制**(不是待前置项;**如实登记,不得当"通过"**)。 */
export const WIRING_LIMITATIONS: readonly { readonly id: string; readonly reason: string }[] = [
  {
    id: '已知非确定性:采样参数未固定',
    reason:
      '产品自有 HTTP 客户端当前请求体只发 `{model, messages}` —— **未发** `temperature`／`top_p`／`top_k`／`seed`／`max_tokens`/' +
      '`stream` ⇒ **采样参数取服务默认**,而 **`seed` 未发 ⇒ 服务默认随机** ⇒ **同输入不保证同输出**。' +
      '实测对照:产品客户端轮 `嗯，休息一下就好了。`(带"了")vs expert 的 curl 轮 `嗯，休息一下就好。`(不带"了")——' +
      '**这是已知非确定性,不是缺陷**(与「AI 段的偏差是软件的特征、另按一致率判」同源)。' +
      '`stream` 未发 ⇒ 服务默认**非流式**;适配器按非流式 JSON 解析,已实测成功。' +
      '⇒ 若要"同输入可重放",须由**宿主传入** `temperature`／`seed`(产品配置,**不写死默认值**)',
  },
  {
    id: '与 curl 轮读数不可直接比较',
    reason:
      '两轮采样参数不同(见上)且生成 token 数不同 ⇒ **延迟读数不可直接并列**(产品轮 285 ms vs curl 轮稳态 131 ms、' +
      '首答 238 ms;组 A 含加载 3825 ms)。判定只采用**同一来源内**的真实读数,不跨轮混用',
  },
];
