#!/usr/bin/env node
/**
 * app/scripts/check-offline-absence.mjs —— 〔TASK-OFFLINE-GAP-ABSENCE〕**离线空窗：不补演，按天记「对方不在」**
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json`）：
 *   node app/scripts/check-offline-absence.mjs
 * 末行：`OFFLINE-ABSENCE PASS checks=N` / `OFFLINE-ABSENCE FAIL ...`
 *
 * 判据（对应 H2／H3／H4／H5）：
 * - H2：离线 N 天再上线 ⇒ `memory.json:entries[]` 里**一天一条**「当天没有对话内容，对方不在。」；
 * - H3：**没有补演事件**——不出现「去睡觉了。」「醒了。」这类补演产物；`core/catchup/**` 引擎已删（源码面核）；
 * - H4：空窗天数＝`ceil(秒 / daySeconds)`；同一对通知到达顺序对调，记录逐位相同（幂等）；
 * - H5：产品副本里走一遍「关掉 → 拨钟 N 天 → 重开」：两轮 `/turn` 都 200、`snapshot`／`diary`／`memory`／
 *   `turns`／`chat-log` 都在、无「尚未写档案」。
 *
 * 模型口＝确定性桩（离线、不联网）；副本只写 `_tmp/offline-absence-run/**`。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const RUN = join(ROOT, '_tmp/offline-absence-run');
const distOf = (rel) => pathToFileURL(join(ROOT, 'app', 'dist', rel)).href;

let bad = 0;
let checks = 0;
const check = (label, cond, detail = '') => {
  checks += 1;
  if (cond) console.log(`  ok  ${label}`);
  else { bad += 1; console.log(`  FAIL ${label}${detail === '' ? '' : ` ${detail}`}`); }
};

/* ── 夹具（与 `_tmp/payload.json` 同形；本件自带，不依赖 _tmp） ── */
const PAYLOAD = {
  blocks: {
    identity: '名字：未命名\n生理性别：女\n创生日期：2026-12-04\n创生年龄：20 岁',
    trait: 'S1：很怕被丢下',
    notice_whitelist: ['日常起居', '情绪起伏', '关系变化'],
    address_terms: ['你', '你', '未命名'],
  },
  world: { nature: '山地', civ: '城市' },
  preset: { bits: 'RLRLRLRL' },
  archive: { name: '未命名', self_claim: '未命名', birthday: '2026-12-04', user_name: '', user_gender: '', user_birth_month: '' },
  prose: '',
};

const DAY = 86_400;
const T0 = 1_796_611_200; // 2026-12-07 前后（固定，不用真实钟）

