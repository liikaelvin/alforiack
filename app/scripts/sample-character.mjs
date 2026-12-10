/**
 * 建档用的一份"样例人格＋样例世界"（终端脚本 talk.mjs --create 用）
 *
 * 说明：
 * - 13 根轴取 preset-axis.json 的 id，值 ∈[-100,+100] 且**不得为 0**（/init/profile 的硬要求）。
 *   这里给的是**样例值**（接近中位但各有偏向），只为让链路跑通；真正的角色应当由建档页或你给数。
 * - world 两维来自世界预设（自然／人文各一项），值必须能在世界标签库里对上。
 */
export const SAMPLE_AXES = {
  S1: -30, S2: 20, S3: 10, S4: -15, S5: 25, S6: -20, S7: 15, S8: -10,
  P1: 40, P2: -25, P3: 20, P4: -20, P5: 30,
};

export const SAMPLE_IDENTITY = {
  name: '蓝安安',
  sex: '女',
  ageAtBirth: 0,
  bornAt: '建档日',
};

/** 世界两维（`world` 段）：键名照 /init/archive 的 readWorldFromBody 口径。 */
export const SAMPLE_WORLD = {
  nature: '海洋性',
  civ: '城市',
};
