import { useApp } from '../../state/AppProvider';

export type ChipKind = 'saved' | 'saving' | 'failed' | 'newer';

/** Which save state to show, from the last write. */
export function chipKind(a: Pick<ReturnType<typeof useApp>, 'saveStatus' | 'newerVersionData'>): ChipKind {
  if (a.saveStatus === 'error') return 'failed';
  if (a.newerVersionData) return 'newer';
  return a.saveStatus === 'saving' ? 'saving' : 'saved';
}

export const CHIP_TEXT: Record<ChipKind, string> = {
  saved: 'Saved on this device',
  saving: 'Saving…',
  failed: 'Save failed — export a sync file',
  newer: 'Some data is from a newer version — reload',
};
