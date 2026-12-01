/**
 * adapters/model-local-endpoint.ts —— **本地端点的 Llm 接线**（适配层；`task-57`）
 *
 * ## 为什么另起一个适配器（而不是用 `model-remote.ts`）
 * `createRemoteModel` **硬要求凭据**（环境变量缺 ⇒ `reject('missing-credential')`）；
 * 而本机 `llama-server`（`E:\local-ai\runtime\llama-server.exe`，llama.cpp **b11560**）
 * 自述 **no API key**、**仅监听 `127.0.0.1`** ⇒ 用远端适配器**必然失败**。
 * ⇒ 本文件是**同一端口契约（`ports/llm.ts` 的 `Llm`）下的另一个实现**：
 *   **本地、无凭据、OpenAI 兼容**。**不改既有导出语义**（新增文件，不动 `model-remote.ts`）。
 *
 * ## 边界（团队构造 · 文档未载）
 * - 端点形状（`POST /v1/chat/completions`、`choices[0].message.content`）＝**OpenAI 兼容惯例**；
 *   本库文档未载本地端点形态 ⇒ **标团队构造**。
 * - **不发 `authorization` 头**（本地服务无鉴权）；若将来端点要鉴权，**另立单**，不在本文件里加开关。
 * - **不起定时器**：只在**发起前**检查 `request.deadline`（绝对截止时刻）；在途超时待裁（同 `model-remote`）。
 * - **HTTP 能力由宿主注入**（`adapters/http-post.ts` 的 `createHostHttpPost`），不在本文件里发明 `fetch`。
 * - **失败只有一种表示**：`Promise` reject（错误原文保留）。
 */
/** 本地端点的模型适配器（**无凭据**；OpenAI 兼容）。 */
export function createLocalEndpointModel(config) {
    let lastUsage = null;
    return {
        takeUsage: () => lastUsage,
        async complete(request) {
            lastUsage = null;
            // 发起前检查绝对截止时刻（裁决三：core 定策略、适配器执行；本适配器不碰在途定时器）
            const deadlineMs = request.deadline.epochSeconds * 1000;
            if (config.nowMilliseconds() >= deadlineMs) {
                throw new Error('deadline-exceeded(发起前即已过期)');
            }
            const payload = {
                model: config.model,
                messages: [
                    { role: 'system', content: request.system },
                    ...request.messages.map((message) => ({ role: message.role, content: message.content })),
                ],
                stream: false,
            };
            if (config.maxTokens !== undefined)
                payload['max_tokens'] = config.maxTokens;
            if (config.temperature !== undefined)
                payload['temperature'] = config.temperature;
            const response = await config.httpPost({
                url: config.url,
                headers: { 'content-type': 'application/json' }, // ★ 本地：不发 authorization
                body: JSON.stringify(payload),
            });
            if (response.status < 200 || response.status >= 300) {
                throw new Error(`http-${response.status}`);
            }
            const parsed = JSON.parse(response.body);
            lastUsage = extractUsage(parsed);
            return extractText(parsed);
        },
    };
}
/** 从响应里取文本；**取不到即失败**（不猜）。 */
function extractText(payload) {
    if (typeof payload !== 'object' || payload === null)
        throw new Error('malformed-response');
    const choices = payload.choices;
    if (!Array.isArray(choices) || choices.length === 0)
        throw new Error('malformed-response(无 choices)');
    const first = choices[0];
    const message = typeof first === 'object' && first !== null ? first.message : undefined;
    const content = typeof message === 'object' && message !== null ? message.content : undefined;
    if (typeof content !== 'string')
        throw new Error('malformed-response(无 content)');
    return content;
}
/** 从响应里取 token 用量；**没有就返回 `null`**（不估算）。 */
function extractUsage(payload) {
    if (typeof payload !== 'object' || payload === null)
        return null;
    const usage = payload.usage;
    if (typeof usage !== 'object' || usage === null)
        return null;
    const prompt = usage.prompt_tokens;
    const completion = usage.completion_tokens;
    if (typeof prompt !== 'number' || typeof completion !== 'number')
        return null;
    return { inputTokens: prompt, outputTokens: completion };
}
