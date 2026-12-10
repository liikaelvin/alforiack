/**
 * adapters/turn-assembly.ts —— **回合总装（F2）**：轮末把**同一个** `TurnContext` 走完 `atomOf`（判冲击／唤醒并**写回 ctx**）
 * → `writeTurnContext`（`app/runtime/turns/<turn>.json`，留 50 轮）→ `appendAtoms`（`app/runtime/memory.json` 的 `atoms[]`，写后不可改）。
 * 只搬产品件已算出的读数（`s3`／`s6`），**不自算、不补默认值**；`headroom_d` 由 `pipeline.ts` 的 `s6` 算出
 * （`headroomOfDimension`＝`bounds[1] − current`，**候选口径、仓内无出处**，见该函数头注）⇒ 本件逐维搬进 `headrooms`，
 * 冲击判据因此能给出 `true/false`（`null` 不再出现：判不了时 `atomOf` 抛并点名缺哪一维）。**失败真抛**，不静默跳过。
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { stderr } from 'node:process';

import { atomOf, NAMELESS_USER_SPEAKER, type Atom } from '../core/memory/atom.js';
import { TurnContext } from '../core/turn-context.js';
import { writeTurnContext } from '../core/trace-store.js';
import type { PipelineResult } from '../core/pipeline.js';
import type { Snapshot } from '../core/snapshot.js';
import { appendAtoms, type AtomRecord } from './memory-store.js';
import { noteTurnActivity } from './absence-day-wire.js';

/** 真实运行目录（简报口径：`app/runtime/memory.json` 与 `app/runtime/turns/`）。
 *  〔deps-fix〕纯常量搬到 `core/persist/paths.ts`（唯一事实源），本件转发既有导出名。 */
import { RUNTIME_MEMORY_FILE, RUNTIME_TURNS_DIR } from '../core/persist/paths.js';
export { RUNTIME_MEMORY_FILE, RUNTIME_TURNS_DIR };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const producedOf = (result: PipelineResult, segment: string): unknown => { const r = result.readings[segment]; return r !== undefined && r.status === 'produced' ? r.value : undefined; };

