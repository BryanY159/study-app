import { useRef, useState } from 'react';
import { useApp } from '../../state/AppProvider';
import { iconPath } from '../../pwa/appIcon';
import { ACCENTS, type Accent } from '../appearance';
import { Chevron, Group, Segmented, Stepper, Switch } from '../components/Controls';
import { chipKind, CHIP_TEXT } from '../components/SaveStatus';
import { ExportButton } from '../components/SyncExport';
import { daysUntil } from '../dates';

const ACCENT_NAMES: Record<Accent, string> = { green: 'Green', teal: 'Teal', blue: 'Blue', purple: 'Purple', yellow: 'Yellow', orange: 'Orange', red: 'Red', pink: 'Pink' };

/** "Today", "Yesterday", "3 days ago", or "Never". */
export function ago(iso: string | undefined, now: Date): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  const day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const days = -daysUntil(day, now);
  if (days <= 0) return 'Today';
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

export function Settings() {
  const app = useApp();
  const { appearance, setAppearance, progress, updateSettings, meta, importPack, packName, now } = app;
  const s = progress.settings;
  const packInput = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const kind = chipKind(app);

  const onPack = async (file: File | undefined) => {
    if (!file) return;
    const r = await importPack(await file.text());
    setMsg(r.ok ? { kind: 'ok', text: `Imported “${packName(r.pack)}” v${r.pack.version} (${r.pack.questions.length} questions).` } : { kind: 'error', text: r.error });
    if (packInput.current) packInput.current.value = '';
  };

  return (
    <main className="page narrow settings" data-testid="settings">
      <h1>Settings</h1>
      {msg && (
        <div className={`banner ${msg.kind}`} role="status" data-testid="settings-message">
          {msg.text}
        </div>
      )}

      <Group title="Appearance">
        <div className="set-block">
          <span>Theme</span>
          <Segmented
            label="Theme"
            value={appearance.theme}
            options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'System']]}
            onChange={(theme) => setAppearance({ theme })}
          />
        </div>
        <div className="set-block">
          <span>Highlight color</span>
          <div role="radiogroup" aria-label="Highlight color" className="swatches">
            {ACCENTS.map((a) => (
              <button key={a} type="button" role="radio" aria-checked={appearance.accent === a} aria-label={ACCENT_NAMES[a]} className="swatch" data-c={a} onClick={() => setAppearance({ accent: a })}>
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
        <a className="set-row" href="#/settings/icon">
          <span>App icon</span>
          <span className="row" style={{ gap: 8 }}>
            <img src={iconPath(appearance.icon)} alt="" width={28} height={28} />
            <Chevron />
          </span>
        </a>
        <div className="set-block">
          <span>Corners</span>
          <Segmented
            label="Corners"
            value={appearance.corners}
            options={[['sharp', 'Sharp'], ['medium', 'Medium'], ['rounded', 'Rounded']]}
            onChange={(corners) => setAppearance({ corners })}
          />
        </div>
        <div className="set-row">
          <span>Shadows</span>
          <Switch label="Shadows" checked={appearance.shadows} onChange={(shadows) => setAppearance({ shadows })} />
        </div>
        <div className="set-block wide-only">
          <span>Laptop navigation</span>
          <Segmented
            label="Laptop navigation"
            value={appearance.laptopNav}
            options={[['sidebar', 'Sidebar'], ['top', 'Top bar']]}
            onChange={(laptopNav) => setAppearance({ laptopNav })}
          />
        </div>
      </Group>

      <Group title="Study">
        <div className="set-row">
          <span>Cards per day goal</span>
          <Stepper label="Cards per day goal" value={s.dailyCardGoal} step={5} onChange={(dailyCardGoal) => updateSettings({ dailyCardGoal })} />
        </div>
        <div className="set-row">
          <span>Drills per day goal</span>
          <Stepper label="Drills per day goal" value={s.dailyDrillGoal} max={20} onChange={(dailyDrillGoal) => updateSettings({ dailyDrillGoal })} />
        </div>
        <div className="set-row">
          <span>New cards per day</span>
          <Stepper label="New cards per day" value={s.newCardsPerDay} step={5} onChange={(newCardsPerDay) => updateSettings({ newCardsPerDay })} />
        </div>
        <div className="set-row">
          <span>Show timer in mock exams</span>
          <Switch label="Show timer in mock exams" checked={s.showMockTimer} onChange={(showMockTimer) => updateSettings({ showMockTimer })} />
        </div>
      </Group>

      <Group title="Packs">
        <a className="set-row" href="#/packs">
          <span>Manage packs</span>
          <Chevron />
        </a>
        <button type="button" className="set-row" onClick={() => packInput.current?.click()}>
          <span>Import a pack</span>
          <Chevron />
        </button>
        <input ref={packInput} type="file" accept=".json,application/json" hidden data-testid="settings-pack-input" onChange={(e) => onPack(e.target.files?.[0])} />
      </Group>

      <Group title="Data and sync">
        <div className="set-row" data-testid="save-status">
          <span className={kind === 'failed' ? 'save-status error' : undefined}>{CHIP_TEXT[kind]}</span>
          {kind === 'saved' && (
            <span className="ok-ink" aria-hidden="true">
              ✓
            </span>
          )}
        </div>
        <div className="set-row">
          <span>Last backup</span>
          <span className="muted" data-testid="settings-last-backup">
            {ago(meta.lastExportAt, now())}
          </span>
        </div>
        <div className="set-block">
          <ExportButton primary={false} />
        </div>
        <a className="set-row" href="#/data">
          <span>Import sync file</span>
          <Chevron />
        </a>
        <a className="set-row" href="#/flags">
          <span>Flagged questions</span>
          <span className="muted">
            {app.flags.flags.length} <Chevron />
          </span>
        </a>
        <a className="set-row" href="#/data">
          <span>Storage and device name</span>
          <Chevron />
        </a>
      </Group>

      <Group title="Help">
        <a className="set-row" href="#/install">
          <span>Add to Home Screen</span>
          <Chevron />
        </a>
        <div className="set-row">
          <span>Version</span>
          <span className="muted">{__APP_VERSION__}</span>
        </div>
      </Group>
    </main>
  );
}
