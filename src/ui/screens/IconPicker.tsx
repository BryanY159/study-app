import { iconPath } from '../../pwa/appIcon';
import { useApp } from '../../state/AppProvider';
import { ICONS, type IconId } from '../appearance';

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
  return (
    <main className="page narrow" data-testid="icon-picker">
      <h1>App icon</h1>
      <div role="radiogroup" aria-label="App icon" className="icon-grid">
        {ICONS.map((id) => (
          <button key={id} type="button" role="radio" aria-checked={appearance.icon === id} className="icon-choice" onClick={() => setAppearance({ icon: id })}>
            <img src={iconPath(id)} alt="" width={56} height={56} />
            {ICON_NAMES[id]}
          </button>
        ))}
      </div>
      {/* The one line of explanation the app keeps (brief §1): iOS needs a re-add to show a new icon. */}
      <p className="card">On iPhone: remove Study from the Home Screen, then add it again from Safari.</p>
    </main>
  );
}
