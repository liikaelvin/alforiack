/**
 * adapters/model/dsh-config.ts —— **模型配置的唯一读口：依赖 DSH，不写死端点与模型名**（`R23`）
 *
 * ## 所有者裁定（逐字）
 * 「模型配置依赖dsh得了」 ⇒ 改前三处写死的 `http://127.0.0.1:8089/v1/chat/completions`
 * （`adapters/model/routes.ts` 的缺省路由、`adapters/snapshot-entry.ts` 的 `LOCAL_MEMORY_MODEL_ENDPOINT`、
 * `cli/product-model.ts` 的 `PRODUCT_MODEL_ENDPOINT`）**不再当真实端点**，一律经本件在运行时取。
 *
 * ## 优先级（**顺序即口径**）
 * 1. **env**：`DSH_LLM_BASE_URL`（baseUrl）／`DSH_LLM_MODEL`（模型 id）——有就用。
 *    兼容旧读点：模型名另认 `DSH_LOCAL_MODEL_GGUF`（`cli/turn-local.ts`／`adapters/snapshot-entry.ts`
 *    改前既有读点，**排在 `DSH_LLM_MODEL` 之后**）；baseUrl 另认 `DSH_LLM_ENDPOINT` 之外的
 *    `DSH_LLM_BASE_URL`（不认别的变量，避免与云端路由 `DSH_LLM_ENDPOINT` 混用）。
 * 2. **DSH profile**：`<home>/.dsh/profiles/<name>/cordis.yml` 里 `local-dsh` 这个 provider 的
 *    `baseURL` 与 `models[].id`。`DSH_PROFILE` 指定单个 profile（**指定了就只看它**，不存在即 gap＋抛错）；
 *    未指定 ⇒ 按目录名排序扫，取**第一个**解析出 `local-dsh` 的 profile。
 *    解析失败（文件缺／没有 `local-dsh`／没有 `baseURL`／`models` 空）⇒ **记 gap、不猜**，继续下一个；
 *    一个都没有 ⇒ 抛错并**点名缺什么**。
 * 3. **都没有 ⇒ 抛 `DshConfigError`**（`code='dsh-model-config-missing'`）。
 *    **绝不静默回退 8089**：本件里没有任何 `8089` 字面量，也不读路由表的 `endpoint` 兜底。
 *
 * ## 只读
 * 本件**只读** DSH profile（`readFileSync`），**不写、不改** DSH 配置，不建文件、不起进程。
 *
 * ## 〔R38〕模型改走云端：**本件也是云端 key 的唯一读口**
 * 所有者裁定：「以后就不走本地了，7B 属实不够用。」「我觉得可以。」（采纳 A：走 DSH 已有凭据）
 *
 * - **开关**：`PRODUCT_MODEL_TARGET=cloud|local`（**缺省 cloud**）。`cloud` ⇒ 本件取云端 provider
 *   （`deepseek`）的 baseURL／model／key；`local` ⇒ 走上面那套 `local-dsh` 老路（无 key）。
 * - **云端 baseURL／model**：env（`DSH_LLM_BASE_URL`／`DSH_LLM_MODEL`）→ DSH profile 的
 *   `agent-default-model` 那条（`config.provider` 以 `deepseek` 开头时取其 `model`）→ **内置常量**
 *   （`https://api.deepseek.com/v1` ＋ `deepseek-flash`）。**模型名不发明**：内置常量就是 DSH 的
 *   默认目录首项（`/v1/models` 实探 200，`deepseek-flash`＝DeepSeek-V4.1-Flash）。
 *   ⚠️ 内置常量给的是 **OpenAI 兼容根 `/v1`**（本产品说的是 `POST /v1/chat/completions`）；
 *   DSH 官方 Messages 根是 `https://api.deepseek.com/anthropic`（`dsh-llm-deepseek` 的 `PUBLIC_BASE_URL`），
 *   协议不同，本件**不用**它（见 `_tmp/r38/probe.md`）。
 * - **云端 key**：env `DSH_LLM_API_KEY` → `<home>/.dsh/.credentials.yaml` 的
 *   `refs.DEEPSEEK_API_KEY`（DSH 的 `dsh-credentials-local` 把 refs 存成**明文标量**，无解密层；
 *   另认 `records` 里 `kind: api-key` 的 `key:` 字段）→ **抛 `dsh-model-key-missing`**（点名缺什么）。
 *   **缺 key 就抛，绝不静默回退本地**（`PRODUCT_MODEL_TARGET` 只有显式 `local` 才走 8089）。
 * - **key 的三不**：不进 `DshModelConfig`、不进任何读数（`dshModelReading`／`dshModelReadingJson`）、
 *   不进错误消息。取 key 只有一个出口 `readDshModelApiKey()`，调用方只许把它写进 `authorization` 头。
 * - 只读：本件对 `.credentials.yaml` **只读**（`readFileSync`），不写、不备份、不改权限。
 *
 * ## 不做的事（如实登记）
 * - 不解析 `cordis.patch.yml`（那是补丁面，含 `!!js` 表达式）：只读主配置 `cordis.yml`。
 * - 不校验端点可达性（连不通由 `adapters/model-local-endpoint.ts` 的报错可见）。
 * - 一个 profile 里 `models` 有多条时：优先取与 `DSH_LOCAL_MODEL_GGUF` 同名（basename 相同）的那条，
 *   否则取**第一条**，并把「共 N 条、取了第 1 条」写进 `gaps`（**不静默挑**）。
 * - 不解析 DSH 的 `records` 里 `kind: grant`（那是 `deepseek-account` 的登录 grant，不是 API key，
 *   它走 `x-dsh-auth-token`＋Messages 协议，本产品的 OpenAI 兼容路用不了）：遇到只记 gap，不拿它顶。
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { env } from 'node:process';

/** 失败码（调用方只需认这一个常量）。 */
export const DSH_CONFIG_MISSING = 'dsh-model-config-missing';
/** 〔R38〕云端 key 取不到的失败码（**只有这一种表示**：抛，不回退本地）。 */
export const DSH_KEY_MISSING = 'dsh-model-key-missing';
/** 〔R38〕`PRODUCT_MODEL_TARGET` 给了不认识的值。 */
export const DSH_TARGET_INVALID = 'dsh-model-target-invalid';

