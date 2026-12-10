/**
 * adapters/dev-window.ts —— **开发者模式 · 观察窗**（R48：三条只读 `/dev` 路由 ＋ 测试时钟）
 *
 * ## 它是什么（契约 `team/spec-dev-window.md` §一～§三、§七）
 * 产品黑箱的**只读观察窗**：把产品**自己已经写盘**的轮档（`app/runtime/turns/<turn>.json`）、
 * 当前断面（`app/runtime/snapshot.json`）与库文件条目数**摆开**，**不触发任何计算、不重算、不插桩**。
 * 另有**测试时钟**：只在 `PRODUCT_DEV=1` 时挂在 `cli/serve.ts` 的钟上，位置是装配点（`ports/clock.ts` 的端口），
 * 产品 core 不感知"这是测试时间"——它只收到一个 `now`（契约 §七 ③）。
 *
 * ## 铁律（照契约 §一、§二逐条）
 * 1. **只读**：本文件的处理器只 `readFileSync／readdirSync／statSync`；**不 import `core/**` 任何东西**
 *    （只 import `node:fs`／`node:path`／两个**类型**），不发第二遍请求，不写盘、不改状态；
 * 2. **失效不影响产品**：任何异常都在本路由里抛给服务层（HTTP 500 ＋ `{code, reason}`），
 *    产品侧不 catch、不感知、无日志（`adapters/local-service.ts` 的错误路径本来就不打日志）；
 * 3. **默认关**：`PRODUCT_DEV` 未设／非 `1` ⇒ `cli/serve.ts` **一条 `/dev` 路由都不挂** ⇒ 一律 404
 *    （不是 403，不解释原因）；
 * 4. **失败可见**：坏文件 ⇒ 该条路由 500 带原因；缺失文件 ⇒ 该格如实写 `exists:false`（不发明值）。
 *
 * ## 测试时钟怎么"注入而不长出 dev 分支"
 * - `createTestClock(realNow)` 造一只**普通 `ClockSource`**（产品只认这个端口）＋一个 `timeSource()` **能力探针**；
 * - `cli/serve.ts` 在装配处把 `clock` 换成它（`now = realNow + offset`）——产品 core 里**没有**任何 `if (isDev)`；
 * - 留痕靠 `adapters/turn-time-stamp.ts` 的 `stampTimeSource(payload, clock)`（**产品中性件**，不在本文件里）：
 *   **只有**钟带 `timeSource()` 这一能力时才往轮档加 `timeSource`／`offsetSeconds`／`atReal` 三格；
 *   产品默认钟**没有**这个能力 ⇒ 轮档**一字不改**（"不设 PRODUCT_DEV 时逐字相同"就是靠这一格实现的）。
 *   ⇒ 产品侧（`adapters/ui-api-wired.ts`）只 import 那个中性件，**不 import 本文件**：删掉观察窗三个文件，
 *     产品照样编译、照样跑（契约 §二「面：代码」）。
 *
 * ## 不算什么
 * 不做"编辑内部状态"、不做"重放上一轮"、不做聚合仪表盘（契约 §五）。
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import type { ServiceRequest, ServiceResponse, ServiceRoute } from './local-service.js';
// 「这一轮的 now 从哪来」这个**能力**、它的留痕、以及"可设偏移的钟"这个**类型**都在
// `adapters/turn-time-stamp.ts`（产品侧中性件）：产品只依赖它、不认识本文件
// （契约 §二「面：代码」：产品不 import 观察窗 ⇒ 关掉开发者模式时本文件连编译都不需要）。
import type { TestClock, TimeSourceCapable, TimeSourceReading } from './turn-time-stamp.js';

/** 时钟口径读数（页面右上角与 `/dev/clock` 同形；与留痕件同一个形状）。 */
export type DevTimeReading = TimeSourceReading;

/** 带 `timeSource()` 能力的钟（本文件造的测试钟满足它；产品默认钟不满足 ⇒ 轮档不加格）。 */
export type TestClockPort = TimeSourceCapable;

export type { TestClock };

/**
 * 造一只测试钟：`now()` ＝ `realNow() + offset`（偏移 0 ⇒ 与真实墙钟逐字同值）。
 * **不缓存**：每次读都现取（与 `cli/serve.ts` 的既有真实钟同一纪律）。
 */
export function createTestClock(realNow: () => number): TestClock {
  let offsetSeconds = 0;
  const read = (): DevTimeReading => {
    const atReal = realNow();
    const at = atReal + offsetSeconds;
    return { source: offsetSeconds === 0 ? 'real' : 'test', offsetSeconds, atEpochSeconds: at, atRealEpochSeconds: atReal };
  };
  const clock: TestClockPort = {
    now: () => ({ __kind: 'timestamp', epochSeconds: realNow() + offsetSeconds }),
    timeSource: read,
  };
  return {
    clock,
    read,
    set: (seconds: number) => {
      if (!Number.isFinite(seconds) || !Number.isInteger(seconds)) {
        throw new Error(`offsetSeconds 必须是整数秒（收到 ${JSON.stringify(seconds)}）`);
      }
      offsetSeconds = seconds;
      return read();
    },
    reset: () => {
      offsetSeconds = 0;
      return read();
    },
  };
}

