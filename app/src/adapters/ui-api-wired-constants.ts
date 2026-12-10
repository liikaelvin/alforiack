/**
 * adapters/ui-api-wired-constants.ts —— 真入口的产品落点常量与「到期结算」注入契约。
 *
 * 从 `ui-api-wired.ts` 按职责拆出：只有常量字面量、注入键表、缺注入错误与断言、来源读数形状；
 * 装配逻辑不在这里（见 `ui-api-wired-signal-bridge.ts`）。值与原文件逐字相同。
 */
/** 缓存根（一个片区＝一个文件 `<owner>.json`；形状见 `core/cache/partition.ts`）。 */
export const MAIN_CACHE_ROOT = 'app/runtime/cache';
/**
 * 〔R2／h34〕结算账本根（工作区根相对）＝**装配侧决定的产品落点**。
 * 模块侧已无缺省（`core/modules/due-settlement.ts` 的 `DEFAULT_SETTLEMENT_ROOT` 已删，缺 `root` 即抛）
 * ⇒ 这一格由本层给；自跑／仪器仍可经 `config.settlementRoot` 指到临时目录。
 * 该路径不是本层新造：`app/runtime/settlement/` 已是既有落点，`app/scripts/soak.mjs` 同此路径。
 */
export const PRODUCT_SETTLEMENT_ROOT = 'app/runtime/settlement';
/**
 * 〔R2／h34〕记忆库落点（工作区根相对）＝**装配侧决定的产品落点**，
 * 与 `app/data/refresh-config.json` 的 `memoryFile` 同值（模块侧已无缺省）。
 */
export const PRODUCT_MEMORY_FILE = 'app/runtime/memory.json';
/**
 * 〔H39·FC〕**记忆段（链上第 8 段 `memory-write`）为什么仍然没被喂**——三格入参逐格写「缺依据在哪」。
 *
 * 依据：审计 `h39-C.md:16`（①-2）与 `:40`（第 2 项）：本层 `inputs` 只喂 `wall`／`emotion`／`affection`／`expression`
 * 四格，`memory-write` 一格都没有 ⇒ 该段在真盘三轮**全 `missing`**，守卫 `notProduced` 恒非空；
 * 审计同时写明「来源须是真实记忆库件／已批表，**不许发明 id**」。
 *
 * 本单逐格查证的结果：**三格都拿不到有依据的值**（下面每条带出处）。按「不自定数值／不自造 id」的纪律，
 * 本层**不注入**、也不拿缺字段的数组冒充 `MemoryEntry[]`；改成在装配点把缺什么**具名**交出来
 * （`memoryWriteInjectionBlockers()` → 建桥时一行日志；段体自己的 `gaps` 只有「调用方未给」这一句，看不出为什么）。
 * ⇒ 该段仍是 `missing`，但「为什么缺」现在有装配面的读数；补值属所有者裁定（见 `app/reports/h39-FC.md` §③ 待归属 3）。
 */
export const MEMORY_WRITE_INJECTION_BLOCKERS: readonly string[] = [
  'library：产品记忆库 `app/runtime/memory.json` 的条目是 legacy 形状（`id`／`text`／`useCount`／`useEpochSeconds`／'
    + '`memoryType`／`quote`／`pending`），缺 `MemoryEntry` 必填的 `createdAtEpochSeconds`／`lastUsedAtEpochSeconds`／'
    + '`activation`（该文件自己的 `pending` 就写着「写入时刻推不出」「统一初始激活值未标定」；形状见 '
    + '`src/types/memory.ts` 的 `MemoryEntry`，初始化侧同一条见 `src/core/init/memory-seed.ts` 的 `PENDING_*`）'
    + ' ⇒ 拿它当 `library` 就是拿缺字段的数组冒充 `MemoryEntry[]`（本层不这么干）',
  'id：**没有权威来源**。产品写入口只从调用方拿 `id`（`src/core/memory/handlers/memory.ts` 的 `inputs.id`）；'
    + '`mem-seed-N` 是初始化种子号（`src/core/init/memory-seed.ts` 的 `SEED_ID_PREFIX`），不是写入号；'
    + '入口这一层手里只有 `messageId`（消息身份，不是记忆 id 命名空间）⇒ 自造 id 被审计明文禁止（`h39-C.md:40`）',
  'initialActivation：**统一初始激活值未标定**。`初始化清单.md` L392「统一初始激活值的数（标定期）」；'
    + '`app/data/preset-library.json` 的 `initialActivation: null` ＋ `activationStatus: 数值待标定`；'
    + '`src/core/init/memory-seed.ts` 的 `PENDING_ACTIVATION` 同一句 ⇒ 本层不取数（不自定数值）',
];
/** 上面那份缺口的**只读副本**（装配点／判据读它；防止调用方改到常量本身）。 */
export function memoryWriteInjectionBlockers(): readonly string[] { return [...MEMORY_WRITE_INJECTION_BLOCKERS]; }
/**
 * 〔H35·F2〕日记正文落点（工作区根相对）＝**装配侧决定的产品落点**。
 * **搬家不新造**：字面值与 `core/memory/diary-write.ts` 原常量 `RUNTIME_DIARY_DIR` 逐字相同
 * （`app/runtime/diary`）；模块侧那一格按 F4 删自定位后，本层是唯一来源。
 */
