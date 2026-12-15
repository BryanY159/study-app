// "Last session": the newest drill or mock of this pack that has answers. Pure.
import type { Attempt, ProgressDoc, Session } from '../storage/docs';
import type { PackIndex } from './packIndex';

export interface Recap {
  session: Session;
  correct: number;
  total: number;
  /** Wrong (or left blank) and still in the pack. */
  missed: string[];
  /** The topic with the most of those misses; null when nothing was missed. */
  topicName: string | null;
}

const endOf = (s: Session) => s.endedAt ?? s.startedAt;

export function lastRecap(ix: PackIndex, progress: ProgressDoc): Recap | null {
  const bySession = new Map<string, Attempt[]>();
  for (const a of progress.attempts) {
    const list = bySession.get(a.sessionId);
    if (list) list.push(a);
    else bySession.set(a.sessionId, [a]);
  }
  // A merged sync file can put sessions out of order, so compare times.
  let session: Session | null = null;
  for (const s of progress.sessions) {
    if (s.packId === ix.pack.packId && bySession.has(s.id) && (!session || endOf(s) >= endOf(session))) session = s;
  }
  if (!session) return null;

  const mine = bySession.get(session.id)!;
  const missed = [...new Set(mine.filter((a) => !a.correct && ix.question.has(a.questionId)).map((a) => a.questionId))];
  const perTopic = new Map<string, number>();
  for (const id of missed) for (const t of ix.question.get(id)!.topicIds) perTopic.set(t, (perTopic.get(t) ?? 0) + 1);
  const worst = [...perTopic].sort((a, b) => b[1] - a[1])[0];
  return { session, correct: mine.filter((a) => a.correct).length, total: mine.length, missed, topicName: worst ? (ix.topic.get(worst[0])?.name ?? null) : null };
}
