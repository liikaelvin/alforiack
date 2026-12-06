#!/usr/bin/env node
/**
 * app/selfcheck/check-wired-assembly.mjs —— **`createWiredMain` 的轻量装配断言**（`TASK-REMEASURE-P0` P0b）
 *
 * ## 它挡什么
 * `build-product` 的冒烟（`/app/open`）能抓到"lifecycle 双登记"，但那是**成品构建**才跑；
 * 本件把同一条判据压成秒级门禁步：
 *  - **正向**：真 `createWiredMain`（最小夹具）里，`wiring().modules` 与 `dispatchTable()['turn.open']`
 *    都**恰有一次** `lifecycle`；
 *  - **负向**：对同一个 main 再登记一次 lifecycle ⇒ `main.register` 必须抛（消息带「重复登记」）；
 *  - **判据有效性**：拿一份"故意重复"的模块清单喂给**同一个计数判据** ⇒ 必须判红
 *    （证明"恰一次"不是空断言，失败不是靠主流程抛错兜的）。
 *
 * ## 为什么读 `app/dist`
 * 与 `check-persist-gateway`／`check-model-tools` 同口径：门禁脚本读构建产物。为防"拿旧产物自测"，
 * 本件先做**新鲜度检查**：`app/dist/core/main.js` 比 `app/src/core/main.ts` 旧 ⇒ 直接判红并点名
 * （fail-closed，不静默测旧件）。
 *
 * 用法：`node app/selfcheck/check-wired-assembly.mjs`；末行 `WIRED-ASSEMBLY PASS/FAIL`；exit 0/1。
 */
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = join(ROOT, 'app');
const TMP = join(ROOT, '_tmp', 'wired-assembly');
const dist = (rel) => pathToFileURL(join(APP, 'dist', rel)).href;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ' ｜ ' + detail}`);
};

try {
  const srcMain = join(APP, 'src', 'core', 'main.ts');
  const distMain = join(APP, 'dist', 'core', 'main.js');
  const fresh = statSync(distMain).mtimeMs >= statSync(srcMain).mtimeMs;
  check('前置：dist 不旧于 src/core/main.ts', fresh, fresh ? 'fresh' : 'dist 过期 ⇒ 先 build（fail-closed）');

  if (fresh) {
    const { createWiredMain, JOB_RUNNER_KEYS } = await import(dist('core/main.js'));
    const { createLifecycleModule } = await import(dist('core/lifecycle.js'));

    const now = 1_700_000_000;
    const store = new Map();
    const deps = {
      clock: { now: () => ({ __kind: 'timestamp', epochSeconds: now }) },
      cache: {
        read: (owner) => (store.has(owner) ? JSON.parse(JSON.stringify(store.get(owner))) : null),
        write: (owner, data) => { store.set(owner, JSON.parse(JSON.stringify(data))); },
      },
      cacheRoot: join(TMP, 'cache'),
      cursorFile: join(TMP, 'run', 'cursor.json'),
      triggers: {
        lifecycle: true,
        hibernate: false,
        dialogue: false,
        selfAct: false,
        diary: false,
        extra: [],
        jobRunners: Object.fromEntries(JOB_RUNNER_KEYS.map((key) => [key, () => undefined])),
      },
      strictTriggers: true,
    };
    rmSync(TMP, { recursive: true, force: true });
    mkdirSync(join(TMP, 'cache'), { recursive: true });
    mkdirSync(join(TMP, 'run'), { recursive: true });

    const main = createWiredMain(deps);
    const wiring = main.wiring();
    const countIn = (list) => list.filter((id) => id === 'lifecycle').length;
    check('正向：wiring().modules 里 lifecycle 恰 1 次', countIn(wiring.modules.map((m) => m.id)) === 1, `modules=${String(wiring.modules.length)}`);
    check('正向：turn.open 的 dispatchTable 里 lifecycle 恰 1 次', countIn(main.dispatchTable()['turn.open'] ?? []) === 1, JSON.stringify(main.dispatchTable()['turn.open']));
    check('正向：lifecycle 声明监听 turn.open', (wiring.modules.find((m) => m.id === 'lifecycle')?.listens ?? []).includes('turn.open'));

    // 负向：同一 main 再登记一次 ⇒ 必须抛（双登记不许静默通过）
    let doubleError = '';
    try {
      main.register(createLifecycleModule());
    } catch (error) {
      doubleError = error instanceof Error ? error.message : String(error);
    }
    check('负向：再登记一次 lifecycle ⇒ 真抛', doubleError.includes('lifecycle') && doubleError.includes('重复'), doubleError.slice(0, 80));

    // 判据有效性：把"故意重复"喂给同一计数判据 ⇒ 必须判红
    const forged = [...wiring.modules.map((m) => ({ id: m.id })), { id: 'lifecycle' }];
    check('负向控制：同一计数判据对"伪造重复"必须判红', countIn(forged.map((m) => m.id)) !== 1, `count=${String(countIn(forged.map((m) => m.id)))}`);
  }
} catch (error) {
  check('执行', false, error instanceof Error ? error.message : String(error));
}

const failed = results.filter((r) => !r.ok);
console.log(failed.length === 0 ? 'WIRED-ASSEMBLY PASS' : `WIRED-ASSEMBLY FAIL(${String(failed.length)})`);
process.exitCode = failed.length === 0 ? 0 : 1;
