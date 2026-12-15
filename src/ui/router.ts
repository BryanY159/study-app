import { useEffect, useState } from 'react';

// Tiny hash router: #/path?query. Hash URLs need no server-side routing (GitHub Pages).

export interface Route {
  path: string;
  parts: string[];
  query: URLSearchParams;
}

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { path, parts: path.split('/').filter(Boolean), query: new URLSearchParams(qs) };
}

// While something is being written, the app stays where it is.
let held: string | null = null;

const warnUnload = (e: BeforeUnloadEvent) => {
  e.preventDefault();
  e.returnValue = '';
};

/**
 * Hold the current screen until the returned function is called: in-app navigation (links, the
 * back button) is undone, and closing or reloading asks first, where the browser supports that.
 */
export function lockNavigation(): () => void {
  held = window.location.hash;
  window.addEventListener('beforeunload', warnUnload);
  return () => {
    held = null;
    window.removeEventListener('beforeunload', warnUnload);
  };
}

export function useRoute(): Route {
  const [first] = useState(() => window.location.hash);
  const [route, setRoute] = useState(() => parseHash(first));
  useEffect(() => {
    const on = () => {
      if (held !== null && window.location.hash !== held) {
        window.history.replaceState(null, '', held || '#/');
        return;
      }
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    // Effects run a moment after the first paint; a tap on a link in between must not be lost.
    if (window.location.hash !== first) on();
    return () => window.removeEventListener('hashchange', on);
  }, [first]);
  return route;
}

export function navigate(to: string): void {
  window.location.hash = to;
}
