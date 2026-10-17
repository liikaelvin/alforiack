#!/usr/bin/env node
// ledger-index.mjs · team/INDEX.md §3「命令 C」的生成器（task-4 落盘）
//
// 用途：机械重建 team/INDEX.md 里 <!-- LEDGER-INDEX:BEGIN --> 与
//       <!-- LEDGER-INDEX:END --> 之间的「台账条目索引段」。
// 口径（与 INDEX.md §3 命令 C 一致，改动须同步改那一段）：
//   1. 扫 team/theory-ledger.md 的 `^## ` 标题（＝每条一行）；
//   2. 状态取该条正文里第一行 `- 审批状态：…`（去 ** 与首尾空格，超 40 字截断加 …）；
//   3. 标题跨行（括号未闭合）时把续行拼回单行（最多 3 行）；
//   4. 分组＝标题开头的 ID 前缀（L/G/R/EXP/OBS/E/I/T/PN/K），无 ID 前缀者进「其他」；
//   5. 各分组按固定次序输出，组内保持台账原顺序；行内 `|` 转义为 `\|`。
// 幂等：只替换标记之间的整段（禁锚点插入），反复跑结果一致。
//
// 用法：
//   node team/tools/ledger-index.mjs            # 重建（写盘）
//   node team/tools/ledger-index.mjs --check    # 只打印读数，不写盘
//   node team/tools/ledger-index.mjs --print    # 打印整段而不写盘
//
// 断言（L-57：解析类脚本必须先断言条数；不符即报错退出，不写盘）：
//   台账 `^## ` 行数 ＝ 解析出的条目数 ＝ 生成的表格行数。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)); // team/tools
const TEAM = path.dirname(HERE);                            // team
const LEDGER = path.join(TEAM, "theory-ledger.md");
const INDEX = path.join(TEAM, "INDEX.md");
const BEGIN = "<!-- LEDGER-INDEX:BEGIN -->";
const END = "<!-- LEDGER-INDEX:END -->";

const GROUPS = [
  ["L", "Lead 裁定"],
  ["G", "缺口"],
  ["R", "规则"],
  ["EXP", "经验结论"],
  ["OBS", "观察"],
  ["E", "事件"],
  ["I", "指令"],
  ["T", "过程与查证记录"],
  ["PN", "数值缺口"],
  ["K", "其他编号"],
];

const STATUS_RE = /^[-*]\s*\**审批状态\**\s*[:：]\s*(.*)$/;
const HEAD_RE = /^([A-Za-z]+)-(\d+)/;

function die(msg) {
  console.error("LEDGER-INDEX ERROR: " + msg);
  process.exit(1);
}

const raw = fs.readFileSync(LEDGER, "utf8");
const declaredHeadings = (raw.match(/^## /gm) || []).length;
const sections = raw.split(/^## /m).slice(1);
if (sections.length !== declaredHeadings) {
  die("标题数不一致：^## 行 " + declaredHeadings + " ≠ 解析段 " + sections.length);
}

const groups = {};
let noStatus = 0;
let joinedTitles = 0;

for (const section of sections) {
  const lines = section.split(/\r?\n/);
  let title = lines[0].trim();
  const extra = [];
  let k = 1;
  while (title.split("（").length - title.split("）").length > 0 && k < 4 && lines[k] !== undefined) {
    title = title + lines[k].trim();
    extra.push(lines[k].trim());
    k++;
  }
  if (extra.length) joinedTitles++;

  let status = "（无审批状态字段）";
  for (let i = 1; i < lines.length; i++) {
    const m = STATUS_RE.exec(lines[i]);
    if (m) {
      status = (m[1] || "").replace(/\*\*/g, "").trim() || "（空）";
      break;
    }
  }
  if (status === "（无审批状态字段）") noStatus++;
  if (status.length > 40) status = status.slice(0, 40) + "…";

  const idm = HEAD_RE.exec(title);
  const key = idm ? idm[1].toUpperCase() : "其他";
  const id = idm ? idm[0] : "—";
  if (!groups[key]) groups[key] = [];
  groups[key].push({
    id,
    title: title.replace(/\|/g, "\\|"),
    status: status.replace(/\|/g, "\\|"),
  });
}

const total = Object.keys(groups).reduce((n, k) => n + groups[k].length, 0);
if (total !== declaredHeadings) {
  die("表格行数 " + total + " ≠ 台账标题数 " + declaredHeadings);
}

const known = GROUPS.map((g) => g[0]);
const extras = Object.keys(groups).filter((k) => known.indexOf(k) < 0 && k !== "其他");
const order = known.concat(extras).concat(["其他"]);

let out = BEGIN + "\n";
out += "**口径**：下表由 §3 命令 C 机械生成（`team/tools/ledger-index.mjs`：扫 `team/theory-ledger.md` 的 `^## ` 标题 + 该条「审批状态」行；标题跨行时续行拼回；状态超 40 字截断）；**PN 系列**在 `pending-numbers.md`，不在此表；**O 系列（所有者判例 O-1／O-2／O-3）在 `intent-baseline.md`**，也不在此表。\n\n";

const counts = [];
for (const key of order) {
  const arr = groups[key];
  if (!arr || !arr.length) {
    counts.push(key + "=0");
    continue;
  }
  let label = key;
  for (const g of GROUPS) if (g[0] === key) label = g[1];
  if (label === key && key !== "其他") label = "其他编号";
  counts.push(key + "=" + arr.length);
  out += "### " + key + " · " + label + "（" + arr.length + "）\n\n| 编号 | 一行摘要（台账标题） | 状态 |\n|---|---|---|\n";
  for (const r of arr) out += "| " + r.id + " | " + r.title + " | " + r.status + " |\n";
  out += "\n";
}
out = out.replace(/\n+$/, "\n");

const idx = fs.readFileSync(INDEX, "utf8");
const b = idx.indexOf(BEGIN);
const e = idx.indexOf(END);
if (b < 0 || e < 0 || e < b) die("INDEX.md 里找不到成对的 " + BEGIN + " / " + END);
if (idx.indexOf(BEGIN, b + 1) >= 0 || idx.indexOf(END, e + 1) >= 0) die("标记重复出现，拒绝写入");

const next = idx.slice(0, b) + out + END + idx.slice(e + END.length);
const changed = next !== idx;

console.log(
  "STAT ledgerHeadings=" + declaredHeadings +
  " rows=" + total +
  " noStatus=" + noStatus +
  " joinedTitles=" + joinedTitles +
  " groups=" + counts.join(",")
);
console.log("BLOCK lines=" + out.split("\n").length + " chars=" + out.length);

const args = process.argv.slice(2);
if (args.indexOf("--print") >= 0) {
  console.log(out);
} else if (args.indexOf("--check") >= 0) {
  console.log("CHECK only（未写盘）；写盘后段内容" + (changed ? "会变化" : "不变（已幂等）"));
} else {
  fs.writeFileSync(INDEX, next);
  console.log("WROTE " + path.relative(path.dirname(TEAM), INDEX).replace(/\\/g, "/") + " bytes=" + Buffer.byteLength(next) + (changed ? "" : "（内容与改前一致）"));
}
