#!/usr/bin/env node
/**
 * app/scripts/check-offline-absence.mjs —— 〔TASK-OFFLINE-GAP-ABSENCE ＋ TASK-ABSENCE-DAY-COLLAPSE〕
 * **整日历日零事件 ⇒ 缺勤；连续多日合并成一条**（不补演）
 *
 * 跑法（cwd＝工作区根；先 `tsc -p app/tsconfig.build.json`）：
 *   node app/scripts/check-offline-absence.mjs
 * 末行：`OFFLINE-ABSENCE PASS checks=N` / `OFFLINE-ABSENCE FAIL ...`
 *
 * 判据：
 * - D1：日边界＝`refresh-config.json:dayCut`（offsetHours 8／splitHour 4）；事件＝轮档／聊天记录／记忆写；
 * - D2/D3：整天零事件（哪怕软件开着）⇒ 缺勤；有任一事件 ⇒ 不算；事件恰在日切点归「新的一天」；
 * - C1/C2：连续 N 天 ⇒ **一条**记录（起止＋天数），不连续的分开；文案仍是「当天没有对话内容，对方不在。」；
 * - C3/C4：同一段重算同 id（不重复追加）；旧逐天记录留着、不删不改；
 * - B1/B2：只走既有 `writeMemoryEntries`（`memory.json:entries[]`）；`topic-store` 哈希链文件一字不动；
 * - H5：产品副本「建档→turn→关→拨钟 3 天→开」⇒ 一条合并记录（不是 4 条），状态件齐全、无「尚未写档案」。
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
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
const AES = '当天没有对话内容，对方不在。';

const PAYLOAD = {
  blocks: {
    identity: '名字：未命名\n生理性别：女\n创生日期：2026-12-04\n创生年龄：20 岁',
    trait: 'S1：很怕被丢下', notice_whitelist: ['日常起居', '情绪起伏', '关系变化'], address_terms: ['你', '你', '未命名'],
  },
  world: { nature: '山地', civ: '城市' }, preset: { bits: 'RLRLRLRL' },
  archive: { name: '未命名', self_claim: '未命名', birthday: '2026-12-04', user_name: '', user_gender: '', user_birth_month: '' },
  prose: '',
};
const DAY = 86_400;
const T0 = 1_796_611_200; // 切点前（04:00 本地之前）——用于边界样本

async function main() {
  const day = await import(distOf('core/absence/day.js'));
  const refresh = await import(distOf('core/refresh.js'));
  const settleMod = await import(distOf('core/absence/blank-settle.js'));
  const absenceDay = await import(distOf('adapters/absence-day-wire.js'));
  const { loadLifecycleParams } = await import(distOf('core/hibernate.js'));
  const params = loadLifecycleParams(join(ROOT, 'app/data/lifecycle-params.json'));
  const cut = absenceDay.dayCutFromFile(join(ROOT, 'app/data/refresh-config.json'));

  /* ── D1：日边界（04:00 切点） ── */
  const k0 = refresh.dayKeyAt(T0, cut);
  const kStart = refresh.dayStartOf(k0, cut);
  check('D1 日切点由数据件给（offset 8／split 4）', cut.offsetHours === 8 && cut.splitHour === 4, JSON.stringify(cut));
  check('D1 恰在切点 ⇒ 归新的一天', refresh.dayKeyAt(kStart, cut) === k0);
  check('D1 切点前一秒 ⇒ 归前一天', refresh.dayKeyAt(kStart - 1, cut) !== k0, `${refresh.dayKeyAt(kStart - 1, cut)} vs ${k0}`);

  /* ── C1：连续/不连续合并（纯函数） ── */
  const start = refresh.dayStartOf(k0, cut);
  const d = (i) => ({ dayKey: refresh.dayKeyAt(start + i * DAY, cut), start: start + i * DAY });
  {
    const one = day.collapseAbsentDays({ days: [d(0)], daySeconds: DAY });
    check('C1 单天 ⇒ 1 条、id 沿用旧形', one.length === 1 && one[0].days === 1 && one[0].id === `act-absence-${String(start)}`, one[0]?.id);
  }
  {
    const three = day.collapseAbsentDays({ days: [d(0), d(1), d(2)], daySeconds: DAY });
    check('C1 连续 3 天 ⇒ 恰 1 条（不是 3 条）', three.length === 1 && three[0].days === 3, JSON.stringify(three.map((s) => s.days)));
    check('C2 合并记录带起止＋天数', three[0].from === d(0).dayKey && three[0].to === d(2).dayKey && three[0].toAt === start + 3 * DAY);
    check('C2 主文仍是「当天没有对话内容，对方不在。」', three[0].text === AES);
  }
  {
    const split = day.collapseAbsentDays({ days: [d(0), d(1), d(3)], daySeconds: DAY });
    check('C1 不连续（1、2、跳过第 3 天、第 4 天）⇒ 2 条', split.length === 2 && split[0].days === 2 && split[1].days === 1, JSON.stringify(split.map((s) => s.days)));
  }
  {
    const again = day.collapseAbsentDays({ days: [d(0), d(1), d(2)], daySeconds: DAY });
    const three = day.collapseAbsentDays({ days: [d(0), d(1), d(2)], daySeconds: DAY });
    check('C3 同一段重算 ⇒ 逐位相同（id 幂等）', JSON.stringify(again) === JSON.stringify(three));
  }

  /* ── D2/D3：零事件日判定（纯函数级：用扫描器 + 临时目录） ── */
  const TMP = join(RUN, 'scan-fixture');
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(join(TMP, 'turns'), { recursive: true });
  mkdirSync(join(TMP, 'cache'), { recursive: true });
  const writeJson = (path, value) => { mkdirSync(join(path, '..'), { recursive: true }); writeFileSync(path, JSON.stringify(value)); };
  // 事件：第 0 天一轮、第 2 天一轮；第 1 天零事件
  const writeTurn = (turn, at) => writeJson(join(TMP, 'turns', `${String(turn)}.json`), { turn, input: { atEpochSeconds: at, what: 'x' } });
  writeTurn(1, start + 3600);
  writeTurn(2, start + 2 * DAY + 3600);
  writeJson(join(TMP, 'chat-log.json'), { schema: 'chat-log/v1', lines: [{ at: start + 3700, who: 'user', text: '你好' }, { at: start + 2 * DAY + 3700, who: 'her', text: '嗯' }] });
  writeJson(join(TMP, 'memory.json'), { schema: 'memory-library/v1', entries: [] });
  {
    const scan = absenceDay.scanAbsenceDays({ now: start + 3 * DAY + 3600, config: { turnsDir: join(TMP, 'turns'), chatLogFile: join(TMP, 'chat-log.json'), memoryFile: join(TMP, 'memory.json'), activityDaysFile: join(TMP, 'activity-days.json'), cut } });
    /* 首日不判（角色/软件可能尚未开始）、今天不判（还没过完）⇒ 只判第 1、2 天；第 1 天零事件、第 2 天有事件。 */
    check('D2 第 1 天（零事件）判为缺勤、第 2 天不算', scan.judged === 2 && scan.absentDays === 1, JSON.stringify({ judged: scan.judged, absent: scan.absentDays }));
    check('C1 单日缺勤写 1 条', scan.spans.length === 1 && scan.spans[0].days === 1 && scan.spans[0].landed === 'added', JSON.stringify(scan.spans));
    const second = absenceDay.scanAbsenceDays({ now: start + 3 * DAY + 3600, config: { turnsDir: join(TMP, 'turns'), chatLogFile: join(TMP, 'chat-log.json'), memoryFile: join(TMP, 'memory.json'), activityDaysFile: join(TMP, 'activity-days.json'), cut } });
    check('C3 重扫不重复追加（已覆盖 ⇒ 不再写）', second.spans.length === 0 && second.absentDays === 0, JSON.stringify(second.spans));
  }
  /* D3：事件恰在切点 ⇒ 新的一天（独立夹具：只放这一条事件，判第 1 天是否算缺勤） */
  {
    const TMP2 = join(RUN, 'scan-fixture2');
    rmSync(TMP2, { recursive: true, force: true });
    mkdirSync(join(TMP2, 'turns'), { recursive: true });
    writeJson(join(TMP2, 'turns', '1.json'), { turn: 1, input: { atEpochSeconds: start } }); // 第 0 天起点（首日不判）
    writeJson(join(TMP2, 'turns', '2.json'), { turn: 2, input: { atEpochSeconds: start + DAY } }); // 恰在第 1 天切点
    writeJson(join(TMP2, 'chat-log.json'), { schema: 'chat-log/v1', lines: [] });
    writeJson(join(TMP2, 'memory.json'), { schema: 'memory-library/v1', entries: [] });
    const scan = absenceDay.scanAbsenceDays({ now: start + 3 * DAY + 3600, config: { turnsDir: join(TMP2, 'turns'), chatLogFile: join(TMP2, 'chat-log.json'), memoryFile: join(TMP2, 'memory.json'), activityDaysFile: join(TMP2, 'activity-days.json'), cut } });
    check('D3 恰在切点的事件 ⇒ 归第 1 天（第 1 天不判缺勤；第 2 天补上）',
      scan.spans.length === 1 && scan.spans[0].from === refresh.dayKeyAt(start + 2 * DAY, cut) && scan.spans[0].days === 1,
      JSON.stringify(scan.spans));
  }

  /* ── E：活动日账本（〔TASK-ABSENCE-RETENTION〕抗保留策略：轮档/聊天记录被删也不误判缺勤） ── */
  {
    const TMP3 = join(RUN, 'ledger-fixture');
    rmSync(TMP3, { recursive: true, force: true });
    mkdirSync(join(TMP3, 'turns'), { recursive: true });
    const ledger = join(TMP3, 'activity-days.json');
    const turnOf = (n, at) => writeJson(join(TMP3, 'turns', `${String(n)}.json`), { turn: n, input: { atEpochSeconds: at } });
    turnOf(1, start + 3600);                 // 第 0 天：有对话（首日不判）
    turnOf(2, start + DAY + 3600);           // 第 1 天：有对话
    turnOf(3, start + 3 * DAY + 3600);       // 第 3 天：有对话（第 2 天真空）
    writeJson(join(TMP3, 'chat-log.json'), { schema: 'chat-log/v1', lines: [] });
    writeJson(join(TMP3, 'memory.json'), { schema: 'memory-library/v1', entries: [] });
    const cfg = { turnsDir: join(TMP3, 'turns'), chatLogFile: join(TMP3, 'chat-log.json'), memoryFile: join(TMP3, 'memory.json'), activityDaysFile: ledger, cut };
    const first = absenceDay.scanAbsenceDays({ now: start + 4 * DAY + 3600, config: cfg });
    check('E1 扫描顺手把三个活动日回填进账本（只增不删）', existsSync(ledger) && Object.keys(JSON.parse(readFileSync(ledger, 'utf8'))?.days ?? {}).length === 3,
      existsSync(ledger) ? Object.keys(JSON.parse(readFileSync(ledger, 'utf8')).days).join(',') : '账本没生成');
    check('E1 对照：第 2 天真空 ⇒ 判 1 天缺勤；第 1、3 天有对话不算', first.absentDays === 1, JSON.stringify(first.spans));

    /* 模拟保留策略：把第 1 天的轮档删掉（留 50 轮时这正是最旧那批的命）。 */
    rmSync(join(TMP3, 'turns', '2.json'));
    const withLedger = absenceDay.scanAbsenceDays({ now: start + 4 * DAY + 3600, config: cfg });
    check('E1 轮档被删后仍不误判缺勤（账本兜住）', withLedger.absentDays === 0, JSON.stringify(withLedger.spans));

    /* 负控：同样的盘、不喂账本 ⇒ 第 1 天会被当成缺勤（证明上面那条不是空过）。 */
    const control = absenceDay.scanAbsenceDays({
      now: start + 4 * DAY + 3600,
      config: { ...cfg, memoryFile: join(TMP3, 'control-memory.json'), activityDaysFile: join(TMP3, 'no-such-ledger.json') },
    });
    check('E1 负控：没有账本时同一天被判成缺勤（真红）',
      control.spans.some((span) => span.from === refresh.dayKeyAt(start + DAY, cut)),
      JSON.stringify(control.spans));

    const ledgerDays = JSON.parse(readFileSync(ledger, 'utf8')).days;
    check('E2 账本只增不减：删档重扫后三个日子还在', Object.keys(ledgerDays).length === 3, Object.keys(ledgerDays).join(','));
    check('E2 账本记的是该日最早/最晚事件时刻', ledgerDays[refresh.dayKeyAt(start + DAY, cut)]?.firstAt === start + DAY + 3600,
      JSON.stringify(ledgerDays[refresh.dayKeyAt(start + DAY, cut)]));

    /* E3 坏账本不把门关死：读不出来 ⇒ 空账本 ＋ gap，不抛。 */
    const broken = join(TMP3, 'broken-ledger.json');
    writeFileSync(broken, '{ 这不是 JSON', 'utf8');
    const tolerant = absenceDay.scanAbsenceDays({
      now: start + 4 * DAY + 3600,
      config: { ...cfg, memoryFile: join(TMP3, 'broken-memory.json'), activityDaysFile: broken },
    });
    check('E3 账本读坏 ⇒ 不抛、记 gap（判定照旧）', tolerant.gaps.some((gap) => gap.startsWith('活动日账本：')), JSON.stringify(tolerant.gaps));
  }

  /* ── E5：保留策略不碰出生基线（0000.json 是初始化三件不可逆物之一） ── */
  {
    const traceMod = await import(distOf('core/trace-store.js'));
    const TMP4 = join(RUN, 'prune-fixture');
    rmSync(TMP4, { recursive: true, force: true });
    mkdirSync(TMP4, { recursive: true });
    for (const name of ['0000.json', '1.json', '2.json', '3.json']) writeFileSync(join(TMP4, name), '{}', 'utf8');
    const removed = traceMod.pruneTurns(TMP4, 2);
    const left = readdirSync(TMP4).sort();
    check('E5 保留 2 轮 ⇒ 出生的 0000.json 还在（改前会被当最旧删掉）', existsSync(join(TMP4, '0000.json')), JSON.stringify({ removed, left }));
    check('E5 只删最旧的 1 轮（改成「50 轮只数真实回合」后不再少留一轮）',
      removed.length === 1 && removed[0].endsWith('1.json') && existsSync(join(TMP4, '3.json')), JSON.stringify(removed));
  }

  /* ── H5：产品副本「关掉 → 拨钟 3 天 → 重开」 ── */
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
    independentSetCount: 8, session, llm: fake, clock,
    ...buildSelfConfig(JSON.parse(readFileSync('app/data/stage5-run-a.json', 'utf8')), clock.now().epochSeconds),
    serviceId: 'dsh-local-service', hosts: [], handshakePath: '/handshake', protocolVersion: 'v0.1',
  });
  const call = async (base, method, path, body) => {
    const r = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json', authorization: 'Bearer fake' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const text = await r.text();
    let parsed = null; try { parsed = JSON.parse(text); } catch { /* 原样 */ }
    return { status: r.status, body: parsed, text };
  };
  const s1 = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: 'fake', pairingCode: 'fake', routes: buildAllRoutes(baseConfig({ archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null })) });
  const b1 = `http://127.0.0.1:${String(s1.address()?.port ?? 0)}`;
  check('H5 第 1 次 /app/open 200', (await call(b1, 'GET', '/app/open')).status === 200);
  check('H5 init/archive 200', (await call(b1, 'POST', '/init/archive', PAYLOAD)).status === 200);
  check('H5 init/compile 200', (await call(b1, 'POST', '/init/compile', {})).status === 200);
  check('H5 init/confirm 200', (await call(b1, 'POST', '/init/confirm', { atEpochSeconds: clock.now().epochSeconds })).status === 200);
  const t1 = await call(b1, 'POST', '/turn', { sentence: '今天有点累，想你了', deadlineEpochSeconds: clock.now().epochSeconds + 240 });
  check('H5 第 1 轮 /turn 200 且有台词', t1.status === 200 && String(t1.body?.result?.response ?? '').trim() !== '', t1.text.slice(0, 160));
  check('H5 第 1 次 /app/close 200', (await call(b1, 'GET', '/app/close')).status === 200);
  await s1.close();

  /* 〔TASK-ABSENCE-RETENTION〕回合钩子：真跑一轮 ⇒ 这一天进账本（不等扫描、不怕以后轮档被删）。 */
  const ledgerFile = join(RUN, 'app/runtime/absence-activity-days.json');
  const ledgerDaysAfterTurn = existsSync(ledgerFile) ? (JSON.parse(readFileSync(ledgerFile, 'utf8')).days ?? {}) : null;
  check('E4 真跑一轮后账本已落盘（回合写盘钩子）', ledgerDaysAfterTurn !== null, ledgerFile);
  check('E4 账本记下了这一轮所在的日', ledgerDaysAfterTurn !== null && Object.prototype.hasOwnProperty.call(ledgerDaysAfterTurn, refresh.dayKeyAt(T0, cut)),
    ledgerDaysAfterTurn === null ? '账本没生成' : Object.keys(ledgerDaysAfterTurn).join(','));

  const topicStore = join(RUN, 'app/runtime/topic-store.json');  const hashOf = (file) => (existsSync(file) ? createHash('sha256').update(readFileSync(file)).digest('hex') : null);
  const storeBeforeOpen = hashOf(topicStore);

  now = T0 + 3 * DAY + 7200;
  const snap = JSON.parse(readFileSync('app/runtime/snapshot.json', 'utf8'));
  const s2 = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: 'fake', pairingCode: 'fake', routes: buildAllRoutes(baseConfig({ archive: snap?.character?.archive ?? null, compileFingerprint: null, confirmedAtEpochSeconds: null })) });
  const b2 = `http://127.0.0.1:${String(s2.address()?.port ?? 0)}`;
  check('H5 第 2 次 /app/open 200（空白通知＋缺勤扫描）', (await call(b2, 'GET', '/app/open')).status === 200);
  check('B1 缺勤扫描没有改哈希链（open 前后 topic-store 不变）', hashOf(topicStore) === storeBeforeOpen, `${String(storeBeforeOpen)} → ${String(hashOf(topicStore))}`);
  const t2 = await call(b2, 'POST', '/turn', { sentence: '我刚回来', deadlineEpochSeconds: clock.now().epochSeconds + 240 });
  check('H5 重开后 /turn 200 且有台词', t2.status === 200 && String(t2.body?.result?.response ?? '').trim() !== '', t2.text.slice(0, 200));
  check('H5 没有「尚未写档案」', !t2.text.includes('尚未写档案'));
  await s2.close();

  const memory = JSON.parse(readFileSync('app/runtime/memory.json', 'utf8'));
  const entries = Array.isArray(memory?.entries) ? memory.entries : [];
  const absence = entries.filter((row) => row?.kind === 'action' && row?.text === AES);
  check('H5 缺勤记录存在', absence.length > 0, `entries=${String(entries.length)}`);
  check('C1 连续缺勤 ⇒ 1 条合并记录（不是逐天多条）', absence.length === 1 && absence[0].span?.days === 2, JSON.stringify(absence.map((row) => row.span ?? row.when)));
  check('C2 合并记录带 from／to／days', typeof absence[0]?.span?.from === 'string' && typeof absence[0]?.span?.to === 'string' && typeof absence[0]?.span?.days === 'number', JSON.stringify(absence[0]?.span));
  const replayMarks = entries.filter((row) => row?.kind === 'action' && (row?.text === '去睡觉了。' || row?.text === '醒了。'));
  check('H3 没有补演出来的作息事件', replayMarks.length === 0, JSON.stringify(replayMarks.map((row) => row.text)));
  const chats = readFileSync('app/runtime/chat-log.json', 'utf8');
  check('H3 聊天记录里没有「补演」字样', !chats.includes('补演'));
  for (const f of ['app/runtime/snapshot.json', 'app/runtime/chat-log.json', 'app/runtime/memory.json', 'app/runtime/dead-archive.json']) {
    check(`H5 ${f} 在`, existsSync(join(RUN, f)));
  }
  check('H5 turns ≥ 2', readdirSync('app/runtime/turns').filter((f) => f.endsWith('.json')).length >= 2);

  console.log(`\nRESULT: ${bad === 0 ? 'ALL OK' : `BAD(${String(bad)})`}｜checks=${String(checks)}`);
  console.log(bad === 0 ? `OFFLINE-ABSENCE PASS checks=${String(checks)}` : 'OFFLINE-ABSENCE FAIL');
  process.exitCode = bad === 0 ? 0 : 1;
}

main().catch((error) => { console.error('OFFLINE-ABSENCE FAIL｜抛错原文：', error); process.exitCode = 1; });
