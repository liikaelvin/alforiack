/**
 * index.js —— 角色引擎 · 宿主插件(DSH)
 *
 * ## 它干什么
 * 在**每一次模型调用之前**，用产品已有的表达层渲染器现算两段人话，拼成一段 system 段注入：
 *   ①「她此刻」    —— 第一族（十维 → 状态句）
 *   ②「她和他之间」 —— 第二族（趋近／疏离／接纳／舒缓），静息时这一段不出现
 *
 * ## 它为什么这么薄
 * 两段的**判据、切点、文案全在产品代码里**：
 *   - 断面取数：`app/dist/adapters/expression-state.js:expressionStateOfSnapshot`
 *   - 两段拼装：`app/dist/core/expression/prompt-sections.js:expressionSectionsOf`
 * ⇒ 本文件里**没有一行角色逻辑**，不发明阈值、不改文案；只把产品函数的产出接到 DSH 的
 *   `systemPrompt.section({ text: 函数 })` 上。`text` 是函数 ⇒ **每次装配时求值**（每轮现读断面）。
 *
 * ## 纪律
 * - 渲染失败 ⇒ 返回空串并 `console.error` 一行：**不阻断对话**；
 * - 不改产品判据与文案：只调用，不复制；
 * - 不写盘、不改断面：`expressionStateOfSnapshot` 本来就是只读。
 *
 * ## 为什么包一层 chdir 保护
 * 产品的表达层数据件按**工作区根相对路径**读（`app/data/expression.json`、`app/data/vad-loads.json`），
 * 读法取决于进程 cwd。本插件在宿主进程里跑，无法假定 cwd 就是工作区根；因此在**同步**调用
 * 产品函数的这一小段内临时把 cwd 切到 `workspaceRoot`，调完（finally）切回。
 * 这一整段没有 `await`，不会把别的代码夹在中间；cwd 已经是工作区根时**不做任何切换**。
 */
import { createRequire } from 'node:module';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

const DEFAULTS = {
  /** 缺省工作区根（本机现用的那一个）；preset 里显式给了就以配置为准。 */
  workspaceRoot: 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace',
  /** 与 `@local/lan-anan` 同一个 order（40）：内容层优先于工具提示段。 */
  order: 40,
  /** 与 lan-anan 一致：这两段**就是**这个 agent 的 system，不是"系统提示之一"。 */
  complete: true,
};

/** 渲染器句柄缓存：同一 workspaceRoot 只 require 一次（模块内数据件也是导入期读一次）。 */
const MODULES = new Map();

/** 配置里的路径 → 绝对路径（不用 `new URL(p, import.meta.url)`，那会把 `C:/x` 当带 scheme 的 URL）。 */
function absolute(p) {
  return isAbsolute(p) ? resolve(p) : resolve(HERE, p);
}

/**
 * 产品的表达层按 cwd 相对路径读数据件 ⇒ 只有 cwd 里真有 `app/data/expression.json` 才认为可用。
 * 判定只读一次 existsSync，不改变任何东西。
 */
function cwdHasProductData() {
  return existsSync(join(process.cwd(), 'app', 'data', 'expression.json'));
}

/** 同步加载产品渲染器（Node 22.12+ 的 require(ESM)；本机宿主是 Electron 44 / Node 24）。 */
function productModules(workspaceRoot) {
  const key = workspaceRoot.toLowerCase();
  const hit = MODULES.get(key);
  if (hit !== undefined) return hit;
  const req = createRequire(import.meta.url);
  const modules = {
    state: req(join(workspaceRoot, 'app', 'dist', 'adapters', 'expression-state.js')),
    sections: req(join(workspaceRoot, 'app', 'dist', 'core', 'expression', 'prompt-sections.js')),
  };
  MODULES.set(key, modules);
  return modules;
}

/**
 * 每轮现算两段。**任何失败都返回空串**（派单纪律：表达层出错不许让人不说话）。
 *
 * @param {{ snapshotPath?: string, workspaceRoot?: string }} [config]
 * @returns {string} 「她此刻」＋（非静息时）「她和他之间」；失败＝空串
 */
export function renderTwoSections(config = {}) {
  // 〔R27 探针〕每次渲染写一行到 app/runtime/expression-probe.log，用来证明"这一步真的在跑"
  try {
    const ws = absolute(config.workspaceRoot ?? DEFAULTS.workspaceRoot);
    const line = `${new Date().toISOString()} renderTwoSections called pid=${process.pid}
`;
    appendFileSync(join(ws, 'app', 'runtime', 'expression-probe.log'), line, 'utf8');
  } catch { /* 探针失败不影响渲染 */ }

  const workspaceRoot = absolute(config.workspaceRoot ?? DEFAULTS.workspaceRoot);
  const snapshotPath = absolute(
    config.snapshotPath ?? join(workspaceRoot, 'app', 'runtime', 'snapshot.json'),
  );

  const previousCwd = process.cwd();
  const switched = !cwdHasProductData();
  try {
    if (switched) process.chdir(workspaceRoot);

    const modules = productModules(workspaceRoot);
    // ① 断面取数（产品件：只读；静息值、上轮十维、真值面、缺口都按产品口径来）
    const state = modules.state.expressionStateOfSnapshot(snapshotPath);
    // ② 感情五维：产品渲染器当前不读，但按派单要求如实带上（读取失败不阻断）
    let affection;
    try {
      const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'));
      const raw = snapshot?.character?.affection;
      if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) affection = raw;
    } catch {
      // 断面读不出感情五维不影响两段主体；下面照常渲染
    }
    // ③ 两段拼装（产品件：判据、切点、文案全在里面；不允许本文件替换任何一个字）
    const sections = modules.sections.expressionSectionsOf({
      levels: state.prevLevels ?? {},
      ...(state.restingLevels === undefined ? {} : { restingLevels: state.restingLevels }),
      ...(state.prevLevels === undefined ? {} : { prevLevels: state.prevLevels }),
      ...(state.truthDims === undefined ? {} : { truthDims: state.truthDims }),
      ...(affection === undefined ? {} : { affection }),
    });
    return sections.text;
  } catch (error) {
    console.error(
      `[character-engine] 两段渲染失败，本轮不注入（对话照常）：${error instanceof Error ? error.message : String(error)}`,
    );
    return '';
  } finally {
    if (switched) {
      try {
        process.chdir(previousCwd);
      } catch {
        // 切不回原 cwd 也不该让这一轮崩；如实记一行（下一轮会再判一次）
        console.error(`[character-engine] 恢复 cwd 失败：${previousCwd}`);
      }
    }
  }
}

/**
 * 注册到 DSH：`text` 是**函数** ⇒ 每次装配时求值（不是启动时读一次）。
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ snapshotPath?: string, workspaceRoot?: string, order?: number, complete?: boolean }} [config]
 */
export function apply(ctx, config = {}) {
  ctx.effect(() =>
    ctx.systemPrompt.section({
      name: '她的状态',
      order: config.order ?? DEFAULTS.order,
      text: () => renderTwoSections(config),
      complete: config.complete ?? DEFAULTS.complete,
    }),
  );
}

export default {
  name: 'character-engine',
  inject: ['systemPrompt'],
  apply,
};
