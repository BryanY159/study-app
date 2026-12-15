import { useMemo, useRef, useState } from 'react';
import { browserPlatform } from '../../pwa/platform';
import { iconPath } from '../../pwa/appIcon';
import { useApp } from '../../state/AppProvider';
import { navigate } from '../router';

/**
 * First run (no pack yet). The app holds no study content, so the two things to do
 * are: install it (optional, but it's how it works offline), and import a pack file.
 * Also shown on any screen that needs a pack while none is loaded.
 */
export function Welcome() {
  const { importPack, appearance } = useApp();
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
      <a className="link-action welcome-restore" href="#/data">
        Restore from a sync file
      </a>
    </main>
  );
}
