/**
 * core/prompt/prompt-files.ts —— **提示词件的共享取料口**（cwd 起、逐级上溯 ≤4 层）
 *
 * 〔deps-fix〕本件自 `adapters/prompt-files.ts` **整体搬入 core**（不是重写一份）：它是**只读的取料口**
 * （`node:fs` 只读 ＋ `node:path`／`node:process`，不写盘、不读钟、无缓存），唯一的 core 消费者
 * `core/memory/topic-agent.ts` 直接调它；`adapters/{creed-config,expectation-continuation-wire}.ts`
 * 反向引用 core（允许方向）。原 `adapters/prompt-files.ts` 保留为**转发**（`export *`），既有路径不变。
 *
 * ## 为什么要有这一件
 * 提示词正文原来有两个口径：
 * - `adapters/creed-config.ts:loadCreedPrompt` 直接 `readFileSync('prompts/creed-*.v1.md')`
 *   ⇒ 成品（cwd＝`product/`）里没有 `prompts/` 就是 ENOENT，信念链断在②推荐；
 * - `core/memory/topic-agent.ts:loadTidyPromptBody` 走的是「cwd 起上溯 ≤4 层」
 *   ⇒ 同一个成品里整理链反而能摸到仓库的 `prompts/` 才跑起来。
 * 两套口径同时存在 ⇒ 成品既不独立、行为也不一致（同一份提示词，一条链读得到、另一条读不到）。
 *
 * 本件把这件事收成**一处**：先 `cwd/相对路径`，再逐级上溯，最多 4 层；找不到就抛并**列出试过的路径**
 * （不猜、不静默退回别的目录）。`loadCreedPrompt` 与 `loadTidyPromptBody` 都只经它取料。
 *
 * ## 边界
 * - 纯函数 ＋ `node:fs`／`node:path`／`node:process`：不读钟、不写盘、不缓存、不认业务键；
 * - 不做白名单、不改内容：路径由调用方给（提示词路径的唯一事实源仍是 `app/data/creed.json:prompts`
 *   与各模块的 `*_PROMPT_PATH` 常量）；
 * - 层数固定 4（与既有 `topic-agent.ts:tidyDataFile`／`topic-store-file.ts:daypartParamsFileOf`
 *   同一口径），**不是**本件新定的数。
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';

/** 从 cwd 起最多上溯几层（含 cwd 自己那一层）。与既有取料口径同一个数。 */
export const PROMPT_FILE_MAX_UPWARD = 4;

/** 一次解析会试的**全部**路径（自 cwd 向外；顺序＝尝试顺序，读数用）。 */
export function promptFileCandidates(relative: string): readonly string[] {
  if (typeof relative !== 'string' || relative.trim() === '') {
    throw new Error(`[prompt-files] 相对路径须为非空串：${JSON.stringify(relative)}`);
  }
  const candidates: string[] = [];
  let base = cwd();
  for (let depth = 0; depth < PROMPT_FILE_MAX_UPWARD; depth += 1) {
    candidates.push(join(base, relative));
    base = join(base, '..');
  }
  return Object.freeze(candidates);
}

/** 找到就回绝对路径，找不到回 `null`（不抛：给「有没有」这类判据用）。 */
export function findPromptFile(relative: string): string | null {
  for (const candidate of promptFileCandidates(relative)) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * **解析一条提示词／数据件的路径**（取料的唯一入口）。
 *
 * @param relative 相对仓根（或成品根）的路径，例：`prompts/creed-recommend.v1.md`。
 * @param what     读数里怎么称呼它（缺省「提示词」；数据件传「数据件」）。
 * @throws 4 层内都找不到 ⇒ 抛，错误信息**列出试过的每一条路径**（不猜落点）。
 */
export function resolvePromptFile(relative: string, what = '提示词'): string {
  const candidates = promptFileCandidates(relative);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`[prompt-files] 找不到${what} ${relative}（试过：${candidates.join('｜')}）`);
}
