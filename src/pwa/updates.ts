// New-version handling. A new service worker waits until she taps Reload on the
// update banner. The banner shows only on Home, so a drill, mock exam or card
// session is never interrupted; if an update arrives mid-session it waits there.

/** Where the update state comes from: the real service worker (register.ts) or a fake in tests. */
export interface UpdateSource {
  /** True once a new version is installed and waiting. */
  needRefresh(): boolean;
  subscribe(fn: () => void): () => void;
  /** Activate the waiting version and reload the page. */
  apply(): Promise<void>;
}

/** No service worker (unsupported, or tests that don't care): never an update. */
export const noUpdates: UpdateSource = {
  needRefresh: () => false,
  subscribe: () => () => {},
  apply: async () => {},
};

/** A controllable source for tests and for register.ts. */
export function updateSource(apply: () => Promise<void> = async () => {}): UpdateSource & { setNeedRefresh(v: boolean): void } {
  let need = false;
  const fns = new Set<() => void>();
  return {
    needRefresh: () => need,
    subscribe(fn) {
      fns.add(fn);
      return () => fns.delete(fn);
    },
    apply,
    setNeedRefresh(v) {
      need = v;
      for (const fn of fns) fn();
    },
  };
}

/** How often an app that stays open checks for a new version. */
export const CHECK_EVERY_MS = 60 * 60 * 1000;
/** Coming back to the app several times in a row asks only once. */
export const MIN_GAP_MS = 60 * 1000;

/**
 * Ask for a new version hourly, and whenever the app comes back to the screen or back online.
 * The browser only checks by itself when the page loads, and an installed app is usually resumed,
 * not reloaded; its timers are paused while it is in the background.
 */
export function watchForUpdates(reg: { update(): Promise<unknown> }, win: Window = window, now: () => number = Date.now): void {
  let last = -Infinity;
  const check = () => {
    if (now() - last < MIN_GAP_MS) return;
    last = now();
    // Offline or the server is unreachable: the next check tries again.
    void reg.update().catch(() => undefined);
  };
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.visibilityState === 'visible') check();
  });
  // iOS can bring a page back from memory with no visibility change.
  win.addEventListener('pageshow', (e) => {
    if (e.persisted) check();
  });
  win.addEventListener('online', check);
  win.setInterval(check, CHECK_EVERY_MS);
}

/** Show the banner only on Home, and not once she chose "Later" this run. */
export function shouldShowUpdate(a: { needRefresh: boolean; path: string; dismissed: boolean }): boolean {
  return a.needRefresh && !a.dismissed && (a.path === '/' || a.path === '');
}
