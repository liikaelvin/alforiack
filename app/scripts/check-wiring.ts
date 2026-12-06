#!/usr/bin/env node
/**
 * app/scripts/check-wiring.ts —— **X2 判据**：`createWiredMain` 的 `triggers` 键集断言（含负控制）
 *
 * ## 它判什么（`M2` 的病根）
 * 总表 M2：`createSignalBridge` 的 `triggers` 少传 `jobRunners`／`selfAct`／`diary.writeDiary`／
 * `hibernate.driftStep|shockJudge` 四类键，**不报错但不生效**（作业全 `unrun`、T5 不挂、日记只登记不写、
 * 补演/冲击恒 `undetermined`）。病根是「没传」与「明确关掉」在接口上长得一样（每个键都标 `?`）。
 *
 * 本件不重写键表：**必填键集只从 `app/dist/core/main.js` 的 `TRIGGER_WIRING_KEYS` 读**
 * （该常量与接口 `TriggerWiringOptions` 由 `main.ts` 里的类型断言钉死，接口增删键而清单没跟上 ⇒ `tsc` 红；
 * 该负控制是编译期的，本脚本无法代跑，读数见 `app/reports/x2-wiring.md` §3）。
 *
 * ## 三条断言
 * - **W1 正控（齐全即绿）**：每个必填键都交代（关掉的给 `false`，不是不传）⇒ `missingTriggerWiringKeys` 为空、
 *   `assertTriggerWiringKeys` 不抛、`createWiredMain({strictTriggers:true})` 建得起来，且 `wiring().triggerKeys`
 *   逐字等于清单。
 * - **W2 多传可**：额外给一个不在清单里的键 ⇒ **不判红**（`unlistedTriggerWiringKeys` 把它报出来，防拼错）。
 * - **W3 少传即红（负控制）**：逐个键删掉 ⇒ ①`missingTriggerWiringKeys` 恰为该键 ②`assertTriggerWiringKeys` **真抛**
 *   ③`createWiredMain({strictTriggers:true})` **真抛**。任何一条不红 ⇒ 本件判据自身失效，同样报红并明说。
 *
 * ## 产品读数（`--product`，不判绿红的产品侧事实）
 * 起**真实装配** `adapters/ui-api-wired.ts:createSignalBridge`（缓存根指到 `_tmp/x2w/run/`，不写 `app/runtime`），
 * 读 `wiring().triggerKeys`／`missingTriggerKeys`／`unlistedTriggerKeys`，再真跑一条 `tick` 事件，
 * 把「这一套产品装配实际交代了哪几个键、`tick` 链能不能跑通」如实打出来。**不假装补齐**：
 * 缺一个键就 exit 1，并点名缺哪几个。
 * - **P5**（`X2` 第二半）：`/tick` 路由**响应**里必须带回 `triggerKeys`／`missingTriggerKeys`
 *   ——「缺键在真实入口上看得见」不能只在离线判据里成立。该条的负控制见 `_tmp/x2w/neg-routes.mjs`
 *   （把 `app/dist` 复制一份、真删一个键：N1 读数必须报缺，N2 strict 建库必须抛）。
 *
 * 用法（cwd 任意；先构建 `app/dist`，本件只 import 构建产物）：
 *   node app/scripts/check-wiring.ts                    # 正控（W1／W2）⇒ exit 0
 *   node app/scripts/check-wiring.ts --negative         # 负控制（W3，7 个键逐个删）⇒ exit 1（真红）
 *   node app/scripts/check-wiring.ts --product          # 产品装配读数 ⇒ 全键则 0，缺键则 1
 *   node app/scripts/check-wiring.ts --product --json=_tmp/x2w/product.json
 *
 * 数的来源（不自定）：本件没有阈值——断言全是集合相等／抛不抛，`tick` 用的是一个**测试钟**（`--now` 可换），
 * 不是产品口径里的任何门槛。
 */
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = join(ROOT, 'app');
const dist = (file: string): string => pathToFileURL(join(APP, 'dist', file)).href;
const hasFlag = (name: string): boolean => process.argv.includes(`--${name}`);
const argOf = (name: string, fallback: string): string => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit === undefined ? fallback : hit.slice(name.length + 3);
};

