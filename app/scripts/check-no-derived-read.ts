#!/usr/bin/env node
/**
 * app/scripts/check-no-derived-read.ts —— **F3 判据**：禁止直接读断面派生字段（硬断言）
 *
 * ## 为什么要有这条
 * `f-turn500` 的病根：`turn.archive.persona` 是**由档案六字段编译出的派生态**，断面瘦身（`B2`）后该字段不再落盘，
 * 而 `core/reply.ts` 仍直接读它 ⇒ 运行时 `TypeError: Cannot read properties of undefined`（`POST /turn` 500，
 * `code=handler-failed`）。这类回归**编译期抓不到**（`Record<string,string>`／`as` 断言都能过），故立一条可执行断言。
 *
 * ## 判据（三条）
 * ① **派生块清单不许手写**：运行期从 `app/src/core/derive/slim.ts` 里 `DERIVED_SNAPSHOT_BLOCKS` 的数组字面量
 *    **逐字解析**得到；解析失败 ⇒ 直接红（不退回手写清单）。
 * ② **直接读取＝成员访问链命中派生块路径**：`app/src/**&#47;*.ts`（不含 `.d.ts`）里任一属性访问链，
 *    其**末 N 段**与某个派生块路径逐段相同 ⇒ 记一处命中（`a.b.c` 与 `b.c` 都算，只要 `b.c` 是派生路径）。
 *    例：`turn.archive.persona`、`filled.character.emotionResting`、`view.world.weatherWeights`。
 * ③ **默认口径＝命中即红**（运行简报原文：「命中即报错退出 1」）。`--baseline <file>` 才进「收债模式」：
 *    基线表里的命中不判红，**基线外的新命中仍判红**；基线键＝`<文件> :: <所在声明链> :: <访问链> ×<出现次数>`，
 *    因此**同一函数里再加一处同链直读（次数变）、或换到别处再读（声明链变）都会转红**，基线不会整文件遮盖。
 *
 * ## 口径（如实写，不藏）
 * - **派生层自身豁免**：`app/src/core/derive/**` 是**定义派生**的地方（如 `slim.ts:patchOf` 必须读视图字段才能拼 patch），
 *   按目录整块豁免，并在输出里报豁免了几处，便于复核时看见豁免规模。
 * - **现算读取不算直读**（三条，都只针对「值已经过现算入口编译、不是原始断面」）：
 *   - `E1` 调用结果：链的基底是**对现算入口的调用**（`applySnapshotView(raw).preset.values`）；**只认入口名单**，
 *     「任意函数调用」不再豁免（`getSnapshot().archive.persona` 这类按断面取值照样报红）。
 *   - `E2` 视图变量：链根标识符在本文件里**由现算入口直接赋值**，**变量名随便叫什么**（`const compiled = deriveSnapshotView(raw)`）；
 *     按被调**标识符**判定，不靠名字、不靠切片文本。
 *   - `E3` 视图型变量：链根标识符的**声明处带类型标注 `SnapshotView`**（`SnapshotView` 就是编译后视图的类型：
 *     派生块在其中都有、`persona` 之类不在其中）—— 静态类型已声明「这是编译视图」。
 *   `E1`／`E2`／`E3` 各自豁免了几处都会打印，不隐藏。
 * - **`gaps`／`pending` 这两个块名不在裸名下判定**：它们是通用英文词，全仓同名读取上百处（与断面无关的 `picked.gaps`、
 *   `preset.pending` 等），按名字匹配会全线误报。本脚本只在**基底标识符是断面惯用名**（`SNAPSHOT_ROOT_NAMES`）
 *   且链恰为两段时计入；这一条的覆盖面**窄于**其余 9 个块，报告里单独登记。
 * - **补充一条 `archive.persona`**：`DERIVED_SNAPSHOT_BLOCKS` 目前**没有**这一条（persona 由 `core/derive/live-persona.ts`
 *   由六字段编译，属「派生」但未登记进瘦身清单）；本脚本按运行简报把它作为补充项纳入判定，清单来源分两处标注。
 * - **已知误报面**：基底变量名恰好叫 `preset`／`character`／`world` 且其值由本地现算函数产出时，读 `.values` 等仍会被计入
 *   （如 `adapters/init-preset.ts` 的 `preset.values`）；这类进收债基线、不假装它干净。
 * - **只认语法命中，不做类型推断**：字符串下标 `x['persona']`／可选链 `x?.archive?.persona` 都计入；
 *   解构 `const { persona } = archive`、动态拼串等**认不出**，属已知漏检面。
 *
 * 用法（仓根为工作目录）：
 *   node app/scripts/check-no-derived-read.ts                     # 默认＝命中即红（简报口径）
 *   node app/scripts/check-no-derived-read.ts --baseline app/scripts/no-derived-read.baseline.json  # 收债模式
 *   node app/scripts/check-no-derived-read.ts --verbose           # 连带打印命中明细与被豁免处
 *   node app/scripts/check-no-derived-read.ts --json              # 机器可读
 *   node app/scripts/check-no-derived-read.ts --write-baseline    # 重写基线（需有人复核 diff，勿随手跑）
 *   node app/scripts/check-no-derived-read.ts --src <dir> --blocks <file> --baseline <file|none>
 *        # ↑ --src／--baseline 供**负控制**用（点到一个故意污染的假树，判据必须转红）
 * 退出码：0 全绿 · 1 有红（红逐条打印）· 2 脚本自身用错/结构解析失败。
 */
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '..', '..');
const requireFromApp = createRequire(join(REPO_ROOT, 'app', 'package.json'));
const ts = requireFromApp('typescript') as typeof import('typescript');

