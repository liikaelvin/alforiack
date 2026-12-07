/**
 * core/heartbeat.ts —— **心跳节律**（纯函数 · 不读钟 · 不读文件 · 不调模型）
 * 口径：`间隔 = min(身体节律(唤醒), 开口兜底(率))`；升档（间隔变短）立即、降档（间隔变长）须冷却；
 * 页面不可见不跳 —— 可见性由**调用方**控制，本件不判（不引 DOM／定时器）。
 * 数值纪律：档位间隔／兜底间隔／冷却**全取 `app/data/proactive-config.json` 的 `heartbeat` 节**，代码内无默认值；缺字段／非数／档位不严格递增 ⇒ 抛（不按 0 顶、不补默认值，RULES §0.4）。
 */
export interface HeartbeatBand { readonly name: string; readonly arousalUpTo: number; readonly intervalMs: number }
export interface HeartbeatConfig {
  readonly bands: readonly HeartbeatBand[];
  /** 率兜底：阈值未载 ⇒ 显式 `null`（该腿不出，不代填）；`intervalMs`＝率超阈值时压到的间隔。 */
  readonly rateFallback: { readonly threshold: number | null; readonly intervalMs: number };
  readonly downgradeCooldownMs: number;
}
/** 心跳态：`intervalMs` 是**毫秒**（回放间隔用），`changedAt` 是**epoch 秒**（与 `stepHeartbeat` 的 `now` 同源，落盘也照存）。 */
export interface HeartbeatState { readonly intervalMs: number; readonly changedAt: number }
export interface HeartbeatResult { readonly intervalMs: number; readonly targetMs: number; readonly changed: boolean; readonly state: HeartbeatState; readonly reason: string }
const fail = (message: string): never => { throw new Error(message); };
/** 取一个必须存在的正有限数（缺键／非数／≤0 ⇒ 抛，消息带字段路径）。 */
const positive = (value: unknown, path: string): number => (typeof value === 'number' && Number.isFinite(value) && value > 0)
  ? value : fail(`heartbeat 配置字段缺失或非正数：${path}=${JSON.stringify(value) ?? 'undefined'}（不补默认值，见 app/data/proactive-config.json）`);
/** 配置面校验：档位非空且 `arousalUpTo` 严格递增、间隔全正；兜底阈值须显式 `null` 或有限数；冷却须 ≥0。 */
export function assertHeartbeatConfig(config: HeartbeatConfig): void {
  if (!Array.isArray(config.bands) || config.bands.length === 0) fail('heartbeat.bands 缺失或为空（不补默认档位）');
  let previous = -Infinity;
  config.bands.forEach((band, index) => {
    const upTo = band.arousalUpTo;
    if (typeof upTo !== 'number' || !Number.isFinite(upTo) || !(upTo > previous)) fail(`heartbeat.bands[${String(index)}].arousalUpTo 非数或非严格递增：${JSON.stringify(upTo) ?? 'undefined'}`);
    previous = upTo;
    positive(band.intervalMs, `bands[${String(index)}].intervalMs`);
  });
  const fallback = config.rateFallback;
  if (typeof fallback !== 'object' || fallback === null) fail('heartbeat.rateFallback 缺失（阈值未载时须写 threshold:null）');
  positive(fallback.intervalMs, 'rateFallback.intervalMs');
  if (!(fallback.threshold === null || (typeof fallback.threshold === 'number' && Number.isFinite(fallback.threshold)))) fail(`heartbeat.rateFallback.threshold 必须显式写 null 或有限数：${JSON.stringify(fallback.threshold) ?? 'undefined'}`);
  const cooldown = config.downgradeCooldownMs;
  if (typeof cooldown !== 'number' || !Number.isFinite(cooldown) || cooldown < 0) fail(`heartbeat.downgradeCooldownMs 非数或为负：${JSON.stringify(cooldown) ?? 'undefined'}`);
}
/** 唤醒命中的档位：第一个 `arousal <= arousalUpTo` 的档；超出全档 ⇒ 末档（末档＝最急，不夹到 0）。 */
export function heartbeatBand(arousal: number, config: HeartbeatConfig): HeartbeatBand {
  assertHeartbeatConfig(config);
  return config.bands.find((band) => arousal <= band.arousalUpTo) ?? config.bands[config.bands.length - 1]!;
}
/** **目标间隔**＝`min(身体节律(唤醒), 开口兜底(率))`；兜底阈值未载（`null`）⇒ 该腿不出（取 `Infinity` 参与 min，不代填阈值）。 */
export function nextIntervalMs(arousal: number, rate: number, config: HeartbeatConfig): number {
  const bodyMs = heartbeatBand(arousal, config).intervalMs;
  const threshold = config.rateFallback.threshold;
  const rateMs = threshold === null || !(rate > threshold) ? Number.POSITIVE_INFINITY : config.rateFallback.intervalMs;
  return Math.min(bodyMs, rateMs);
}
/** **一拍**：升档（目标间隔更短）立即生效；降档（目标更长）须距上次变档满 `downgradeCooldownMs`，否则维持原间隔（防抖）。 */
export function stepHeartbeat(state: HeartbeatState | null, input: { readonly arousal: number; readonly rate: number; readonly now: number }, config: HeartbeatConfig): HeartbeatResult {
  const targetMs = nextIntervalMs(input.arousal, input.rate, config);
  const moved = (reason: string): HeartbeatResult => ({ intervalMs: targetMs, targetMs, changed: true, state: { intervalMs: targetMs, changedAt: input.now }, reason });
  const keep = (reason: string): HeartbeatResult => ({ intervalMs: state!.intervalMs, targetMs, changed: false, state: state!, reason });
  if (state === null) return moved('首拍无前一间隔 ⇒ 直接取目标间隔');
  if (targetMs === state.intervalMs) return keep(`间隔不变（${String(targetMs)}ms）`);
  if (targetMs < state.intervalMs) return moved(`升档立即：${String(state.intervalMs)}→${String(targetMs)}ms`);
  // 单位：`now`／`changedAt` 都是**秒**，冷却配置是**毫秒** ⇒ 比较前先换成毫秒。
  // （改前直接拿秒比毫秒：60 秒冷却被放大成 60000 秒 ≈ 16.7 小时，唤醒度降下来也一直按最快档打。）
  const waitedMs = (input.now - state.changedAt) * 1000;
  if (waitedMs >= config.downgradeCooldownMs) return moved(`降档：距上次变档 ${String(Math.round(waitedMs))}ms ≥ 冷却 ${String(config.downgradeCooldownMs)}ms，${String(state.intervalMs)}→${String(targetMs)}ms`);
  return keep(`降档被冷却挡下：距上次变档 ${String(Math.round(waitedMs))}ms < 冷却 ${String(config.downgradeCooldownMs)}ms ⇒ 维持 ${String(state.intervalMs)}ms`);
}