/** 测试钟（判据脚本自己的，不是产品口径）：`--now` 可换，缺省取一个固定时刻让读数可复现。 */
const TEST_NOW = Number(argOf('now', '1700000000'));
/** `ports/clock.ts:ClockSource` 要的是 `Timestamp`（带 `__kind` 判别字段），不是裸 number。 */
const testClock = (): { readonly now: () => { readonly __kind: 'timestamp'; readonly epochSeconds: number } } => ({
  now: () => ({ __kind: 'timestamp', epochSeconds: TEST_NOW }),
});

interface WiredMainApi {
  readonly createWiredMain: (deps: Record<string, unknown>) => { readonly wiring: () => Record<string, unknown> };
  readonly missingTriggerWiringKeys: (provided: Record<string, unknown> | undefined) => readonly string[];
  readonly unlistedTriggerWiringKeys: (provided: Record<string, unknown> | undefined) => readonly string[];
  readonly assertTriggerWiringKeys: (provided: Record<string, unknown> | undefined, where?: string) => void;
  readonly TRIGGER_WIRING_KEYS: readonly string[];
  /** 〔TASK-REMEASURE-P0〕`createMain` 的装配自检要求 `jobRunners` 齐键；夹具按这张表补空执行体。 */
  readonly JOB_RUNNER_KEYS: readonly string[];
}

/** 夹具用空执行体（只让装配自检看见键；不跑作业）。 */
let RUNNER_STUBS: Record<string, () => void> = {};

interface Readings {
  mode: string;
  checked: number;
  failed: number;
  failures: string[];
  [key: string]: unknown;
}

const readings: Readings = { mode: 'positive', checked: 0, failed: 0, failures: [] };

function ok(id: string, condition: boolean, detail: string): void {
  readings.checked += 1;
  if (!condition) {
    readings.failed += 1;
    readings.failures.push(`${id} ${detail}`);
    console.log(`FAIL ${id}  ${detail}`);
    return;
  }
  console.log(`ok   ${id}  ${detail}`);
}

function threw(fn: () => unknown): { readonly threw: boolean; readonly message: string } {
  try {
    fn();
    return { threw: false, message: '' };
  } catch (error) {
    return { threw: true, message: error instanceof Error ? error.message : String(error) };
  }
}

const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

/** 齐全的 `triggers`：每个必填键都交代；要关掉的给 `false`（接口里 `false` 就是「明确关掉」）。 */
function completeTriggers(): Record<string, unknown> {
  return {
    lifecycle: false,
    hibernate: false,
    dialogue: false,
    selfAct: false,
    diary: false,
    extra: [],
    jobRunners: { ...RUNNER_STUBS },
  };
}

/** 建一套 main 用的最小依赖（内存端口，不落真实 `app/runtime`）。 */
function depsFor(clone: (value: unknown) => unknown): Record<string, unknown> {
  const store = new Map<string, unknown>();
  return {
    clock: testClock(),
    cache: {
      read: (owner: string) => (store.has(owner) ? clone(store.get(owner)) : null),
      write: (owner: string, data: unknown) => { store.set(owner, clone(data)); },
    },
    cursorFile: join(ROOT, '_tmp', 'x2w', 'run', 'cursor-memory.json'),
    /* 〔TASK-REMEASURE-P0〕补夹具：`createMain` 要求显式注入 `cacheRoot`（main 不自己找依赖）。
       只补夹具，不动任何断言。 */
    cacheRoot: join(ROOT, '_tmp', 'x2w', 'cache'),
  };
}