/** 「配置读不到」的唯一错误类型：`missing` 是**缺哪一项**，`gaps` 是**扫过的每一处为什么不行**。 */
export class DshConfigError extends Error {
  readonly code = DSH_CONFIG_MISSING;
  constructor(message: string, readonly missing: readonly string[], readonly gaps: readonly string[]) {
    super(message);
    this.name = 'DshConfigError';
  }
}

/** 〔R38〕云端的 key 取不到（**消息里只有键名与文件路径，绝无 key 内容**）。 */
export class DshKeyError extends Error {
  readonly code = DSH_KEY_MISSING;
  constructor(message: string, readonly gaps: readonly string[]) {
    super(message);
    this.name = 'DshKeyError';
  }
}

/** 〔R38〕`PRODUCT_MODEL_TARGET` 不是 `cloud`／`local`。 */
export class DshTargetError extends Error {
  readonly code = DSH_TARGET_INVALID;
  constructor(message: string) {
    super(message);
    this.name = 'DshTargetError';
  }
}

/** 一项配置从哪来（读数用）。〔R38〕多一个 `builtin`＝本件里的内置常量（只在云端缺省时用）。 */
export type DshSource = 'env' | 'profile' | 'builtin';

/** 〔R38〕产品模型的目标：`cloud`（缺省，DSH 凭据）／`local`（本机 8089，旧路）。 */
export type ModelTarget = 'cloud' | 'local';

/** 解析结果（**不含任何密钥**；只给 key 的来源与「在不在」，值另走 `readDshModelApiKey`）。 */
export interface DshModelConfig {
  /** 〔R38〕目标（`cloud`｜`local`；缺省 `cloud`）。 */
  readonly target: ModelTarget;
  /** 〔R38〕provider：云端＝`deepseek`；本地＝`local-dsh`。 */
  readonly provider: string;
  /** 归一过的 baseUrl（去尾 `/`；云端如 `https://api.deepseek.com/v1`）。 */
  readonly baseUrl: string;
  /** OpenAI 兼容对话端点＝`baseUrl + '/chat/completions'`。 */
  readonly endpoint: string;
  readonly baseUrlSource: DshSource;
  /** 模型 id（本地**原样**透出：profile 里是权重完整路径，本件不改写；云端是云端模型 id）。 */
  readonly model: string;
  readonly modelSource: DshSource;
  /** 用到的 profile 配置文件（env／builtin 来源时为 `null`）。 */
  readonly profileFile: string | null;
  /** 〔R38〕key 从哪来（本地路恒 `null`）。**值不在这里**。 */
  readonly keySource: 'env' | 'dsh-credentials' | null;
  /** 〔R38〕key 在不在（云端路解析成功 ⇒ 恒 `true`；本地路恒 `false`）。 */
  readonly keyPresent: boolean;
  /** 〔R38〕读过的凭据文件路径（云端路才非 `null`；只是路径）。 */
  readonly credentialsFile: string | null;
  /** 扫过但不用的每一处为什么不行（如实登记）。 */
  readonly gaps: readonly string[];
}

