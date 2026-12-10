/**
 * archive-trash.mjs —— 删掉的档案**先留 30 分钟**（可恢复），过期再真删
 *
 * 所有者 2026-12-09：「改成档案删除冷却。删掉一个角色的档案保留30分钟，这期间可以恢复。」
 *
 * 落点（`product/archives/`）：
 * ```
 * archives/<id>/            在册档案
 * archives/.trash/<id>/     删掉的档案（原样搬过来，目录名仍用 id）
 * archives/.trash/index.json  { schema, items:[{ id, name, deletedAtEpochSeconds }] }
 * ```
 * 为什么保留 `index.json`：恢复时要把「哪个名字、什么时候删的」还回去；目录名带时间戳就还原不出 id
 * （旧实现是 `.trash-<id>-<时间>`，只能人工挖，等于不可恢复）。
 *
 * 边界：
 * - 本件只做「搬目录 ＋ 记账 ＋ 过期清」，**不碰档案内容**；
 * - 过期清理是**真删**（`rmSync recursive`），只在启动、以及每次读列表／删除／恢复时顺带跑；
 * - 恢复回来时索引里的名字由调用方给（这里不猜）。
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** 保留时长：30 分钟（所有者 2026-12-09 裁定）。 */
export const TRASH_RETENTION_SECONDS = 30 * 60;

const TRASH_DIRNAME = '.trash';
const TRASH_INDEX = 'index.json';
const SCHEMA = 'archive-trash/v1';

const dirOf = (archivesDir) => path.join(archivesDir, TRASH_DIRNAME);
const indexPathOf = (archivesDir) => path.join(dirOf(archivesDir), TRASH_INDEX);

/** 读台账（不在／坏 ⇒ 空台账；坏文件不阻断删除）。 */
export function readTrash(archivesDir) {
  const file = indexPathOf(archivesDir);
  if (!existsSync(file)) return { schema: SCHEMA, items: [] };
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    const items = Array.isArray(raw?.items) ? raw.items : [];
    return {
      schema: SCHEMA,
      items: items
        .filter((row) => typeof row?.id === 'string' && row.id !== '' && Number.isFinite(row?.deletedAtEpochSeconds))
        .map((row) => ({ id: row.id, name: typeof row.name === 'string' ? row.name : '', deletedAtEpochSeconds: row.deletedAtEpochSeconds })),
    };
  } catch {
    return { schema: SCHEMA, items: [] };
  }
}

function writeTrash(archivesDir, trash) {
  const dir = dirOf(archivesDir);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(indexPathOf(archivesDir), `${JSON.stringify({ schema: SCHEMA, items: trash.items }, null, 2)}\n`, 'utf8');
}

/** 一个档案还剩多少秒可恢复（≤0 ⇒ 该清了）。 */
export const remainingSecondsOf = (item, nowSeconds) => item.deletedAtEpochSeconds + TRASH_RETENTION_SECONDS - nowSeconds;

/**
 * 把档案搬进回收站（**目录名仍用 id**，便于恢复）。
 *
 * @param nowSeconds 删除时刻（调用方给，本件不读钟）
 * @returns 台账里的那一条
 */
export function moveToTrash({ archivesDir, id, name, nowSeconds }) {
  if (typeof id !== 'string' || id === '') throw new Error('缺档案 id');
  const trash = readTrash(archivesDir);
  const from = path.join(archivesDir, id);
  const to = path.join(dirOf(archivesDir), id);
  if (existsSync(to)) rmSync(to, { recursive: true, force: true }); // 同 id 的旧残壳（理论上不该有）
  if (existsSync(from)) {
    mkdirSync(dirOf(archivesDir), { recursive: true });
    renameSync(from, to);
  }
  const item = { id, name: typeof name === 'string' ? name : '', deletedAtEpochSeconds: nowSeconds };
  writeTrash(archivesDir, { schema: SCHEMA, items: [...trash.items.filter((row) => row.id !== id), item] });
  return item;
}

/** 从回收站搬回来（不在 ⇒ `null`；本条台账记录一并摘掉）。 */
export function restoreFromTrash({ archivesDir, id }) {
  const trash = readTrash(archivesDir);
  const item = trash.items.find((row) => row.id === id);
  if (item === undefined) return null;
  const from = path.join(dirOf(archivesDir), id);
  const to = path.join(archivesDir, id);
  if (existsSync(from)) {
    if (existsSync(to)) rmSync(to, { recursive: true, force: true });
    renameSync(from, to);
  }
  writeTrash(archivesDir, { schema: SCHEMA, items: trash.items.filter((row) => row.id !== id) });
  return item;
}

/**
 * 过期清理：删掉超过保留时长的那些（**真删**），返回被清掉的 id。
 * 台账里但目录已经不在的、目录里有台账没有的——都按「过期／孤儿」一并清掉，别留垃圾。
 */
export function purgeExpired({ archivesDir, nowSeconds }) {
  const dir = dirOf(archivesDir);
  if (!existsSync(dir)) return [];
  const trash = readTrash(archivesDir);
  const keep = [];
  const removed = [];
  for (const item of trash.items) {
    if (remainingSecondsOf(item, nowSeconds) > 0) { keep.push(item); continue; }
    rmSync(path.join(dir, item.id), { recursive: true, force: true });
    removed.push(item.id);
  }
  /* 目录里有、台账里没有的（历史遗留的 `.trash-<id>-<时间>` 也算孤儿）⇒ 一起清。 */
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (keep.some((row) => row.id === entry.name)) continue;
    rmSync(path.join(dir, entry.name), { recursive: true, force: true });
    removed.push(entry.name);
  }
  if (removed.length > 0) writeTrash(archivesDir, { schema: SCHEMA, items: keep });
  return removed;
}

/** 给页面的视图（只报事实：id、名字、删于何时、还剩几秒）。 */
export function trashView(archivesDir, nowSeconds) {
  const trash = readTrash(archivesDir);
  return trash.items
    .map((item) => ({
      id: item.id,
      name: item.name,
      deletedAtEpochSeconds: item.deletedAtEpochSeconds,
      remainingSeconds: remainingSecondsOf(item, nowSeconds),
    }))
    .filter((item) => item.remainingSeconds > 0)
    .sort((a, b) => b.deletedAtEpochSeconds - a.deletedAtEpochSeconds);
}