/** 断面惯用基底名：只用于 `gaps`／`pending` 这两个通用词块的两段式判定（见口径）。 */
const SNAPSHOT_ROOT_NAMES = new Set(['snap', 'snapshot', 's', 'raw', 'before', 'after', 'filled', 'slim', 'turn', 'view']);

/** 派生层目录（相对 `<src>`）：定义派生处，整块豁免。 */
const DERIVATION_LAYER = join('core', 'derive');

/** **现算入口名单**（短名）：被调标识符命中这些名字，才算「值已经过编译」。`derive/` 内的实现见各导出函数。 */
const DERIVATION_ENTRIES: readonly string[] = [
  'deriveSnapshotView', // core/derive/snapshot-view.ts:130 —— 输入 ⇒ SnapshotView（53 条派生）
  'applySnapshotView',  // core/derive/slim.ts:107 —— 原始断面 ⇒ 输入／状态＋补回的派生
  'personaOfArchive',   // core/derive/live-persona.ts:88 —— 档案 ⇒ persona 文本（缺项即抛）
  'withSnapshotView',   // adapters/snapshot-entry.ts:296 —— 断面 ⇒ 补回视图后的 Snapshot
];

/** 编译后视图的类型名：声明成这个类型的变量，读其派生块属正常（`persona` 之类不在该类型里）。 */
const COMPILED_VIEW_TYPE = /\bSnapshotView\b/;

/** 未登记进 `DERIVED_SNAPSHOT_BLOCKS` 但按运行简报属派生的路径（来源：run 简报 F1 根因段）。 */
const SUPPLEMENTARY_BLOCKS: readonly string[] = ['archive.persona'];

interface Args { src: string; blocks: string; baseline: string | null; writeBaseline: boolean; verbose: boolean; json: boolean }
interface Hit { file: string; line: number; chain: string; block: string; source: 'slim' | 'supplementary'; context: string }
interface Exemption { file: string; line: number; chain: string; why: 'E1' | 'E2' | 'E3' }

const die = (message: string, code = 2): never => {
  process.stderr.write(`[check-no-derived-read] ${message}\n`);
  process.exit(code);
};

function parseArgs(argv: readonly string[]): Args {
  const value = (name: string): string | undefined => {
    const index = argv.indexOf(`--${name}`);
    return index === -1 ? undefined : argv[index + 1];
  };
  const src = resolve(REPO_ROOT, value('src') ?? join('app', 'src'));
  const blocks = resolve(REPO_ROOT, value('blocks') ?? join('app', 'src', 'core', 'derive', 'slim.ts'));
  const rawBaseline = value('baseline');
  // 默认 null ＝ 命中即红（简报口径）；只有显式给 --baseline <file> 才进收债模式。
  const baseline = rawBaseline === undefined || rawBaseline === 'none' ? null : resolve(REPO_ROOT, rawBaseline);
  return { src, blocks, baseline, writeBaseline: argv.includes('--write-baseline'), verbose: argv.includes('--verbose'), json: argv.includes('--json') };
}

