import { useState } from 'react';
import { iconPath } from '../../pwa/appIcon';
import { useApp } from '../../state/AppProvider';
import { ICONS, type IconId } from '../appearance';
import { IconChangeSheet } from '../components/IconChangeSheet';

export const ICON_NAMES: Record<IconId, string> = {
  original: 'Original',
  green: 'Green',
  teal: 'Teal',
  blue: 'Blue',
  purple: 'Purple',
  yellow: 'Yellow',
  orange: 'Orange',
  red: 'Red',
  pink: 'Pink',
  dark: 'Dark',
  light: 'Light',
};

export function IconPicker() {
  const { appearance, setAppearance } = useApp();
  const [choosing, setChoosing] = useState<IconId | null>(null);
  return (
    <main className="page narrow" data-testid="icon-picker">
      <h1>App icon</h1>
      <div role="radiogroup" aria-label="App icon" className="icon-grid">
        {ICONS.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={appearance.icon === id} className="icon-choice" onClick={() => id !== appearance.icon && setChoosing(id)}>
            <img src={iconPath(id)} alt="" width={56} height={56} />
            {ICON_NAMES[id]}
          </button>
        ))}
      </div>
      {/* One of the few explanations the app keeps (brief §1): a new icon needs a re-add, which can delete data. */}
      <p className="card">Save a backup first — you’ll restore it after re-adding.</p>
      {choosing && <IconChangeSheet name={ICON_NAMES[choosing]} onApply={() => setAppearance({ icon: choosing })} onClose={() => setChoosing(null)} />}
    </main>
  );
}
