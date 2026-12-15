import type { ReactNode } from 'react';

// The small controls the settings, cards and practice screens share. All are at least 44px to touch.

/** A row of exclusive choices (Light | Dark | System). */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="segmented" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** On / off. */
export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
      <span aria-hidden="true" />
    </button>
  );
}

/** − value + */
export function Stepper({ label, value, min = 0, max = 500, step = 1, onChange }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => set(value - step)}>
        −
      </button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={`More: ${label}`} disabled={value >= max} onClick={() => set(value + step)}>
        +
      </button>
    </div>
  );
}

/** A titled group of rows in one card. */
export function Group({ title, children, testId }: { title?: string; children: ReactNode; testId?: string }) {
  return (
    <section className="group" data-testid={testId}>
      {title && <h2 className="group-title">{title}</h2>}
      <div className="group-card">{children}</div>
    </section>
  );
}

export const Chevron = () => (
  <span className="chevron" aria-hidden="true">
    ›
  </span>
);
