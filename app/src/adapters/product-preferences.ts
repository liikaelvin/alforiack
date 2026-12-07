/**
 * adapters/product-preferences.ts —— **产品自己的本机偏好**（声明同意／蒙版已看／模型配置）。
 *
 * ## 为什么要有它
 * 页面上的这几样原先只存在浏览器 `localStorage`：换个窗口、清一次 profile 就全没了，
 * 而「是否同意声明」「模型怎么配」属于**产品状态**，不是页面状态。这里落到产品目录：
 * `<cwd>/state/preferences.json`（成品里就是 `product/state/preferences.json`）。
 *
 * ## 边界
 * - 只存这几样；档案数据仍归档案目录，不往这里混。
 * - **apiKey 明文落盘**：与 DSH 凭据同级信任（本机单用户）；页面只回 `hasKey`，**不回吐 key**。
 * - 坏文件不抛：读不出来就当没配过（返回缺省），但**写入失败要抛**（不能假装存住了）。
 */

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { env } from 'node:process';

export interface ProductModelPrefs {
  /** 形如 `https://api.deepseek.com/v1`（不带 `/chat/completions`）。 */
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly reasoning: string;
}

export interface ProductPreferences {
  /** 〔用户体验改进计划〕加入后自动留对话样本（原话＋系统判断＋回复），只在本机。 */
  readonly experienceProgram?: boolean;
  readonly legal: boolean;
  readonly coachSeen: boolean;
  readonly model: ProductModelPrefs | null;
}

const EMPTY: ProductPreferences = { legal: false, coachSeen: false, model: null };

/** 偏好文件路径（`XINYUN_STATE_DIR` 可改目录；缺省 `<cwd>/state`）。 */
export function preferencesPath(): string {
  return join(env.XINYUN_STATE_DIR ?? 'state', 'preferences.json');
}

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** 读偏好：缺文件／坏 JSON／形状不对 ⇒ 缺省（不抛：读不到不算故障）。 */
export function readPreferences(): ProductPreferences {
  const file = preferencesPath();
  if (!existsSync(file)) return EMPTY;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8')) as unknown;
  } catch {
    return EMPTY;
  }
  if (typeof raw !== 'object' || raw === null) return EMPTY;
  const record = raw as Record<string, unknown>;
  const modelRaw = record['model'];
  const model = typeof modelRaw === 'object' && modelRaw !== null
    ? (() => {
        const m = modelRaw as Record<string, unknown>;
        const baseUrl = textOf(m['baseUrl']);
        const apiKey = textOf(m['apiKey']);
        const name = textOf(m['model']);
        if (baseUrl === '' || apiKey === '' || name === '') return null;
        return { baseUrl, apiKey, model: name, reasoning: textOf(m['reasoning']) || '默认' } satisfies ProductModelPrefs;
      })()
    : null;
  return { legal: record['legal'] === true, coachSeen: record['coachSeen'] === true, experienceProgram: record['experienceProgram'] === true, model };
}

/**
 * 合并写偏好（只认 `legal`／`coachSeen`／`model` 三个键）。
 * `model` 传 `null` ＝ 清掉模型配置；不传该键 ＝ 不动。
 */
export function writePreferences(patch: unknown): ProductPreferences {
  const current = readPreferences();
  const body = (typeof patch === 'object' && patch !== null ? patch : {}) as Record<string, unknown>;
  const next: ProductPreferences = {
    legal: typeof body['legal'] === 'boolean' ? body['legal'] : current.legal,
    coachSeen: typeof body['coachSeen'] === 'boolean' ? body['coachSeen'] : current.coachSeen,
    /* 〔用户体验改进计划〕加入＝true（默认 false；未给就沿用现有）。 */
    experienceProgram: typeof body['experienceProgram'] === 'boolean' ? body['experienceProgram'] : current.experienceProgram,
    model: (() => {
      if (body['model'] === null) return null;
      if (typeof body['model'] !== 'object' || body['model'] === null) return current.model;
      const m = body['model'] as Record<string, unknown>;
      const baseUrl = textOf(m['baseUrl']);
      /* 〔2026-12-07〕**留空＝沿用已有 Key**：页面从不回显 Key（只回 hasKey），
       * 用户在模型配置页不动 Key 直接保存时送上来的是空串——改前这会抛「不完整」，
       * 或者更糟：拿一个空 Key 把原来能用的配置顶掉。现在空串 ⇒ 沿用盘上那把。 */
      const typedKey = textOf(m['apiKey']);
      const apiKey = typedKey !== '' ? typedKey : (current.model?.apiKey ?? '');
      const name = textOf(m['model']);
      if (baseUrl === '' || apiKey === '' || name === '') throw new Error('模型配置不完整：需要 baseUrl、apiKey、model 三项（Key 可以留空＝沿用已保存的那把）');
      if (!/^https?:\/\//u.test(baseUrl)) throw new Error('baseUrl 只收 http(s) 地址');
      return { baseUrl, apiKey, model: name, reasoning: textOf(m['reasoning']) || '默认' };
    })(),
  };
  const file = preferencesPath();
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
  return next;
}

/** 给页面看的形状：**不回吐 apiKey 原文**，只说有没有。 */
export function preferencesForPage(prefs: ProductPreferences = readPreferences()): Record<string, unknown> {
  return {
    legal: prefs.legal,
    coachSeen: prefs.coachSeen,
    experienceProgram: prefs.experienceProgram === true,
    model: prefs.model === null
      ? null
      : { baseUrl: prefs.model.baseUrl, model: prefs.model.model, reasoning: prefs.model.reasoning, hasKey: true },
  };
}

/** 模型配置的「版本戳」：文件变了就重建议模型口（换 key 不用重启进程）。 */
export function preferencesStamp(): string {
  const file = preferencesPath();
  if (!existsSync(file)) return 'none';
  try {
    const text = readFileSync(file, 'utf8');
    return `${text.length}:${text.slice(-32)}`;
  } catch {
    return 'unreadable';
  }
}
