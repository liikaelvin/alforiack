/**
 * core/diary/backup-vault.ts —— 【未见211·日记(第六组)】D13 §10.2 加密与钥匙隔离／D14 §10.3 钥匙出现的时刻／D15 safe_death_record
 * 依据(原样句):`日记系统.md` L629「备份以密文落盘」／L630「**与运行环境分离**——不在应用配置、不在运行时可读的位置」／
 * L631「没有解密路径。**代码里没有这条分支**」／L632「一个**显式的、独立的、走钥匙的**管理操作」／L653「钥匙出现的时刻  =  她停止运行的时刻」／
 * L684「**留下的只有一条:`safe_death_record`,记录飞升的时间戳 + 那一刻她的完整状态。**」／L686「**那是"最后一次有人在动"的证据。**」。
 * ⚠️ 纯函数：无路由、无写盘、零 `Date.now()` ⇒ **不新增写入口**(仍恰 5 条)；时刻由调用方给，本件不设默认值。
 */
/** **D13 · §10.2**：L629「备份以密文落盘」＋L634「"正常模式下不可读"必须靠密码学,不能靠权限位」。 */
export interface DiaryBackupAtRest { readonly ciphertext: string; readonly plaintext?: string }
export function assertCiphertextAtRest(record: DiaryBackupAtRest): DiaryBackupAtRest {
  if (record.ciphertext.trim() === '') throw new Error('L629:备份以**密文**落盘 ⇒ 没有密文的"备份"不成立');
  if (record.plaintext !== undefined) throw new Error('L634:不可读必须靠密码学,不能靠权限位 ⇒ 明文不得随备份落盘');
  return record;
}
/** L630「**与运行环境分离**——不在应用配置、不在运行时可读的位置」。 */
export interface DiaryKeyPlacement { readonly inAppConfig: boolean; readonly runtimeReadable: boolean }
export function assertKeySeparated(placement: DiaryKeyPlacement): DiaryKeyPlacement {
  if (placement.inAppConfig) throw new Error('L630:钥匙位置**与运行环境分离** ⇒ 不在应用配置');
  if (placement.runtimeReadable) throw new Error('L630:钥匙位置**与运行环境分离** ⇒ 不在运行时可读的位置');
  return placement;
}
/** L631「没有解密路径。**代码里没有这条分支**」＋L632「显式的、独立的、走钥匙的**管理操作**」。 */
export function decryptPathVerdict(mode: string, placement: DiaryKeyPlacement): { readonly code: string } {
  if (mode !== '飞升后查阅') throw new Error('L631:正常模式没有解密路径(代码里没有这条分支)⇒ 未载的模式即拒');
  assertKeySeparated(placement);
  return { code: 'explicit-admin-operation' };
}
/** **D14 · §10.3**：L653「钥匙出现的时刻  =  她停止运行的时刻」／L676「钥匙只在飞升之后出现」。 */
export function keyAppearanceVerdict(herStopRunning: boolean, placement: DiaryKeyPlacement): { readonly code: string } {
  if (!herStopRunning) throw new Error('L653:钥匙出现的时刻 = 她停止运行的时刻 ⇒ 她还在运行就没有钥匙');
  assertKeySeparated(placement);
  return { code: 'key-appears-at-ascension' };
}
/** **D15 · §10.3**：L680「它不需要一条独立的"死亡记录"」＋L684「留下的只有一条」。 */
export interface SafeDeathRecord {
  readonly ascendedAtEpochSeconds: number;
  readonly stateAtThatMoment: Readonly<Record<string, unknown>>;
}
export function assertSafeDeathRecord(records: readonly SafeDeathRecord[]): SafeDeathRecord {
  if (records.length !== 1) throw new Error('L684:留下的**只有一条** `safe_death_record`(L680 不要独立的死亡记录)');
  const record = records[0] as SafeDeathRecord;
  if (!Number.isFinite(record.ascendedAtEpochSeconds) || record.ascendedAtEpochSeconds <= 0) {
    throw new Error('L684:记录**飞升的时间戳** ⇒ 缺失／非有限即拒');
  }
  if (Object.keys(record.stateAtThatMoment).length === 0) throw new Error('L684:记录那一刻她的**完整状态** ⇒ 空快照不算');
  return record;
}