async function main() {
  /* ── 0. 纯函数：天数的口径与幂等 ── */
  const gap = await import(distOf('core/absence/gap.js'));
  const settle = await import(distOf('core/absence/blank-settle.js'));
  const { loadLifecycleParams } = await import(distOf('core/hibernate.js'));
  const params = loadLifecycleParams(join(ROOT, 'app/data/lifecycle-params.json'));
  const ABS_TEXT = '当天没有对话内容，对方不在。';
  check('H4 文案唯一（action.ts:ACTION_TRACES.absence）', gap.ABSENCE_DAY_TEXT === ABS_TEXT, gap.ABSENCE_DAY_TEXT);
  check('H4 整 3 天 ⇒ 3 条', gap.absenceDaysOf({ from: T0, to: T0 + 3 * DAY, daySeconds: DAY }).length === 3);
  check('H4 3 天零 2 小时 ⇒ 4 条（尾巴也算一天）', gap.absenceDaysOf({ from: T0, to: T0 + 3 * DAY + 7200, daySeconds: DAY }).length === 4);
  check('H4 同一空窗 ⇒ id 逐位相同（幂等）', JSON.stringify(gap.absenceDaysOf({ from: T0, to: T0 + 3 * DAY, daySeconds: DAY })) === JSON.stringify(gap.absenceDaysOf({ from: T0, to: T0 + 3 * DAY, daySeconds: DAY })));
  check('H4 空窗为 0 ⇒ 0 条', gap.absenceDaysOf({ from: T0, to: T0, daySeconds: DAY }).length === 0);
  {
    const n = [
      { id: 'world.blank.begin', payload: { at: T0 } },
      { id: 'world.blank.end', payload: { at: T0 + 3 * DAY } },
    ];
    const a = settle.settleBlank({ notifications: n, params });
    const b = settle.settleBlank({ notifications: [...n].reverse(), params });
    check('H4 通知到达顺序对调 ⇒ 记录逐位相同', JSON.stringify(a.days) === JSON.stringify(b.days) && a.fingerprint === b.fingerprint);
    check('H4 结算读数里 days 与记录条数一致', a.gap.mode === '空窗' && a.days.length === 3);
    check('H3 结算不再带「补演」分支（无 catchup/coarsened 字段）', !('catchup' in a) && !('coarsened' in a));
  }

  /* ── H3：补演引擎在源码里已删 ── */
  const srcRoot = join(ROOT, 'app/src');
  check('H3 core/catchup 目录已删', !existsSync(join(srcRoot, 'core/catchup')));
  check('H3 产品代码不再 import catchup', (() => {
    const files = [];
    const walk = (dir) => { for (const e of readdirSync(dir, { withFileTypes: true })) { const f = join(dir, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.ts')) files.push(f); } };
    walk(srcRoot);
    return files.every((f) => !/from '\.\/catchup\/|from '\.\.\/catchup\/|from '\.\.\/\.\.\/core\/catchup\//u.test(readFileSync(f, 'utf8')));
  })());

  /* ── H5：产品副本「关掉 → 拨钟 N 天 → 重开」 ── */
  rmSync(RUN, { recursive: true, force: true });
  mkdirSync(join(RUN, 'app/runtime/cache'), { recursive: true });
  mkdirSync(join(RUN, 'app/runtime/turns'), { recursive: true });
  mkdirSync(join(RUN, 'app'), { recursive: true });
  cpSync(join(ROOT, 'app/data'), join(RUN, 'app/data'), { recursive: true });
  cpSync(join(ROOT, 'prompts'), join(RUN, 'prompts'), { recursive: true });
  process.chdir(RUN);

  let now = T0;
  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: now }) };
  const { buildAllRoutes } = await import(distOf('adapters/ui-api-all.js'));
  const { startLocalService } = await import(distOf('adapters/local-service.js'));
  const { createPluginHost } = await import(distOf('core/plugin/index.js'));
  const { buildSelfConfig } = await import(distOf('cli/ui-shell-self.js'));
  const fake = { async complete() { return '嗯，我在听。'; } };
  const baseConfig = (session) => ({
    host: createPluginHost({ nowEpochSeconds: () => clock.now().epochSeconds }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: 'offline-absence-check',
    extraction: JSON.parse(readFileSync('app/data/extraction.sample-recorded.json', 'utf8')),
    registry: JSON.parse(readFileSync('app/data/parameters.json', 'utf8')).parameters,
    independentSetCount: 8,
    session,
    llm: fake,
    clock,
    ...buildSelfConfig(JSON.parse(readFileSync('app/data/stage5-run-a.json', 'utf8')), clock.now().epochSeconds),
    serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1',
  });
  const call = async (base, method, path, body) => {
    const r = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json', authorization: 'Bearer fake' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await r.text();
    let parsed = null; try { parsed = JSON.parse(text); } catch { /* 原样 */ }
    return { status: r.status, body: parsed, text };
  };
  const emptySession = { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null };

  /* 第一次：建档 ＋ 第 1 轮 */
  const s1 = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: 'fake', pairingCode: 'fake', routes: buildAllRoutes(baseConfig(emptySession)) });
  const b1 = `http://127.0.0.1:${String(s1.address()?.port ?? 0)}`;
  check('H5 第 1 次 /app/open 200', (await call(b1, 'GET', '/app/open')).status === 200);
  check('H5 init/archive 200', (await call(b1, 'POST', '/init/archive', PAYLOAD)).status === 200);
  check('H5 init/compile 200', (await call(b1, 'POST', '/init/compile', {})).status === 200);
  check('H5 init/confirm 200', (await call(b1, 'POST', '/init/confirm', { atEpochSeconds: clock.now().epochSeconds })).status === 200);
  const t1 = await call(b1, 'POST', '/turn', { sentence: '今天有点累，想你了', deadlineEpochSeconds: clock.now().epochSeconds + 240 });
  check('H5 第 1 轮 /turn 200 且有台词', t1.status === 200 && String(t1.body?.result?.response ?? '').trim() !== '', t1.text.slice(0, 160));
  check('H5 第 1 次 /app/close 200（记下 lastSeenAt）', (await call(b1, 'GET', '/app/close')).status === 200);
  await s1.close();

  /* 拨钟 3 天零 2 小时，再打开 */
  now = T0 + 3 * DAY + 7200;
  const snap = JSON.parse(readFileSync('app/runtime/snapshot.json', 'utf8'));
  const s2 = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: 'fake', pairingCode: 'fake', routes: buildAllRoutes(baseConfig({ archive: snap?.character?.archive ?? null, compileFingerprint: null, confirmedAtEpochSeconds: null })) });
  const b2 = `http://127.0.0.1:${String(s2.address()?.port ?? 0)}`;
  check('H5 第 2 次 /app/open 200（空白通知入队）', (await call(b2, 'GET', '/app/open')).status === 200);
  const t2 = await call(b2, 'POST', '/turn', { sentence: '我刚回来', deadlineEpochSeconds: clock.now().epochSeconds + 240 });
  check('H5 重开后 /turn 200 且有台词', t2.status === 200 && String(t2.body?.result?.response ?? '').trim() !== '', t2.text.slice(0, 200));
  check('H5 没有「尚未写档案」', !t2.text.includes('尚未写档案'), t2.text.slice(0, 200));
  await s2.close();

  /* 落盘核对：一天一条缺席 */
  const memory = JSON.parse(readFileSync('app/runtime/memory.json', 'utf8'));
  const entries = Array.isArray(memory?.entries) ? memory.entries : [];
  const absence = entries.filter((row) => row?.kind === 'action' && row?.text === ABS_TEXT);
  check('H2 memory.json 里有「当天没有对话内容，对方不在。」', absence.length > 0, `entries=${String(entries.length)}`);
  check('H2 一天一条（3 天零 2 小时 ⇒ 4 条）', absence.length === 4, JSON.stringify(absence.map((row) => row.when)));
  check('H2 id 形如 act-absence-<时刻>（同一支动作留痕）', absence.every((row) => /^act-absence-\d+$/u.test(String(row.id))), JSON.stringify(absence.map((row) => row.id)));
  check('H2 每条只有一句话（不写正文）', absence.every((row) => row.text === ABS_TEXT));
  const replayMarks = entries.filter((row) => row?.kind === 'action' && (row?.text === '去睡觉了。' || row?.text === '醒了。'));
  check('H3 没有补演出来的作息事件（去睡觉了／醒了）', replayMarks.length === 0, JSON.stringify(replayMarks.map((row) => row.text)));
  const chats = readFileSync('app/runtime/chat-log.json', 'utf8');
  check('H3 聊天记录里没有「补演」字样', !chats.includes('补演'));
  for (const f of ['app/runtime/snapshot.json', 'app/runtime/chat-log.json', 'app/runtime/memory.json', 'app/runtime/dead-archive.json']) {
    check(`H5 ${f} 在`, existsSync(join(RUN, f)));
  }
  check('H5 turns ≥ 2', readdirSync('app/runtime/turns').filter((f) => f.endsWith('.json')).length >= 2);
  check('H5 没有补演产物文件', !existsSync('app/runtime/catchup.json'));

  console.log(`\nRESULT: ${bad === 0 ? 'ALL OK' : `BAD(${String(bad)})`}｜checks=${String(checks)}`);
  console.log(bad === 0 ? `OFFLINE-ABSENCE PASS checks=${String(checks)}` : 'OFFLINE-ABSENCE FAIL');
  process.exitCode = bad === 0 ? 0 : 1;
}

main().catch((error) => { console.error('OFFLINE-ABSENCE FAIL｜抛错原文：', error); process.exitCode = 1; });
