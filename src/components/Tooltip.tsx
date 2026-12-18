import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';
export type TooltipTone = 'system' | 'canvas-dark' | 'canvas-light';

interface TooltipProps {
  content: ReactNode;
  description?: ReactNode;
  shortcut?: string;
  side?: TooltipSide;
  tone?: TooltipTone;
  delayMs?: number;
  disabled?: boolean;
  wrapperClassName?: string;
  children: ReactNode;
}

interface Coords {
  top: number;
  left: number;
  resolvedSide: TooltipSide;
}

const GAP = 8;
const VIEWPORT_MARGIN = 10;

export function Tooltip({
  content,
  description,
  shortcut,
  side = 'bottom',
  tone = 'system',
  delayMs = 170,
  disabled = false,
  wrapperClassName = 'inline-flex',
  children,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<Coords | null>(null);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const tooltipId = useId();

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  const show = useCallback(() => {
    if (disabled || !content) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      setOpen(true);
    }, delayMs);
  }, [clearTimer, content, delayMs, disabled]);

  useEffect(() => {
    if (disabled) hide();
  }, [disabled, hide]);

  useEffect(() => () => clearTimer(), [clearTimer]);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const tipEl = tooltipRef.current;
    if (!triggerEl || !tipEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const tipRect = tipEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let resolvedSide = side;
    if (side === 'top' && triggerRect.top - tipRect.height - GAP < VIEWPORT_MARGIN) {
      resolvedSide = 'bottom';
    } else if (
      side === 'bottom' &&
      triggerRect.bottom + tipRect.height + GAP > vh - VIEWPORT_MARGIN
    ) {
      resolvedSide = 'top';
    } else if (side === 'left' && triggerRect.left - tipRect.width - GAP < VIEWPORT_MARGIN) {
      resolvedSide = 'right';
    } else if (
      side === 'right' &&
      triggerRect.right + tipRect.width + GAP > vw - VIEWPORT_MARGIN
    ) {
      resolvedSide = 'left';
    }

    let top = 0;
    let left = 0;

    if (resolvedSide === 'top') {
      top = triggerRect.top - tipRect.height - GAP;
      left = triggerRect.left + triggerRect.width / 2 - tipRect.width / 2;
    } else if (resolvedSide === 'bottom') {
      top = triggerRect.bottom + GAP;
      left = triggerRect.left + triggerRect.width / 2 - tipRect.width / 2;
    } else if (resolvedSide === 'left') {
      top = triggerRect.top + triggerRect.height / 2 - tipRect.height / 2;
      left = triggerRect.left - tipRect.width - GAP;
    } else {
      top = triggerRect.top + triggerRect.height / 2 - tipRect.height / 2;
      left = triggerRect.right + GAP;
    }

    left = Math.max(VIEWPORT_MARGIN, Math.min(vw - tipRect.width - VIEWPORT_MARGIN, left));
    top = Math.max(VIEWPORT_MARGIN, Math.min(vh - tipRect.height - VIEWPORT_MARGIN, top));

    setCoords({ top, left, resolvedSide });
  }, [side]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePosition();
    const onWindowChange = () => updatePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    window.addEventListener('resize', onWindowChange);
    window.addEventListener('scroll', onWindowChange, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onWindowChange);
      window.removeEventListener('scroll', onWindowChange, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, updatePosition, hide, content, description, shortcut]);

  const surfaceClass =
    tone === 'canvas-dark'
      ? 'bg-[#131620]/96 border-[#2c303a] text-[#eef0fe] shadow-[0_12px_32px_rgba(0,0,0,0.52)]'
      : tone === 'canvas-light'
      ? 'bg-[#181b25]/96 border-[#2c303a]/90 text-[#eef0fe] shadow-[0_12px_30px_rgba(15,23,42,0.22)]'
      : 'bg-dashboard-surface border-dashboard-border text-dashboard-text shadow-[0_10px_28px_rgba(15,23,42,0.16)]';

  const descriptionClass =
    tone === 'system' ? 'text-dashboard-muted' : 'text-[#a8abb8]';

  const kbdClass =
    tone === 'system'
      ? 'bg-dashboard-raised border-dashboard-border text-dashboard-muted'
      : 'bg-white/10 border-white/15 text-[#c7cbff]';

  const resolvedSide = coords?.resolvedSide ?? side;
  const initialOffset =
    resolvedSide === 'top'
      ? { y: 4 }
      : resolvedSide === 'bottom'
      ? { y: -4 }
      : resolvedSide === 'left'
      ? { x: 4 }
      : { x: -4 };

  return (
    <span
      ref={triggerRef}
      className={wrapperClassName}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onPointerDown={hide}
    >
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && content && (
              <motion.div
                ref={tooltipRef}
                id={tooltipId}
                role="tooltip"
                initial={{ opacity: 0, scale: 0.96, ...initialOffset }}
                animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, ...initialOffset }}
                transition={{ duration: 0.12, ease: 'easeOut' }}
                style={{
                  position: 'fixed',
                  top: coords ? coords.top : -9999,
                  left: coords ? coords.left : -9999,
                  visibility: coords ? 'visible' : 'hidden',
                }}
                className={`pointer-events-none z-[120] max-w-[260px] rounded-xl border px-2.5 py-1.5 backdrop-blur-xl ${surfaceClass}`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px] font-medium leading-tight">
                    {content}
                  </span>
                  {shortcut && (
                    <kbd
                      className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none ${kbdClass}`}
                    >
                      {shortcut}
                    </kbd>
                  )}
                </div>
                {description && (
                  <p className={`mt-0.5 text-[10.5px] leading-snug ${descriptionClass}`}>
                    {description}
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </span>
  );
}
