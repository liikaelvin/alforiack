#!/usr/bin/env node
/**
 * 产品 V2 日志块回归：有 blocks 时不许再落「想不起来了」。
 * 纯对象夹具；不读盘、不起服务、不调模型。
 */
import assert from 'node:assert/strict';
import { v2LogBlockOf } from '../dist/adapters/ui-api.js';

const at = Math.floor(new Date(2026, 11, 2, 22, 57, 43).getTime() / 1000);
const rows = [
  { at: at + 10, who: 'user', text: '今天有点累，想你了' },
  { at: at + 11, who: 'her', text: '怎么累的。' },
];
const store = {
  blocks: [
    { seg: '2026-12-02#睡前', level: '时段', entries: [{ at, text: '用户：今天有点累，想你了' }, { at: at + 1, text: '角色：怎么累的。' }] },
    { seg: '2026-12-02', level: '天', entries: [{ at, text: '用户：今天有点累，想你了' }] },
    { seg: '2026-11-20#睡前', level: '时段', entries: [{ at: at - 10 * 86400, text: '更早的原文' }] },
  ],
};
const text = v2LogBlockOf({ nowSeconds: at }, store, rows, '2026-12-02 22:57:43');
assert.ok(text !== null);
assert.ok(text.includes('这部分记忆被折叠，需要的话请回忆检索。'), text);
assert.ok(!text.includes('｜时段｜'), text);
assert.ok(text.includes('你：今天有点累，想你了'), text);
assert.ok(text.includes('她：怎么累的。'), text);
assert.ok(!text.includes('想不起来了'), text);
assert.ok(!text.includes('摘要'), text);

// 同 level 只取最新；不重复堆同一段
const duplicate = v2LogBlockOf({ nowSeconds: at }, {
  blocks: [
    { seg: '2026-12-01#睡前', level: '时段', entries: [{ at: at - 86400, text: '旧' }] },
    { seg: '2026-12-02#睡前', level: '时段', entries: [{ at, text: '新' }] },
  ],
}, rows, '2026-12-02 22:57:43');
assert.ok(!duplicate.includes('｜时段｜'));
assert.ok(!duplicate.includes('想不起来了'));

// 无 blocks ⇒ 交给旧路，不在本函数里编
assert.equal(v2LogBlockOf({ nowSeconds: at }, { blocks: [] }, rows, '2026-12-02 22:57:43'), null);

console.log('check-prompt-log-v2: PASS');