/** `/dev/turn/:n` 的路径前缀（`matches` 用它认路；服务层的路由表是逐字匹配，见 `local-service.ts` 的 `matches`）。 */
export const DEV_TURN_PREFIX = '/dev/turn/';

/** 观察窗要读的四样东西（全部由装配点给路径；本件不自定位、不读配置）。 */
export interface DevWindowConfig {
  /** 轮档目录（产品落点：`adapters/ui-api-wired.ts:PRODUCT_TURNS_DIR`）。 */
  readonly turnsDir: string;
  /** 当前断面文件（产品落点：`core/snapshot.ts:SNAPSHOT_FILE`）。 */
  readonly snapshotFile: string;
  /** 库文件清单（名字 ＋ 路径；只报条目数，不搬内容）。 */
  readonly libraryFiles: readonly { readonly name: string; readonly path: string }[];
  readonly clock: TestClock;
}

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const TURN_FILE = /^\d+\.json$/;

/** 轮档目录里的轮号（升序；缺目录 ⇒ 空表）。 */
function turnNumbers(dir: string): readonly number[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && TURN_FILE.test(entry.name))
    .map((entry) => Number(entry.name.slice(0, -5)))
    .sort((a, b) => a - b);
}

/** 一轮的"名单项"（`/dev/turns` 的一行）：轮号／时刻／时钟口径／字节数；坏文件**如实**带 `error`。 */
interface TurnListItem {
  readonly turn: number;
  readonly file: string;
  readonly bytes: number;
  readonly atEpochSeconds: number | null;
  readonly timeSource: string | null;
  readonly offsetSeconds: number | null;
  readonly error?: string;
}

function turnListOf(dir: string): { readonly turnsDir: string; readonly exists: boolean; readonly count: number; readonly turns: readonly TurnListItem[] } {
  const exists = existsSync(dir);
  const numbers = turnNumbers(dir);
  const turns: TurnListItem[] = numbers.map((turn) => {
    const file = join(dir, `${String(turn)}.json`);
    const bytes = statSync(file).size;
    try {
      const parsed: unknown = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
      const input = isObj(parsed) && isObj(parsed['input']) ? parsed['input'] : null;
      const at = input !== null && typeof input['atEpochSeconds'] === 'number' ? input['atEpochSeconds'] : null;
      const timeSource = isObj(parsed) && typeof parsed['timeSource'] === 'string' ? parsed['timeSource'] : null;
      const offsetSeconds = isObj(parsed) && typeof parsed['offsetSeconds'] === 'number' ? parsed['offsetSeconds'] : null;
      return { turn, file, bytes, atEpochSeconds: at, timeSource, offsetSeconds };
    } catch (error) {
      // 坏文件不 hiding：名单里带上原因（窗口显示错误，产品侧无感）
      return { turn, file, bytes, atEpochSeconds: null, timeSource: null, offsetSeconds: null, error: error instanceof Error ? error.message : String(error) };
    }
  });
  return { turnsDir: dir, exists, count: turns.length, turns };
}