async function runPositive(api: WiredMainApi): Promise<void> {
  const keys = api.TRIGGER_WIRING_KEYS;
  const complete = completeTriggers();

  ok('W1.1', keys.length > 0, `必填键清单非空：长度=${String(keys.length)} 键=${keys.join('/')}`);
  ok('W1.2', new Set(keys).size === keys.length, `清单无重复：去重后=${String(new Set(keys).size)}`);
  ok('W1.3', same(Object.keys(complete).sort(), [...keys].sort()),
    `正控对象覆盖清单全部键：对象键=${Object.keys(complete).sort().join('/')}`);

  const missing = [...api.missingTriggerWiringKeys(complete)];
  ok('W1.4', missing.length === 0, `齐全对象 ⇒ 缺键为空：missing=${JSON.stringify(missing)}`);

  const assertRun = threw(() => api.assertTriggerWiringKeys(complete, 'check-wiring/positive'));
  ok('W1.5', !assertRun.threw, `齐全对象 ⇒ 断言不抛（threw=${String(assertRun.threw)}）`);

  const strict = threw(() => api.createWiredMain({ ...depsFor(structuredClone), triggers: { ...complete }, strictTriggers: true }));
  ok('W1.6', !strict.threw, `strictTriggers 下建库成功（threw=${String(strict.threw)}${strict.threw ? `：${strict.message}` : ''}`);

  const built = strict.threw ? null : (threw(() => api.createWiredMain({ ...depsFor(structuredClone), triggers: { ...complete } })));
  ok('W1.7', built !== null && !built.threw, `非 strict 建库成功（threw=${String(built === null ? 'n/a' : built.threw)}）`);

  if (!strict.threw) {
    const main = api.createWiredMain({ ...depsFor(structuredClone), triggers: { ...complete }, strictTriggers: true });
    const wiring = main.wiring() as { triggerKeys?: readonly string[]; missingTriggerKeys?: readonly string[]; unlistedTriggerKeys?: readonly string[] };
    ok('W1.8', same([...(wiring.triggerKeys ?? [])], [...keys]),
      `wiring().triggerKeys 逐字等于清单：${JSON.stringify(wiring.triggerKeys)}`);
    ok('W1.9', (wiring.missingTriggerKeys ?? ['?']).length === 0,
      `wiring().missingTriggerKeys 为空：${JSON.stringify(wiring.missingTriggerKeys)}`);
    ok('W1.10', (wiring.unlistedTriggerKeys ?? ['?']).length === 0,
      `wiring().unlistedTriggerKeys 为空：${JSON.stringify(wiring.unlistedTriggerKeys)}`);
    readings.wiringPositive = wiring;
  }

  // W2 多传可：额外给一个不在接口里的键 ⇒ 不判红，只报出来。
  const extra = { ...complete, x2ExtraNotInInterface: 1 };
  const extraMissing = [...api.missingTriggerWiringKeys(extra)];
  const extraAssert = threw(() => api.assertTriggerWiringKeys(extra, 'check-wiring/extra'));
  const extraStrict = threw(() => api.createWiredMain({ ...depsFor(structuredClone), triggers: extra, strictTriggers: true }));
  ok('W2.1', extraMissing.length === 0, `多传一个未列键 ⇒ 缺键仍为空：missing=${JSON.stringify(extraMissing)}`);
  ok('W2.2', !extraAssert.threw, `多传一个未列键 ⇒ 断言不抛（threw=${String(extraAssert.threw)}）`);
  ok('W2.3', !extraStrict.threw, `多传一个未列键 ⇒ strict 建库不抛（threw=${String(extraStrict.threw)}）`);
  const unlisted = [...api.unlistedTriggerWiringKeys(extra)];
  ok('W2.4', same(unlisted, ['x2ExtraNotInInterface']), `未列键被报出来但不判红：unlisted=${JSON.stringify(unlisted)}`);

  // W1.11 方向读数：空对象 ⇒ 缺键＝清单本身（顺序一致），即「什么都没交代」不会漏判。
  const emptyMissing = [...api.missingTriggerWiringKeys({})];
  ok('W1.11', same(emptyMissing, [...keys]), `空对象 ⇒ 缺键＝清单全体（顺序一致）：${JSON.stringify(emptyMissing)}`);
  // W1.12 值 undefined 与键不存在同判：`undefined` 不算交代。
  const undefTriggers: Record<string, unknown> = { ...complete, jobRunners: undefined };
  const undefMissing = [...api.missingTriggerWiringKeys(undefTriggers)];
  ok('W1.12', same(undefMissing, ['jobRunners']), `值 undefined 视同没交代：missing=${JSON.stringify(undefMissing)}`);

  readings.mode = 'positive';
  readings.keys = [...keys];
  readings.verdict = readings.failed === 0 ? 'PASS' : 'FAIL';
  console.log(`[wiring] mode=positive verdict=${readings.verdict} failed=${String(readings.failed)}/${String(readings.checked)}`);
}

