import { useRef, useState } from 'react';
import { cardsOf, type Pack } from '../../pack/schema';
import { useApp } from '../../state/AppProvider';
import { RenameDialog } from '../components/RenameDialog';
import { packBadge } from '../packSummary';

/** Settings › Manage packs: switch, update, reset or remove each pack, and import new ones. */
export function PacksPage() {
  const { packs, ix, importPack, meta, packName } = useApp();
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const onPack = async (file: File | undefined) => {
    if (!file) return;
    const r = await importPack(await file.text());
    setMsg(
      r.ok
        ? { kind: 'ok', text: `Imported “${packName(r.pack)}” v${r.pack.version} (${r.pack.questions.length} questions)${r.replaced !== null ? `, replacing v${r.replaced}. Your progress carries over.` : '.'}` }
        : { kind: 'error', text: r.error },
    );
    if (input.current) input.current.value = '';
  };
  const pick = () => input.current?.click();

  return (
    <main className="page narrow packs">
      <h1>Manage packs</h1>
      {msg && (
        <div className={`banner ${msg.kind}`} role="status" data-testid="data-message">
          {msg.text}
        </div>
      )}
      {packs.map((p) => (
        <PackCard key={p.packId} pack={p} current={ix?.pack.packId === p.packId} imported={meta.packImportedAt?.[p.packId]} onImportNewer={pick} />
      ))}
      <button type="button" className="dashed" onClick={pick}>
        Import a pack
      </button>
      <input ref={input} type="file" accept=".json,application/json" hidden data-testid="pack-input" onChange={(e) => onPack(e.target.files?.[0])} />
    </main>
  );
}

function PackCard({ pack, current, imported, onImportNewer }: { pack: Pack; current: boolean; imported?: string; onImportNewer: () => void }) {
  const { setActivePack, resetPack, removePack, packName, renamePack, meta } = useApp();
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const name = packName(pack);
  const act = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <section className="card pack-card" data-testid="pack-card">
      <span className="pack-badge" aria-hidden="true">
        {packBadge(name)}
      </span>
      <div className="pack-info">
        <h2>{name}</h2>
        <span className="small muted">
          {pack.questions.length.toLocaleString('en')} questions · {cardsOf(pack).length.toLocaleString('en')} cards
        </span>
        <span className="small muted">
          Version {pack.version}
          {imported && ` · imported ${new Date(imported).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`}
        </span>
      </div>
      {current && <span className="chip accent">In use</span>}
      <button type="button" className="icon-btn" aria-label={`Actions for ${name}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        ⋯
      </button>
      {open && (
        <div className="pack-menu" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
          {!current && (
            <button type="button" onClick={act(() => setActivePack(pack.packId))}>
              Switch to this pack
            </button>
          )}
          <button type="button" onClick={act(() => setRenaming(true))}>
            Rename
          </button>
          <button type="button" onClick={act(onImportNewer)}>
            Import newer version
          </button>
          <button
            type="button"
            onClick={act(() => {
              if (window.confirm(`Reset progress for “${name}”? Answers, sessions and card boxes are deleted. Flags stay.`)) resetPack(pack.packId);
            })}
          >
            Reset progress
          </button>
          <button
            type="button"
            className="destructive"
            onClick={act(() => {
              if (window.confirm(`Remove “${name}” from this device? Progress, flags and card boxes stay, and come back if you import it again.`)) void removePack(pack.packId);
            })}
          >
            Remove pack
          </button>
        </div>
      )}
      {renaming && (
        <RenameDialog
          name={name}
          renamed={!!meta.packNames?.[pack.packId]}
          onClose={() => setRenaming(false)}
          onSave={(next) => {
            renamePack(pack, next);
            setRenaming(false);
          }}
        />
      )}
    </section>
  );
}