/** 库文件的条目数（只数、不搬内容）：`entries`／`slots` 优先，否则把顶层数组逐键加起来，逐键读数一并交回。 */
function libraryCountOf(path: string): { readonly name?: string; readonly path: string; readonly exists: boolean; readonly bytes: number | null; readonly entries: number | null; readonly byKey: Readonly<Record<string, number>> | null; readonly error?: string } {
  if (!existsSync(path)) return { path, exists: false, bytes: null, entries: null, byKey: null };
  const bytes = statSync(path).size;
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/u, ''));
    const byKey: Record<string, number> = {};
    let entries = 0;
    if (Array.isArray(parsed)) {
      byKey[''] = parsed.length;
      entries = parsed.length;
    } else if (isObj(parsed)) {
      for (const [key, value] of Object.entries(parsed)) {
        if (Array.isArray(value)) byKey[key] = value.length;
      }
      const direct = parsed['entries'] ?? parsed['slots'];
      if (Array.isArray(direct)) entries = direct.length;
      else if (isObj(direct)) entries = Object.keys(direct).length;
      else entries = Object.values(byKey).reduce((sum, count) => sum + count, 0);
    }
    return { path, exists: true, bytes, entries, byKey };
  } catch (error) {
    return { path, exists: true, bytes, entries: null, byKey: null, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * 当前断面摘要（契约 §三：emotion／affection／classId／archive 名字 ＋ 库条目数）。缺文件 ⇒ `exists:false`；坏文件 ⇒ 抛。
 *
 * 〔R51·⑧〕多交一格 `initParams`（断面**顶层**那一块，R50 落盘）：**原样搬**，不解析、不改写、不补默认值——
 * 窗口要显示「P1–P5 轴位／十维静息／感情基线」的**原值**，不是它自己算出来的数。断面里没有这一块（旧断面）
 * ⇒ `null`（窗口写「轮档未记录该项」，不代拟）。本件仍然**只读**：`readFileSync`／`statSync`，一个写口都没有。
 */
function stateOf(config: DevWindowConfig): Record<string, unknown> {
  const snapshotPath = config.snapshotFile;
  const libraries = config.libraryFiles.map((item) => ({ name: item.name, ...libraryCountOf(item.path) }));
  if (!existsSync(snapshotPath)) {
    return { snapshotFile: snapshotPath, exists: false, reason: '断面文件不在（本件不造文件）', libraries };
  }
  const raw: unknown = JSON.parse(readFileSync(snapshotPath, 'utf8').replace(/^\uFEFF/u, ''));
  if (!isObj(raw)) throw new Error(`断面文件不是对象：${snapshotPath}`);
  const character = isObj(raw['character']) ? raw['character'] : {};
  const archive = isObj(character['archive']) ? character['archive'] : {};
  return {
    snapshotFile: snapshotPath,
    exists: true,
    bytes: statSync(snapshotPath).size,
    classId: raw['classId'] ?? null,
    atEpochSeconds: typeof raw['at'] === 'number' ? raw['at'] : null,
    turn: raw['turn'] ?? null,
    archiveName: archive['name'] ?? null,
    emotion: character['emotion'] ?? null,
    affection: character['affection'] ?? null,
    derived: character['derived'] ?? null,
    expression: character['expression'] ?? null,
    gates: raw['gates'] ?? null,
    gaps: Array.isArray(raw['gaps']) ? raw['gaps'] : null,
    // 〔R51·⑧〕初始化参数**原文**（断面顶层；R50 落盘的那一块）。缺这一块 ⇒ `null`（不是 `{}`：不假装"有一块空的"）。
    initParams: isObj(raw['initParams']) ? raw['initParams'] : null,
    libraries,
  };
}

/** `/dev/turn/:n` 的轮号（路径认不出 ⇒ 抛；不猜文件名）。 */
function turnOfPath(path: string): number {
  const suffix = path.slice(DEV_TURN_PREFIX.length);
  if (!/^\d+$/u.test(suffix)) throw new Error(`轮号不合法：${path}（只认 ${DEV_TURN_PREFIX}<整数>`);
  return Number(suffix);
}

/**
 * 造 `/dev` 的五条路由（三条只读 ＋ 时钟两读一写口径）。
 * **调用点唯一**：`cli/serve.ts` 在 `PRODUCT_DEV=1` 时才把本表接在 `buildAllRoutes` 之后。
 */
export function buildDevRoutes(config: DevWindowConfig): readonly ServiceRoute[] {
  const readTurnText = (path: string): string => {
    const turn = turnOfPath(path);
    const file = join(config.turnsDir, `${String(turn)}.json`);
    if (!existsSync(file)) throw new Error(`没有这一轮的轮档：${file}（本件不造）`);
    // **逐字**：产品已写盘的那一份，不解析、不重排、不加字段
    return readFileSync(file, 'utf8');
  };
  return [
    {
      method: 'GET',
      path: '/dev/turns',
      handler: () => turnListOf(config.turnsDir),
    },
    {
      // 服务层路由表是逐字匹配（`local-service.ts`）⇒ `/dev/turn/<n>` 靠 `matches` 认路；`path` 只作登记名。
      method: 'GET',
      path: `${DEV_TURN_PREFIX}:n`,
      raw: true,
      contentType: 'application/json; charset=utf-8',
      matches: (path: string) => path.startsWith(DEV_TURN_PREFIX),
      handler: (request: ServiceRequest): ServiceResponse => ({ httpStatus: 200, body: readTurnText(request.path) }),
      responseOf: (result: unknown) => result as ServiceResponse,
    },
    {
      method: 'GET',
      path: '/dev/state',
      handler: () => stateOf(config),
    },
    {
      method: 'GET',
      path: '/dev/clock',
      handler: () => config.clock.read(),
    },
    {
      method: 'POST',
      path: '/dev/clock',
      handler: (request: ServiceRequest) => {
        const body = isObj(request.body) ? request.body : {};
        if (body['reset'] === true) return config.clock.reset();
        const offset = body['offsetSeconds'];
        if (typeof offset !== 'number') throw new Error('POST /dev/clock 只收 {offsetSeconds:整数秒} 或 {reset:true}');
        return config.clock.set(offset);
      },
    },
  ];
}
