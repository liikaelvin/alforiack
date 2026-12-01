/**
 * adapters/model-remote.ts —— **远端 API 接线**(适配层;阶段 6,本环境不执行)
 *
 * 出处:`team/spec-stage6.md` §3 ②(前置:网络可达、凭证走**环境变量**、
 * 超时策略由 core 定并以**绝对截止时刻**下传)。
 *
 * ★ **本环境不执行**:本机直连外网不通;凭证格式未载 ⇒ 本文件是**接线代码**,不是可用通路。
 * ★ **失败只有一种表示**:端口侧 `reject`(文本里的"错误"字样**不构成失败**)。
 * ★ **不起定时器**:只在**发起前**检查绝对截止时刻;在途超时的执行形态**待裁**(R4 零真实定时器)。
 * ★ 网络调用由宿主注入 `httpPost`(不在核心/适配层内发明 `fetch` 全局)。
 */
import type { Llm } from '../ports/llm.js';
/** 宿主注入的 HTTP 能力(远端接线的唯一外部依赖)。 */
export interface HttpPost {
    (input: {
        readonly url: string;
        readonly headers: Readonly<Record<string, string>>;
        readonly body: string;
    }): Promise<{
        readonly status: number;
        readonly body: string;
    }>;
}
export interface RemoteModelConfig {
    /** 端点 URL(宿主给)。 */
    readonly url: string;
    /** 模型名(宿主给)。 */
    readonly model: string;
    /** **凭证所在的环境变量名**(凭证本身从环境变量读;不在代码/文件里出现)。 */
    readonly credentialEnvName: string;
    /** 注入的 HTTP 能力。 */
    readonly httpPost: HttpPost;
    /** 毫秒墙钟(测量用;由宿主给)。 */
    readonly nowMilliseconds: () => number;
    /**
     * **注入的等待原语**(R4 口径:凡时间来源/等待/超时**必须走注入**)。
     * 省略 ⇒ **不做在途超时**(只在发起前检查绝对截止时刻)。
     */
    readonly delay?: (milliseconds: number) => Promise<void>;
}
/** 远端模型适配器(接线代码;**未在本环境验证**)。 */
export declare function createRemoteModel(config: RemoteModelConfig): Llm & {
    takeUsage?(): {
        readonly inputTokens: number;
        readonly outputTokens: number;
    } | null;
};
