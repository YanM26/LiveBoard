interface ClickPoint {
  x: number;
  y: number;
  at: number;
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    finished: Promise<void>;
  };
};

let lastClick: ClickPoint | null = null;
let listenerAttached = false;

export function initThemeClickTracker(): void {
  if (typeof document === 'undefined' || listenerAttached) return;
  listenerAttached = true;
  document.addEventListener(
    'click',
    (ev) => {
      // Keyboard-triggered clicks have clientX === 0 && clientY === 0
      if (ev.clientX === 0 && ev.clientY === 0) return;
      lastClick = { x: ev.clientX, y: ev.clientY, at: Date.now() };
    },
    true
  );
}

initThemeClickTracker();

export function runThemeViewTransition(paint: () => void, animate = true): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    paint();
    return;
  }

  const root = document.documentElement;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const doc = document as ViewTransitionDoc;

  if (animate && !reducedMotion && typeof doc.startViewTransition === 'function') {
    const p =
      lastClick && Date.now() - lastClick.at < 1500
        ? lastClick
        : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const radius = Math.ceil(
      Math.hypot(Math.max(p.x, window.innerWidth - p.x), Math.max(p.y, window.innerHeight - p.y))
    );

    root.style.setProperty('--vt-x', `${p.x}px`);
    root.style.setProperty('--vt-y', `${p.y}px`);
    root.style.setProperty('--vt-r', `${radius}px`);
    root.classList.add('vt-theme');

    const done = () => {
      root.classList.remove('vt-theme');
    };

    try {
      const vt = doc.startViewTransition(paint);
      vt.finished.then(done, done);
      return;
    } catch {
      done();
    }
  }

  paint();
}
