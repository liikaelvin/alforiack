// reparse-check.mjs · expert 的只读复跑脚本（诊断用，团队新资产）
// 目的：在**同一份** team/research/methods-01.md 上，并排复现两种解析失败模式：
//   (1) verifier 原样逻辑（§1 逐字）：split('\n') + /^###\s+(.*)$/ 逐行 exec
//   (2) expert 附录 A 的三条正则等价写法（用 JS 重写，语义对应 .NET 的多行 ^ $）
// 只读：本脚本不写任何文件。
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const P = new URL('./methods-01.md', import.meta.url);
const buf = readFileSync(P);
const text = buf.toString('utf8');

// ---------- 指纹（带单位） ----------
console.log('SHA256=' + createHash('sha256').update(buf).digest('hex').toUpperCase());
console.log('DISK_BYTES=' + buf.length + ' 字节');
console.log('JS_CHARS=' + text.length + ' 字符');
console.log('CR_COUNT=' + (text.match(/\r/g) ?? []).length + ' 个');
console.log('LF_COUNT=' + (text.match(/\n/g) ?? []).length + ' 个');

// ---------- (1) verifier 原样逻辑：逐字复刻 ----------
function parseVerbatim(src) {
  const lines = src.split('\n');
  const entries = [];
  let cur = null;
  for (let i = 0; i < lines.length; i += 1) {
    const m = /^###\s+(.*)$/.exec(lines[i]);
    if (m !== null) {
      cur = { title: m[1].trim(), line: i + 1, body: [] };
      entries.push(cur);
      continue;
    }
    if (/^#\s/.test(lines[i])) { cur = null; continue; }
    if (cur !== null) cur.body.push(lines[i]);
  }
  return entries;
}

const eRaw = parseVerbatim(text);                                  // 原样（CRLF 未归一）
const eLF = parseVerbatim(text.replace(/\r\n?/g, '\n'));           // 只加那一行归一
console.log('V_ORIGINAL_CRLF=' + eRaw.length + ' 条');
console.log('V_ORIGINAL_LF=' + eLF.length + ' 条');

// 判别用：去掉行尾锚定 $（其余不变）
function parseNoDollar(src) {
  let n = 0;
  for (const l of src.split('\n')) if (/^###\s+(.*)/.exec(l) !== null) n += 1;
  return n;
}
console.log('V_NO_DOLLAR_CRLF=' + parseNoDollar(text) + ' 条');
console.log('V_NO_DOLLAR_LF=' + parseNoDollar(text.replace(/\r\n?/g, '\n')) + ' 条');

// ---------- (2) expert 附录 A 三条正则（JS 对应写法） ----------
// patA: ^### (Q\d+-\d+)$  ；patB: 去 $ ；patC: \r?$
const patA = /^### (Q\d+-\d+)$/;      // 单行字符串上等价于 .NET (?m) 行首行尾锚定
const patB = /^### (Q\d+-\d+)/;
const patC = /^### (Q\d+-\d+)\r?$/;
function countBy(src, re) {
  let n = 0;
  for (const l of src.split('\n')) if (re.exec(l) !== null) n += 1;
  return n;
}
const lf = text.replace(/\r\n?/g, '\n');
console.log('E_patA_CRLF=' + countBy(text, patA) + ' 条; E_patA_LF=' + countBy(lf, patA) + ' 条');
console.log('E_patB_CRLF=' + countBy(text, patB) + ' 条; E_patB_LF=' + countBy(lf, patB) + ' 条');
console.log('E_patC_CRLF=' + countBy(text, patC) + ' 条; E_patC_LF=' + countBy(lf, patC) + ' 条');

// ---------- (3) 机制直证：JS 里 . 是否吃 \r、$ 是否可达 ----------
console.log('JS_DOT_MATCHES_CR=' + /^.$/.test('\r'));
console.log('JS_a_dot_dollar_on_aCR=' + /^a(.*)$/.test('a\r'));
console.log('JS_a_dot_dollar_on_a=' + /^a(.*)$/.test('a'));

// ---------- (4) 现场样本行（证明标题行编号后还有文字） ----------
const sampleRaw = (text.split('\n').find((l) => l.startsWith('### Q1-1')) ?? '');
const sampleLf = (lf.split('\n').find((l) => l.startsWith('### Q1-1')) ?? '');
console.log('SAMPLE_CRLF=' + JSON.stringify(sampleRaw.slice(0, 40)));
console.log('SAMPLE_LF=' + JSON.stringify(sampleLf.slice(0, 40)));
