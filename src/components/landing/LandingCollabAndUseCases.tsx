import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BellOff, Eye, Pencil, Share2, Users } from 'lucide-react';
import { PixelAvatar } from '../PixelAvatar';

const TEAM_AVATARS = [
  {
    name: 'Maya',
    role: 'Product Lead',
    avatar: { skin: 2, hairColor: 4, hair: 7, eyes: 1, eyeColor: 4, expression: 0, accessory: 3 },
  },
  {
    name: 'Leo',
    role: 'Design',
    avatar: { skin: 4, hairColor: 1, hair: 3, eyes: 0, eyeColor: 2, expression: 2, accessory: 0 },
  },
  {
    name: 'Nora',
    role: 'Engineering',
    avatar: { skin: 1, hairColor: 5, hair: 6, eyes: 2, eyeColor: 1, expression: 1, accessory: 1 },
  },
  {
    name: 'Sam',
    role: 'Research',
    avatar: { skin: 3, hairColor: 2, hair: 2, eyes: 1, eyeColor: 3, expression: 0, accessory: 2 },
  },
];

const USE_CASES = [
  {
    id: 'product',
    label: 'Product Teams',
    headline: 'Go from messy discovery to a clear roadmap in one session',
    summary:
      'Brainstorm branches live in a Mind Map, cluster priorities on a Whiteboard, and share one link with engineering — no slide decks required.',
    highlights: [
      'Real-time cursors & presence',
      'Balanced or right-aligned layouts',
      'One-click view or edit sharing',
    ],
  },
  {
    id: 'operations',
    label: 'Operations & Flows',
    headline: 'Map approvals and handoffs everyone can follow',
    summary:
      'Lay out swimlanes, tasks, and XOR decisions with magnetic orthogonal connectors so teams see exactly who owns each step.',
    highlights: [
      'Swimlanes, events, tasks & decisions',
      'Magnetic snap & labeled connectors',
      'Ready-to-edit starter workflow',
    ],
  },
  {
    id: 'workshops',
    label: 'Workshops',
    headline: 'Run energizing sessions without jumping across tabs',
    summary:
      'Keep sticky notes, live team polls, and a shared countdown timer on one infinite canvas so every meeting ends with decisions.',
    highlights: [
      'Built-in live polls & session timer',
      '6 light & dark canvas themes',
      'Focus Mode silences alerts on demand',
    ],
  },
  {
    id: 'study',
    label: 'Study & Research',
    headline: 'Turn dense PDFs and articles into visual maps in seconds',
    summary:
      'Import any public URL or PDF into structured branches, attach notes to key concepts, and pick up seamlessly on web or Windows.',
    highlights: [
      'Instant PDF & web link import',
      'Collapsible topic branches',
      'Cloud synced across browser & desktop',
    ],
  },
] as const;

