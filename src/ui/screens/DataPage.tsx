import { useRef, useState } from 'react';
import { cleanLabel, MAX_LABEL } from '../../storage/syncFile';
import { useApp } from '../../state/AppProvider';
import { ExportButton } from '../components/SyncExport';
import { useSyncImport } from '../components/SyncImport';

/** Sync export/import (backup and moving between devices). */
export function DataPage() {
  const { meta, persistence } = useApp();
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const syncInput = useRef<HTMLInputElement>(null);

  const sync = useSyncImport((r) => {
    if (r.ok) setMsg({ kind: 'ok', text: r.how === 'merge' ? 'Merged the sync file into this device.' : 'Replaced this device’s data with the file.' });
    else if ('error' in r) setMsg({ kind: 'error', text: r.error });
    else setMsg(null);
  });

  const onSyncFile = async (file: File | undefined) => {
    setMsg(null);
    await sync.pick(file);
    if (syncInput.current) syncInput.current.value = '';
  };

  return (
    <main className="page narrow">
      <h1>Data and sync</h1>
      {msg && (
        <div className={`banner ${msg.kind}`} role="status" data-testid="data-message">
          {msg.text}
        </div>
      )}

      <section className="card stack" data-testid="sync-section">
        <h2>Sync &amp; backup</h2>
        <p className="small" data-testid="storage-persistence">
          {persistence === 'persistent' && 'Storage: persistent'}
          {persistence === 'not-persistent' && 'Storage: not guaranteed (the browser may clear this data)'}
          {(persistence === 'unknown' || persistence === null) && 'Storage: unknown'}
        </p>
        <DeviceLabel />
        <p className="small muted" data-testid="last-export">
          {meta.lastExportAt ? `Last export from this device: ${new Date(meta.lastExportAt).toLocaleString()}.` : 'No sync file exported from this device yet.'}
        </p>
        <div className="row">
          <ExportButton onDone={(r, name) => r !== 'cancelled' && setMsg({ kind: 'ok', text: r === 'shared' ? `Shared ${name}.` : `Saved ${name} to your downloads.` })} />
          <button type="button" className="btn" onClick={() => syncInput.current?.click()}>
            Import sync file…
          </button>
          <input ref={syncInput} type="file" accept=".json,application/json" hidden data-testid="sync-input" onChange={(e) => onSyncFile(e.target.files?.[0])} />
        </div>
        {sync.panel}
      </section>

    </main>
  );
}

/** "This device: Laptop  [Rename]". The name is device-local and never synced. */
function DeviceLabel() {
  const { meta, setDeviceLabel } = useApp();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  if (editing) {
    return (
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          setDeviceLabel(draft);
          setEditing(false);
        }}
      >
        <input className="text-input" value={draft} maxLength={MAX_LABEL} onChange={(e) => setDraft(e.target.value)} aria-label="Device name" autoFocus />
        <button type="submit" className="btn small primary" disabled={!cleanLabel(draft)}>
          Save
        </button>
        <button type="button" className="btn small" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </form>
    );
  }
  return (
    <div className="row" data-testid="device-label">
      <span>
        This device: <strong>{meta.deviceLabel ?? 'not named yet'}</strong>
      </span>
      <button
        type="button"
        className="btn small"
        onClick={() => {
          setDraft(meta.deviceLabel ?? '');
          setEditing(true);
        }}
      >
        {meta.deviceLabel ? 'Rename' : 'Name this device'}
      </button>
    </div>
  );
}
