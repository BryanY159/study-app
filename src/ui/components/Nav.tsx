import { useEffect, useRef, useState } from 'react';
import { cardsOf } from '../../pack/schema';
import { useApp } from '../../state/AppProvider';
import { dueCards, packBadge } from '../packSummary';
import type { Route } from '../router';
import { useBreakpoint } from '../useBreakpoint';

const ICONS = {
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  cards: 'M4 6h12v14H4zM8 3h12v14',
  practice: 'M9 11l3 3 8-8M20 12v7H4V5h11',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2.1 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.1 1.2L10 21h4l.5-2.6a7 7 0 0 0 2.1-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z',
};

export const Icon = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const LINKS = [
  { href: '#/', label: 'Home', icon: ICONS.home, match: (p: string) => p === '/' || p === '' },
  { href: '#/cards', label: 'Cards', icon: ICONS.cards, match: (p: string) => p.startsWith('/cards') },
  { href: '#/drill', label: 'Practice', icon: ICONS.practice, match: (p: string) => p.startsWith('/drill') || p.startsWith('/mock') },
];

const inSettings = (p: string) => p.startsWith('/settings') || p === '/data' || p === '/install';

function NavLink({ href, label, active, icon, extra }: { href: string; label: string; active: boolean; icon?: string; extra?: number }) {
  return (
    <a href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
      {icon && <Icon d={icon} />}
      {label}
      {!!extra && <span className="nav-count">{extra}</span>}
    </a>
  );
}

function Gear({ path, label }: { path: string; label?: boolean }) {
  return (
    <a href="#/settings" className={`gear${inSettings(path) ? ' active' : ''}`} aria-label="Settings" aria-current={inSettings(path) ? 'page' : undefined}>
      <Icon d={ICONS.gear} />
      {label && <span>Settings</span>}
    </a>
  );
}

/** The pack name with ⌄; opens the "Your packs" sheet. Without a pack it is just the app name. */
function PackSwitch() {
  const { ix, packName } = useApp();
  const [open, setOpen] = useState(false);
  if (!ix) {
    return (
      <a className="brand" href="#/">
        Study<span>.</span>
      </a>
    );
  }
  const name = packName(ix.pack);
  return (
    <>
      <button type="button" className="pack-switch" title={name} aria-label={name} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span className="pack-badge" aria-hidden="true">
          {packBadge(name)}
        </span>
        <span className="pack-name">{name}</span>
        <span aria-hidden="true">⌄</span>
      </button>
      {open && <Switcher onClose={() => setOpen(false)} />}
    </>
  );
}

export function Switcher({ onClose }: { onClose: () => void }) {
  const { packs, ix, cards, progress, flags, setActivePack, now, packName } = useApp();
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const n = (v: number) => v.toLocaleString('en');
  return (
    <div className="sheet-backdrop" onClick={onClose} data-testid="switcher">
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Your packs" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" aria-hidden="true" />
        <h2>Your packs</h2>
        {packs.map((p, i) => {
          const current = p.packId === ix?.pack.packId;
          const d = dueCards(p, cards, progress, flags.flags, now());
          return (
            <button
              key={p.packId}
              ref={i === 0 ? first : undefined}
              type="button"
              className="pack-row"
              title={packName(p)}
              aria-current={current ? 'true' : undefined}
              onClick={() => {
                if (!current) setActivePack(p.packId);
                onClose();
              }}
            >
              <span className="pack-badge" aria-hidden="true">
                {packBadge(packName(p))}
              </span>
              <span className="pack-info">
                <strong className="two-lines">{packName(p)}</strong>
                <span className="small muted">
                  {n(p.questions.length)} questions · {n(cardsOf(p).length)} cards · {n(d.due + d.newToday)} due
                </span>
              </span>
              {current && (
                <span className="pack-check" aria-label="Current pack">
                  ✓
                </span>
              )}
            </button>
          );
        })}
        <a className="dashed" href="#/packs" onClick={onClose}>
          Import a pack
        </a>
        <a className="manage" href="#/packs" onClick={onClose}>
          Manage packs
        </a>
      </div>
    </div>
  );
}

/** Phone: pack name and gear. Tablet and laptop with "Top bar": also the three main links. */
export function TopBar({ route }: { route: Route }) {
  const phone = useBreakpoint() === 'phone';
  return (
    <header className={phone ? 'app-header compact' : 'app-header'}>
      <div className="inner">
        <PackSwitch />
        {!phone && (
          <nav className="nav" aria-label="Main">
            {LINKS.map((l) => (
              <NavLink key={l.href} href={l.href} label={l.label} active={l.match(route.path)} />
            ))}
          </nav>
        )}
        <span className="grow" />
        <Gear path={route.path} label={!phone} />
      </div>
    </header>
  );
}

/** Tablet and laptop with "Sidebar" (the default). */
export function Sidebar({ route }: { route: Route }) {
  const { ix, cards, progress, flags, now } = useApp();
  const due = ix ? dueCards(ix.pack, cards, progress, flags.flags, now()) : null;
  return (
    <aside className="sidebar" data-testid="sidebar">
      <PackSwitch />
      <nav aria-label="Main">
        {LINKS.map((l) => (
          <NavLink key={l.href} href={l.href} label={l.label} icon={l.icon} active={l.match(route.path)} extra={l.label === 'Cards' && due ? due.due + due.newToday : 0} />
        ))}
        <Gear path={route.path} label />
      </nav>
    </aside>
  );
}

/** Phone only: Home · Cards · Practice. */
export function TabBar({ route }: { route: Route }) {
  useEffect(() => {
    document.body.classList.add('has-tabbar');
    return () => document.body.classList.remove('has-tabbar');
  }, []);
  return (
    <nav className="tabbar" aria-label="Main" data-testid="tabbar">
      {LINKS.map((l) => (
        <NavLink key={l.href} href={l.href} label={l.label} icon={l.icon} active={l.match(route.path)} />
      ))}
    </nav>
  );
}
