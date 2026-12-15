import { useEffect, useMemo, useState } from 'react';
import { browserPlatform } from '../../pwa/platform';
import { useApp } from '../../state/AppProvider';
import { hasStudyData } from '../../storage/syncFile';
import { ExportButton } from './SyncExport';

/** What to do so the new icon shows. Removing an installed app on iOS can delete everything it saved. */
function reAddSteps(icon: string): string[] {
  const { platform, installed } = browserPlatform();
  const ios = platform === 'ios-safari' || platform === 'ios-other-browser';
  const restore = 'Open it, import your pack, then “Import sync file”';
  if (ios && installed) {
    return ['Have your pack file and backup at hand', 'Remove Study from the Home Screen', `In Safari, open Study and choose the ${icon} icon`, 'Share, then Add to Home Screen', restore];
  }
  if (ios) return ['Share, then Add to Home Screen', restore];
  return [...(installed ? ['Uninstall Study'] : []), 'Install Study from the browser', restore];
}

/** Backup first, then the icon is switched and the re-add steps are shown. Cancel leaves the icon as it was. */
export function IconChangeSheet({ name, onApply, onClose }: { name: string; onApply: () => void; onClose: () => void }) {
  const { progress, flags, cards } = useApp();
  // Decided once: a device with nothing saved (a fresh Safari tab) has nothing to back up.
  const needsBackup = useMemo(() => hasStudyData({ progress, flags, cards }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [saved, setSaved] = useState<string | null>(null);
  const ready = !needsBackup || saved !== null;

  useEffect(() => {
    if (!needsBackup) onApply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="dialog-backdrop sheet-like">
      <div className="dialog" role="dialog" aria-modal="true" aria-label={`${name} icon`}>
        <h2>{name} icon</h2>
        {ready ? (
          <>
            {saved && (
              <p className="small muted" data-testid="backup-name">
                Backup: {saved}
              </p>
            )}
            <ol className="steps" data-testid="readd-steps">
              {reAddSteps(name).map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <button type="button" className="btn primary" onClick={onClose}>
              Done
            </button>
          </>
        ) : (
          <>
            <ExportButton
              text="Save backup"
              onDone={(r, file) => {
                if (r === 'cancelled') return;
                setSaved(file);
                onApply();
              }}
            />
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
          </>
        )}
      </div>
    </div>
  );
}