async function runNegative(api: WiredMainApi): Promise<void> {
  const keys = api.TRIGGER_WIRING_KEYS;
  const complete = completeTriggers();
  const notRed: string[] = [];

  for (const key of keys) {
    const broken: Record<string, unknown> = { ...complete };
    delete broken[key];
    const missing = [...api.missingTriggerWiringKeys(broken)];
    const assertRun = threw(() => api.assertTriggerWiringKeys(broken, `check-wiring/neg:${key}`));
    const strict = threw(() => api.createWiredMain({ ...depsFor(structuredClone), triggers: broken, strictTriggers: true }));
    const detailed = same(missing, [key]) && assertRun.threw && strict.threw;
    readings.checked += 1;
    if (!detailed) {
      readings.failed += 1;
      notRed.push(key);
      readings.failures.push(`N-${key} 删掉该键后没红：missing=${JSON.stringify(missing)} assertThrew=${String(assertRun.threw)} strictThrew=${String(strict.threw)}`);
      console.log(`FAIL N-${key}  删掉该键后没红：missing=${JSON.stringify(missing)} assertThrew=${String(assertRun.threw)} strictThrew=${String(strict.threw)}`);
    } else {
      console.log(`ok   N-${key}  删掉该键 ⇒ 缺键=${JSON.stringify(missing)}／断言抛=${String(assertRun.threw)}／strict 建库抛=${String(strict.threw)}｜原文=${assertRun.message.split('（')[0]}`);
    }
  }

  // N-undefined：显式给 undefined 也必须红（否则「写了但没给」会漏）。
  const undef: Record<string, unknown> = { ...complete, jobRunners: undefined };
  const undefMissing = [...api.missingTriggerWiringKeys(undef)];
  const undefAssert = threw(() => api.assertTriggerWiringKeys(undef, 'check-wiring/neg:undefined'));
  readings.checked += 1;
  if (same(undefMissing, ['jobRunners']) && undefAssert.threw) {
    console.log(`ok   N-undefined  值 undefined ⇒ 缺键=${JSON.stringify(undefMissing)}／断言抛=${String(undefAssert.threw)}`);
  } else {
    readings.failed += 1;
    notRed.push('undefined');
    console.log(`FAIL N-undefined  值 undefined 没被判成没交代：missing=${JSON.stringify(undefMissing)} assertThrew=${String(undefAssert.threw)}`);
  }

  readings.mode = 'negative';
  readings.keys = [...keys];
  readings.notRed = notRed;
  readings.verdict = readings.failed === 0 ? 'RED-AS-DESIGNED' : 'ASSERTION-SELF-FAIL';
  console.log(`[wiring] mode=negative verdict=${readings.verdict} keys_red=${String(keys.length - notRed.length)}/${String(keys.length)} failed=${String(readings.failed)}`);
}

interface ProductApi {
  readonly buildSignalRoutes: (config: Record<string, unknown>) => readonly {
    readonly method: string;
    readonly path: string;
    readonly handler: (request: Record<string, unknown>) => unknown;
  }[];
  readonly createSignalBridge: (config: Record<string, unknown>) => {
    readonly main: { readonly wiring: () => Record<string, unknown> };
    readonly run: (request: Record<string, unknown>) => Promise<Record<string, unknown>>;
  };
}

