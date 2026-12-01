#!/usr/bin/env node
/**
 * app/verify/parse-guard.mjs —— **解析条数护栏**（团队规则 L-57 / R9）
 *
 * 为什么需要它：**空集合会让所有「每一条」式断言自动通过**。
 * 实测事故：本目录的 `check-expert-methods.mjs` 第一版在 CRLF 文本上解析出 **0 条**，
 * 于是「每条都有唯一主等级」「每条都有锚点」等断言**全部真空 PASS**。
 *
 * 规矩：凡「解析 ＋ 逐条校验」的脚本，**必须先断言解析条数 > 0（或等于预期）**；
 * 否则**整轮判定为无效**。本护栏直接以退出码 1 终止该轮，避免「无效」被读成「通过」。
 *
 * 用法：
 *   import { assertParseCount } from './parse-guard.mjs';
 *   assertParseCount('methods-01 条目', entries.length, undefined);  // 只要求 > 0
 *   assertParseCount('已批准数值', values.length, 22);               // 要求 === 22
 */

/**
 * 断言解析条数。0 条、或与预期不符 ⇒ 打印 INVALID 并以退出码 1 终止。
 * @param {string} round 轮次/对象说明
 * @param {number} actual 实际解析条数
 * @param {number|undefined} expected 预期条数（不给则只要求 > 0）
 * @returns {true} 通过时返回 true（便于调用处继续）
 */
export function assertParseCount(round, actual, expected) {
  if (!Number.isInteger(actual) || actual <= 0) {
    console.log(`INVALID  ${round} — 解析出 ${actual} 条 ⇒ 该轮判定为【无效】(L-57/R9:0 条等于全项真空通过)`);
    process.exit(1);
  }
  if (expected !== undefined && actual !== expected) {
    console.log(`INVALID  ${round} — 解析条数 ${actual} ≠ 预期 ${expected} ⇒ 该轮判定为【无效】(L-57/R9)`);
    process.exit(1);
  }
  console.log(`GUARD    ${round} — 解析条数 = ${actual}（单位：条）⇒ 该轮有效${expected === undefined ? '' : `（＝预期 ${expected}）`}`);
  return true;
}