/** 读口入参（负控制／联调可注入）。 */
export interface DshConfigOptions {
  /**
   * **不读** `DSH_LLM_API_KEY` 环境变量（产品侧一律 `true`）。
   *
   * 所有者 2026-12-05：「把这个系统环境变量删掉：不该用。」
   * 隐式入口最坑：系统里一个失效的旧 Key 会静默盖掉有效凭据，表现成「世界拒绝/她不出声」，
   * 而产品配置页里看不出来。所以产品只认两条：**页面里填的**（`state/preferences.json`）
   * 与 **DSH 凭据文件**；系统环境变量不再参与。
   */
  readonly ignoreEnvKey?: boolean;
  /** 读环境变量（缺省＝`process.env`）。 */
  readonly readEnv?: (name: string) => string | undefined;
  /** profiles 根目录（缺省＝`DSH_PROFILES_DIR`，再缺省＝`<home>/.dsh/profiles`）。 */
  readonly profilesRoot?: string;
  /** 用户主目录（缺省＝`USERPROFILE`／`HOME`；两者都缺 ⇒ gap＋抛错，不猜）。 */
  readonly home?: string;
  /** 〔R38〕凭据文件（缺省＝`DSH_CREDENTIALS_FILE`，再缺省＝`<dshHome>/.credentials.yaml`）。 */
  readonly credentialsFile?: string;
}

const BASE_URL_ENV = 'DSH_LLM_BASE_URL';
const MODEL_ENV = 'DSH_LLM_MODEL';
/** 旧读点（`cli/turn-local.ts`／`adapters/snapshot-entry.ts` 改前既有）；**只作兼容，优先级最低**。 */
const LEGACY_MODEL_ENV = 'DSH_LOCAL_MODEL_GGUF';
const PROFILE_ENV = 'DSH_PROFILE';
const PROFILES_DIR_ENV = 'DSH_PROFILES_DIR';
const PROVIDER_ID = 'local-dsh';

/* ── 〔R38〕云端常量（**零密钥**；只有端点与模型 id）───────────────────────── */

/** 目标开关（`cloud` 缺省｜`local`）。 */
export const MODEL_TARGET_ENV = 'PRODUCT_MODEL_TARGET';
/** 云端 key 的 env（优先于 DSH 凭据）。 */
export const CLOUD_KEY_ENV = 'DSH_LLM_API_KEY';
/** DSH 凭据里这条 ref 的名字（`dsh-credentials-local` 的 refs 是明文标量）。 */
export const CLOUD_KEY_REF = 'DEEPSEEK_API_KEY';
/** 凭据文件名（相对 DSH home）。 */
const CREDENTIALS_FILENAME = '.credentials.yaml';
/** 云端 provider 名（读数用；DSH profile 里 `deepseek-account`／`deepseek-official` 都归这一个）。 */
export const CLOUD_PROVIDER_ID = 'deepseek';
/** 云端 OpenAI 兼容根（DSH 的 `/v1/models` 实探 200，见 `_tmp/r38/probe.md`）。 */
export const CLOUD_BASE_URL_BUILTIN = 'https://api.deepseek.com/v1';
/** 云端缺省模型＝DSH 默认目录首项（`deepseek-flash`；profile 的 `agent-default-model.model` 也是它）。 */
export const CLOUD_MODEL_BUILTIN = 'deepseek-flash';

const nonEmpty = (value: string | undefined): string | null => (value === undefined || value.trim() === '' ? null : value.trim());

/** baseUrl 归一：去尾 `/`；若给的是整条对话端点，取前面的 base 部分。 */
export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/u, '');
  return trimmed.endsWith('/chat/completions') ? trimmed.slice(0, -'/chat/completions'.length) : trimmed;
}

/** baseUrl → OpenAI 兼容对话端点（已是整条端点就原样）。 */
export function endpointOf(baseUrl: string): string {
  const base = normalizeBaseUrl(baseUrl);
  return `${base}/chat/completions`;
}

/** 配置读数一行（**不抛**；读不到就把抛错原文写进来）。**不含 key 任何片段／长度**。 */
export function dshModelReading(options: DshConfigOptions = {}): string {
  const head = `target=${targetOf(options.readEnv ?? ((name: string): string | undefined => env[name]))}`;
  try {
    const config = resolveDshModelConfig(options);
    const source = config.baseUrlSource === config.modelSource ? config.baseUrlSource : `baseUrl:${config.baseUrlSource}/model:${config.modelSource}`;
    return `${head} provider=${config.provider} baseUrl=${config.baseUrl} model=${config.model} 来源=${source}${config.target === 'cloud' ? ` keySource=${config.keySource ?? '(无)'} keyPresent=${String(config.keyPresent)}` : ''}${config.profileFile === null ? '' : ` profile=${config.profileFile}`}${config.gaps.length === 0 ? '' : `（gap：${config.gaps.join('；')}）`}`;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code = error instanceof DshKeyError ? DSH_KEY_MISSING : error instanceof DshTargetError ? DSH_TARGET_INVALID : DSH_CONFIG_MISSING;
    return `${head} provider=(未取到) baseUrl=(未取到) model=(未取到) 来源=抛错（${code}）：${message}`;
  }
}

