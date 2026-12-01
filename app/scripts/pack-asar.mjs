#!/usr/bin/env node
/**
 * 最小 asar 打包器（零依赖，复刻 @electron/asar 的写盘格式）
 *
 * 为什么需要它：DSH 那个 Electron 主程序带 `OnlyLoadAppFromAsar` 保险丝
 *   ⇒ `resources/app/` 目录会被**忽略**，只认 `resources/app.asar`
 *   ⇒ 拿它做壳必须先把我们的 app 目录打成 asar
 *
 * 用法：node app/scripts/pack-asar.mjs <app目录> <输出.asar>
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const align = (n) => (n + 3) & ~3;

function pickUInt32(value) {
  const payload = Buffer.alloc(4);
  payload.writeUInt32LE(value, 0);
  const out = Buffer.alloc(8);
  out.writeUInt32LE(4, 0);          // payload 长度
  payload.copy(out, 4);
  return out;
}

function pickString(text) {
  const bytes = Buffer.from(text, 'utf8');
  const payloadLen = 4 + align(bytes.length);
  const payload = Buffer.alloc(payloadLen);
  payload.writeUInt32LE(bytes.length, 0);
  bytes.copy(payload, 4);
  const out = Buffer.alloc(4 + payloadLen);
  out.writeUInt32LE(payloadLen, 0);
  payload.copy(out, 4);
  return out;
}

function walk(dir, base, files, order) {
  const entries = readdirSync(dir).sort();
  const node = { files: {} };
  for (const name of entries) {
    const full = path.join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      node.files[name] = walk(full, base, files, order);
    } else {
      const rel = path.relative(base, full).split(path.sep).join('/');
      node.files[name] = { size: stat.size, offset: 'PLACEHOLDER' };
      files.push({ rel, full });
      order.push(rel);
    }
  }
  return node;
}

const [appDir, outFile] = process.argv.slice(2);
if (appDir === undefined || outFile === undefined) {
  console.error('用法：node app/scripts/pack-asar.mjs <app目录> <输出.asar>');
  process.exit(2);
}

const contents = [];
const order = [];
const tree = walk(path.resolve(appDir), path.resolve(appDir), contents, order);

// 先把 header 算出来（offset 用占位），再按实际文件顺序回填
const fileBuffers = contents.map((entry) => readFileSync(entry.full));
let offset = 0;
const byRel = new Map();
for (let i = 0; i < contents.length; i += 1) {
  byRel.set(contents[i].rel, { offset, size: fileBuffers[i].length });
  offset += fileBuffers[i].length;
}
const assign = (node, prefix) => {
  for (const [name, child] of Object.entries(node.files)) {
    const rel = prefix === '' ? name : `${prefix}/${name}`;
    if (child.files !== undefined) { assign(child, rel); continue; }
    const info = byRel.get(rel);
    if (info === undefined) throw new Error(`内部错误：找不到 ${rel}`);
    child.offset = String(info.offset);
    child.size = info.size;
  }
};
assign(tree, '');

const headerJson = JSON.stringify(tree);
const headerPickle = Buffer.concat([pickUInt32(headerJson.length), pickString(headerJson)]);
// 说明：pickUInt32 里已经写了 payload 长度；这里按 @electron/asar 的写法拼：sizePickle + headerPickle
const sizePickle = pickUInt32(headerPickle.length);
const header = Buffer.concat([sizePickle, headerPickle]);

writeFileSync(outFile, Buffer.concat([header, ...fileBuffers]));
console.log(`[pack-asar] ${appDir} ⇒ ${outFile}：${contents.length} 个文件，header ${header.length} B，总 ${header.length + offset} B`);
