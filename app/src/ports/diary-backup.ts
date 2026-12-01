/**
 * ports/diary-backup.ts —— **日记备份端口**（`日记系统.md` §十 L589–716）
 *
 * ## 本件只声明形状（本目录正典判据：`team/spec-stage0.md:41`／`ports/index.ts:3`）
 * 「端口层每个文件只含接口/类型声明与**仅类型**转发；可求值的运行时语句 **0 处**（无常量、无函数、无类）」
 * ⇒ **缺注入的抛错不在这里**（那是消费侧 `core/memory/diary-write.ts`／`core/modules/due-settlement.ts` 的事），
 *   本件一个 `throw` 都不写、一个常量都不定义。
 *
 * ## 裁定（owner 本轮原话，逐字）
 * 「备份：是完整全细节的。角色的日记本她自己可以删改涂抹废弃，而且对她来说涂抹就是替换字符，删掉就是真的删除。
 *  但备份保留了完整的内容和操作痕迹。」「软件是本地运行，密码防君子不防小人，意思一下。」
 * ⇒ 备份＝**完整操作日志**（不是「同一份内容的只追加副本」）；加密用本地单钥匙，不搞公钥基础设施。
 * ⚠️ 资产 `日记系统.md:611` 写的是「**同一份内容的只追加副本**」——与 owner 本轮原话**并列登记、不调和**
 *   （三态纪律：不择优、不改资产；见 `app/reports/h37-backup.md` 首段）。
 *
 * ## 端口面只有一格：`append`
 * - **无解密能力**：本接口（及 `app/src/**` 的任何文件）都**不出现** decrypt —— owner 允许的「一个显式查阅函数」
 *   按窄口径落在**仓库外**的管理操作里（`_tmp/h37/decrypt.mjs` 一类），参数由外部给钥匙，缺则抛。
 * - **只追加**：没有 `read`／`update`／`remove`／`rotate`；轮转口径资产未载（见报告「待处置清单」）。
 * - **不进注入／不进检索／不影响状态**（`日记系统.md` L619）：端口面上没有「读回正文」的方法，
 *   所以本端口无法成为第二输入源（结构性，不靠调用方自律）。
 */

/**
 * 一次**操作事件**的类型（owner 原话「删改涂抹废弃」＋「操作痕迹」逐条落成枚举）：
 * - `write`：写／覆盖正文（`content`＝这次写下去的全文快照）；
 * - `annotate`：批注（正文一字不动，`content`＝带批注后的全文视图）；
 * - `redact`：**涂抹**（owner：「涂抹就是替换字符」⇒ 必须记**替换前原文＋位置＋替换后的样子**）；
 * - `strike`：划掉（`日记系统.md` L199「不是第四态,是「有内容」上的一个标记」）⇒ 正文不变，只记标记后的全文；
 * - `delete`：**删除**（活体真删，不可逆）⇒ `content`＝**删除前全文**（恢复的唯一来源）；
 * - `privacy`：私密标记（L202「标记为私密」）⇒ `content`＝标记后的全文快照。
 */
export type DiaryBackupEvent = 'write' | 'annotate' | 'redact' | 'strike' | 'delete' | 'privacy';

/** 被替换掉的那一段：**位置**（`[start, end)` 半开区间，按码点）＋**替换前原文**。 */
export interface DiaryBackupSpan {
  readonly start: number;
  readonly end: number;
  readonly text: string;
}

/**
 * 一条备份记录（**一行一条 JSONL**，落盘前整体加密；明文字段只活在这里与调用方之间）。
 * - `at`：事件时刻（epoch 秒，与仓内 `when`／`lastSeenAt` 同一口径；**由调用方给**，端口不读钟）；
 * - `dayKey`：`YYYY-MM-DD` 日键（**是明文进密文**，与文件名解耦：文件名不含日键，见 `adapters/diary-vault.ts`）；
 * - `content`：全文快照（`delete` 例外，见上：删除前全文）；
 * - `actor`：恒 `'system'`（`日记系统.md` L610「作者＝系统」；她写不了备份）。
 */
export interface DiaryBackupRecord {
  readonly at: number;
  readonly event: DiaryBackupEvent;
  readonly dayKey: string;
  readonly content: string;
  readonly actor: 'system';
  /** `redact`／`strike` 专用：被替换掉的那一段原文＋位置（**代替丢弃**：删掉的不进活体，进备份）。 */
  readonly replaced?: DiaryBackupSpan;
  /** `redact`／`strike` 专用：**替换后那一段的样子**（她对涂抹的理解就是字符替换）。 */
  readonly replacement?: string;
}

/** 备份端口：**只追加**，且没有任何解密／读回形状。 */
export interface DiaryBackup {
  append(record: DiaryBackupRecord): void;
}
