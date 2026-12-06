/**
 * core/memory/topic-agent-line-merge-types.ts —— 归并 loop 的读数与入参／结果形状（v9）。
 */

import type { PosTable } from './fact-check.js';
import type { EventSentence } from './theme-of-event.js';
import type { AskTopicModel, TopicLine, TopicSegment } from './topic-agent-line.js';
import type { TopicActionValidation } from './topic-agent-line-parse.js';

/** 一次尝试的完整读数（含被校验拦下的原文，demo 要举例子）。 */
export interface TopicAttemptReading {
  readonly attempt: number;
  readonly prompt: string;
  readonly rawReply: string | null;
  readonly parseError: string | null;
  readonly validation: TopicActionValidation | null;
  readonly errors: readonly string[];
}

/** 一个对话段的归并读数。 */
export interface TopicSegmentReading {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly at: number;
  readonly status: 'merged' | 'created' | 'branched' | 'joined' | 'dropped' | 'pending' | 'alreadyMerged';
  readonly lineId: string | null;
  readonly lineName: string | null;
  readonly renamedFrom: string | null;
  readonly renamedTo: string | null;
  readonly summary: string | null;
  readonly why: string | null;
  /** 〔H291〕接已有：承接的那一段事件在该线上的编号（其余动作为 null）。 */
  readonly afterEventId: string | null;
  readonly truncated: boolean;
  readonly sentenceCount: number;
  readonly attempts: readonly TopicAttemptReading[];
  readonly lastError: string | null;
}

/** 没归进去的对话段（带进下一个时段）。 */
export interface TopicPendingSegment {
  readonly eventId: string;
  readonly daypartKey: string;
  readonly sentences: readonly EventSentence[];
  readonly since: number;
  readonly lastError: string;
}

/** 归并入参。 */
export interface TopicLineMergeRequest {
  /** 现有话题库（本件只追加，不改历史）。 */
  readonly lines?: readonly TopicLine[];
  /** 本次的对话段（按时间序；本件按数组顺序逐段处理）。 */
  readonly segments: readonly TopicSegment[];
  /** 收尾时刻（缺省用它当每段的 `at`；本件不读时钟）。 */
  readonly now: number;
  readonly askModel: AskTopicModel;
  /** 词性表（`topicPosOf`；事实校验按它判专名与宾语）。 */
  readonly posOf: PosTable;
}

/** 归并结果。 */
export interface TopicLineMergeResult {
  readonly lines: readonly TopicLine[];
  readonly readings: readonly TopicSegmentReading[];
  readonly pending: readonly TopicPendingSegment[];
  readonly dropped: readonly TopicSegmentReading[];
  readonly counts: {
    readonly merged: number;
    readonly created: number;
    readonly branched: number;
    readonly joined: number;
    readonly dropped: number;
    readonly pending: number;
    readonly alreadyMerged: number;
    readonly retried: number;
    readonly attempts: number;
  };
}
