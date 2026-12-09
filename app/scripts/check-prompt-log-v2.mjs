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
    { seg: '2026-12-02#深夜', level: '时段', entries: [{ at, text: '用户：今天有点累，想你了' }, { at: at + 1, text: '角色：怎么累的。' }] },
    { seg: '2026-12-02', level: '天', entries: [{ at, text: '用户：今天有点累，想你了' }] },
    { seg: '2026-11-20#深夜', level: '时段', entries: [{ at: at - 10 * 86400, text: '更早的原文' }] },
  ],
};
const text = v2LogBlockOf({ nowSeconds: at }, store, rows, '2026-12-02 22:57:43');
assert.ok(text !== null);
assert.ok(text.includes('……更早的那些，我记不得了。'), text);
assert.ok(!text.includes('｜时段｜'), text);
assert.ok(text.includes('你：今天有点累，想你了'), text);
assert.ok(text.includes('她：怎么累的。'), text);
assert.ok(!/｜\s*想不起来了。/u.test(text), text);
assert.ok(!text.includes('摘要'), text);

// 同 level 只取最新；不重复堆同一段
const duplicate = v2LogBlockOf({ nowSeconds: at }, {
  blocks: [
    { seg: '2026-12-01#深夜', level: '时段', entries: [{ at: at - 86400, text: '旧' }] },
    { seg: '2026-12-02#深夜', level: '时段', entries: [{ at, text: '新' }] },
  ],
}, rows, '2026-12-02 22:57:43');
assert.ok(!duplicate.includes('｜时段｜'));
assert.ok(!/｜\s*想不起来了。/u.test(duplicate));

/* 〔2026-12-09 改判〕**无 blocks 也要给「未整理原文」**（所有者在真机上撞到：新建档还没整理过时
 * 她看不到任何对话历史 ⇒ 同一句开场白反复出现、追问往事答不出）。现在没有块只是没有「块头」，
 * 正文照给；只有「一条聊天记录都没有」才返回 null。 */
const noBlocks = v2LogBlockOf({ nowSeconds: at }, { blocks: [] }, rows, '2026-12-02 22:57:43');
assert.ok(noBlocks !== null && noBlocks.includes('你：今天有点累，想你了'), String(noBlocks));
assert.ok(!noBlocks.includes('｜'), '没有块就不该有块头');
/* 一条聊天行都没有：正文里不该出现对话行（`buildPromptLogBlock` 那一层在更早处就返回 null）。 */
const emptyRows = v2LogBlockOf({ nowSeconds: at }, { blocks: [] }, [], '2026-12-02 22:57:43');
assert.ok(emptyRows === null || !emptyRows.includes('你：'), String(emptyRows));

console.log('check-prompt-log-v2: PASS');