/** 从 `slim.ts` 源文本里**逐字解析** `DERIVED_SNAPSHOT_BLOCKS` 的数组字面量（不手写、不改源）。 */
function blocksFromSlim(file: string): string[] {
  if (!existsSync(file)) die(`派生块清单源文件不存在：${file}`);
  const text = readFileSync(file, 'utf8');
  // 只认**声明处**（注释里也提到这个名字，不能拿注释当锚）。
  const declaration = /export\s+const\s+DERIVED_SNAPSHOT_BLOCKS\b[^=]*=/.exec(text);
  if (declaration === null) die(`在 ${file} 里找不到 DERIVED_SNAPSHOT_BLOCKS 的声明（清单来源变了 ⇒ 不猜、不退回手写清单）`);
  const open = text.indexOf('[', declaration.index + declaration[0].length);
  const close = text.indexOf(']', open);
  if (open === -1 || close === -1) die(`在 ${file} 里 DERIVED_SNAPSHOT_BLOCKS 的数组字面量解析失败`);
  const literal = text.slice(open, close);
  const paths = [...literal.matchAll(/'([^']+)'|"([^"]+)"/g)].map((m) => m[1] ?? m[2]);
  if (paths.length === 0) die(`在 ${file} 里 DERIVED_SNAPSHOT_BLOCKS 解析出 0 条路径（结构变了 ⇒ 不猜）`);
  return paths;
}

/** 递归列 `.ts`（不含 `.d.ts`、不含派生层目录）。 */
function listSources(dir: string, excluded: string): string[] {
  const out: string[] = [];
  const walk = (current: string): void => {
    for (const name of readdirSync(current).sort()) {
      const full = join(current, name);
      if (statSync(full).isDirectory()) {
        if (resolve(full) === resolve(excluded)) continue;
        walk(full);
      } else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) out.push(full);
    }
  };
  walk(dir);
  return out;
}

/** 成员访问链：名字序列（根不是标识符时记为 `<expr>`）＋ 根表达式节点；`x['persona']` 也展开成同名链段。 */
function chainOf(node: import('typescript').Node): { names: string[]; root: import('typescript').Node } | null {
  const names: string[] = [];
  let current: import('typescript').Node = node;
  for (;;) {
    if (ts.isPropertyAccessExpression(current)) { names.unshift(current.name.text); current = current.expression; continue; }
    if (ts.isElementAccessExpression(current)) {
      const arg = current.argumentExpression;
      if (arg !== undefined && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) {
        names.unshift(arg.text); current = current.expression; continue;
      }
      return null;
    }
    break;
  }
  names.unshift(ts.isIdentifier(current) ? current.text : '<expr>');
  return { names, root: current };
}

/** 去掉括号／`as`／非空断言，看链的基底究竟是什么。 */
function unwrapSyntactic(node: import('typescript').Node): import('typescript').Node {
  let current = node;
  for (;;) {
    if (ts.isParenthesizedExpression(current) || ts.isAsExpression(current) || ts.isNonNullExpression(current)) { current = current.expression; continue; }
    return current;
  }
}

/** 被调方（`f(...)` 里的 `f`／`a.b(...)` 里的 `b`）的短名；不是简单调用 ⇒ null。 */
function calleeNameOf(call: import('typescript').CallExpression): string | null {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text;
  return null;
}

const isDerivationEntryCall = (node: import('typescript').Node): boolean =>
  ts.isCallExpression(node) && calleeNameOf(node) !== null && DERIVATION_ENTRIES.includes(calleeNameOf(node) as string);

