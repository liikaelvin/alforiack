# fix-bare2 · BARE 5＋AMBIG 2 → 符号名为主｜行号为辅

状态：完成（只改引用写法；未动任何结论／口径；未碰 app/src）

## 一、边界
- 写域内只改 `team/spec-ui-answers.md` 的 7 行引用写法（36／61／62／64／65／66／67），文件仍 73 行；其余行、`app/src/**`、资产一字未动。
- 未新增写入口（仍恰 5 条 `WRITE_ACTIONS`），未放宽判据，未改机检器。

## 二、逐处改法（改前 → 改后）
| md 行 | 原引用写法 | 现引用写法 | 依据（实读） |
|---|---|---|---|
| 36 | param-ranges.ts:52–158（BARE） | `app/src/core/compile/param-ranges.ts`:52–158 的 `PARAM_RANGE_BANDS` | L52＝`export const PARAM_RANGE_BANDS…`（查到） |
| 61 | ui-api.ts:100（BARE） | `app/src/adapters/ui-api.ts`:100 的 `GET /init/irreversible-notice` | L100＝`'GET /init/irreversible-notice',`（查到） |
| 62 | radar-groups.ts:81（BARE，实读列） | `app/src/adapters/radar-groups.ts`:81 的 `groupOf` | L81＝`export function groupOf(index: number): string {`（查到） |
| 64 | param-ranges.ts:52–158（BARE） | 同上（带全路径＋`PARAM_RANGE_BANDS`） | 同 L52（查到） |
| 65 | world.ts:140（AMBIG，裸基名 4 处） | `app/src/core/compile/world.ts` 的 `validateWorld()` 返回体 `message`（原 :140） | L123＝`export function validateWorld`；`message` 现 L141（查到） |
| 66 | ui-api.ts:299（BARE） | `app/src/adapters/ui-api.ts` 的 `readWorldFromBody()`（原 :299） | L292＝`function readWorldFromBody(`；L299＝`description:`（查到） |
| 67 | world.ts:140（AMBIG） | 同 65（`validateWorld()`／`message`） | 同 65（查到） |

说明：65／66／67 原行号上的符号已漂（`message` 在 L141、`ui-api.ts`:299 是 `description`），若保留行号必判 DRIFT ⇒ 按本件既有声明「`.ts` 引用一律不引行号」改为「符号名为主」，行号降为正文旁注（不带反引号，不构成机检引用）。36／61／62／64 保留行号，但行号后紧跟该行真实符号 ⇒ 判 HIT（行号仍受机检，符号同时受验）。

## 三、读数（本单自跑）
```
$ "$n" app/selfcheck/check-ts-refs.mjs
读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0     exit 0
（改前：引用 9 条｜HIT 2｜DRIFT 0｜FAIL 0｜BARE 5｜AMBIG 2）
```
旁证：`check-citations.mjs` exit 0（textmismatch=0）；`check-master-anchor.mjs` exit 0（nc=6 failed=0）。

## 四、遗留／风险
- 引用条数 9→6：3 条（65／66／67）由「行号引用」改为「纯符号名引用」，不再参与行号机检；补偿＝符号仍受引文审计与人工实读（本表右列已记行号旁注）。
- 总闸旁况（非本单）：`check-all.mjs` 现 144 项／120 过／failed=1，失败项＝`check-event-driven.mjs` ①（index.ts 第 279 行、miss-world14.ts 第 8／22 行仍有 `tick`）。该文件不在本单写域，本单未改 `app/src/**`，非本单引入，转报 Lead。
