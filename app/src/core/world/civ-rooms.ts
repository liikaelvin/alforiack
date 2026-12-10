/**
 * core/world/civ-rooms.ts —— **人文侧三字段**（`rooms`／`threshold`／`threshold_fixtures`）
 *
 * 出处（逐字，`世界预设库.md` §六 表）：
 * - `世界预设库.md` L84「| 二 | `rooms` | **屋内分区清单**,每条 = 名字 + 一句描述 | §4.1 屋内 |」；
 *   L85「| 三 | `threshold` | **过渡空间** = 名字 + 一句描述 | §4.1 过渡空间 |」；
 *   L86「| 四 | `threshold_fixtures` | **该空间里的固定家具清单** | §4.1 |」
 * 亲属件 `./preset-sides.ts` 只给字段**清单**（引 L110 步骤二）；本件只落**结构**（分区名／家具名／
 * 描述文本一字不落，`世界标签库.md` §二 的内容属**库**）。L84／L85 载「名字 + 一句描述」；L86 只称
 * 「清单」**未载**条目形状 ⇒ 家具条目只要求非空字符串（**我方收窄口径**，见 `app/reports/impl-miss-world8.md` 未决项）。
 */

export const CIV_ROOM_FIELDS = ['rooms', 'threshold', 'threshold_fixtures'] as const;
export type CivRoomField = (typeof CIV_ROOM_FIELDS)[number];
/** 形态列逐字（L84–L86 第三列；机检比较时剥 Markdown 记号）。 */
export const CIV_ROOM_SHAPES: Readonly<Record<CivRoomField, string>> = {
  rooms: '**屋内分区清单**,每条 = 名字 + 一句描述',
  threshold: '**过渡空间** = 名字 + 一句描述',
  threshold_fixtures: '**该空间里的固定家具清单**',
};

/** 落点列逐字（L84–L86 第四列）。 */
export const CIV_ROOM_LANDINGS: Readonly<Record<CivRoomField, string>> = {
  rooms: '§4.1 屋内',
  threshold: '§4.1 过渡空间',
  threshold_fixtures: '§4.1',
};

/** 只有这两条载明「名字 + 一句描述」两格（L84／L85）；家具那条（L86）**未载**条目形状。 */
const TWO_PART_FIELDS: readonly CivRoomField[] = ['rooms', 'threshold'];
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** 字段名守卫：只认 L84–L86 出现过的三字段。 */
export function assertCivRoomField(name: string): CivRoomField {
  if (!(CIV_ROOM_FIELDS as readonly string[]).includes(name)) {
    throw new Error(`未知人文侧字段「${name}」:仅认 屋内分区清单／过渡空间／固定家具清单(世界预设库.md L84–L86)`);
  }
  return name as CivRoomField;
}
/** 条目守卫：`rooms`／`threshold` 每条＝名字 ＋ 一句描述；`threshold_fixtures` 只须非空。 */
export function assertCivRoomEntry(field: CivRoomField, entry: unknown): void {
  assertCivRoomField(field);
  if (TWO_PART_FIELDS.includes(field)) {
    const parts = Array.isArray(entry) ? entry : [];
    if (parts.length !== 2 || !parts.every(isText)) {
      throw new Error(`${field} 每条应为「名字 + 一句描述」两格非空(世界预设库.md L84／L85)`);
    }
    return;
  }
  if (!isText(entry)) throw new Error('threshold_fixtures 是固定家具清单:条目不得为空(世界预设库.md L86)');
}

/** 三字段块守卫：齐三字段、不得少、不得多（L84–L86 恰三行）。 */
export function assertCivRoomsSet(block: Readonly<Record<string, unknown>>): void {
  for (const field of CIV_ROOM_FIELDS) {
    if (!(field in block)) throw new Error(`缺人文侧字段 ${field}(世界预设库.md L84–L86 恰三行)`);
  }
  for (const key of Object.keys(block)) assertCivRoomField(key);
}
