import { useCallback, useState } from 'react';
import { CHIPS, type Chip, type Count } from '../engine/drillSetup';

// What the drill setup screen was last set to, per pack and per device (not synced or backed up).
// Same "study-ui:" prefix and same forget-if-blocked behaviour as useExpanded.

export interface DrillSettings {
  /** null: all topics, including any the pack gains later. */
  topics: string[] | null;
  chip: Chip;
  source: string;
  /** The last preset chosen. */
  preset: Count | null;
  /** A number typed into "Other"; it wins over the preset while set. */
  custom: number | null;
}

const EMPTY: DrillSettings = { topics: null, chip: 'all', source: 'all', preset: null, custom: null };
const key = (packId: string) => `study-ui:drill:${packId}`;

export function loadDrillSettings(packId: string): DrillSettings {
  try {
    const v = JSON.parse(window.localStorage.getItem(key(packId)) ?? '{}') as Partial<DrillSettings>;
    const number = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0;
    return {
      topics: Array.isArray(v.topics) && v.topics.length ? v.topics.filter((t): t is string => typeof t === 'string') : null,
      chip: CHIPS.includes(v.chip as Chip) ? (v.chip as Chip) : 'all',
      source: typeof v.source === 'string' ? v.source : 'all',
      preset: v.preset === 'all' || number(v.preset) ? v.preset : null,
      custom: number(v.custom) ? v.custom : null,
    };
  } catch {
    return EMPTY;
  }
}

/** `initial` overrides what was saved (links). Only changes made here are saved. */
export function useDrillSettings(packId: string, initial: (saved: DrillSettings) => DrillSettings) {
  const [settings, setSettings] = useState(() => initial(loadDrillSettings(packId)));
  const change = useCallback(
    (patch: Partial<DrillSettings>) =>
      setSettings((s) => {
        const next = { ...s, ...patch };
        try {
          window.localStorage.setItem(key(packId), JSON.stringify(next));
        } catch {
          /* storage blocked or full: forget */
        }
        return next;
      }),
    [packId],
  );
  return [settings, change] as const;
}
