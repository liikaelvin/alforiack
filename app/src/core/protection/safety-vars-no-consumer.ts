/**
 * core/protection/safety-vars-no-consumer.ts —— **安全一组「有意无消费者」**（读侧负存在性）
 *
 * ## 判据出处（逐字；行号实测）
 * - `变量关系表.md` **L269**「| `safe_breaker` / `fail_count` / `frozen` / `death_record` | **S** | 系统信号 | **无模块读**——见下 |」
 * - 同件 **L276**「> | `safe_breaker` | **无**——它是**下游的门**("退到基线"由安全层自己执行),没有任何模块**读它** |」
 * - 同件 **L277**「> | `fail_count` / `frozen` / `death_record` | **无**——它们是**记录**,不是输入 |」
 * - 同件 **L279**「> **这是设计事实,不是遗漏:**」；**L281**「> **安全"不读任何角色状态"**,而反过来**角色也不读安全状态**。」
 * - **例外**：同件 **L275**「> | `safe_rules` | **有**——它被**安全层**求值(§5.11),而安全层不是一个模块式的消费者 |」
 *
 * ## 本件做什么／不做什么
 * 落**闭集（4 名）＋例外（1 名）＋读侧负存在性的判据面**，并给一个**只读扫描器**（去注释后找读点）。
 * ⚠️ **扫不到 ≠ 已证无消费者**：判级＝**只能证伪**，反例＝命中一处角色侧读点。
 * 本件**不写盘、不起子进程、不新增写入口**，也不裁「这四个量的落点该在哪」。
 */
/** 四条 S 类安全变量（**逐字**＝`变量关系表.md` L269 那一格的四个反引号名）。 */
export const SAFETY_STATE_VARS = ['safe_breaker', 'fail_count', 'frozen', 'death_record'] as const;
/** 例外：**被求值 ≠ 被模块读**（逐字出处 L275）。 */
export const SAFE_RULES_EVALUATED_VAR = 'safe_rules';
/**
 * **同名碰撞**（实测 `app/src/**`：`frozen` 另有 5 处同形名 —— 档案冻结读数，非本安全变量；读数见 `_tmp/miss-safety6/`）
 * ⇒ 名字面判不动「安全状态 `frozen`」：负存在性断言只覆盖**名字唯一**的这三个。**（我方推演，非所有者口径）**
 */
export const UNAMBIGUOUS_SAFETY_VARS = ['safe_breaker', 'fail_count', 'death_record'] as const;
export const HOMONYM_VAR = 'frozen';
export type SafetyVarReadVerdict = '无消费者' | '未载';
export interface SafetyVarReadDecision { readonly verdict: SafetyVarReadVerdict; readonly code: string; readonly falsifiedBy: string }
/** 判定（纯函数、无 IO）：**没有「有消费者」这一态**——本件只登记「无」与「未载」。 */
export function judgeSafetyVarRead(name: string): SafetyVarReadDecision {
  const recorded = (SAFETY_STATE_VARS as readonly string[]).includes(name);
  return {
    verdict: recorded ? '无消费者' : '未载',
    code: recorded ? 'safety-var-no-consumer-by-design' : 'safety-var-not-registered',
    falsifiedBy: '任一角色侧模块读这四个量中的任一个 ⇒ 本条判否',
  };
}
/** 判级与扫描面声明（**只声明扫描面，不做「全系统不存在」的断言**）。 */
export const NO_CONSUMER_NOTE =
  '判级＝**只能证伪**（`变量关系表.md` L464「§2.9 安全一组**有意无消费者**」）；'
  + '扫描面＝调用方给的源码表（本单自检跑 `app/src/**/*.ts`）；**未覆盖** `app/dist/**`／`harness/**`／`team/**`。';

const IDENT = /[A-Za-z0-9_$]/u;
/** 去注释**但保留行号**（块注释里的非换行字符替换为空格 ⇒ 行数不漂）。 */
const stripComments = (src: string): readonly string[] => src
  .replace(/\/\*[\s\S]*?\*\//gu, (m) => m.replace(/[^\n]/gu, '')).split(/\r?\n/u).map((l) => l.replace(/\/\/.*$/u, ''));
/** 只读扫描器：报出去注释后仍出现的读点（行号 1-based）。`death_record` 不误伤 `safe_death_record`；
 *  **断言面由调用方限定**（本单自检只对 `UNAMBIGUOUS_SAFETY_VARS` 三名断言——`frozen` 同名碰撞）。 */
export function findSafetyVarReaders(sources: Readonly<Record<string, string>>): readonly string[] {
  const hits: string[] = [];
  for (const [file, src] of Object.entries(sources)) {
    for (const [i, line] of stripComments(src).entries()) {
      for (const name of SAFETY_STATE_VARS) {
        for (let at = line.indexOf(name); at >= 0; at = line.indexOf(name, at + 1)) {
          if (!IDENT.test(at > 0 ? line[at - 1] : '') && !IDENT.test(line[at + name.length] ?? '')) hits.push(`${file}:${i + 1}:${name}`);
        }
      }
    }
  }
  return hits;
}
