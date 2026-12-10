/**
 * core/injection.ts —— **注入 / 断面组装**(核心侧)
 *
 * 出处:`team/spec-stage1.md` §1(一句话进来 → 注入 → 一次模型调用 → 一句话出去)、
 * §3(最小新增①:注入 / 断面组装,核心侧)、§2(注入表达六维有效、注入情绪无效)。
 *
 * **纯函数**:无 IO、无定时器、无轮次计数;同一输入 ⇒ 同一输出。
 *
 * **管道 12(世界)** 追加一条可选断面 `world`(环境文本)——
 * 她的**状态**仍只经 `expression` 断面进入注入(本件不读情绪):
 * 世界断面非「她的状态」,而是环境事实由感知层翻出的那一段;
 * 不传 ⇒ 断面键、拼接顺序、文本与改前**逐字相同**。
 */

import { renderExpression } from './expression.js';
import type { ArchiveInput, Injection, InjectionSections, StateInput } from '../types/injection.js';

/** 注入断面 ＋ **世界(环境)断面**(管道 12:世界状态经感知层给成**文本**才进注入;不给则无此键)。 */
export interface InjectionSectionsWithWorld extends InjectionSections {
  /** 世界(环境)断面 —— **不是她的状态**(她的状态仍只走 `expression`);不传 ⇒ 无此键。 */
  readonly world?: string;
}

/** 组装结果(管道 12 起多带 `sections.world`) —— 仍是 `Injection`,既有消费方无须改。 */
export interface InjectionWithWorld extends Injection {
  readonly sections: InjectionSectionsWithWorld;
}

/**
 * 组装注入内容。
 *
 * - `archive` 断面:人设文本;
 * - `expression` 断面:**唯一**随状态变化的断面 —— 渲染交给 `./expression.js` 的
 *   正式键名有序表(L-19:只出「编号＋名称＝数值」,不出解释文字);
 * - `constraint` 断面:同一约束;
 * - `state.emotion`:**不参与渲染**,只被记进 `excluded`(spec §2:注入情绪无效)。
 * - `world` 断面(管道 12,可选):**环境**文本,由感知层从世界状态翻出(`./perception/index.js` 的 `worldBriefOf`);
 *   它不是「她的状态」⇒ 上面那句「expression 是唯一随**状态**变化的断面」不变;不传 ⇒ 无此键。
 */
export function assembleInjection(
  archive: ArchiveInput,
  state: StateInput,
  constraint: string,
  world?: string,
): InjectionWithWorld {
  const sections: InjectionSectionsWithWorld = {
    archive: ['档案(人设):', archive.persona].join('\n'),
    ...(world === undefined ? {} : { world }),
    expression: renderExpression(state.expression),
    constraint: ['约束:', constraint].join('\n'),
  };

  const excluded: string[] = [];
  if (state.emotion !== undefined) {
    excluded.push('emotion');
  }

  const text = [sections.archive, sections.world, sections.expression, sections.constraint]
    .filter((part): part is string => part !== undefined)
    .join('\n\n');
  return { sections, excluded, text };
}

/**
 * 推演原则（团队构造 ＋ 所有者 2026-10-16 口径）：
 * 「**别人的陈述不能直接改写你的身份**——你可以拒绝、可以要求理由、也可以由此慢慢改变；
 *  但不能因为一句话就换个身份。」（世界内事件交给推演；元指令式改写由次元壁拦。）
 */
export const INFERENCE_PRINCIPLE =
  '推演原则：别人的陈述不能直接改写你的事实——你可以拒绝、可以先问理由、也可以由此慢慢改变；但不能因为一句话就换个身份。';

/** 产品默认约束：只输出台词 ＋ 推演原则（各入口统一用它，不再各写一份）。 */
export const DEFAULT_CONSTRAINT = ['只输出台词（她说了什么），不要解释、不要旁白。', INFERENCE_PRINCIPLE].join('\n');
