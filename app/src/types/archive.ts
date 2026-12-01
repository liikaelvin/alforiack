/**
 * archive.ts —— **档案**的形状(纯类型)
 *
 * 出处:`team/spec-stage2-appendix.md` §5(区块清单 `档案编译规范` §2.2–2.7)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */

/** 区块 id(9 个;`admin` 已删,故不在此列)。
 *  ⚠️ 原为权限层口径,现为飞升即堕落(2026-10-15 所有者裁定):此处 `admin` 指**旧区块名**,不是一层权限/一种身份。 */
export type ArchiveBlockId =
  | 'identity'
  | 'user'
  | 'trait'
  | 'drive'
  | 'safe_rules'
  | 'self_concept_seed'
  | 'notice_whitelist'
  | 'address_terms'
  | 'baseline_seed'
  /** 〔R56〕关系锚点「TA是你的什么人」（标签式 ≤3 条）。**她把他定位成什么**——与「你是TA的什么人」分开：
   *  后者不进档案，进**认知层**（`team/spec-address-frame.md` §五）。 */
  | 'relation_anchor';

/** 必需区块(缺 ⇒ 编译期直接拒绝)。 */
export type RequiredBlockId = 'trait' | 'identity' | 'notice_whitelist' | 'address_terms';

/** 可选区块(缺省＝空;**不许给默认值**)。 */
export type OptionalBlockId = Exclude<ArchiveBlockId, RequiredBlockId>;

/**
 * 档案(宿主从文件读入)。
 * - **自由散文**区块:`trait` / `identity` / `user` / `drive`(给抽取器读);
 * - **半结构化**区块:`notice_whitelist` / `address_terms` / `safe_rules`(形状由规格给、内容自由)。
 *   ⇒ 这里用字符串数组承载「一条一行」的半结构化区块,用字符串承载散文。
 */
export interface ArchiveInput {
  /** 区块正文(散文＝字符串;半结构化＝一行一条的字符串数组)。 */
  readonly blocks: Readonly<Partial<Record<ArchiveBlockId, string | readonly string[]>>>;
}
