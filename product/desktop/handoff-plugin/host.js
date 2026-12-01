/**
 * host.js —— 门铃：她与 DSH 里那个会话之间**两边互通**的那个口。
 *
 * 约定（所有者 2026-11-28）：**通道只传文字和路径，二进制永远不过线**。
 * 两边都在同一台电脑上 ⇒ 要文件／图片／视频就**给一个绝对路径，各自去读**。
 *
 *   POST /handoff/say   { sessionId, text }   或   { sessionId, path }
 *                       （至少一个、只给一个；两个都给／都不给 ⇒ 400 点名）
 *                       → 202 { accepted:true }
 *   处理完（这一轮 end）⇒ 门铃**主动推**给 `callback`：{ sessionId, text } 或 { sessionId, path }
 *
 * ## 这个插件**不是** worker
 * 不建会话、不设 preset、不写协议、不产生人格、不碰她的数据、没有任务生命周期。
 * 只做「把字／位置送进去」和「把结果推回来」两件事。
 *
 * ## 推失败不静默
 * 重试 3 次；每次结果记进读数（`GET /handoff/debug` 的 `pushes`），失败带原因。
 */
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const name = 'dsh-xinyun-doorbell';
export const inject = ['sessionController'];

/** 推不动时的重试次数（固定；不发明指数退避）。 */
const PUSH_ATTEMPTS = 3;
/** 回话超过这么多字就落文件、只推路径（与产品侧 HANDOFF_REPLY_INLINE_MAX 同一口径）。 */
const INLINE_MAX_CHARS = 1200;

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
};


/**
 * 推回去的 body 形状（所有者口径：回推要走**用户消息同一条入口**）。
 * - `simple`（缺省）：`{sessionId, text}` 或 `{sessionId, path}`——给产品自己的入口；
 * - `turn`：`{sentence, deadlineEpochSeconds}`——直接喂产品的 `/turn`（它只认一句话）；
 * - `handoff`：同 `turn`，但**多带 `from:'teacher'`** ⇒ 产品记成第三个角色（群聊里的「老师」），
 *   而不是记成“用户说的”（〔DECISIONS #81〕所有者 2026-11-29：「多一个角色罢了。就像是个群聊」）。
 */
export function shapeOf(payload, mode) {
  if (mode !== 'turn' && mode !== 'handoff') return payload;
  const sentence = payload.text !== undefined ? payload.text : `（东西在这儿，你自己去读：${payload.path}）`;
  // 产品的 /turn 认 `{sentence, deadlineEpochSeconds}`（`check-routes` 探针同形）；600 秒与本仓 HOST_TURN_BUDGET_SECONDS 同值。
  const turn = { sentence, deadlineEpochSeconds: Math.floor(Date.now() / 1000) + 600 };
  return mode === 'handoff' ? { ...turn, from: 'teacher' } : turn;
}

/**
 * 从产品的地址文件里取 token（`state/window-url.txt` 里是
 * `http://127.0.0.1:8100/?api=…&token=<随机>`）：读不到就返回 ''，不猜。
 */
export function tokenFromUrlFile(file) {
  if (typeof file !== 'string' || file.trim() === '') return '';
  try {
    const line = readFileSync(file.trim(), 'utf8');
    const hit = /[?&]token=([^&\s]+)/u.exec(line);
    return hit === null ? '' : decodeURIComponent(hit[1]);
  } catch { return ''; }
}

/**
 * 从产品的地址文件里取**后端基址**（`api=` 那个参数，去掉末尾斜杠）。读不到 ⇒ ''。
 *
 * 为什么要它：产品的端口/Token 每次启动都可能变（8099 被占就顺延、Token 随机），
 * 而地址文件是产品自己写的**唯一真值** ⇒ 推回地址不该写死。
 */
export function apiBaseFromUrlFile(file) {
  if (typeof file !== 'string' || file.trim() === '') return '';
  try {
    const line = readFileSync(file.trim(), 'utf8');
    const hit = /[?&]api=([^&\s]+)/u.exec(line);
    if (hit === null) return '';
    const api = decodeURIComponent(hit[1]).replace(/\/+$/u, '');
    return /^https?:\/\//iu.test(api) ? api : '';
  } catch { return ''; }
}

/** 一条消息只能是「字」或「位置」之一（约定）。 */
export function pickContentOf(body) {
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  const path = typeof body?.path === 'string' ? body.path.trim() : '';
  if (text !== '' && path !== '') return { ok: false, reason: 'text 与 path 只能给一个（通道只传文字与路径；两个都给等于没说清）' };
  if (text === '' && path === '') return { ok: false, reason: 'text 与 path 至少给一个' };
  return text !== '' ? { ok: true, content: { text } } : { ok: true, content: { path } };
}

/** 送进会话的那句话（给路径时也是一句话——它自己去读那个位置）。 */
export function promptTextOf(content) {
  return content.text !== undefined ? content.text : `（给你一个位置，你自己去读：${content.path}）`;
}