/** 轮末回合对象：`turn`＝写回后的断面回合号；`input`＝本轮原样输入；指纹＝写回后断面正文的 sha256（团队构造）。 */
export function turnContextOf(after: Snapshot, result: PipelineResult, sentence: string): TurnContext {
  if (after.turn === null) throw new Error('[turn-assembly] 断面无回合号（turn 缺）⇒ 回合对象造不出（不猜编号）');
  // F1 口径（映射表在 `atom.ts:mapWho`，本件不复制）：用户话 ⇒ `kind:'user'` ＋ **用户名字**
  // （`character.archive.user_name`）。名字可空（建档「你」全部可空）⇒ 空时用中性称呼「你」，
  // 与 `atom.ts:NAMELESS_USER_SPEAKER` 同源、不编具体名字。
  // `speaker` 也写同一名字：`turn-cache-schema.json` 的 `input.who.speaker` 是必含字段（**不是**代码标识符）。
  const rawUserName = typeof after.character.archive?.['user_name'] === 'string' ? after.character.archive['user_name'].trim() : '';
  const userName = rawUserName === '' ? NAMELESS_USER_SPEAKER : rawUserName;
  const input = {
    what: sentence, ...(after.at === null ? {} : { atEpochSeconds: after.at.epochSeconds }),
    who: { kind: 'user', name: userName, speaker: userName },
    where: { weather: after.world.weather ?? null, daypart: after.world.daypart ?? null },
  };
  const ctx = new TurnContext(after.turn, input, createHash('sha256').update(JSON.stringify(after), 'utf8').digest('hex'));
  // `s3`：派生量逐行（`status:'computed'` 才搬；`undetermined` 不搬、不按 0 顶）——`emo_arousal` 是小抄 `arousal` 的取数口。
  const derived = producedOf(result, 's3');
  if (Array.isArray(derived)) for (const row of derived) {
    if (isObj(row) && row['status'] === 'computed' && typeof row['id'] === 'string' && typeof row['value'] === 'number') ctx.setDerived(row['id'], row['value']);
  }
  // `s6`：`push_d` 进 `pushes`（`max push` 的唯一来源）＋ 合成值进 `composed`（`feeling` 的取数口）
  // ＋ **F2 中间量** `headroom_d`／`g(d)`／`Δ_d` 逐维进 `headrooms`／`stiffness`／`deltas`（`r_d` 的判据来源）。
  // 只搬 `s6` 已算出的读数（本件不自算、不补默认值）：`s6` 给 `null` 的格**不写**（该维不入 `r_d`，由 `shock.ts` 记 gap）。
  //
  // 〔R03〕**十维 s6 的落盘面**（改前这里读的是九维时代的 `push`／`values`／`intermediates`，
  // `core/pipeline.ts` 切到 `emotion10` 后 s6 只交 `levels`／`instantSurprise`／`arousal`／`nextState`
  // ⇒ 三个字段全 `undefined` ⇒ `pushes`／`composed` 一个键都不写 ⇒ `core/trace-store.ts:264` 校验抛
  // ⇒ `POST /turn` 500）。现在按**十维产出的真形状**搬，来源是 `PipelineResult.emotion9`
  // （`core/pipeline.ts:1662-1668`，与 `ctx.pushes`／`ctx.headrooms` 同源）：
  // - `pushes` ← `emotion9.pushes`（五个推动维；`emo_relief` 不进 pushes：舒缓不是激活，`pipeline.ts:1328-1333`）；
  // - `composed` ← `s6.levels`（九个持续维）＋ 当轮 `emo_surprise`（瞬时维只在当轮这一份取值里，`pipeline.ts:1356-1358`）；
  // - `headrooms` ← `emotion9.headrooms`（`emotion10.headroomsOf`：朝背离基线那一侧到边界的余量）。
  // 九维旧形状（`push`／`values`／`intermediates`）作为**回退口**保留：段里没有十维读数时才走它（不静默换算法）。
  const emotion = producedOf(result, 's6');
  const emo10 = result.emotion9;
  if (emo10 !== undefined) {
    for (const [dim, value] of Object.entries(emo10.pushes)) if (typeof value === 'number' && Number.isFinite(value)) ctx.setPush(dim, value);
    for (const [dim, value] of Object.entries(emo10.levels)) if (typeof value === 'number' && Number.isFinite(value)) ctx.setComposed(dim, value);
    if (isObj(emotion) && typeof emotion['instantSurprise'] === 'number' && Number.isFinite(emotion['instantSurprise'])) {
      ctx.setComposed('emo_surprise', emotion['instantSurprise']);
    }
    for (const [dim, value] of Object.entries(emo10.headrooms)) if (typeof value === 'number' && Number.isFinite(value)) ctx.setHeadroom(dim, value);
  } else if (isObj(emotion)) {
    const push = emotion['push']; const values = emotion['values']; const intermediates = emotion['intermediates'];
    if (isObj(push)) for (const [dim, s] of Object.entries(push)) {
      if (isObj(s) && s['status'] === 'resolved' && typeof s['value'] === 'number') ctx.setPush(dim, s['value']);
    }
    if (isObj(values)) for (const [dim, v] of Object.entries(values)) if (typeof v === 'number') ctx.setComposed(dim, v);
    if (isObj(intermediates)) for (const [dim, m] of Object.entries(intermediates)) {
      if (!isObj(m)) continue;
      const headroom = m['headroom']; const stiffness = m['g']; const delta = m['delta'];
      if (typeof headroom === 'number' && Number.isFinite(headroom)) ctx.setHeadroom(dim, headroom);
      if (typeof stiffness === 'number' && Number.isFinite(stiffness)) ctx.setStiffness(dim, stiffness);
      if (typeof delta === 'number' && Number.isFinite(delta)) ctx.setDelta(dim, delta);
    }
  }
  return ctx;
}

/** 回合对象 → 一条小抄 ＋ 两个落点（`atomOf` 顺手把 `shock`／`arousal` 写回同一个 ctx）。 */
export interface TurnAtomRecord { readonly atom: Atom; readonly memoryPath: string; readonly atomsTotal: number; readonly turnPath: string; readonly pruned: readonly string[] }

