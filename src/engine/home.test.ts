import { describe, expect, it } from 'vitest';
import { attempt } from '../../test/makePack';
import { emptyCards, emptyProgress, type CardReview, type ProgressDoc, type Session } from '../storage/docs';
import { dailyProgress, streak } from './goals';
import { level } from './mastery';

const at = (day: number, h = 12, m = 0) => new Date(2026, 9, day, h, m).toISOString();
const session = (id: string, day: number, mode: 'drill' | 'mock' = 'drill', h = 12, m = 0): Session => ({
  id, mode, packId: 'test-pack', label: 'x', startedAt: at(day, h, m), endedAt: at(day, h, m), questionIds: [], marked: [], timeLimitMinutes: null,
});
const progressWith = (...sessions: Session[]): ProgressDoc => ({
  ...emptyProgress(),
  sessions,
  attempts: sessions.map((s) => ({ ...attempt('q', true), id: s.id, sessionId: s.id, chosen: ['A'] })),
});
const review = (day: number, cram = false, h = 12): CardReview => ({ id: `${day}-${h}-${cram}`, cardKey: 'test-pack|c', rating: 'got-it', at: at(day, h), device: '', cram });
const cards = (...reviews: CardReview[]) => ({ ...emptyCards(), reviews });

describe('daily goal and streak', () => {
  it('counts today’s card reviews (not cram) and finished drills with an answer (not mocks)', () => {
    const p = progressWith(session('a', 20), session('b', 20, 'mock'), session('c', 19));
    p.sessions.push({ ...session('open', 20), endedAt: null }, session('empty', 20));
    expect(dailyProgress(p, cards(review(20), review(20, true), review(19)), new Date(2026, 9, 20, 23))).toEqual({ cards: 1, drills: 1 });
  });

  it('days are local: just before and after midnight are two days', () => {
    const p = progressWith(session('a', 19, 'drill', 23, 59), session('b', 20, 'drill', 0, 1));
    expect(streak(p, emptyCards(), new Date(2026, 9, 20, 12))).toBe(2);
  });

  it('a mock or a card review keeps it going; today not done yet does not break it; a gap does', () => {
    const p = progressWith(session('a', 17), session('m', 18, 'mock'));
    expect(streak(p, cards(review(19)), new Date(2026, 9, 20, 8))).toBe(3);
    expect(streak(p, cards(review(19)), new Date(2026, 9, 21, 8))).toBe(0);
    expect(streak(p, cards(review(19, true)), new Date(2026, 9, 20, 8))).toBe(0);
  });

  it('counts across a daylight saving change (calendar days, not 24-hour steps)', () => {
    const p = progressWith(...[24, 25, 26, 27].map((d) => session(`s${d}`, d, 'drill', 0, 30)));
    expect(streak(p, emptyCards(), new Date(2026, 9, 27, 23, 30))).toBe(4);
  });

  it('mastery levels: under 60, 60–79, 80 and up, not yet', () => {
    expect([0, 59, 60, 79, 80].map((pct) => level({ total: 5, pct }))).toEqual(['weak', 'weak', 'ok', 'ok', 'strong']);
    expect(level({ total: 0, pct: 0 })).toBe('none');
  });
});
