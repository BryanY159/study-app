import type { Level } from '../../engine/mastery';

export const LEGEND: [Level, string][] = [
  ['weak', 'Under 60%'],
  ['ok', '60–79%'],
  ['strong', '80%+'],
  ['none', 'Not yet'],
];

export const topicLabel = (name: string, s: { total: number; pct: number }): string => `${name}: ${s.total ? `${s.pct}%` : 'not yet'}`;

export function Legend() {
  return (
    <div className="legend">
      {LEGEND.map(([l, text]) => (
        <span key={l}>
          <i className="swatch-square" data-level={l} aria-hidden="true" />
          {text}
        </span>
      ))}
    </div>
  );
}