/** DSH 插件入口。 */
export function apply(ctx, config = {}) {
  const resolved = {
    host: config.host ?? '127.0.0.1',
    port: Number(config.port ?? 19390),
    token: config.token ?? '',
    /** 推回给谁（产品的消息入口；缺省＝不推并如实报缺口）。 */
    callback: typeof config.callback === 'string' ? config.callback.trim() : '',
    callbackToken: typeof config.callbackToken === 'string' ? config.callbackToken : '',
    /** 长回话落到哪儿（缺省＝不落，保持内联并把字数报出来）。 */
    handoffDir: typeof config.handoffDir === 'string' ? config.handoffDir.trim() : '',
    /** 产品 token 的位置文件（产品的启动器每次随机生成 token 并写进 state/window-url.txt；从里面抠出来）。 */
    callbackUrlFile: typeof config.callbackUrlFile === 'string' ? config.callbackUrlFile.trim() : '',
    /** 推回去的 body 形状：simple（缺省）／turn（一句话）／handoff（一句话＋from:'teacher'）。 */
    callbackBody: config.callbackBody === 'turn' ? 'turn' : (config.callbackBody === 'handoff' ? 'handoff' : 'simple'),
  };

  /** 送话之后的待收槽：`sessionId → { text, open, callback }`。 */
  const slots = new Map();
  /** 推送读数：每次推的结果（成功／失败＋原因），诊断口可查。 */
  const pushes = [];

  /** 事件诊断（最近 20 条：类型 ＋ 有没有正文）——`GET /handoff/debug` 里能看见，免得靠猜。 */
  const events = [];
  const noteEvent = (type, hasText) => {
    events.push({ at: Date.now(), type, hasText });
    if (events.length > 20) events.shift();
  };

  /** 一条 assistant 消息的正文（只取 text 块；其它块不算话）。 */
  const textOfContent = (content) => {
    if (typeof content === 'string') return content;
    if (!Array.isArray(content)) return '';
    return content
      .filter((block) => block && (block.type === 'text' || block.type === 'output_text') && typeof block.text === 'string')
      .map((block) => block.text)
      .join('');
  };

  if (typeof ctx.on === 'function') {
    /**
     * 成品从**durable 事件**里取（不再依赖逐 token 的流）：
     * - `assistant/message`：这一轮里最后一条非空 assistant 正文（工具调用那种空正文不算）；
     * - `turn/end`：收口——**有正文才推、才关槽**；没有正文就不关（宁可等下一轮，也不把成品丢了）。
     *
     * 为什么改（2026-11-29 实测）：旧实现听 `agent/assistant-stream` 的 `end`，那一个 `end` 可能在真正
     * 回话落盘**之前**就到（实测：槽在 17:18:4x 就空了，而会话文件 17:19:05 才写），成品被静默丢掉。
     */
    ctx.on('session/event', (session, event) => {
      try {
        const id = session === null || session === undefined ? '' : String(session.id ?? '');
        if (id === '') return;
        const slot = slots.get(id);
        if (slot === undefined || slot.open !== true) return;
        const type = event === null || event === undefined ? '' : String(event.type ?? '');
        if (type === '') return;
        if (type === 'assistant/message') {
          const text = textOfContent(event.data === undefined ? undefined : event.data.message?.content).trim();
          noteEvent(type, text !== '');
          if (text !== '') slot.text = text;
          return;
        }
        if (type === 'turn/end') {
          noteEvent(type, slot.text.trim() !== '');
          if (slot.text.trim() === '') {
            pushes.push({ at: Date.now(), ok: false, reason: 'empty-text（这一轮没有正文，槽留着等下一轮）' });
            return;
          }
          slot.open = false;
          void deliver(id, slot);
        }
      } catch { /* 抓取失败不炸宿主 */ }
    }, { global: true });
  }

  /** 把这一轮的成品推给产品（太长就落文件、只推路径）。 */
  async function deliver(sessionId, slot) {
    const text = slot.text.trim();
    if (text === '') return;
    let payload;
    const chars = [...text].length;
    if (chars > INLINE_MAX_CHARS && resolved.handoffDir !== '') {
      mkdirSync(resolved.handoffDir, { recursive: true });
      const file = join(resolved.handoffDir, `${sessionId}-${String(Date.now())}.md`);
      writeFileSync(file, `${text}\n`, 'utf8');
      payload = { sessionId, path: file };
    } else {
      payload = { sessionId, text };
    }
    await push(payload, slot.callback);
  }

  /** 推回去用的 token：配置给了就用；没给就从产品地址文件里抠（每次推都现读，token 每次启动都会变）。 */
  function tokenForPush() {
    if (resolved.callbackToken !== '') return resolved.callbackToken;
    return tokenFromUrlFile(resolved.callbackUrlFile);
  }

  /**
   * 推回去的地址：槽里给的 → 配置给的 → **从产品地址文件里现抠**（`api=` 那个参数）。
   *
   * 为什么要最后这一条：产品每次启动端口可能变（8099 被占就顺延），token 也每次随机
   * ⇒ 写死 `http://127.0.0.1:8099/turn` 迟早推错地方。地址文件是产品自己写的唯一真值。
   */
  function callbackForPush(slotCallback) {
    if (slotCallback !== '') return slotCallback;
    if (resolved.callback !== '') return resolved.callback;
    const api = apiBaseFromUrlFile(resolved.callbackUrlFile);
    if (api === '') return '';
    // `simple` 是给“产品自己的消息入口”的完整地址；`turn`／`handoff` 都是喂 `/turn`（只差 `from`）。
    return resolved.callbackBody === 'simple' ? api : `${api}/turn`;
  }

  /** 推一次（重试固定 3 次；结果记读数，不静默）。 */
  async function push(payload, callback) {
    const url = callbackForPush(callback);
    if (url === '') {
      pushes.push({ at: Date.now(), ok: false, reason: 'callback-not-configured' });
      return;
    }
    for (let attempt = 1; attempt <= PUSH_ATTEMPTS; attempt += 1) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(tokenForPush() === '' ? {} : { authorization: `Bearer ${tokenForPush()}` }),
          },
          body: JSON.stringify(shapeOf(payload, resolved.callbackBody)),
        });
        if (response.ok) {
          pushes.push({ at: Date.now(), ok: true, attempt, status: response.status });
          return;
        }
        pushes.push({ at: Date.now(), ok: false, attempt, status: response.status, reason: 'http-not-ok', url });
      } catch (error) {
        // 失败一律带上**推给谁**（url）与底层原因（cause）：不然只看到一句 fetch failed，查不动。
        const cause = error instanceof Error && error.cause !== undefined ? String(error.cause) : '';
        pushes.push({ at: Date.now(), ok: false, attempt, status: 0, reason: error instanceof Error ? error.message : String(error), url, ...(cause === '' ? {} : { cause }) });
      }
    }
  }

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
    const authorized = resolved.token === '' || req.headers.authorization === `Bearer ${resolved.token}`;
    if (!authorized) return json(res, 401, { code: 'unauthenticated' });

    if (req.method === 'POST' && url.pathname === '/handoff/say') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', async () => {
        let parsed;
        try { parsed = JSON.parse(body === '' ? '{}' : body); } catch { return json(res, 400, { code: 'bad-json' }); }
        const sessionId = typeof parsed.sessionId === 'string' ? parsed.sessionId.trim() : '';
        if (sessionId === '') return json(res, 400, { code: 'session-required', reason: 'sessionId 必填（这个档案指定的那个会话）' });
        const picked = pickContentOf(parsed);
        if (!picked.ok) return json(res, 400, { code: 'content-invalid', reason: picked.reason });
        const callback = typeof parsed.callback === 'string' ? parsed.callback.trim() : '';
        // 〔所有者 2026-11-29〕「她给老师发的消息很容易被阻塞，默认发过去直接用插队发送不等待」
        // ⇒ 先 `steer`（插进当前这一轮、不排队等）；DSH 那一版不认 steer 再退回 `queue`（并如实报用了哪个）。
        const requestId = `doorbell-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const content = [{ type: 'text', text: promptTextOf(picked.content) }];
        let usedMode = 'steer';
        try {
          await ctx.sessionController.prompt({ requestId, sessionId, mode: 'steer', content }, new AbortController().signal);
        } catch (steerError) {
          usedMode = 'queue';
          try {
            await ctx.sessionController.prompt({ requestId, sessionId, mode: 'queue', content }, new AbortController().signal);
          } catch (error) {
            const first = steerError instanceof Error ? steerError.message : String(steerError);
            const second = error instanceof Error ? error.message : String(error);
            return json(res, 502, { code: 'prompt-failed', reason: `steer: ${first}｜queue: ${second}` });
          }
        }
        slots.set(sessionId, { text: '', open: true, callback, mode: usedMode });
        return json(res, 202, { accepted: true, mode: usedMode });
      });
      return;
    }

    if (req.method === 'GET' && url.pathname === '/handoff/debug') {
      return json(res, 200, {
        host: resolved.host,
        port: resolved.port,
        tokenPresent: resolved.token !== '',
        callbackConfigured: resolved.callback !== '',
        callbackTokenSource: resolved.callbackToken !== '' ? 'config' : (resolved.callbackUrlFile !== '' ? 'url-file' : 'none'),
        handoffDir: resolved.handoffDir === '' ? null : resolved.handoffDir,
        waiting: [...slots.entries()].filter(([, slot]) => slot.open === true).map(([id]) => id),
        pushes: pushes.slice(-10),
        // 最近 20 条会话事件（只记类型与有没有正文）：推不回去时，先看这里，不靠猜。
        events: events.slice(-20),
      });
    }

    json(res, 404, { code: 'no-such-endpoint' });
  });

  server.listen(resolved.port, resolved.host);
  if (typeof ctx.on === 'function') ctx.on('dispose', () => server.close());
  return { server, slots: () => slots, pushes: () => pushes, config: resolved };
}






