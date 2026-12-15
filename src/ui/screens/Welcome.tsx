import { useMemo, useRef, useState } from 'react';
import { browserPlatform } from '../../pwa/platform';
import { iconPath } from '../../pwa/appIcon';
import { useApp } from '../../state/AppProvider';
import { hasStudyData, parseSyncFile } from '../../storage/syncFile';
import { useSyncImport } from '../components/SyncImport';
import { navigate } from '../router';

/**
 * First run (no pack yet). The app holds no study content, so the two things to do
 * are: install it (optional, but it's how it works offline), and import a pack file.
 * Also shown on any screen that needs a pack while none is loaded.
 */
export function Welcome() {
  const { importPack, appearance, progress, flags, cards, restoreBackup } = useApp();
  const syncInput = useRef<HTMLInputElement>(null);
  const [restored, setRestored] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const done = { kind: 'ok', text: 'Sync file restored' } as const;
  const sync = useSyncImport((r) => {
    if (r.ok) setRestored(done);
    else setRestored('error' in r ? { kind: 'error', text: r.error } : null);
  });

  // On an empty device there is nothing to merge or to lose: take the whole file, settings included.
  // Otherwise the usual Merge / Replace choice is shown.
  const onSyncFile = async (file: File | undefined) => {
    if (!file) return;
    setRestored(null);
    const text = await file.text();
    if (syncInput.current) syncInput.current.value = '';
    const parsed = parseSyncFile(text);
    if (hasStudyData({ progress, flags, cards }) || !parsed.ok) return void sync.pick(file);
    try {
      await restoreBackup(parsed.file);
      setRestored(done);
    } catch {
      setRestored({ kind: 'error', text: 'The file could not be saved on this device. Keep it and try again.' });
    }
  };
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const { platform, installed } = useMemo(browserPlatform, []);
  const touch = platform === 'ios-safari' || platform === 'ios-other-browser' || platform === 'android';

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    const r = await importPack(await file.text());
    if (input.current) input.current.value = '';
    if (r.ok) navigate('#/');
    else setError(r.error);
  };

  return (
    <main className="page narrow welcome" data-testid="welcome">
      <div className="welcome-head">
        <img src={iconPath(appearance.icon)} alt="" width={96} height={96} />
        <h1>Study</h1>
      </div>
      <ol className="welcome-steps">
        {!installed && (
          <li className="card stack">
            <h2>{touch ? 'Add to Home Screen' : 'Install'}</h2>
            <a className="btn big" href="#/install">
              Show me how
            </a>
          </li>
        )}
        <li className="card stack">
          <h2>Import a pack</h2>
          <button type="button" className="btn primary big" onClick={() => input.current?.click()}>
            Choose pack file
          </button>
          <input ref={input} type="file" accept=".json,application/json" hidden data-testid="welcome-pack-input" onChange={(e) => onFile(e.target.files?.[0])} />
          {error && (
            <div className="banner error" role="alert" data-testid="welcome-error">
              {error}
            </div>
          )}
        </li>
      </ol>
      <button type="button" className="link-action welcome-restore" onClick={() => syncInput.current?.click()}>
        Import sync file
      </button>
      <input ref={syncInput} type="file" accept=".json,application/json" hidden data-testid="welcome-sync-input" onChange={(e) => onSyncFile(e.target.files?.[0])} />
      {sync.panel}
      {restored && (
        <div className={`banner ${restored.kind}`} role="status" data-testid="welcome-restored">
          {restored.text}
        </div>
      )}
    </main>
  );
}