export function LandingCollabAndUseCases() {
  const prefersReducedMotion = useReducedMotion();
  const [accessMode, setAccessMode] = useState<'editor' | 'viewer'>('editor');
  const [activeUseCase, setActiveUseCase] = useState<(typeof USE_CASES)[number]['id']>('product');

  const currentCase = USE_CASES.find((c) => c.id === activeUseCase) || USE_CASES[0];

  return (
    <section
      id="collaboration"
      aria-labelledby="collaboration-title"
      className="grid gap-6 py-8 lg:grid-cols-12"
    >
      {/* Asymmetric Primary Card: Real-Time Collaboration & Interactive Pixel Avatars */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8 lg:col-span-7 dark:border-dashboard-border dark:bg-dashboard-surface">
        <div>
          <h2
            id="collaboration-title"
            className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-dashboard-text"
          >
            Collaborate live when you need it — focus deeply when you don’t
          </h2>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-dashboard-muted">
            See teammates move in real time across Mind Maps, Process Flows, and Whiteboards,
            switch canvas backgrounds between light and dark presets, and turn on Focus Mode
            whenever you need uninterrupted flow.
          </p>

          {/* Interactive Clickable Pixel Avatars Row */}
          <div className="mt-6 rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-dashboard-border dark:bg-dashboard-bg/70">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs text-slate-500 dark:text-dashboard-muted">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-dashboard-text">
                <Users className="size-3.5 text-dashboard-accent" aria-hidden="true" />
                <span>Click any avatar to say hello</span>
              </span>
              <span>4 teammates online</span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {TEAM_AVATARS.map((member) => (
                <div
                  key={member.name}
                  className="flex flex-col items-center rounded-xl border border-slate-200/80 bg-white px-3 py-3 text-center dark:border-dashboard-border dark:bg-dashboard-surface"
                >
                  <PixelAvatar avatar={member.avatar} size={52} circular interactive />
                  <span className="mt-2 text-xs font-bold text-slate-900 dark:text-dashboard-text">
                    {member.name}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-dashboard-muted">
                    {member.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Interactive Share Link Access Preview */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-5 dark:border-dashboard-border">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-dashboard-muted">
            <Share2 className="size-4 shrink-0 text-dashboard-accent" aria-hidden="true" />
            <span>
              {accessMode === 'editor'
                ? 'Invited teammates can edit maps, flows & whiteboards live'
                : 'Clients and stakeholders can review any board in read-only mode'}
            </span>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-dashboard-bg">
            <button
              type="button"
              onClick={() => setAccessMode('editor')}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors ${
                accessMode === 'editor'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-dashboard-raised dark:text-dashboard-text'
                  : 'text-slate-600 hover:text-slate-900 dark:text-dashboard-muted'
              }`}
            >
              <Pencil className="size-3" aria-hidden="true" />
              <span>Can edit</span>
            </button>
            <button
              type="button"
              onClick={() => setAccessMode('viewer')}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors ${
                accessMode === 'viewer'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-dashboard-raised dark:text-dashboard-text'
                  : 'text-slate-600 hover:text-slate-900 dark:text-dashboard-muted'
              }`}
            >
              <Eye className="size-3" aria-hidden="true" />
              <span>Can view</span>
            </button>
          </div>
        </div>
      </div>

      {/* Asymmetric Secondary Card: Interactive Use Cases Switcher */}
      <div
        id="use-cases"
        className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-8 lg:col-span-5 dark:border-dashboard-border dark:bg-dashboard-surface"
      >
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-dashboard-text">
            Adapts to how you work
          </h2>

          <div
            role="tablist"
            aria-label="MindWeave use cases"
            className="mt-4 flex flex-wrap gap-1.5"
          >
            {USE_CASES.map((item) => {
              const selected = activeUseCase === item.id;
              return (
                <button
                  key={item.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setActiveUseCase(item.id)}
                  className={`h-9 cursor-pointer whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                    selected
                      ? 'bg-dashboard-primary text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-dashboard-border dark:bg-dashboard-bg dark:text-dashboard-muted dark:hover:text-dashboard-text'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentCase.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6"
            >
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-dashboard-text">
                {currentCase.headline}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-dashboard-muted">
                {currentCase.summary}
              </p>

              <ul className="mt-5 space-y-2.5 border-t border-slate-200/80 pt-4 text-sm text-slate-700 dark:border-dashboard-border dark:text-dashboard-text">
                {currentCase.highlights.map((line, index) => (
                  <li key={line} className="flex items-baseline gap-2.5">
                    <span className="font-mono text-xs font-semibold text-dashboard-accent tabular-nums">
                      0{index + 1}.
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-6 flex items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-600 dark:bg-dashboard-bg/70 dark:text-dashboard-muted">
          <BellOff className="size-4 shrink-0 text-dashboard-accent" aria-hidden="true" />
          <span>
            Focus Mode defers popups and desktop notifications until you are ready to review them.
          </span>
        </div>
      </div>
    </section>
  );
}