/** 〔R38〕结构化读数（任务口径：`{ target, provider, baseURL, model, keySource, keyPresent }`）——**零密钥**。 */
export interface DshModelReading {
  readonly target: string;
  readonly provider: string | null;
  readonly baseURL: string | null;
  readonly model: string | null;
  readonly keySource: 'env' | 'dsh-credentials' | null;
  readonly keyPresent: boolean;
  readonly error: string | null;
}

/** 结构化读数（**不含 key**；读不到就把 `error` 填上，不抛）。 */
export function dshModelReadingObject(options: DshConfigOptions = {}): DshModelReading {
  try {
    const config = resolveDshModelConfig(options);
    return { target: config.target, provider: config.provider, baseURL: config.baseUrl, model: config.model, keySource: config.keySource, keyPresent: config.keyPresent, error: null };
  } catch (error) {
    return { target: targetOf(options.readEnv ?? ((name: string): string | undefined => env[name])), provider: null, baseURL: null, model: null, keySource: null, keyPresent: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** 启动时记一条读数（写出交给调用方：stdout／日志都行）。 */
export function writeDshModelReading(write: (line: string) => void, options: DshConfigOptions = {}): string {
  const line = `[model-config] ${dshModelReading(options)}`;
  write(`${line}\n`);
  return line;
}

/** 目标开关（缺省 `cloud`；不认识的值 ⇒ `DshTargetError`，不猜）。 */
export function targetOf(readEnv: (name: string) => string | undefined): ModelTarget {
  const raw = nonEmpty(readEnv(MODEL_TARGET_ENV));
  if (raw === null) return 'cloud';
  const lowered = raw.toLowerCase();
  if (lowered === 'cloud' || lowered === 'local') return lowered;
  throw new DshTargetError(`[dsh-config] ${DSH_TARGET_INVALID}：${MODEL_TARGET_ENV}=${raw} 不认识（只认 cloud｜local；缺省 cloud）`);
}

/**
 * 解析模型配置。**读不到就抛**（`DshConfigError`／`DshKeyError`），不返回 `null`、不给默认值。
 * - `PRODUCT_MODEL_TARGET=local` ⇒ env → profile 的 `local-dsh` → 抛错（R23 老路）。
 * - 否则（缺省 `cloud`）⇒ env → profile 的 `agent-default-model` → 内置常量；**key 取不到即抛**。
 */
export function resolveDshModelConfig(options: DshConfigOptions = {}): DshModelConfig {
  const readEnv = options.readEnv ?? ((name: string): string | undefined => env[name]);
  const target = targetOf(readEnv);
  const gaps: string[] = [];

  if (target === 'local') return resolveLocalConfig(options, readEnv, gaps);

  /* ── cloud（〔R38〕缺省）───────────────────────────────────────────── */
  const envBaseUrl = nonEmpty(readEnv(BASE_URL_ENV));
  const envModel = nonEmpty(readEnv(MODEL_ENV));
  const profile = firstCloudProfileConfig(options, readEnv, gaps);
  const baseUrl = envBaseUrl ?? profile?.baseUrl ?? CLOUD_BASE_URL_BUILTIN;
  const baseUrlSource: DshSource = envBaseUrl !== null ? 'env' : profile?.baseUrl != null ? 'profile' : 'builtin';
  const model = envModel ?? profile?.model ?? CLOUD_MODEL_BUILTIN;
  const modelSource: DshSource = envModel !== null ? 'env' : profile?.model != null ? 'profile' : 'builtin';
  if (baseUrlSource === 'builtin') gaps.push(`云端 baseURL 用内置常量 ${CLOUD_BASE_URL_BUILTIN}（DSH profile 里没有 deepseek 的 baseURL 声明；官方 Messages 根 /anthropic 协议不同，本产品走 OpenAI 兼容 /v1）`);
  if (modelSource === 'builtin') gaps.push(`云端 model 用内置常量 ${CLOUD_MODEL_BUILTIN}（DSH profile 的 agent-default-model 没有 deepseek provider 的 model）`);

  // key：**取不到即抛**（不静默回退本地、不发明 key）。
  const credentialsFile = credentialsFileOf(options, readEnv);
  const keyHit = resolveApiKey(options, readEnv, gaps, credentialsFile);
  return Object.freeze({
    target: 'cloud',
    provider: CLOUD_PROVIDER_ID,
    baseUrl: normalizeBaseUrl(baseUrl),
    endpoint: endpointOf(baseUrl),
    baseUrlSource,
    model,
    modelSource,
    profileFile: profile?.file ?? null,
    keySource: keyHit.source,
    keyPresent: true,
    credentialsFile: keyHit.source === 'dsh-credentials' ? credentialsFile : null,
    gaps,
  });
}

/** 〔R38〕**key 的唯一出口**：env `DSH_LLM_API_KEY` → DSH 凭据 → 抛 `dsh-model-key-missing`。
 *  调用方只许把它写进 `authorization` 头；**不许打印、不许写读数、不许放进错误消息**。 */
export function readDshModelApiKey(options: DshConfigOptions = {}): { readonly key: string; readonly source: 'env' | 'dsh-credentials' } {
  const readEnv = options.readEnv ?? ((name: string): string | undefined => env[name]);
  const gaps: string[] = [];
  const credentialsFile = credentialsFileOf(options, readEnv);
  const hit = resolveApiKey(options, readEnv, gaps, credentialsFile);
  return { key: hit.key, source: hit.source };
}

/** 本地路（R23 口径，逐字未改）：env → profile 的 `local-dsh` → 抛错。 */
function resolveLocalConfig(options: DshConfigOptions, readEnv: (name: string) => string | undefined, gaps: string[]): DshModelConfig {
  const envBaseUrl = nonEmpty(readEnv(BASE_URL_ENV));
  const envModel = nonEmpty(readEnv(MODEL_ENV)) ?? nonEmpty(readEnv(LEGACY_MODEL_ENV));

  const needBaseUrl = envBaseUrl === null;
  const needModel = envModel === null;

  let profileBaseUrl: string | null = null;
  let profileModel: string | null = null;
  let profileFile: string | null = null;
  if (needBaseUrl || needModel) {
    const hit = firstProfileConfig(options, readEnv, gaps, needModel ? nonEmpty(readEnv(LEGACY_MODEL_ENV)) : null);
    if (hit !== null) {
      profileFile = hit.file;
      profileBaseUrl = hit.baseUrl;
      profileModel = hit.model;
    }
  }

  const baseUrl = envBaseUrl ?? profileBaseUrl;
  const model = envModel ?? profileModel;
  const missing: string[] = [];
  if (baseUrl === null) {
    missing.push(`baseUrl：环境变量 ${BASE_URL_ENV} 未设，且 DSH profile 里 ${PROVIDER_ID} 的 baseURL 读不到`);
  }
  if (model === null) {
    missing.push(`model：环境变量 ${MODEL_ENV}／${LEGACY_MODEL_ENV} 未设，且 DSH profile 里 ${PROVIDER_ID} 的 models[].id 读不到`);
  }
  if (baseUrl === null || model === null) {
    const detail = gaps.length === 0 ? '' : `；扫描记录：${gaps.join('；')}`;
    throw new DshConfigError(
      `[dsh-config] ${DSH_CONFIG_MISSING}：模型配置读不到——缺 ${missing.join(' ＋ ')}（**不回退 8089、不发明默认值**）${detail}`,
      missing,
      gaps,
    );
  }

  return Object.freeze({
    target: 'local',
    provider: PROVIDER_ID,
    baseUrl: normalizeBaseUrl(baseUrl),
    endpoint: endpointOf(baseUrl),
    baseUrlSource: envBaseUrl === null ? 'profile' : 'env',
    model,
    modelSource: envModel === null ? 'profile' : 'env',
    profileFile,
    keySource: null,
    keyPresent: false,
    credentialsFile: null,
    gaps,
  });
}

/* ── 〔R38〕云端：profile 里 deepseek 的 provider／model ＋ 凭据里的 key ──────────── */

interface CloudProfileHit {
  readonly file: string;
  readonly provider: string;
  readonly model: string | null;
  readonly baseUrl: string | null;
}

/** 扫 profile，找**第一条** `config.provider` 以 `deepseek` 开头的插件条目，取其 `model`（及 `baseURL`，若有）。 */
function firstCloudProfileConfig(options: DshConfigOptions, readEnv: (name: string) => string | undefined, gaps: string[]): CloudProfileHit | null {
  const root = profilesRootOf(options, readEnv, gaps);
  if (root === null) return null;
  const pinned = nonEmpty(readEnv(PROFILE_ENV));
  let names: readonly string[];
  if (pinned !== null) {
    if (!existsSync(join(root, pinned))) {
      gaps.push(`profile 不存在：${join(root, pinned)}（${PROFILE_ENV}=${pinned} 指定）`);
      return null;
    }
    names = [pinned];
  } else {
    if (!existsSync(root)) {
      gaps.push(`profile 根目录不存在：${root}`);
      return null;
    }
    names = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  }
  for (const name of names) {
    const file = join(root, name, 'cordis.yml');
    if (!existsSync(file)) {
      gaps.push(`profile ${name}：没有 cordis.yml（${file}）`);
      continue;
    }
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch (error) {
      gaps.push(`profile ${name}：cordis.yml 读不了（${error instanceof Error ? error.message : String(error)}）`);
      continue;
    }
    const hit = cloudEntryOf(text);
    if (hit !== null) return { file, ...hit };
    gaps.push(`profile ${name}：cordis.yml 里没有 config.provider 以 deepseek 开头的插件条目`);
  }
  return null;
}

/** 按 `- id:` 切条目，找 `config:` 下 `provider:` 以 `deepseek` 开头的那条；取同条目的 `model:`／`baseURL:`。 */
function cloudEntryOf(text: string): { readonly provider: string; readonly model: string | null; readonly baseUrl: string | null } | null {
  const lines = text.split(/\r?\n/u);
  const starts: number[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    if (/^-\s/u.test(lines[index] as string)) starts.push(index);
  }
  starts.push(lines.length);
  for (let at = 0; at < starts.length - 1; at += 1) {
    const block = lines.slice(starts[at] as number, starts[at + 1] as number);
    const provider = valueOfKey(block, 'provider');
    if (provider === null || !provider.toLowerCase().startsWith(CLOUD_PROVIDER_ID)) continue;
    return { provider, model: valueOfKey(block, 'model'), baseUrl: valueOfKey(block, 'baseURL') ?? valueOfKey(block, 'baseUrl') };
  }
  return null;
}

/** 一个条目块里 `key: value`（取第一次出现；值与行尾注释都按既有 `unquote` 口径）。 */
function valueOfKey(lines: readonly string[], key: string): string | null {
  for (const line of lines) {
    const match = new RegExp(`^\\s*(?:-\\s*)?${key}:\\s*(.+)$`, 'u').exec(line);
    if (match === null) continue;
    const value = unquote(match[1] as string);
    if (value !== '') return value;
  }
  return null;
}

/** profiles 根目录（显式入参 → `DSH_PROFILES_DIR` → `<home>/.dsh/profiles`）。 */
function profilesRootOf(options: DshConfigOptions, readEnv: (name: string) => string | undefined, gaps: string[]): string | null {
  const home = options.home ?? nonEmpty(readEnv('USERPROFILE')) ?? nonEmpty(readEnv('HOME'));
  const root = options.profilesRoot ?? nonEmpty(readEnv(PROFILES_DIR_ENV)) ?? (home === null ? null : join(home, '.dsh', 'profiles'));
  if (root === null) {
    gaps.push(`profile 扫描跳过：主目录未知（USERPROFILE／HOME 都未设），可给 ${PROFILES_DIR_ENV}`);
    return null;
  }
  return root;
}

/** 凭据文件路径（显式入参 → `DSH_CREDENTIALS_FILE` → `DSH_HOME/.credentials.yaml` → `<home>/.dsh/.credentials.yaml`）。 */
function credentialsFileOf(options: DshConfigOptions, readEnv: (name: string) => string | undefined): string | null {
  if (options.credentialsFile !== undefined) return options.credentialsFile;
  const explicit = nonEmpty(readEnv('DSH_CREDENTIALS_FILE'));
  if (explicit !== null) return explicit;
  const dshHome = nonEmpty(readEnv('DSH_HOME'));
  if (dshHome !== null) return join(dshHome, CREDENTIALS_FILENAME);
  const home = options.home ?? nonEmpty(readEnv('USERPROFILE')) ?? nonEmpty(readEnv('HOME'));
  return home === null ? null : join(home, '.dsh', CREDENTIALS_FILENAME);
}

interface ApiKeyHit {
  readonly key: string;
  readonly source: 'env' | 'dsh-credentials';
}

/** key 解析顺序：env → 凭据文件 → 抛（**消息里只有键名／路径／原因**）。 */
function resolveApiKey(options: DshConfigOptions, readEnv: (name: string) => string | undefined, gaps: string[], credentialsFile: string | null): ApiKeyHit {
  const fromEnv = options.ignoreEnvKey === true ? null : nonEmpty(readEnv(CLOUD_KEY_ENV));
  if (fromEnv !== null) return { key: fromEnv, source: 'env' };

  if (credentialsFile === null) {
    gaps.push(`凭据文件路径未知（${CLOUD_KEY_ENV} 未设、DSH home 与主目录都未知）`);
  } else if (!existsSync(credentialsFile)) {
    gaps.push(`凭据文件不在：${credentialsFile}`);
  } else {
    let text: string;
    try {
      text = readFileSync(credentialsFile, 'utf8');
    } catch (error) {
      // ⚠️ 只报错因与路径；`error.message` 可能带路径但不带内容（Node 的 EACCES 消息只有路径与 errno）。
      gaps.push(`凭据文件读不了：${credentialsFile}（${error instanceof Error ? error.message : String(error)}）`);
      text = '';
    }
    if (text !== '') {
      const fromRefs = refsValueOf(text, CLOUD_KEY_REF);
      if (fromRefs !== null) return { key: fromRefs, source: 'dsh-credentials' };
      const fromRecord = apiKeyRecordOf(text);
      if (fromRecord !== null) return { key: fromRecord, source: 'dsh-credentials' };
      gaps.push(`凭据文件里 refs.${CLOUD_KEY_REF} 与 deepseek* 的 kind: api-key 记录都没有 key（${credentialsFile}）`);
    }
  }

  const detail = gaps.length === 0 ? '' : `；扫描记录：${gaps.join('；')}`;
  throw new DshKeyError(
    `[dsh-config] ${DSH_KEY_MISSING}：云端 provider ${CLOUD_PROVIDER_ID} 的 key 取不到——环境变量 ${CLOUD_KEY_ENV} 未设，且 DSH 凭据里 refs.${CLOUD_KEY_REF} 读不到（**不回退本地、不发明 key**）${detail}`,
    gaps,
  );
}

/** 取 `refs:` 段里 `<ref>: <值>`（缩进 2；值按 `unquote` 口径去引号与注释）。**不打印值**。 */
function refsValueOf(text: string, ref: string): string | null {
  const lines = text.split(/\r?\n/u);
  let inRefs = false;
  for (const line of lines) {
    if (/^refs:\s*$/u.test(line)) {
      inRefs = true;
      continue;
    }
    if (!inRefs) continue;
    if (/^\S/u.test(line)) break;
    const match = new RegExp(`^\\s{2}${ref}:\\s*(.+)$`, 'u').exec(line);
    if (match === null) continue;
    const value = unquote(match[1] as string);
    return value === '' ? null : value;
  }
  return null;
}

/** 取 `records:` 段里 `<deepseek*>:` 下 `kind: api-key` ＋ `key: <值>` 的 key（没有 ⇒ `null`）。 */
function apiKeyRecordOf(text: string): string | null {
  const lines = text.split(/\r?\n/u);
  let inRecords = false;
  let current: string | null = null;
  let kind: string | null = null;
  let key: string | null = null;
  const flush = (): string | null => (kind === 'api-key' && key !== null ? key : null);
  for (const line of lines) {
    if (/^records:\s*$/u.test(line)) {
      inRecords = true;
      continue;
    }
    if (inRecords && /^\S/u.test(line)) {
      inRecords = false;
      const hit = flush();
      if (hit !== null) return hit;
      break;
    }
    if (!inRecords) continue;
    const nameMatch = /^\s{2}([^:\s][^:]*):\s*$/u.exec(line);
    if (nameMatch !== null) {
      const hit = flush();
      if (hit !== null) return hit;
      current = nameMatch[1] as string;
      kind = null;
      key = null;
      continue;
    }
    const field = /^\s{4}(kind|key):\s*(.+)$/u.exec(line);
    if (field === null) continue;
    if (field[1] === 'kind') kind = unquote(field[2] as string);
    if (field[1] === 'key' && current !== null && current.toLowerCase().startsWith(CLOUD_PROVIDER_ID)) key = unquote(field[2] as string);
  }
  return inRecords ? flush() : null;
}

/** profile 命中一条：文件、baseUrl、模型 id（扫过的 gaps 直接写进调用方的同一数组，避免重复登记）。 */
interface ProfileHit {
  readonly file: string;
  readonly baseUrl: string;
  readonly model: string;
}

/** 按 `DSH_PROFILE` → 目录排序扫 profile；第一条能解析出 `local-dsh` 的胜出。 */
function firstProfileConfig(
  options: DshConfigOptions,
  readEnv: (name: string) => string | undefined,
  gaps: string[],
  preferredModel: string | null,
): ProfileHit | null {
  const home = options.home ?? nonEmpty(readEnv('USERPROFILE')) ?? nonEmpty(readEnv('HOME'));
  const root = options.profilesRoot ?? nonEmpty(readEnv(PROFILES_DIR_ENV))
    ?? (home === null ? null : join(home, '.dsh', 'profiles'));
  if (root === null) {
    gaps.push(`profile 扫描跳过：主目录未知（USERPROFILE／HOME 都未设），可给 ${PROFILES_DIR_ENV}`);
    return null;
  }
  if (!existsSync(root)) {
    gaps.push(`profile 根目录不存在：${root}`);
    return null;
  }

  const pinned = nonEmpty(readEnv(PROFILE_ENV));
  let names: readonly string[];
  if (pinned !== null) {
    if (!existsSync(join(root, pinned))) {
      gaps.push(`profile 不存在：${join(root, pinned)}（${PROFILE_ENV}=${pinned} 指定）`);
      return null;
    }
    names = [pinned];
  } else {
    names = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
    if (names.length === 0) {
      gaps.push(`profile 根目录里没有子目录：${root}`);
      return null;
    }
  }

  for (const name of names) {
    const file = join(root, name, 'cordis.yml');
    if (!existsSync(file)) {
      gaps.push(`profile ${name}：没有 cordis.yml（${file}）`);
      continue;
    }
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch (error) {
      gaps.push(`profile ${name}：cordis.yml 读不了（${error instanceof Error ? error.message : String(error)}）`);
      continue;
    }
    const block = blockOf(text, PROVIDER_ID);
    if (block === null) {
      gaps.push(`profile ${name}：cordis.yml 里没有 provider ${PROVIDER_ID}`);
      continue;
    }
    const baseUrl = valueInBlock(block, 'baseURL') ?? valueInBlock(block, 'baseUrl');
    const ids = modelIdsInBlock(block);
    const local: string[] = [];
    if (baseUrl === null) local.push('缺 baseURL');
    if (ids.length === 0) local.push('models 里没有 id');
    if (baseUrl === null || ids.length === 0) {
      gaps.push(`profile ${name}：${PROVIDER_ID} 解析失败（${local.join('、')}）——不猜`);
      continue;
    }
    const picked = pickModel(ids, preferredModel);
    if (ids.length > 1) gaps.push(`profile ${name}：${PROVIDER_ID} 共 ${String(ids.length)} 个模型 id，取 ${picked}`);
    return { file, baseUrl, model: picked };
  }
  return null;
}

/** 多条模型 id 时怎么选：优先 basename 与 `preferredModel`（旧读点 `DSH_LOCAL_MODEL_GGUF`）相同的，否则第一条。 */
function pickModel(ids: readonly string[], preferredModel: string | null): string {
  if (preferredModel !== null) {
    const wanted = baseName(preferredModel);
    const hit = ids.find((id) => baseName(id) === wanted);
    if (hit !== undefined) return hit;
  }
  return ids[0] as string;
}

const baseName = (path: string): string => {
  const at = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/'));
  return at === -1 ? path : path.slice(at + 1);
};

/* ── 最小 YAML 读取（只认本件要的两个键；不做通用 YAML）──────────────────────── */

interface IndentedLine {
  readonly indent: number;
  readonly text: string;
}

/** 取 `key:` 那一行之后的**更深缩进**块（缩进回到同层或更浅即结束）。 */
function blockOf(text: string, key: string): readonly IndentedLine[] | null {
  const lines = text.split(/\r?\n/u);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] as string;
    const trimmed = line.trim();
    if (trimmed !== `${key}:`) continue;
    const indent = line.length - line.trimStart().length;
    const block: IndentedLine[] = [];
    for (let inner = index + 1; inner < lines.length; inner += 1) {
      const child = lines[inner] as string;
      if (child.trim() === '') continue;
      const childIndent = child.length - child.trimStart().length;
      if (childIndent <= indent) break;
      block.push({ indent: childIndent, text: child.trim() });
    }
    return block;
  }
  return null;
}

/** 块里某一层键的值（只取**最浅**那一层，避免把 `models:` 里的同名键当成外层的）。 */
function valueInBlock(block: readonly IndentedLine[], key: string): string | null {
  const at = keyIndent(block, key);
  if (at === null) return null;
  for (const line of block) {
    if (line.indent !== at) continue;
    if (!line.text.startsWith(`${key}:`)) continue;
    const raw = line.text.slice(key.length + 1).trim();
    return unquote(raw);
  }
  return null;
}

/** 块里 `key:` 的缩进（取第一次出现）。 */
function keyIndent(block: readonly IndentedLine[], key: string): number | null {
  for (const line of block) {
    if (line.text.startsWith(`${key}:`)) return line.indent;
  }
  return null;
}

/** `models:` 子块里的全部 `- id: <值>`（保持文件次序）。 */
function modelIdsInBlock(block: readonly IndentedLine[]): readonly string[] {
  const modelsIndent = keyIndent(block, 'models');
  if (modelsIndent === null) return [];
  const start = block.findIndex((line) => line.indent === modelsIndent && line.text.startsWith('models:'));
  if (start === -1) return [];
  const ids: string[] = [];
  for (let index = start + 1; index < block.length; index += 1) {
    const line = block[index] as IndentedLine;
    if (line.indent <= modelsIndent) break;
    const match = /^-\s*id:\s*(.+)$/u.exec(line.text);
    if (match === null) continue;
    const value = unquote((match[1] as string));
    if (value !== '') ids.push(value);
  }
  return ids;
}

/** 去引号与行尾注释（`# …` 前有空白才算注释；`E:\...` 里的反斜杠不受影响）。 */
function unquote(raw: string): string {
  const withoutComment = raw.replace(/\s+#.*$/u, '').trim();
  if (withoutComment.length >= 2) {
    const first = withoutComment[0];
    const last = withoutComment[withoutComment.length - 1];
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) return withoutComment.slice(1, -1).trim();
  }
  return withoutComment;
}
