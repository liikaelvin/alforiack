#!/usr/bin/env node
/**
 * app/scripts/build-ui-error-codes.mjs —— **错误码表的唯一生成器**（B-44）
 *
 * ## 为什么有这一件（取表方式＝② 构建期内联，理由逐字写在这里）
 * `team/ui/create.html` 与 `team/ui/chat.html` 都是**直接双击打开**（`file://`）的静态页：
 * 这种页面 `fetch('…/ui-error-codes.json')` 会被同源策略拒（file:// 没有可用的同源），
 * 现场起一个 `GET /ui/error-codes` 只读端点又要把两页从 file:// 挪到 http://（改的是「怎么打开」，
 * 不是「说什么话」），所以不取①。取②：**构建期把表内联进页面**——
 *   - 唯一事实源＝`app/data/ui-error-codes.json`（本件只读、不改它）；
 *   - 生成物＝`team/ui/create.html`／`team/ui/chat.html` 里 `BEGIN/END UI-ERROR-CODES` 之间那一段；
 *   - 页面**不新增任何网络请求、不新增任何写入口**（服务端路由一个没加）。
 * 为什么生成到页面里而不是旁挂一个 `.js`：`app/scripts/build-product.mjs` 只把白名单里的
 * 3 个页面＋2 个 css＋1 个组件稿拷进 `product/ui`；旁挂脚本不会被拷 ⇒ 发布件里报错会退回原始码。
 * 内联则天然跟着页面走，发布件与开发件同一份。
 *
 * ## 判据（`--check`）
 * 1. **表合法**：`schema === 'ui-error-codes/v1'`；每一条都有非空 `userLine`。
 * 2. **覆盖全量**：把后端**会进错误信封**的码从源码里 grep 出来（`CODE_SOURCES` 白名单内的文件），
 *    每一条都必须在表里；缺一条 ⇒ 红并点名。
 * 3. **生成物同步**：两页 `BEGIN/END` 之间的内容必须与本件重新生成的结果**逐字相等**；不等 ⇒ 红。
 * 4. **占位符在**：两页都必须有 BEGIN/END 标记（否则本件不知道往哪写）⇒ 缺 ⇒ 红。
 *
 * ## 用法
 *   node app/scripts/build-ui-error-codes.mjs           # 写：按 JSON 重生成两页的内联段
 *   node app/scripts/build-ui-error-codes.mjs --check   # 只读判据（不写盘）
 * 退出码：默认 0＝已写（并打印每个码的覆盖情况）；`--check` 0＝全绿／1＝红。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const TABLE_FILE = path.join(ROOT, 'app', 'data', 'ui-error-codes.json');
const PAGES = ['team/ui/create.html', 'team/ui/chat.html'];
const BEGIN = '/* ── BEGIN UI-ERROR-CODES';
const END = '/* ── END UI-ERROR-CODES';

/** 会进错误信封的码，从这些源码文件里 grep（不扫报告型文件，那里 `code:` 是别家读数）。 */
const CODE_SOURCES = [
  'app/src/adapters/local-service.ts',
  'app/src/adapters/world-refusal-code.ts',
  'app/src/adapters/init-profile.ts',
  'app/src/adapters/init-render.ts',
  'app/src/cli/serve.ts',
  'app/src/adapters/model/dsh-config.ts',
  'app/src/core/model/routes.ts',
  'app/src/core/model/stream.ts',
];

/** 非错误码（成功码／状态值）：不算覆盖缺口。 */
const NOT_ERROR = new Set(['ok', 'restarted']);