/**
 * 〔① 时间快照〕把「此刻」一行**补进已写好的本轮回合文件**（不改其它格、不新建文件）。
 *
 * 为什么在写完之后补：回合文件由 `recordTurnAtom → writeTurnContext` 一次写成；
 * 这一行是提示词装配的产物，落点同一份文件但来源不同 ⇒ 只做读改写，不搬进 pipeline。
 * 读不到／写不进 ⇒ 返回 gap（不静默、不假装写上了）。
 */
export function stampTurnFileNowText(turnsDir: string, turn: number, nowText: string): { readonly path: string; readonly written: boolean; readonly gap: string | null } {
  const path = join(turnsDir, `${String(turn)}.json`);
  try {
    if (!existsSync(path)) return { path, written: false, gap: '回合文件不在（本件不新建）' };
    const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { path, written: false, gap: '回合文件不是对象' };
    writeFileSync(path, JSON.stringify({ ...(parsed as Record<string, unknown>), nowText }, null, 2), 'utf8');
    return { path, written: true, gap: null };
  } catch (error) {
    return { path, written: false, gap: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * 〔④ 编辑／重生成〕把 `fromTurn`（含）之后的回合文件**先备份再删掉**（截断就必须留副本）。
 *
 * 为什么在 adapter 层：这是"盘上的轮档"操作，不是纯判据；判据在 `core/conversation-edit.ts`。
 * 读不到目录／复制失败 ⇒ 抛（不静默截断，宁可这一轮失败也不丢档）。
 */
export function backupAndTruncateTurns(turnsDir: string, fromTurn: number, backupRoot: string): { readonly backupDir: string; readonly backedUp: readonly string[]; readonly removed: readonly string[] } {
  const backupDir = join(backupRoot, `turns-before-${String(fromTurn)}-${String(Date.now())}`);
  mkdirSync(backupDir, { recursive: true });
  const files = existsSync(turnsDir) ? readdirSync(turnsDir).filter((name) => /^\d+\.json$/u.test(name)) : [];
  const backedUp: string[] = [];
  const removed: string[] = [];
  for (const name of files) {
    const turn = Number(name.replace(/\.json$/u, ""));
    if (!Number.isInteger(turn) || turn < fromTurn) continue;
    writeFileSync(join(backupDir, name), readFileSync(join(turnsDir, name), "utf8"), "utf8");
    backedUp.push(name);
    rmSync(join(turnsDir, name));
    removed.push(name);
  }
  return { backupDir, backedUp, removed };
}
export function recordTurnAtom(ctx: TurnContext, files?: { readonly memoryFile?: string; readonly turnsDir?: string }): TurnAtomRecord {
  const atom = atomOf(ctx); // 判冲击／唤醒并**写回 ctx**（`setShock`／`setArousal` 的产品调用点）
  if (ctx.shock === null) throw new Error('[turn-assembly] 回合对象 shock 未写回（atomOf 应已判并写）⇒ 缓存不完整，报错不落盘');
  ctx.addAtom(atom); // 小抄进回合对象（`atoms[]` 只追加）⇒ 回合缓存里带得走
  // 顺序：先回合缓存、后记忆库 —— 中途失败时重跑同一回合可覆盖同名回合文件，且 `id`（`<turn>#0`）仍可追加。
  const turn = writeTurnContext(files?.turnsDir ?? RUNTIME_TURNS_DIR, ctx);
  const memory = appendAtoms(files?.memoryFile ?? RUNTIME_MEMORY_FILE, [atom as unknown as AtomRecord]);
  noteTurnActivityOrWarn(ctx.input['atEpochSeconds']);
  return { atom, memoryPath: memory.path, atomsTotal: memory.total, turnPath: turn.path, pruned: turn.pruned };
}

/**
 * 〔TASK-ABSENCE-RETENTION〕把这一轮记进**活动日账本**（抗清理：轮档本身会被留 50 轮删掉）。
 * 账本写不进去只报警（stderr），**不让这一轮说话失败**——账本是判定用的摘要，不是这一轮的产物。
 */
function noteTurnActivityOrWarn(at: unknown): void {
  if (typeof at !== 'number' || !Number.isFinite(at)) return; // 时刻本来就不在：不编一个
  const receipt = noteTurnActivity(at);
  if (!receipt.ok) stderr.write(`[turn-assembly] 活动日账本没记上（${receipt.gap ?? '未知原因'}）：缺勤判定仍按账本里已有的日子算\n`);
}