export const PRODUCT_DIARY_DIR = 'app/runtime/diary';
/**
 * 〔H37〕**日记保险库落点**（工作区根相对）＝装配侧决定的产品落点。
 * 与日记正文**不同域**（`日记系统.md` L271「**独立的加密存储**」／L264「它有自己的存储域」）：
 * 落 `app/runtime/.vault/`（点号目录：不与 `app/runtime/diary/**` 混放，也不进任何注入／检索面）。
 * 文件名与密文格式全在适配器侧（`adapters/diary-vault.ts`：单文件 `vault.log`、AES-256-GCM）——
 * **本层只给这一个目录字符串**，不自定位、不猜钥匙在哪（〔H37b〕密钥＝世界种子倒序派生，本层只把状态文件路径交给适配器）。
 */
export const PRODUCT_VAULT_DIR = 'app/runtime/.vault';
/**
 * 〔H35·F2〕轮档落点（`<turnsDir>/<turn>.json`）＝装配侧决定的产品落点。
 * 字面值与 `adapters/turn-assembly.ts:RUNTIME_TURNS_DIR` 逐字相同（`app/runtime/turns`）；
 * 〔H35·F1〕main 的 `MainDeps.artifacts.turnsDir` 由本层注入，模块侧不再自己找路径。
 */
export const PRODUCT_TURNS_DIR = 'app/runtime/turns';
/** `/turn` 的缓存片区名：本轮的产物落 `app/runtime/cache/turn.json`。 */
export const TURN_PARTITION = 'turn';

/**
 * 〔H35·F2〕`createDueSettlement` 的**注入面**（与 `core/modules/due-settlement.ts:DueSettlementOptions`
 * 上的必注入键同名同序；键集不是本层发明——逐条对应 `requireInjected(...)` 的点名串）。
 * 〔H96·sd〕**九格 → 十一格**：追加 `settleSleepFile`（长睡眠结算实现体）与 `sleepParams`
 * （`app/data/sleep-params.json` 读后注入）。`settleDayBoundaryFile` 仍在表里但已是**死注入**
 * （`erosion` runner 退役，模块侧不再有调用点）——保留只为不动这张表的既有契约。
 */
export const SETTLEMENT_INJECTION_KEYS = [
  'root',
  'cacheRoot',
  'dayCut',
  'lifecycleParams',
  'memoryFile',
  'subconsciousFile',
  'mergeInterruptedScenes',
  'settleDayBoundaryFile',
  'diaryDir',
  'settleSleepFile',
  'sleepParams',
] as const;
export type SettlementInjectionKey = (typeof SETTLEMENT_INJECTION_KEYS)[number];

/**
 * 〔H35·F2〕**装配侧缺注入 ⇒ 启动即抛并点名**（不回退默认值、不自读配置）。
 * 与模块侧的 `MissingInjectionError` 分开：这一条是「装配自己少装了一格」，
 * 抛在建桥那一句之前，因此**启动即可见**（不拖到第一次跨日结算）。
 */
export class MissingWiredInjectionError extends Error {
  /** 缺的是哪一格（`createDueSettlement.<键>`）。 */
  readonly field: string;
  /** 这一批里**所有**缺的格（一次报全，免得挤牙膏式重跑）。 */
  readonly missing: readonly string[];
  constructor(missing: readonly SettlementInjectionKey[]) {
    const fields = missing.map((key) => `createDueSettlement.${key}`);
    super(
      `[ui-api-wired] 缺注入 ${fields.join('／')}：装配点（本文件）必须把 createDueSettlement 的九格装齐；`
        + '缺格不跑半步、不拿默认值顶、不回头让模块自读配置',
    );
    this.name = 'MissingWiredInjectionError';
    this.field = fields[0] ?? '';
    this.missing = fields;
  }
}

/**
 * 〔H35·F2〕九格齐不齐：缺任一格 ⇒ 抛 `MissingWiredInjectionError` 并**一次点名全部**缺格。
 * 判据（`_tmp/h35b/**`）与装配点走**同一个函数**——少一格就真抛，不是只在报告里写。
 */
export function assertSettlementInjections(
  resolved: Readonly<Partial<Record<SettlementInjectionKey, unknown>>>,
): void {
  const missing = SETTLEMENT_INJECTION_KEYS.filter((key) => {
    const value = resolved[key];
    return value === undefined || value === null;
  });
  if (missing.length > 0) throw new MissingWiredInjectionError(missing);
}

/** 〔H35·F2〕九格注入的**来源读数**（每格的值从哪来；随三条生命周期路由的响应回交，核验不用猜）。 */
export interface SettlementInjectionReadout {
  readonly key: SettlementInjectionKey;
  /** `config`＝调用方注入／`product-constant`＝装配侧产品常量／`data-file`＝数据件读后注入／`impl`＝实现体引用。 */
  readonly source: 'config' | 'product-constant' | 'data-file' | 'impl';
  /** 数据件／实现体的具体出处（没有就写 `null`，不填占位字串）。 */
  readonly from: string | null;
}
