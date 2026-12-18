import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Plus, RotateCcw } from 'lucide-react';
import { PixelAvatar } from '../PixelAvatar';

interface SubTopic {
  id: string;
  label: string;
  x: number;
  y: number;
}

interface MainBranch {
  id: string;
  label: string;
  side: 'left' | 'right';
  x: number;
  y: number;
  accent: string;
  softLight: string;
  softDark: string;
  children: SubTopic[];
}

const MAIN_BRANCHES: MainBranch[] = [
  {
    id: 'strategy',
    label: 'Strategy',
    side: 'left',
    x: 270,
    y: 118,
    accent: '#4f46e5',
    softLight: 'bg-indigo-50/90 border-indigo-200 text-indigo-950',
    softDark: 'dark:bg-indigo-950/60 dark:border-indigo-500/40 dark:text-indigo-100',
    children: [
      { id: 'st-1', label: 'Core audience', x: 102, y: 74 },
      { id: 'st-2', label: 'Key milestones', x: 102, y: 158 },
    ],
  },
  {
    id: 'research',
    label: 'User Research',
    side: 'left',
    x: 266,
    y: 318,
    accent: '#0284c7',
    softLight: 'bg-sky-50/90 border-sky-200 text-sky-950',
    softDark: 'dark:bg-sky-950/60 dark:border-sky-500/40 dark:text-sky-100',
    children: [
      { id: 'rs-1', label: 'Interviews', x: 102, y: 274 },
      { id: 'rs-2', label: 'Pain points', x: 102, y: 358 },
    ],
  },
  {
    id: 'design',
    label: 'Design Sprint',
    side: 'right',
    x: 690,
    y: 118,
    accent: '#059669',
    softLight: 'bg-emerald-50/90 border-emerald-200 text-emerald-950',
    softDark: 'dark:bg-emerald-950/60 dark:border-emerald-500/40 dark:text-emerald-100',
    children: [
      { id: 'ds-1', label: 'Wireframes', x: 858, y: 74 },
      { id: 'ds-2', label: 'Prototype', x: 858, y: 158 },
    ],
  },
  {
    id: 'launch',
    label: 'Launch Plan',
    side: 'right',
    x: 694,
    y: 318,
    accent: '#d97706',
    softLight: 'bg-amber-50/90 border-amber-200 text-amber-950',
    softDark: 'dark:bg-amber-950/60 dark:border-amber-500/40 dark:text-amber-100',
    children: [
      { id: 'ln-1', label: 'Release notes', x: 858, y: 274 },
      { id: 'ln-2', label: 'Team rollout', x: 858, y: 358 },
    ],
  },
];

const EXTRA_IDEAS: Array<{ id: string; parentId: string; label: string; x: number; y: number }> = [
  { id: 'ex-1', parentId: 'design', label: 'Usability test', x: 858, y: 214 },
  { id: 'ex-2', parentId: 'strategy', label: 'Success metrics', x: 102, y: 214 },
  { id: 'ex-3', parentId: 'launch', label: 'Live webinar', x: 694, y: 392 },
];

const COLLAB_MAYA = { skin: 2, hairColor: 4, hair: 7, eyes: 1, eyeColor: 4, expression: 0, accessory: 3 };
const COLLAB_LEO = { skin: 4, hairColor: 1, hair: 3, eyes: 0, eyeColor: 2, expression: 2, accessory: 0 };

const ROOT_X = 480;
const ROOT_Y = 218;

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = (x2 - x1) * 0.52;
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

