/**
 * adapters/record-file.ts —— **证据记录的落盘方式**(适配层)
 *
 * 出处:`team/spec-stage1.md` §2 判定 **D(证据来源)**:A、B 可用桩模型证明,C 不能用桩证明。
 * ⇒ 本记录里的 `evidenceSource` 必须**显式写明**这一点,免得桩的回显被当成 C 的证据。
 *
 * 记录是**原样**写出(不做规范化、不改写):判定 A 要做逐字 diff。
 */

import { writeFileSync } from 'node:fs';

/** 写一条证据记录(JSON,UTF-8,末尾换行)。 */
export function writeRecordFile(path: string, record: unknown): void {
  writeFileSync(path, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
}
