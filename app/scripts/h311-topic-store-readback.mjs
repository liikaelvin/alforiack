#!/usr/bin/env node
/**
 * app/scripts/h311-topic-store-readback.mjs —— **话题库读盘打印**（H311 重启模拟的「新进程」侧）
 *
 * 用途：`app/scripts/h311-topic-store-check.mjs` 起一个**独立子进程**跑本件，证明「新进程读盘能还原库」。
 * 只读：`readTopicStore(file)`（坏文件 ⇒ 抛，不清空）→ 打印 JSON 读数（pid／文件／桩／entries／未成条池／太泛池）。
 *
 * 用法：`node app/scripts/h311-topic-store-readback.mjs --file <path> [--json]`
 * 退出码：0＝读到（文件不存在也算读到空库，读数里 `exists:false`）；1＝坏文件（原样透出错误）。
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;

const argOf = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? fallback : process.argv[at + 1];
};

const file = argOf('file', 'app/runtime/topic-store.json');

try {
  const { readTopicStore, TOPIC_STORE_DISK } = await import(dist('adapters/topic-store-file.js'));
  const read = readTopicStore(file);
  const store = read.store;
  const reading = {
    pid: process.pid,
    file: read.file,
    exists: read.exists,
    chars: read.chars,
    version: TOPIC_STORE_DISK.version,
    kind: TOPIC_STORE_DISK.kind,
    pegs: store.pegs.map((node) => ({
      peg: node.peg,
      topic: node.topic,
      entries: node.entries.map((entry) => ({ ...entry, sentences: [...entry.sentences] })),
    })),
    unpegged: { items: store.unpegged.items.map((item) => ({ ...item, sentences: [...item.sentences] })), expireAt: store.unpegged.expireAt },
    pending: store.tooGenericPool.items,
    store,
  };
  process.stdout.write(`${JSON.stringify(reading)}\n`);
} catch (error) {
  process.stderr.write(`READBACK-FAIL ${file}: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
