/**
 * core/id-authority.ts —— **权威 id 的集中映射**(task-67 / `team/id-authority.md`)
 *
 * ## 口径(该文件 §一／§三／§四)
 * - **23 项有权威 id**(出处:`变量列表` L56–65 / L101–106 / L137–142;`初始化清单` L315);
 * - **未载项不得推定**:称呼阈值另两条、依恋更新速率 3 项、时间感知 4 项
 *   ⇒ **保持自拟 ＋ 标「团队自造 · 文档未载」**;
 * - 代码内部标识符可保留,**但集中映射只此一处**。
 *
 * ## 写法对齐(§二)
 * `emo_*` 是**前缀约定且权威表给完整 id** ⇒ 情绪维一律用 **`emo_` ＋ 英文维名**
 * (如 `emo_joy`);此前的**中文维名式**情绪 id 已全部替换。
 */

/** 一条权威 id 登记。 */
export interface AuthoritativeId {
  readonly id: string;
  readonly name: string;
  readonly source: string;
}

/** **23 项有权威 id 的**(出处:`team/id-authority.md` §一)。 */
export const AUTHORITATIVE_IDS: readonly AuthoritativeId[] = [
  // 情绪层 L2(10;`变量列表` L56–65)
  { id: 'emo_joy', name: '喜悦', source: '变量列表 L56–65' },
  { id: 'emo_sadness', name: '悲伤', source: '变量列表 L56–65' },
  { id: 'emo_acceptance', name: '接纳', source: '变量列表 L56–65' },
  { id: 'emo_disgust', name: '厌恶', source: '变量列表 L56–65' },
  { id: 'emo_fear', name: '恐惧', source: '变量列表 L56–65' },
  { id: 'emo_anger', name: '愤怒', source: '变量列表 L56–65' },
  { id: 'emo_surprise', name: '惊讶', source: '变量列表 L56–65' },
  { id: 'emo_anticipation', name: '期待', source: '变量列表 L56–65' },
  { id: 'emo_approach', name: '趋近', source: '变量列表 L56–65' },
  { id: 'emo_distance', name: '疏离', source: '变量列表 L56–65' },
  // 感情层 L3(6;`变量列表` L101–106)
  { id: 'aff_intimacy', name: '亲密感', source: '变量列表 L101–106' },
  { id: 'aff_commitment', name: '承诺感', source: '变量列表 L101–106' },
  { id: 'aff_trust', name: '信任', source: '变量列表 L101–106' },
  { id: 'aff_longing', name: '渴望', source: '变量列表 L101–106' },
  { id: 'aff_attach_anx', name: '依恋焦虑', source: '变量列表 L101–106' },
  { id: 'aff_attach_avo', name: '依恋回避', source: '变量列表 L101–106' },
  // 表达层 L4(6;`变量列表` L137–142)
  { id: 'exp_sentence_length', name: '句长', source: '变量列表 L137–142' },
  { id: 'exp_gesture_density', name: '动作密度', source: '变量列表 L137–142' },
  { id: 'exp_metaphor_warmth', name: '比喻温度', source: '变量列表 L137–142' },
  { id: 'exp_self_disclosure', name: '自我暴露', source: '变量列表 L137–142' },
  { id: 'exp_initiative', name: '主动行为', source: '变量列表 L137–142' },
  { id: 'exp_address_form', name: '称呼(三路选择器)', source: '变量列表 L137–142' },
  // 称呼阈值(1;`初始化清单` L315)
  { id: 'exp_address_thr_emo', name: '称呼阈值·情绪强度高', source: '初始化清单 L315' },
];

/** **未载项**(不得推定;保持自拟并标注)。 */
export const SELF_INVENTED_IDS: readonly AuthoritativeId[] = [
  { id: 'addr_threshold_anx', name: '称呼阈值·焦虑超阈', source: '未载(team/id-authority.md §三)' },
  { id: 'addr_threshold_avo', name: '称呼阈值·回避低于阈', source: '未载(team/id-authority.md §三)' },
  { id: 'rate_attach_anx', name: '焦虑更新速率', source: '未载(team/id-authority.md §三)' },
  { id: 'rate_attach_avo_internal', name: '回避更新速率·内部侧', source: '未载(team/id-authority.md §三)' },
  { id: 'rate_attach_avo_expression', name: '回避更新速率·表达侧', source: '未载(team/id-authority.md §三)' },
  { id: 'time_percept_anx', name: '时间感知系数·焦虑', source: '未载(team/id-authority.md §四)' },
  { id: 'time_percept_longing', name: '时间感知系数·渴望', source: '未载(team/id-authority.md §四)' },
  { id: 'time_percept_commitment', name: '时间感知系数·承诺', source: '未载(team/id-authority.md §四)' },
  { id: 'time_percept_avoid', name: '时间感知系数·回避', source: '未载(team/id-authority.md §四)' },
];

/** 未载项的标注(逐项随数据一起出现)。 */
export const SELF_INVENTED_LABEL = '团队自造 · 文档未载';