async function runProduct(api: WiredMainApi, product: ProductApi): Promise<void> {
  // 产品件里的 `CURSOR_FILE`（`app/runtime/signals/cursor.json`）与数据件（`app/data/*.json`）都是**相对路径**；
  // 本判据不起真服务，但仍要把 cwd 挪进 `_tmp` 副本，否则相对路径会落进**真实运行态**。
  // 做法与 `app/scripts/check-routes.mjs` 同：把 `app/data` 与 `app/runtime` 复制进副本根，再 chdir（真件一个字节不写）。
  const workDir = join(ROOT, '_tmp', 'x2w', 'run');
  rmSync(workDir, { recursive: true, force: true });
  mkdirSync(join(workDir, 'app'), { recursive: true });
  for (const sub of ['data', 'runtime']) {
    const from = join(APP, sub);
    if (!existsSync(from)) throw new Error(`副本源缺件：${from}（判据前置不足，不是产品红）`);
    cpSync(from, join(workDir, 'app', sub), { recursive: true });
  }
  process.chdir(workDir);
  readings.productWorkDir = workDir;
  const cacheRoot = join(workDir, 'cache');
  const cursorFile = join(workDir, 'cursor.json');
  mkdirSync(cacheRoot, { recursive: true });
  const logged: string[] = [];
  const bridge = product.createSignalBridge({
    clock: testClock(),
    log: (line: string) => { logged.push(line); },
    // 桩出话体：本判据只判键集，不调模型（桩自己写明是桩，不假装有回应）。
    dialogue: { compose: () => ({ text: '（check-wiring 的桩出话体：本判据不调模型）' }) },
    cacheRoot,
    cursorFile,
  });
  const wiring = bridge.main.wiring() as {
    triggerKeys?: readonly string[];
    missingTriggerKeys?: readonly string[];
    unlistedTriggerKeys?: readonly string[];
    modules?: readonly { id: string }[];
  };
  const run = await bridge.run({ event: 'tick' });
  readings.product = {
    triggerKeys: wiring.triggerKeys ?? null,
    missingTriggerKeys: wiring.missingTriggerKeys ?? null,
    unlistedTriggerKeys: wiring.unlistedTriggerKeys ?? null,
    modules: (wiring.modules ?? []).map((m) => m.id),
    tick: {
      error: run['error'] ?? null,
      signal: run['signal'] ?? null,
      steps: run['steps'] ?? null,
    },
    log: logged,
    cacheRoot,
    cursorFile,
  };
  readings.mode = 'product';

  const missing = (wiring.missingTriggerKeys ?? []) as readonly string[];
  const keys = api.TRIGGER_WIRING_KEYS;
  readings.checked += 1;
  ok('P1', same([...(wiring.triggerKeys ?? [])], [...keys]),
    `产品装配的必填键清单与接口一致：${JSON.stringify(wiring.triggerKeys)}`);
  readings.checked += 1;
  if (missing.length === 0) {
    console.log('ok   P2  产品装配 triggers 键齐全：missing=[]');
  } else {
    readings.failed += 1;
    readings.failures.push(`P2 产品装配 triggers 少传：${missing.join('／')}`);
    console.log(`FAIL P2  产品装配 triggers 少传：${missing.join('／')}`);
  }
  readings.checked += 1;
  const tickError = run['error'];
  if (tickError === null || tickError === undefined) {
    console.log('ok   P3  产品装配下 tick 链跑通：error=null');
  } else {
    readings.failed += 1;
    readings.failures.push(`P3 tick 链报错：${String(tickError)}`);
    console.log(`FAIL P3  tick 链报错：${String(tickError)}`);
  }
  // P4 `/tick` 路由本体（`buildSignalRoutes` 的 handler，不经 HTTP；缓存根指到 `_tmp/x2w/run/cache`）：
  // 这一条量的是「生命周期三条路由的触发链能不能跑通」，不判键集。
  const routes = product.buildSignalRoutes({
    clock: testClock(),
    log: () => {},
    dialogue: { compose: () => ({ text: '（check-wiring 的桩出话体：本判据不调模型）' }) },
    cacheRoot: join(workDir, 'cache-routes'),
  });
  const tickRoute = routes.find((route) => route.path === '/tick');
  let tickRouteReading: Record<string, unknown> | null = null;
  if (tickRoute === undefined) {
    readings.checked += 1;
    readings.failed += 1;
    readings.failures.push('P4 路由表里没有 /tick');
    console.log('FAIL P4  buildSignalRoutes 里没有 /tick');
  } else {
    const result = (await tickRoute.handler({ path: '/tick', method: 'GET', query: {}, body: null })) as Record<string, unknown>;
    const routeWiring = (result['wiring'] ?? {}) as {
      triggerKeys?: readonly string[];
      missingTriggerKeys?: readonly string[];
      unlistedTriggerKeys?: readonly string[];
    };
    tickRouteReading = {
      path: tickRoute.path,
      error: result['error'] ?? null,
      steps: result['steps'] ?? null,
      hasWiring: result['wiring'] !== undefined,
      triggerKeys: routeWiring.triggerKeys ?? null,
      missingTriggerKeys: routeWiring.missingTriggerKeys ?? null,
    };
    readings.product.tickRoute = tickRouteReading;
    readings.checked += 1;
    if (result['error'] === null || result['error'] === undefined) {
      console.log(`ok   P4  GET /tick handler 跑通：error=null steps=${String((result['steps'] as unknown[] | undefined)?.length)}`);
    } else {
      readings.failed += 1;
      readings.failures.push(`P4 /tick handler 报错：${String(result['error'])}`);
      console.log(`FAIL P4  /tick handler 报错：${String(result['error'])}`);
    }
    // P5：`X2` 第二半——**缺键在真实入口上看得见**：`/tick` 响应必须带回 `triggerKeys`／`missingTriggerKeys`。
    // 只测「缺键可读」不够（那可能恒为 `[]`）：本条的负控制在 `_tmp/x2w/neg-routes.mjs`（副本删一个键 ⇒ 读数必须报缺）。
    readings.checked += 1;
    if (same([...(routeWiring.triggerKeys ?? [])], [...keys]) && (routeWiring.missingTriggerKeys ?? ['?']).length === 0) {
      console.log(`ok   P5  GET /tick 响应回交键集读数：triggerKeys=${String((routeWiring.triggerKeys ?? []).length)} 键／missingTriggerKeys=[]`);
    } else {
      readings.failed += 1;
      readings.failures.push(`P5 /tick 响应没回交键集读数：triggerKeys=${JSON.stringify(routeWiring.triggerKeys)} missing=${JSON.stringify(routeWiring.missingTriggerKeys)}`);
      console.log(`FAIL P5  /tick 响应没回交键集读数：triggerKeys=${JSON.stringify(routeWiring.triggerKeys)} missing=${JSON.stringify(routeWiring.missingTriggerKeys)}`);
    }
  }

  readings.verdict = readings.failed === 0 ? 'PASS' : 'FAIL';
  console.log(`[wiring] mode=product verdict=${readings.verdict} missing=${JSON.stringify(missing)} modules=${JSON.stringify(readings.product.modules)} failed=${String(readings.failed)}/${String(readings.checked)}`);
}

async function main(): Promise<number> {
  const api = (await import(dist('core/main.js'))) as unknown as WiredMainApi;
  RUNNER_STUBS = Object.fromEntries(api.JOB_RUNNER_KEYS.map((key) => [key, () => undefined]));
  if (hasFlag('negative')) {
    await runNegative(api);
  } else if (hasFlag('product')) {
    const product = (await import(dist('adapters/ui-api-wired.js'))) as unknown as ProductApi;
    await runProduct(api, product);
  } else {
    await runPositive(api);
  }
  const jsonPath = process.argv.find((a) => a.startsWith('--json='));
  if (jsonPath !== undefined) {
    const file = jsonPath.slice('--json='.length);
    mkdirSync(dirname(join(ROOT, file)), { recursive: true });
    writeFileSync(join(ROOT, file), `${JSON.stringify(readings, null, 2)}\n`, 'utf8');
    console.log(`[wiring] 读数已写 ${join(ROOT, file)}`);
  }
  // 负控制：**红即达标**（`RED-AS-DESIGNED`）；本件自身失效时也 exit 1，差别只在 verdict 行。
  if (readings.mode === 'negative') return 1;
  return readings.failed === 0 ? 0 : 1;
}

process.exit(await main());