/** 从源码里挑出「码字面量」：`readonly code = 'x'`／`code: 'x'`／额度失败码常量／世界门细分码／条目级跳过码。 */
const LITERAL_PATTERNS = [
  /readonly code = '([a-z][a-z0-9-]*)'/g,
  /\bcode: '([a-z][a-z0-9-]*)'/g,
  /^export const [A-Z_]+(?:_MISSING|_INVALID|_UNKNOWN|_BROKEN|_ERROR|_FAILED|_FORBIDDEN) = '([a-z][a-z0-9-]*)';/gm,
  /refusalCodeOf\([^,]+,\s*'([a-z][a-z0-9-]*)'/g,
  /'(world-required-[a-z]+)'/g,
  /'(invalid-item|already-present|write-failed)'/g,
];

/** 源码 grep 不到、但会出现在用户面的码（文件系统／网络层）：单独登记，免得「表里没有」被当成没这回事。 */
const TRANSPORT_CODES = [
  ['ENOENT', '文件系统：要读的文件不在'],
  ['EACCES', '文件系统：没有权限'],
  ['ECONNREFUSED', '网络：服务没在听'],
  ['ETIMEDOUT', '网络：等超时'],
];

/** 读表。 */
function readTable() {
  const raw = fs.readFileSync(TABLE_FILE, 'utf8');
  return JSON.parse(raw);
}

/** 后端码清单：`{ code: [出处…] }`（出处＝文件名:行号，便于读数里点名）。 */
function backendCodes() {
  const found = new Map();
  for (const relative of CODE_SOURCES) {
    const text = fs.readFileSync(path.join(ROOT, relative), 'utf8');
    const lines = text.split(/\r?\n/u);
    lines.forEach((line, index) => {
      for (const pattern of LITERAL_PATTERNS) {
        pattern.lastIndex = 0;
        let match = pattern.exec(line);
        while (match !== null) {
          const code = match[1];
          if (!NOT_ERROR.has(code)) {
            const where = `${relative}:${String(index + 1)}`;
            found.set(code, [...(found.get(code) ?? []), where]);
          }
          match = pattern.exec(line);
        }
      }
    });
  }
  return found;
}

/** 生成内联段（**唯一模板**；页面里的那一段只能是这里生成出来的）。 */
function renderBlock(table) {
  const json = JSON.stringify(table, null, 2).split('\n').map((line) => `  ${line}`).join('\n');
  return [
    `${BEGIN}（app/scripts/build-ui-error-codes.mjs 从 app/data/ui-error-codes.json 生成，勿手改）── */`,
    '  /* 报错只给「码 ＋ 一句人话」；完整原文只进日志窗口（debug.html）。 */',
    `  var UI_ERROR_CODES = ${json.trimStart()};`,
    '',
    '  var UIDBG = (function () {',
    '    var MAX = 200;',
    '    var entries = [];',
    '    var logWin = null;',
    '',
    '    function stamp() {',
    '      var d = new Date();',
    '      function two(n) { return (n < 10 ? \'0\' : \'\') + n; }',
    '      return two(d.getHours()) + \':\' + two(d.getMinutes()) + \':\' + two(d.getSeconds());',
    '    }',
    '',
    '    function post(message) {',
    '      if (logWin === null || logWin.closed) return;',
    '      try { logWin.postMessage(message, \'*\'); } catch (e) { /* 窗口已经关了：记录仍留在本页内存里 */ }',
    '    }',
    '',
    '    /* 一条日志：本页留最近 MAX 条，同时推给日志窗口（窗口没开就只留在本页）。 */',
    '    function log(kind, data) {',
    '      var entry = { at: stamp(), kind: String(kind || \'info\'), data: data === undefined ? null : data };',
    '      entries.push(entry);',
    '      if (entries.length > MAX) entries.splice(0, entries.length - MAX);',
    '      post({ b44: \'entry\', entry: entry });',
    '      return entry;',
    '    }',
    '',
    '    function openLog() {',
    '      try {',
    '        logWin = window.open(\'debug.html\', \'b44-debug\');',
    '        if (logWin !== null) logWin.focus();',
    '      } catch (e) { logWin = null; }',
    '      return logWin;',
    '    }',
    '',
    '    /* 后端码：响应主码 → 结果里的码 → 传输码 → HTTP 兜底码。 */',
    '    function codeOf(status, json) {',
    '      if (status === 0) return \'network-unreachable\';',
    '      if (json && typeof json.code === \'string\' && json.code !== \'\' && json.code !== \'ok\') return json.code;',
    '      if (json && json.result && typeof json.result.code === \'string\' && json.result.code !== \'\' && json.result.code !== \'ok\') {',
    '        return json.result.code;',
    '      }',
    '      return \'http-\' + String(status);',
    '    }',
    '',
    '    function lineOf(code) {',
    '      var row = UI_ERROR_CODES.codes[code];',
    '      if (row && typeof row.userLine === \'string\' && row.userLine !== \'\') return row.userLine;',
    '      return \'未知错误（\' + code + \'）\';',
    '    }',
    '',
    '    /* 完整原文（只进日志窗口，不进用户面）。 */',
    '    function reasonOf(json, text) {',
    '      if (json && typeof json.reason === \'string\') return json.reason;',
    '      if (json && json.result && typeof json.result.reason === \'string\') return json.result.reason;',
    '      return text === undefined ? \'\' : String(text);',
    '    }',
    '',
    '    /* 一次失败：用户面拿返回值（码 ＋ 人话），原文进日志。 */',
    '    function fail(status, json, text, where) {',
    '      var code = codeOf(status, json);',
    '      log(\'error\', { where: where || \'\', status: status, code: code, reason: reasonOf(json, text), body: text });',
    '      return { code: code, text: code + \'：\' + lineOf(code) };',
    '    }',
    '',
    '    /* 一次请求／响应：只进日志（成功也记，日志窗口要能看全过程）。 */',
    '    function http(method, where, status, json, text) {',
    '      log(\'http\', { method: method, where: where, status: status, code: codeOf(status, json), body: text });',
    '    }',
    '',
    '    if (typeof window !== \'undefined\' && window.addEventListener) {',
    '      window.addEventListener(\'message\', function (event) {',
    '        var data = event && event.data;',
    '        if (!data || data.b44 !== \'hello\') return;',
    '        post({ b44: \'batch\', entries: entries.slice(0) });',
    '      });',
    '    }',
    '',
    '    return { log: log, openLog: openLog, fail: fail, http: http, codeOf: codeOf, lineOf: lineOf, entries: function () { return entries.slice(0); } };',
    '  })();',
    `  ${END} ── */`,
  ].join('\n');
}

/** 把内联段写进页面（标记之间整段替换；标记缺失 ⇒ 抛）。 */
function splicePage(text, block, where) {
  const start = text.indexOf(BEGIN);
  const stop = text.indexOf(END);
  if (start < 0 || stop < 0 || stop < start) throw new Error(`${where}：缺 BEGIN/END UI-ERROR-CODES 标记，生成器不知道往哪写`);
  const lineStart = text.lastIndexOf('\n', start) + 1;
  const endLine = text.indexOf('\n', stop);
  const closing = endLine < 0 ? text.length : endLine;
  return { text: `${text.slice(0, lineStart)}${block}${text.slice(closing)}`, start, stop };
}

function main() {
  const check = process.argv.includes('--check');
  const table = readTable();
  const problems = [];
  const say = (line) => process.stdout.write(`${line}\n`);

  if (table.schema !== 'ui-error-codes/v1') problems.push(`表 schema 不是 ui-error-codes/v1（读到 ${String(table.schema)}）`);
  if (typeof table.codes !== 'object' || table.codes === null) problems.push('表缺 codes 对象');
  const codes = (table.codes ?? {});
  for (const [code, row] of Object.entries(codes)) {
    if (typeof row?.userLine !== 'string' || row.userLine.trim() === '') problems.push(`码 ${code} 缺 userLine`);
  }
  // 示例名与元话术不许混进用户话术（与页面 grep 同一组判据）。
  const banned = /R[0-9]{2,}|本件|口径|断面|读数|片区|蓝安安|POST |body\./u;
  for (const [code, row] of Object.entries(codes)) {
    if (banned.test(row.userLine)) problems.push(`码 ${code} 的 userLine 里有内部话术：${row.userLine}`);
  }

  const backend = backendCodes();
  for (const [code, where] of TRANSPORT_CODES) backend.set(code, [...(backend.get(code) ?? []), `传输层：${where}`]);
  const missing = [...backend.keys()].filter((code) => !(code in codes));
  for (const code of missing) problems.push(`后端码 ${code} 不在表里（出处 ${backend.get(code).join('、')}）`);

  const block = renderBlock(table);
  const pages = {};
  for (const relative of PAGES) {
    const file = path.join(ROOT, relative);
    const text = fs.readFileSync(file, 'utf8');
    pages[relative] = text;
    if (text.indexOf(block) < 0) {
      if (check) problems.push(`${relative}：内联段与生成结果不一致（重跑本件即可）`);
      else {
        fs.writeFileSync(file, splicePage(text, block, relative).text, 'utf8');
        say(`[write] ${relative}：重写内联段（${String(block.split('\n').length)} 行）`);
      }
    } else if (!check) {
      say(`[keep] ${relative}：内联段已是最新`);
    }
  }

  say(`表：${String(Object.keys(codes).length)} 个码（app/data/ui-error-codes.json）`);
  say(`后端码：${String(backend.size)} 个（来自 ${String(CODE_SOURCES.length)} 个源码文件）；覆盖 ${String(backend.size - missing.length)}/${String(backend.size)}`);
  for (const [code, places] of [...backend.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    say(`  ${code in codes ? 'ok  ' : 'MISS'}  ${code}  ← ${places[0]}`);
  }
  for (const problem of problems) say(`[FAIL] ${problem}`);
  say(problems.length === 0 ? (check ? 'UI ERROR CODES CHECK PASS' : 'UI ERROR CODES WRITE PASS') : 'UI ERROR CODES CHECK FAIL');
  process.exit(problems.length === 0 ? 0 : 1);
}

main();