export function LandingHeroMindMap() {
  const prefersReducedMotion = useReducedMotion();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    strategy: true,
    research: true,
    design: true,
    launch: true,
  });
  const [selectedId, setSelectedId] = useState<string>('design');
  const [extraCount, setExtraCount] = useState(0);

  const visibleExtras = useMemo(() => EXTRA_IDEAS.slice(0, extraCount), [extraCount]);

  const toggleBranch = (branchId: string) => {
    setSelectedId(branchId);
    setExpanded((prev) => ({ ...prev, [branchId]: !prev[branchId] }));
  };

  const handleAddBranch = () => {
    if (extraCount >= EXTRA_IDEAS.length) return;
    const nextIdea = EXTRA_IDEAS[extraCount];
    setExpanded((prev) => ({ ...prev, [nextIdea.parentId]: true }));
    setSelectedId(nextIdea.id);
    setExtraCount((c) => c + 1);
  };

  const handleReset = () => {
    setExtraCount(0);
    setExpanded({ strategy: true, research: true, design: true, launch: true });
    setSelectedId('design');
  };

  const isModified =
    extraCount > 0 || Object.values(expanded).some((isOpen) => !isOpen);

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_70px_-24px_rgba(37,43,88,0.18)] dark:border-dashboard-border dark:bg-dashboard-surface dark:shadow-black/40"
    >
      {/* Interactive Canvas Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/75 px-4 py-3 sm:px-5 dark:border-dashboard-border dark:bg-dashboard-raised/60">
        <div className="flex min-w-0 items-center gap-3 text-xs">
          <span className="font-display text-sm font-bold text-slate-900 dark:text-dashboard-text">
            Product Launch Plan
          </span>
          <span aria-hidden="true" className="hidden text-slate-300 sm:inline dark:text-dashboard-border-hover">
            ·
          </span>
          <span className="hidden text-slate-500 sm:inline dark:text-dashboard-muted">
            Click any branch to expand or collapse
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleAddBranch}
            disabled={extraCount >= EXTRA_IDEAS.length}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-dashboard-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-dashboard-primary-hover disabled:cursor-default disabled:opacity-45"
          >
            <Plus className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              {extraCount >= EXTRA_IDEAS.length ? 'All ideas added' : 'Add idea'}
            </span>
          </button>

          {isModified && (
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset interactive map"
              className="inline-flex h-8 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-muted dark:hover:text-dashboard-text"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          <div
            className="ml-1 hidden items-center -space-x-1.5 sm:flex"
            aria-label="Active collaborators"
          >
            <div className="rounded-full ring-2 ring-white dark:ring-dashboard-surface">
              <PixelAvatar avatar={COLLAB_MAYA} size={28} circular interactive />
            </div>
            <div className="rounded-full ring-2 ring-white dark:ring-dashboard-surface">
              <PixelAvatar avatar={COLLAB_LEO} size={28} circular interactive />
            </div>
          </div>
        </div>
      </div>

      {/* Live Mind Map Canvas Stage */}
      <div className="relative w-full overflow-x-auto bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:22px_22px] bg-white dark:bg-[radial-gradient(#2c303a_1px,transparent_1px)] dark:bg-dashboard-bg">
        <div className="relative mx-auto aspect-[960/436] min-w-[680px] w-full max-w-[1040px] select-none">
          {/* Animated Bezier Connectors SVG */}
          <svg
            viewBox="0 0 960 436"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {MAIN_BRANCHES.map((branch, idx) => {
              const isOpen = expanded[branch.id];
              const branchPath = bezierPath(ROOT_X, ROOT_Y, branch.x, branch.y);
              const extrasForBranch = visibleExtras.filter((e) => e.parentId === branch.id);
              return (
                <g key={branch.id}>
                  <motion.path
                    d={branchPath}
                    stroke={branch.accent}
                    strokeWidth={selectedId === branch.id ? 3.2 : 2.5}
                    strokeLinecap="round"
                    fill="none"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: 0.9 }}
                    transition={{
                      duration: 0.55,
                      delay: 0.08 * idx,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  />
                  {isOpen &&
                    branch.children.map((child, cIdx) => (
                      <motion.path
                        key={child.id}
                        d={bezierPath(branch.x, branch.y, child.x, child.y)}
                        stroke={branch.accent}
                        strokeWidth={selectedId === child.id ? 2.6 : 1.9}
                        strokeOpacity={0.7}
                        strokeLinecap="round"
                        fill="none"
                        initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{
                          duration: 0.35,
                          delay: 0.05 * cIdx,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                      />
                    ))}
                  {isOpen &&
                    extrasForBranch.map((extra) => (
                      <motion.path
                        key={extra.id}
                        d={bezierPath(branch.x, branch.y, extra.x, extra.y)}
                        stroke={branch.accent}
                        strokeWidth={2.4}
                        strokeDasharray="6 4"
                        strokeLinecap="round"
                        fill="none"
                        initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 0.9 }}
                        transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                      />
                    ))}
                </g>
              );
            })}
          </svg>

          {/* Central Root Topic */}
          <motion.button
            type="button"
            onClick={() => setSelectedId('root')}
            initial={prefersReducedMotion ? false : { scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            transition={{ duration: 0.25 }}
            style={{
              left: `${(ROOT_X / 960) * 100}%`,
              top: `${(ROOT_Y / 436) * 100}%`,
            }}
            className="absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer whitespace-nowrap rounded-2xl bg-dashboard-primary px-5 py-3 font-display text-sm font-bold text-white shadow-[0_12px_28px_-8px_rgba(73,75,214,0.6)] ring-4 ring-indigo-500/15 sm:text-base"
          >
            Product Launch
          </motion.button>

          {/* Primary Colored Branches */}
          {MAIN_BRANCHES.map((branch, idx) => {
            const isOpen = expanded[branch.id];
            const isSelected = selectedId === branch.id;
            const extrasForBranch = visibleExtras.filter((e) => e.parentId === branch.id);
            const childCount = branch.children.length + extrasForBranch.length;

            return (
              <div key={branch.id}>
                <motion.button
                  type="button"
                  onClick={() => toggleBranch(branch.id)}
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  transition={{
                    duration: 0.32,
                    delay: 0.08 + idx * 0.06,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{
                    left: `${(branch.x / 960) * 100}%`,
                    top: `${(branch.y / 436) * 100}%`,
                    boxShadow: isSelected
                      ? `0 0 0 3px ${branch.accent}33, 0 10px 22px -10px ${branch.accent}55`
                      : undefined,
                  }}
                  className={`absolute z-20 inline-flex -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold shadow-xs transition-shadow sm:text-sm ${branch.softLight} ${branch.softDark}`}
                >
                  <span>{branch.label}</span>
                  <span className="font-mono text-[11px] font-medium opacity-70 tabular-nums">
                    {isOpen ? '−' : `+${childCount}`}
                  </span>
                </motion.button>

                {/* Sub-topics */}
                <AnimatePresence>
                  {isOpen &&
                    branch.children.map((child, cIdx) => {
                      const childSelected = selectedId === child.id;
                      return (
                        <motion.button
                          key={child.id}
                          type="button"
                          onClick={() => setSelectedId(child.id)}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { opacity: 0, scale: 0.85, x: branch.side === 'left' ? 14 : -14 }
                          }
                          animate={{ opacity: 1, scale: 1, x: 0 }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, scale: 0.85, x: branch.side === 'left' ? 10 : -10 }
                          }
                          whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
                          transition={{
                            duration: 0.24,
                            delay: cIdx * 0.04,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          style={{
                            left: `${(child.x / 960) * 100}%`,
                            top: `${(child.y / 436) * 100}%`,
                            borderColor: childSelected ? branch.accent : undefined,
                          }}
                          className="absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer whitespace-nowrap rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition-colors hover:border-slate-300 dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-text"
                        >
                          {child.label}
                        </motion.button>
                      );
                    })}

                  {/* User-added live ideas */}
                  {isOpen &&
                    extrasForBranch.map((extra) => (
                      <motion.button
                        key={extra.id}
                        type="button"
                        onClick={() => setSelectedId(extra.id)}
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                        style={{
                          left: `${(extra.x / 960) * 100}%`,
                          top: `${(extra.y / 436) * 100}%`,
                          borderColor: branch.accent,
                        }}
                        className="absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer whitespace-nowrap rounded-xl border-2 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-sm dark:bg-dashboard-surface dark:text-dashboard-text"
                      >
                        {extra.label}
                      </motion.button>
                    ))}
                </AnimatePresence>
              </div>
            );
          })}

          {/* Animated Live Collaborator Cursor 1 (Maya) */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute left-[65%] top-[32%] z-30"
            animate={
              prefersReducedMotion
                ? { x: 0, y: 0 }
                : {
                    x: [0, 82, 48, -48, 0],
                    y: [0, -36, 96, 18, 0],
                  }
            }
            transition={{
              duration: 11,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <div className="flex items-start gap-1">
              <svg width="15" height="17" viewBox="0 0 14 16" className="drop-shadow-xs">
                <path d="M1 1L13 6.5L7.5 8.5L5 15Z" fill="#0284c7" stroke="#ffffff" strokeWidth="1.2" />
              </svg>
              <div className="mt-2 flex items-center gap-1.5 rounded-full bg-sky-600 py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-white shadow-md">
                <div className="overflow-hidden rounded-full bg-white">
                  <PixelAvatar avatar={COLLAB_MAYA} size={20} circular trackPointer={false} />
                </div>
                <span>Maya</span>
              </div>
            </div>
          </motion.div>

          {/* Animated Live Collaborator Cursor 2 (Leo) */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute left-[24%] top-[66%] z-30"
            animate={
              prefersReducedMotion
                ? { x: 0, y: 0 }
                : {
                    x: [0, -56, 36, 84, 0],
                    y: [0, -86, -112, -24, 0],
                  }
            }
            transition={{
              duration: 13,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <div className="flex items-start gap-1">
              <svg width="15" height="17" viewBox="0 0 14 16" className="drop-shadow-xs">
                <path d="M1 1L13 6.5L7.5 8.5L5 15Z" fill="#059669" stroke="#ffffff" strokeWidth="1.2" />
              </svg>
              <div className="mt-2 flex items-center gap-1.5 rounded-full bg-emerald-600 py-0.5 pl-0.5 pr-2 text-[11px] font-semibold text-white shadow-md">
                <div className="overflow-hidden rounded-full bg-white">
                  <PixelAvatar avatar={COLLAB_LEO} size={20} circular trackPointer={false} />
                </div>
                <span>Leo</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Quiet Bottom Shortcut Hint Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-slate-50/60 px-4 py-2.5 text-xs text-slate-500 sm:px-5 dark:border-dashboard-border dark:bg-dashboard-raised/40 dark:text-dashboard-muted">
        <span>Mind Maps · Process Flows · Whiteboards · Synced across Web &amp; Windows</span>
        <span className="font-mono text-[11px] tabular-nums">
          Tab Add branch · Enter Add sibling
        </span>
      </div>
    </motion.div>
  );
}