/** E2：本文件里由现算入口调用**直接赋值**的标识符（变量名任意）。 */
function derivationEntryVars(sourceFile: import('typescript').SourceFile): Set<string> {
  const names = new Set<string>();
  const visit = (node: import('typescript').Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer !== undefined) {
      if (isDerivationEntryCall(unwrapSyntactic(node.initializer))) names.add(node.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return names;
}

/** E3：声明处带 `SnapshotView` 类型标注的标识符（参数、变量；解构名不管 —— 那是另一条口径）。 */
function compiledViewTypeVars(sourceFile: import('typescript').SourceFile): Set<string> {
  const names = new Set<string>();
  const add = (name: import('typescript').Node, type: import('typescript').TypeNode | undefined): void => {
    if (type === undefined || !ts.isIdentifier(name)) return;
    if (COMPILED_VIEW_TYPE.test(type.getText(sourceFile))) names.add(name.text);
  };
  const visit = (node: import('typescript').Node): void => {
    if (ts.isParameter(node)) add(node.name, node.type);
    else if (ts.isVariableDeclaration(node)) add(node.name, node.type);
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return names;
}

/** 命中所处的声明链（函数／方法／类／具名箭头函数），用于基线键的上下文指纹；模块顶层记 `<module>`。 */
function contextOf(node: import('typescript').Node): string {
  const parts: string[] = [];
  let current: import('typescript').Node | undefined = node;
  while (current !== undefined) {
    const name = contextNameOf(current);
    if (name !== null) parts.unshift(name);
    current = current.parent;
  }
  return parts.length === 0 ? '<module>' : parts.join('/');
}

function contextNameOf(node: import('typescript').Node): string | null {
  if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isClassDeclaration(node)) {
    return node.name === undefined ? null : node.name.getText();
  }
  if (ts.isConstructorDeclaration(node)) return 'constructor';
  // 具名箭头／函数表达式：取所在变量声明或属性名的名字。
  if ((ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && node.parent !== undefined) {
    const parent = node.parent;
    if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) return parent.name.text;
    if (ts.isPropertyAssignment(parent)) return parent.name.getText();
  }
  return null;
}

function endsWithPath(chain: readonly string[], path: readonly string[]): boolean {
  if (path.length > chain.length) return false;
  const tail = chain.slice(chain.length - path.length);
  return tail.every((name, index) => name === path[index]);
}

interface ScanResult {
  hits: Hit[];
  exemptions: Exemption[];
  files: number;
  derivationLayerHits: number;
}

function scan(args: Args, blocks: readonly { path: string; source: 'slim' | 'supplementary' }[]): ScanResult {
  const derivation = join(args.src, DERIVATION_LAYER);
  const hits: Hit[] = [];
  const exemptions: Exemption[] = [];
  let derivationLayerHits = 0;
  const allFiles = listSources(args.src, join(args.src, '__never__'));
  const targetFiles = listSources(args.src, derivation);
  for (const file of allFiles) {
    const inDerivationLayer = resolve(file).startsWith(resolve(derivation) + sep);
    const sourceFile = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ESNext, true);
    const entryVars = derivationEntryVars(sourceFile);
    const typedViews = compiledViewTypeVars(sourceFile);
    const rel = relative(REPO_ROOT, file).split(sep).join('/');
    const visit = (node: import('typescript').Node): void => {
      if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
        const chain = chainOf(node);
        if (chain !== null) {
          const { names, root } = chain;
          const base = unwrapSyntactic(root);
          const rootName = ts.isIdentifier(base) ? base.text : null;
          const why: Exemption['why'] | null =
            isDerivationEntryCall(base) ? 'E1'
              : rootName !== null && entryVars.has(rootName) ? 'E2'
                : rootName !== null && typedViews.has(rootName) ? 'E3'
                  : null;
          const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
          for (const block of blocks) {
            const parts = block.path.split('.');
            const matched = parts.length >= 2
              ? endsWithPath(names, parts)
              : names.length === 2 && names[1] === parts[0] && SNAPSHOT_ROOT_NAMES.has(names[0]);
            if (!matched) continue;
            if (inDerivationLayer) { derivationLayerHits += 1; continue; }
            if (why !== null) { exemptions.push({ file: rel, line: line + 1, chain: names.join('.'), why }); continue; }
            hits.push({ file: rel, line: line + 1, chain: names.join('.'), block: block.path, source: block.source, context: contextOf(node) });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
  // 同一节点可能命中两条路径（如 `character.archive.persona` 与 `archive.persona`）⇒ 去重。
  const seen = new Set<string>();
  const unique = hits.filter((hit) => {
    const key = `${hit.file}:${String(hit.line)}:${hit.chain}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { hits: unique, exemptions, files: targetFiles.length, derivationLayerHits };
}

/**
 * 基线键＝`<文件> :: <声明链> :: <访问链> ×<出现次数>`。
 * 带次数与上下文：同一文件同一链**再加一处**（次数变）、**换个函数再读**（声明链变）都会变成基线外的新键 ⇒ 红。
 */
function keysOf(hits: readonly Hit[]): string[] {
  const counts = new Map<string, number>();
  for (const hit of hits) {
    const key = `${hit.file} :: ${hit.context} :: ${hit.chain}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([key, count]) => `${key} ×${String(count)}`).sort();
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  if (!existsSync(args.src)) die(`扫描根不存在：${args.src}`);
  const slimBlocks = blocksFromSlim(args.blocks);
  const missingSupplementary = SUPPLEMENTARY_BLOCKS.filter((path) => !slimBlocks.includes(path));
  const blocks = [
    ...slimBlocks.map((path) => ({ path, source: 'slim' as const })),
    ...missingSupplementary.map((path) => ({ path, source: 'supplementary' as const })),
  ];
  const { hits, exemptions, files, derivationLayerHits } = scan(args, blocks);

  const baselineKeys = args.baseline !== null && existsSync(args.baseline)
    ? (JSON.parse(readFileSync(args.baseline, 'utf8')) as { keys?: readonly string[] }).keys ?? []
    : [];
  if (args.baseline !== null && !existsSync(args.baseline) && !args.writeBaseline) die(`基线文件不存在：${args.baseline}（默认不给 --baseline 就是「命中即红」）`);
  const baselineSet = new Set(baselineKeys);
  const hitKeys = keysOf(hits);
  const debtMode = args.baseline !== null;
  // 默认（无基线）＝每一条命中都算红；收债模式＝只有基线外的键算红。
  const newKeys = debtMode ? hitKeys.filter((key) => !baselineSet.has(key)) : hitKeys;
  const staleKeys = debtMode ? baselineKeys.filter((key) => !hitKeys.includes(key)).sort() : [];
  // 默认口径下**不豁免**任何东西，只额外打印一句「这 N 条里有几条已被登记为债」，方便看还债进度。
  const DEFAULT_BASELINE = resolve(REPO_ROOT, join('app', 'scripts', 'no-derived-read.baseline.json'));
  const debtHint = !debtMode && existsSync(DEFAULT_BASELINE)
    ? new Set(((JSON.parse(readFileSync(DEFAULT_BASELINE, 'utf8')) as { keys?: readonly string[] }).keys ?? []).filter((key) => newKeys.includes(key))).size
    : 0;
  const exemptionCounts = {
    E1: exemptions.filter((item) => item.why === 'E1').length,
    E2: exemptions.filter((item) => item.why === 'E2').length,
    E3: exemptions.filter((item) => item.why === 'E3').length,
  };

  if (args.writeBaseline) {
    if (args.baseline === null) die('--write-baseline 需要一份基线路径（不能是 none）');
    const payload = {
      note: 'F3 基線：已存在的派生字段直读（债）。默认口径是「命中即红」；只有显式 --baseline 指向本表才按债判定，且基线外的键（含同链多出现一次、换函数再读）仍退出 1。键＝`<文件> :: <声明链> :: <访问链> ×<次数>`。',
      generatedBy: 'app/scripts/check-no-derived-read.ts --write-baseline',
      scanSurface: {
        src: relative(REPO_ROOT, args.src).split(sep).join('/'),
        files,
        blocks: blocks.map((block) => `${block.path}(${block.source})`),
        derivationEntries: DERIVATION_ENTRIES,
        derivationLayerHitsNotJudged: derivationLayerHits,
        exemptions: exemptionCounts,
      },
      count: hitKeys.length,
      keys: hitKeys,
    };
    writeFileSync(args.baseline, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    // 写基线是「登记现状」，不是判定：写完即退出 0（否则 `--write-baseline` 永远红，无法生成基线）。
    process.stdout.write(`[check-no-derived-read] 已写基线：${relative(REPO_ROOT, args.baseline).split(sep).join('/')}（${String(hitKeys.length)} 条键）——请人工复核 diff 只增不减之后才可用作收债表\n`);
    process.exit(0);
  }

  const report = {
    mode: debtMode ? `收债模式（基线：${relative(REPO_ROOT, args.baseline as string).split(sep).join('/')}）` : '命中即红（简报口径，无基线）',
    scanSurface: { src: relative(REPO_ROOT, args.src).split(sep).join('/'), filesScanned: files, derivationLayerHitsNotJudged: derivationLayerHits, exemptions: exemptionCounts },
    blockList: { fromSlim: slimBlocks, supplementary: SUPPLEMENTARY_BLOCKS, total: blocks.length },
    hits: hits.length, distinctHitKeys: hitKeys.length, baselineKeys: baselineSet.size, newHits: newKeys, staleBaselineKeys: staleKeys,
    detail: hits,
    exemptionDetail: args.verbose ? exemptions : undefined,
  };

  if (args.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    const relBlocks = relative(REPO_ROOT, args.blocks).split(sep).join('/');
    process.stdout.write(`[check-no-derived-read] 口径：${report.mode}\n`);
    process.stdout.write(`[check-no-derived-read] 派生块清单（源：${relBlocks}，逐字解析）：${slimBlocks.join(' / ')}\n`);
    if (missingSupplementary.length > 0) process.stdout.write(`[check-no-derived-read] 补充判定的派生路径（slim 清单未登记）：${missingSupplementary.join(' / ')}\n`);
    process.stdout.write(`[check-no-derived-read] 现算入口名单（E1/E2 只认这些被调名）：${DERIVATION_ENTRIES.join(' / ')}\n`);
    process.stdout.write(`[check-no-derived-read] 扫描面：${relative(REPO_ROOT, args.src).split(sep).join('/')}/**/*.ts 共 ${String(files)} 个文件（不含 .d.ts；跳过派生层 ${DERIVATION_LAYER.replace(sep, '/')}：该层内命中 ${String(derivationLayerHits)} 处不计）\n`);
    process.stdout.write(`[check-no-derived-read] 豁免：E1 调用结果 ${String(exemptionCounts.E1)} 处；E2 现算视图变量 ${String(exemptionCounts.E2)} 处；E3 SnapshotView 类型变量 ${String(exemptionCounts.E3)} 处\n`);
    process.stdout.write(`[check-no-derived-read] 命中 ${String(hits.length)} 处／去重键 ${String(hitKeys.length)} 条；基线 ${String(baselineSet.size)} 条 ⇒ 判红 ${String(newKeys.length)} 条，基线陈旧 ${String(staleKeys.length)} 条\n`);
    if (!debtMode) process.stdout.write(`[check-no-derived-read] 默认口径不豁免：上面这 ${String(newKeys.length)} 条全判红；其中 ${String(debtHint)} 条已在债表 app/scripts/no-derived-read.baseline.json 里登记（还债进度）。要只判新命中（如做 CI 门）显式加 --baseline app/scripts/no-derived-read.baseline.json\n`);
    if (args.verbose) for (const hit of hits) process.stdout.write(`  · ${hit.file}:${String(hit.line)}  ${hit.context}  ${hit.chain}  [${hit.block}·${hit.source}]\n`);
    if (args.verbose) for (const item of exemptions) process.stdout.write(`  ~ 豁免 ${item.why}：${item.file}:${String(item.line)}  ${item.chain}\n`);
    for (const key of newKeys) process.stdout.write(`  ✗ 红（不许直读断面派生字段）：${key}\n`);
    for (const key of staleKeys) process.stdout.write(`  · 基线陈旧（已无此命中，建议从基线删掉）：${key}\n`);
  }

  if (newKeys.length > 0) {
    process.stdout.write(`[check-no-derived-read] 红：${String(newKeys.length)} 条派生字段直读（断面派生字段不许直读，改现算入口 deriveSnapshotView／applySnapshotView／personaOfArchive）\n`);
    process.exit(1);
  }
  process.stdout.write('[check-no-derived-read] 绿：无派生字段直读\n');
  process.exit(0);
}

main();
