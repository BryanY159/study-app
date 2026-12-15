import type { Pack } from '../src/pack/schema';
import { makePack } from './makePack';

export const LONG_TITLE = 'Cartography of the Imaginary Archipelago of Vell: Tides, Lanterns, Weather and Other Small Marvels';

/** An invented pack with a very long title, many modules and long module and topic names. */
export function longNamePack(modules = 24): Pack {
  const ids = Array.from({ length: modules }, (_, i) => `m${String(i + 1).padStart(2, '0')}`);
  const pack = makePack(Object.fromEntries(ids.map((id) => [id, 2])), { questionCount: modules });
  return {
    ...pack,
    title: LONG_TITLE,
    modules: pack.modules.map((m, i) => ({
      ...m,
      name: `Island ${i + 1}: the lantern keepers and their very long tidal calendar`,
      topics: m.topics.map((t) => ({ ...t, name: `How the keepers of island ${i + 1} read the evening tide from coloured lanterns` })),
    })),
  };
}
