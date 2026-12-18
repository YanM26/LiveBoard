import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Check,
  FileText,
  FileUp,
  Globe,
  Link2,
  Network,
  Pause,
  Play,
  Presentation,
  RotateCcw,
  StickyNote,
  Waypoints,
} from 'lucide-react';

type ShowcaseTab = 'mindmap' | 'processflow' | 'whiteboard' | 'import';

const TABS: Array<{ id: ShowcaseTab; label: string; icon: typeof Network }> = [
  { id: 'mindmap', label: 'Mind Maps', icon: Network },
  { id: 'processflow', label: 'Process Flows', icon: Waypoints },
  { id: 'whiteboard', label: 'Whiteboards', icon: Presentation },
  { id: 'import', label: 'Import PDF & Link', icon: FileUp },
];

/* -------------------------------------------------------------------------- */
/* Tab 1: Mind Maps Interactive Demo                                          */
/* -------------------------------------------------------------------------- */
const DEMO_NODES = [
  {
    id: 'goals',
    label: 'Q3 Objectives',
    color: '#4f46e5',
    note: 'Align product, design, and engineering around onboarding activation and real-time board speed.',
    link: 'notion.so/q3-roadmap',
    balanced: { x: 24, y: 24 },
    right: { x: 64, y: 18 },
  },
  {
    id: 'UX',
    label: 'Onboarding Flow',
    color: '#059669',
    note: 'Reduce first-board creation from 4 steps to 1 click with ready-made templates.',
    link: 'figma.com/file/onboarding-v2',
    balanced: { x: 76, y: 24 },
    right: { x: 64, y: 42 },
  },
  {
    id: 'perf',
    label: 'Canvas Speed',
    color: '#0284c7',
    note: 'Keep pan, zoom, and live cursor broadcasts under 16ms even on large workshops.',
    link: 'github.com/mindweave/perf-plan',
    balanced: { x: 24, y: 76 },
    right: { x: 64, y: 66 },
  },
  {
    id: 'win',
    label: 'Windows Desktop',
    color: '#d97706',
    note: 'Ship native notifications, system tray quick actions, and automatic publication sync.',
    link: 'mindweave.app/releases',
    balanced: { x: 76, y: 76 },
    right: { x: 64, y: 88 },
  },
];

function MindMapShowcaseDemo() {
  const prefersReducedMotion = useReducedMotion();
  const [layout, setLayout] = useState<'balanced' | 'right'>('balanced');
  const [activeNodeId, setActiveNodeId] = useState<string>('UX');

  const activeNode = DEMO_NODES.find((n) => n.id === activeNodeId) || DEMO_NODES[0];
  const rootPos = layout === 'balanced' ? { x: 50, y: 50 } : { x: 20, y: 52 };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
      <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-dashboard-border dark:bg-dashboard-bg">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-2.5 text-xs dark:border-dashboard-border">
          <span className="font-semibold text-slate-700 dark:text-dashboard-text">
            Layout mode
          </span>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-dashboard-surface">
            {(['balanced', 'right'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setLayout(mode)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  layout === mode
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-dashboard-raised dark:text-dashboard-text'
                    : 'text-slate-600 hover:text-slate-900 dark:text-dashboard-muted dark:hover:text-dashboard-text'
                }`}
              >
                {mode === 'balanced' ? 'Balanced' : 'Right-aligned'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative h-[280px] w-full bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px] sm:h-[310px] dark:bg-[radial-gradient(#2c303a_1px,transparent_1px)]">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {DEMO_NODES.map((node) => {
              const target = layout === 'balanced' ? node.balanced : node.right;
              const midX = (rootPos.x + target.x) / 2;
              const path = `M ${rootPos.x} ${rootPos.y} C ${midX} ${rootPos.y}, ${midX} ${target.y}, ${target.x} ${target.y}`;
              return (
                <motion.path
                  key={node.id}
                  animate={{ d: path }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 260, damping: 26 }
                  }
                  stroke={node.color}
                  strokeWidth={activeNodeId === node.id ? 0.9 : 0.6}
                  strokeOpacity={activeNodeId === node.id ? 0.95 : 0.45}
                  fill="none"
                />
              );
            })}
          </svg>

          <motion.div
            animate={{ left: `${rootPos.x}%`, top: `${rootPos.y}%` }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 260, damping: 26 }
            }
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-xl bg-dashboard-primary px-4 py-2 font-display text-xs font-bold text-white shadow-md sm:text-sm"
          >
            Q3 Roadmap
          </motion.div>

          {DEMO_NODES.map((node) => {
            const pos = layout === 'balanced' ? node.balanced : node.right;
            const selected = activeNodeId === node.id;
            return (
              <motion.button
                key={node.id}
                type="button"
                onClick={() => setActiveNodeId(node.id)}
                animate={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                whileHover={prefersReducedMotion ? undefined : { scale: 1.04 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 260, damping: 25 }
                }
                style={{
                  borderColor: selected ? node.color : undefined,
                  boxShadow: selected ? `0 0 0 3px ${node.color}28` : undefined,
                }}
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs transition-colors dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-text"
              >
                {node.label}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Interactive Node Note & Link Inspector */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 p-5 dark:border-dashboard-border dark:bg-dashboard-bg/70">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-dashboard-muted">
            Selected topic details
          </p>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeNode.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mt-3 space-y-3"
            >
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-dashboard-text">
                {activeNode.label}
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-dashboard-muted">
                {activeNode.note}
              </p>
              <div className="flex items-center gap-2 pt-1 text-xs font-medium text-dashboard-accent">
                <Link2 className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{activeNode.link}</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-6 border-t border-slate-200/80 pt-3.5 text-xs text-slate-500 dark:border-dashboard-border dark:text-dashboard-muted">
          Click any branch in the map to inspect its note or switch between Balanced and
          Right-aligned layouts.
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 2: Process Flows Interactive Demo (Swimlanes + XOR Decision + Routing) */
/* -------------------------------------------------------------------------- */
interface ProcessDemoStep {
  id: string;
  label: string;
  elementType: string;
  lane: 'Sales' | 'Operations';
  sla: string;
  detail: string;
}

const PROCESS_STEPS: Record<string, ProcessDemoStep> = {
  start: {
    id: 'start',
    label: 'Request Received',
    elementType: 'Start Event',
    lane: 'Sales',
    sla: 'Instant trigger',
    detail: 'Starts the workflow automatically when a customer submits an onboarding request.',
  },
  review: {
    id: 'review',
    label: 'Review Scope',
    elementType: 'User Task',
    lane: 'Sales',
    sla: 'Target: 4 hours',
    detail: 'Account owner validates requirements, pricing tier, and security checklist before handoff.',
  },
  decision: {
    id: 'decision',
    label: 'Approved?',
    elementType: 'Decision Gateway (XOR)',
    lane: 'Sales',
    sla: 'Branching rule',
    detail: 'Routes cleanly to Operations when approved, or sends back for quick proposal edits.',
  },
  provision: {
    id: 'provision',
    label: 'Provision Workspace',
    elementType: 'Service Task',
    lane: 'Operations',
    sla: 'Target: 15 min',
    detail: 'Operations enables SSO, configures team seats, and runs the launch readiness check.',
  },
  revise: {
    id: 'revise',
    label: 'Update Proposal',
    elementType: 'User Task',
    lane: 'Sales',
    sla: 'Target: 1 day',
    detail: 'Clarifies open questions with the customer and resubmits for a fast second review.',
  },
  end: {
    id: 'end',
    label: 'Customer Live',
    elementType: 'End Event',
    lane: 'Operations',
    sla: 'Completed',
    detail: 'Handoff confirmed with welcome guide sent and shared board access active.',
  },
};

function ProcessFlowShowcaseDemo() {
  const prefersReducedMotion = useReducedMotion();
  const [branchOutcome, setBranchOutcome] = useState<'approved' | 'rework'>('approved');
  const [activeStepId, setActiveStepId] = useState<string>('decision');

  const activeStep = PROCESS_STEPS[activeStepId] || PROCESS_STEPS.decision;
  const isApproved = branchOutcome === 'approved';

  const handleToggleOutcome = (next: 'approved' | 'rework') => {
    setBranchOutcome(next);
    setActiveStepId(next === 'approved' ? 'provision' : 'revise');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
      <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white dark:border-dashboard-border dark:bg-dashboard-bg">
        {/* Top Interactive Decision Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-2.5 text-xs dark:border-dashboard-border">
          <span className="font-semibold text-slate-700 dark:text-dashboard-text">
            Test decision path
          </span>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-dashboard-surface">
            <button
              type="button"
              onClick={() => handleToggleOutcome('approved')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                isApproved
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-dashboard-raised dark:text-dashboard-text'
                  : 'text-slate-600 hover:text-slate-900 dark:text-dashboard-muted dark:hover:text-dashboard-text'
              }`}
            >
              Approved (Yes)
            </button>
            <button
              type="button"
              onClick={() => handleToggleOutcome('rework')}
              className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                !isApproved
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-dashboard-raised dark:text-dashboard-text'
                  : 'text-slate-600 hover:text-slate-900 dark:text-dashboard-muted dark:hover:text-dashboard-text'
              }`}
            >
              Needs Changes (No)
            </button>
          </div>
        </div>

        {/* Interactive Swimlane Canvas */}
        <div className="relative h-[296px] w-full overflow-x-auto bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px] sm:h-[314px] dark:bg-[radial-gradient(#2c303a_1px,transparent_1px)]">
          <div className="relative h-full min-w-[540px] w-full p-3.5">
            {/* Swimlane 1: Sales */}
            <div className="relative h-[47%] rounded-xl border border-indigo-200/80 bg-indigo-50/35 dark:border-indigo-500/25 dark:bg-indigo-950/15">
              <div className="absolute inset-y-0 left-0 flex w-8 items-center justify-center rounded-l-[11px] border-r border-indigo-200/80 bg-indigo-100/70 dark:border-indigo-500/25 dark:bg-indigo-950/45">
                <span className="-rotate-90 whitespace-nowrap font-display text-[10px] font-bold tracking-wide text-indigo-700 dark:text-indigo-300">
                  Sales
                </span>
              </div>
            </div>

            {/* Swimlane 2: Operations */}
            <div className="relative mt-2.5 h-[47%] rounded-xl border border-amber-200/90 bg-amber-50/35 dark:border-amber-500/25 dark:bg-amber-950/15">
              <div className="absolute inset-y-0 left-0 flex w-8 items-center justify-center rounded-l-[11px] border-r border-amber-200/90 bg-amber-100/70 dark:border-amber-500/25 dark:bg-amber-950/45">
                <span className="-rotate-90 whitespace-nowrap font-display text-[10px] font-bold tracking-wide text-amber-800 dark:text-amber-300">
                  Operations
                </span>
              </div>
            </div>

            {/* Orthogonal Connectors Layer */}
            <svg
              viewBox="0 0 600 280"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="lp-pf-arrow-active"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0.5 1.2 L 9 5 L 0.5 8.8 z" fill="#4f46e5" />
                </marker>
                <marker
                  id="lp-pf-arrow-amber"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0.5 1.2 L 9 5 L 0.5 8.8 z" fill="#d97706" />
                </marker>
                <marker
                  id="lp-pf-arrow-muted"
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto"
                >
                  <path d="M 0.5 1.2 L 9 5 L 0.5 8.8 z" fill="#94a3b8" />
                </marker>
              </defs>

              {/* Start -> Review Scope */}
              <path
                d="M 114 78 L 156 78"
                fill="none"
                stroke="#4f46e5"
                strokeWidth="2.2"
                strokeLinecap="round"
                markerEnd="url(#lp-pf-arrow-active)"
              />

              {/* Review Scope -> Decision */}
              <path
                d="M 274 78 L 321 78"
                fill="none"
                stroke="#4f46e5"
                strokeWidth="2.2"
                strokeLinecap="round"
                markerEnd="url(#lp-pf-arrow-active)"
              />

              {/* Decision -> Update Proposal (No / Rework path) */}
              <motion.path
                d="M 386 78 L 440 78"
                fill="none"
                animate={{
                  stroke: !isApproved ? '#d97706' : '#94a3b8',
                  strokeWidth: !isApproved ? 2.5 : 1.7,
                  opacity: !isApproved ? 1 : 0.45,
                }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
                strokeLinecap="round"
                markerEnd={!isApproved ? 'url(#lp-pf-arrow-amber)' : 'url(#lp-pf-arrow-muted)'}
              />

              {/* Decision -> Provision Workspace (Yes / Approved cross-lane path) */}
              <motion.path
                d="M 354 110 L 354 206 L 380 206"
                fill="none"
                animate={{
                  stroke: isApproved ? '#4f46e5' : '#94a3b8',
                  strokeWidth: isApproved ? 2.5 : 1.7,
                  opacity: isApproved ? 1 : 0.45,
                }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
                strokeLinecap="round"
                strokeLinejoin="round"
                markerEnd={isApproved ? 'url(#lp-pf-arrow-active)' : 'url(#lp-pf-arrow-muted)'}
              />

              {/* Provision Workspace -> Customer Live */}
              <motion.path
                d="M 507 206 L 534 206"
                fill="none"
                animate={{
                  stroke: isApproved ? '#4f46e5' : '#94a3b8',
                  strokeWidth: isApproved ? 2.5 : 1.7,
                  opacity: isApproved ? 1 : 0.45,
                }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2 }}
                strokeLinecap="round"
                markerEnd={isApproved ? 'url(#lp-pf-arrow-active)' : 'url(#lp-pf-arrow-muted)'}
              />
            </svg>

            {/* Connector Labels */}
            <span
              className={`pointer-events-none absolute left-[69%] top-[19%] -translate-x-1/2 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                !isApproved
                  ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-400/60 dark:bg-amber-950 dark:text-amber-200'
                  : 'border-slate-200 bg-white/90 text-slate-500 dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-muted'
              }`}
            >
              No
            </span>
            <span
              className={`pointer-events-none absolute left-[59%] top-[55%] -translate-x-1/2 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                isApproved
                  ? 'border-indigo-400 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-950 dark:text-indigo-200'
                  : 'border-slate-200 bg-white/90 text-slate-500 dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-muted'
              }`}
            >
              Yes
            </span>

            {/* Start Event */}
            <button
              type="button"
              onClick={() => setActiveStepId('start')}
              className={`absolute left-[15.5%] top-[28%] flex size-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-emerald-500 bg-white text-[10px] font-bold text-emerald-700 shadow-xs transition-transform hover:scale-105 dark:bg-dashboard-surface dark:text-emerald-300 ${
                activeStepId === 'start' ? 'ring-3 ring-emerald-500/30' : ''
              }`}
              aria-label="Start Event: Request Received"
            >
              Start
            </button>

            {/* User Task: Review Scope */}
            <button
              type="button"
              onClick={() => setActiveStepId('review')}
              className={`absolute left-[36%] top-[28%] w-[114px] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-xl border bg-white px-2.5 py-2 text-left shadow-xs transition-all hover:-translate-y-[53%] dark:bg-dashboard-surface ${
                activeStepId === 'review'
                  ? 'border-indigo-500 ring-3 ring-indigo-500/20'
                  : 'border-slate-200 dark:border-dashboard-border'
              }`}
            >
              <span className="block text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                User Task
              </span>
              <span className="mt-0.5 block truncate text-xs font-bold text-slate-900 dark:text-dashboard-text">
                Review Scope
              </span>
            </button>

            {/* Exclusive Gateway (XOR) */}
            <button
              type="button"
              onClick={() => setActiveStepId('decision')}
              className={`absolute left-[59%] top-[28%] grid size-11 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-pointer place-items-center rounded-md border-2 border-amber-500 bg-white shadow-xs transition-transform hover:scale-105 dark:bg-dashboard-surface ${
                activeStepId === 'decision' ? 'ring-3 ring-amber-500/30' : ''
              }`}
              aria-label="Decision Gateway: Approved?"
            >
              <span className="-rotate-45 text-sm font-bold text-amber-600 dark:text-amber-400">
                ×
              </span>
            </button>

            {/* Sales Rework Task */}
            <button
              type="button"
              onClick={() => setActiveStepId('revise')}
              className={`absolute left-[83.5%] top-[28%] w-[116px] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-xl border bg-white px-2.5 py-2 text-left shadow-xs transition-all dark:bg-dashboard-surface ${
                !isApproved ? 'opacity-100' : 'opacity-55 hover:opacity-90'
              } ${
                activeStepId === 'revise'
                  ? 'border-amber-500 ring-3 ring-amber-500/25'
                  : 'border-slate-200 dark:border-dashboard-border'
              }`}
            >
              <span className="block text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                Rework
              </span>
              <span className="mt-0.5 block truncate text-xs font-bold text-slate-900 dark:text-dashboard-text">
                Update Proposal
              </span>
            </button>

            {/* Operations Provision Task */}
            <button
              type="button"
              onClick={() => setActiveStepId('provision')}
              className={`absolute left-[74%] top-[73.5%] w-[124px] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-xl border bg-white px-2.5 py-2 text-left shadow-xs transition-all dark:bg-dashboard-surface ${
                isApproved ? 'opacity-100' : 'opacity-55 hover:opacity-90'
              } ${
                activeStepId === 'provision'
                  ? 'border-indigo-500 ring-3 ring-indigo-500/20'
                  : 'border-slate-200 dark:border-dashboard-border'
              }`}
            >
              <span className="block text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                Service Task
              </span>
              <span className="mt-0.5 block truncate text-xs font-bold text-slate-900 dark:text-dashboard-text">
                Provision Space
              </span>
            </button>

            {/* End Event */}
            <button
              type="button"
              onClick={() => setActiveStepId('end')}
              className={`absolute left-[92.5%] top-[73.5%] flex size-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-[3.5px] border-rose-500 bg-white text-[10px] font-bold text-rose-600 shadow-xs transition-transform hover:scale-105 dark:bg-dashboard-surface dark:text-rose-300 ${
                isApproved ? 'opacity-100' : 'opacity-55 hover:opacity-90'
              } ${activeStepId === 'end' ? 'ring-3 ring-rose-500/30' : ''}`}
              aria-label="End Event: Customer Live"
            >
              End
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Step Inspector */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 p-5 dark:border-dashboard-border dark:bg-dashboard-bg/70">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-dashboard-muted">
            Selected flow element
          </p>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeStep.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mt-3 space-y-3"
            >
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-dashboard-text">
                {activeStep.label}
              </h3>
              <p className="text-xs font-medium text-slate-500 dark:text-dashboard-muted">
                {activeStep.elementType} · {activeStep.lane} lane · {activeStep.sla}
              </p>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-dashboard-muted">
                {activeStep.detail}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-6 border-t border-slate-200/80 pt-3.5 text-xs text-slate-500 dark:border-dashboard-border dark:text-dashboard-muted">
          Click any step or toggle the decision branch above to see how swimlanes and orthogonal
          connectors keep handoffs crystal clear.
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 3: Whiteboards Interactive Demo (Sticky Notes + Live Poll + Timer)     */
/* -------------------------------------------------------------------------- */
const INITIAL_POLL = [
  { id: 'mobile', label: 'Faster board search', votes: 6 },
  { id: 'templates', label: 'Workshop templates', votes: 9 },
  { id: 'export', label: 'One-click PDF export', votes: 4 },
];

const STICKIES = [
  {
    id: 's1',
    title: 'Kickoff prompt',
    body: 'What slowed down our last planning call?',
    bg: 'bg-amber-100/90 border-amber-300/80 text-amber-950 dark:bg-amber-500/20 dark:border-amber-400/40 dark:text-amber-100',
    rotate: -2,
  },
  {
    id: 's2',
    title: 'Quick win',
    body: 'Group feedback directly beside the live timer.',
    bg: 'bg-emerald-100/90 border-emerald-300/80 text-emerald-950 dark:bg-emerald-500/20 dark:border-emerald-400/40 dark:text-emerald-100',
    rotate: 1.5,
  },
  {
    id: 's3',
    title: 'Next action',
    body: 'Turn top voted sticky into a shared roadmap.',
    bg: 'bg-sky-100/90 border-sky-300/80 text-sky-950 dark:bg-sky-500/20 dark:border-sky-400/40 dark:text-sky-100',
    rotate: -1,
  },
];

function WhiteboardShowcaseDemo() {
  const prefersReducedMotion = useReducedMotion();
  const [pollOptions, setPollOptions] = useState(INITIAL_POLL);
  const [votedId, setVotedId] = useState<string | null>(null);
  const [focusedSticky, setFocusedSticky] = useState<string>('s2');
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const totalVotes = pollOptions.reduce((sum, opt) => sum + opt.votes, 0);

  const handleVote = (optionId: string) => {
    setPollOptions((prev) =>
      prev.map((opt) => {
        if (opt.id === optionId && votedId !== optionId) {
          return { ...opt, votes: opt.votes + 1 };
        }
        if (opt.id === votedId && votedId !== optionId) {
          return { ...opt, votes: Math.max(0, opt.votes - 1) };
        }
        return opt;
      })
    );
    setVotedId(optionId);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="grid gap-5 rounded-xl border border-slate-200/90 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:20px_20px] bg-white p-5 sm:p-6 lg:grid-cols-[1.1fr_0.9fr] dark:border-dashboard-border dark:bg-[radial-gradient(#2c303a_1px,transparent_1px)] dark:bg-dashboard-bg">
      {/* Sticky Notes Cluster */}
      <div className="flex flex-col justify-between gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-dashboard-muted">
          <StickyNote className="size-4 text-dashboard-accent" aria-hidden="true" />
          <span>Interactive sticky notes · Click a note to bring it forward</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {STICKIES.map((note) => {
            const isFocused = focusedSticky === note.id;
            return (
              <motion.button
                key={note.id}
                type="button"
                onClick={() => setFocusedSticky(note.id)}
                animate={
                  prefersReducedMotion
                    ? undefined
                    : {
                        rotate: isFocused ? 0 : note.rotate,
                        y: isFocused ? -4 : 0,
                        scale: isFocused ? 1.03 : 1,
                      }
                }
                whileHover={prefersReducedMotion ? undefined : { y: -4 }}
                transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                className={`flex min-h-[132px] cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left shadow-sm ${note.bg} ${
                  isFocused ? 'ring-2 ring-dashboard-primary/40' : ''
                }`}
              >
                <span className="text-[11px] font-bold opacity-75">{note.title}</span>
                <p className="mt-2 text-xs font-medium leading-relaxed">{note.body}</p>
              </motion.button>
            );
          })}
        </div>

        {/* Interactive Session Timer Widget */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs dark:border-dashboard-border dark:bg-dashboard-surface">
          <div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-dashboard-muted">
              Workshop timer widget
            </p>
            <p className="font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-dashboard-text">
              {mins}:{secs}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-dashboard-primary px-3.5 text-xs font-semibold text-white transition-colors hover:bg-dashboard-primary-hover"
            >
              {timerRunning ? (
                <>
                  <Pause className="size-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="size-3.5" aria-hidden="true" />
                  <span>Start timer</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setSecondsLeft(300);
              }}
              aria-label="Reset timer"
              className="grid size-9 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-dashboard-border dark:bg-dashboard-raised dark:text-dashboard-muted dark:hover:text-dashboard-text"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Live Interactive Poll Widget */}
      <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-dashboard-border dark:bg-dashboard-surface">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-500 dark:text-dashboard-muted">
              Live poll widget
            </p>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-dashboard-muted">
              {totalVotes} votes
            </span>
          </div>
          <h3 className="mt-1 font-display text-base font-bold text-slate-900 dark:text-dashboard-text">
            What should we ship first?
          </h3>

          <div className="mt-4 space-y-2.5">
            {pollOptions.map((option) => {
              const pct = totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0;
              const isSelected = votedId === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleVote(option.id)}
                  className={`relative w-full cursor-pointer overflow-hidden rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'border-dashboard-primary bg-indigo-50/50 dark:bg-dashboard-active/60'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300 dark:border-dashboard-border dark:bg-dashboard-bg/60'
                  }`}
                >
                  <motion.div
                    aria-hidden="true"
                    initial={false}
                    animate={{ scaleX: pct / 100 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.35, ease: [0.16, 1, 0.3, 1] }
                    }
                    style={{ originX: 0 }}
                    className="pointer-events-none absolute inset-0 bg-indigo-500/12 dark:bg-indigo-400/20"
                  />
                  <div className="relative flex items-center justify-between gap-3 text-xs">
                    <span className="flex items-center gap-2 font-semibold text-slate-800 dark:text-dashboard-text">
                      {isSelected && (
                        <Check className="size-3.5 shrink-0 text-dashboard-primary dark:text-dashboard-accent" />
                      )}
                      <span>{option.label}</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-600 tabular-nums dark:text-dashboard-muted">
                      {pct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-500 dark:text-dashboard-muted">
          Click any option above to cast a live vote — teammates see poll updates instantly.
        </p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Tab 3: Import PDF & Link Animated Transformation Demo                      */
/* -------------------------------------------------------------------------- */
const IMPORT_SOURCES = {
  pdf: {
    label: 'Product Spec PDF',
    filename: 'Q4-Mobile-Spec.pdf',
    meta: '12 pages · 4 sections detected',
    root: 'Q4 Mobile Launch',
    branches: [
      { title: 'User Goals', detail: 'Offline sync & faster onboarding', color: '#4f46e5' },
      { title: 'Technical Scope', detail: 'Local cache + WebSocket room state', color: '#0284c7' },
      { title: 'QA Checklist', detail: 'Latency, accessibility & dark mode', color: '#059669' },
      { title: 'Rollout Dates', detail: 'Beta Oct 14 · General Oct 28', color: '#d97706' },
    ],
  },
  link: {
    label: 'Public Article URL',
    filename: 'https://docs.example.com/design-systems',
    meta: 'Public webpage · Structured headings',
    root: 'Design System Guide',
    branches: [
      { title: 'Color Tokens', detail: 'Semantic light & dark pairs', color: '#4f46e5' },
      { title: 'Typography Scale', detail: 'Display, body & tabular mono', color: '#0284c7' },
      { title: 'Motion Rules', detail: 'Sub-200ms feedback & reduced motion', color: '#059669' },
      { title: 'Accessibility', detail: 'WCAG AA contrast & keyboard focus', color: '#d97706' },
    ],
  },
} as const;

function ImportShowcaseDemo() {
  const prefersReducedMotion = useReducedMotion();
  const [sourceType, setSourceType] = useState<'pdf' | 'link'>('pdf');
  const [runKey, setRunKey] = useState(0);

  const source = IMPORT_SOURCES[sourceType];

  const handleSelectSource = (next: 'pdf' | 'link') => {
    setSourceType(next);
    setRunKey((k) => k + 1);
  };

  return (
    <div className="grid items-center gap-6 rounded-xl border border-slate-200/90 bg-white p-5 sm:p-6 lg:grid-cols-[0.88fr_auto_1.12fr] dark:border-dashboard-border dark:bg-dashboard-bg">
      {/* Source Picker Card */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/75 p-4 dark:border-dashboard-border dark:bg-dashboard-surface">
        <div className="inline-flex w-full rounded-lg bg-slate-200/70 p-0.5 dark:bg-dashboard-bg">
          <button
            type="button"
            onClick={() => handleSelectSource('pdf')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              sourceType === 'pdf'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-dashboard-raised dark:text-dashboard-text'
                : 'text-slate-600 hover:text-slate-900 dark:text-dashboard-muted'
            }`}
          >
            <FileText className="size-3.5" aria-hidden="true" />
            <span>PDF Document</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectSource('link')}
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              sourceType === 'link'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-dashboard-raised dark:text-dashboard-text'
                : 'text-slate-600 hover:text-slate-900 dark:text-dashboard-muted'
            }`}
          >
            <Globe className="size-3.5" aria-hidden="true" />
            <span>Web Link</span>
          </button>
        </div>

        <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white p-4 dark:border-dashboard-border dark:bg-dashboard-bg">
          {/* Animated scan sweep */}
          {!prefersReducedMotion && (
            <motion.div
              key={`scan-${sourceType}-${runKey}`}
              aria-hidden="true"
              initial={{ y: -24, opacity: 0.7 }}
              animate={{ y: 120, opacity: 0 }}
              transition={{ duration: 0.85, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-indigo-500/20 to-transparent"
            />
          )}

          <p className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-dashboard-text">
            {source.filename}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-dashboard-muted">{source.meta}</p>

          <div className="mt-3.5 space-y-2" aria-hidden="true">
            <div className="h-2 w-4/5 rounded-full bg-slate-200/90 dark:bg-dashboard-border" />
            <div className="h-2 w-full rounded-full bg-slate-200/70 dark:bg-dashboard-border/70" />
            <div className="h-2 w-3/5 rounded-full bg-slate-200/70 dark:bg-dashboard-border/70" />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setRunKey((k) => k + 1)}
          className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-dashboard-border dark:bg-dashboard-raised dark:text-dashboard-text"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          <span>Replay structure preview</span>
        </button>
      </div>

      {/* Directional Transition Indicator */}
      <div className="hidden justify-center lg:flex" aria-hidden="true">
        <motion.div
          key={`arrow-${sourceType}-${runKey}`}
          initial={prefersReducedMotion ? false : { x: -6, opacity: 0.4 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.35 }}
          className="grid size-10 place-items-center rounded-full border border-slate-200 bg-slate-50 text-dashboard-primary dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-accent"
        >
          <ArrowRight className="size-4" />
        </motion.div>
      </div>

      {/* Generated Structured Mind Map Output */}
      <div
        key={`output-${sourceType}-${runKey}`}
        className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-dashboard-border dark:bg-dashboard-surface/70"
      >
        <div className="flex items-center justify-between gap-2 pb-3 text-xs text-slate-500 dark:text-dashboard-muted">
          <span className="font-semibold text-slate-900 dark:text-dashboard-text">
            {source.root}
          </span>
          <span>Ready to edit</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {source.branches.map((branch, idx) => (
            <motion.div
              key={branch.title}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{
                duration: 0.28,
                delay: prefersReducedMotion ? 0 : 0.12 + idx * 0.09,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="rounded-lg border border-slate-200/90 bg-white p-3 shadow-xs dark:border-dashboard-border dark:bg-dashboard-bg"
            >
              <div className="flex items-center gap-2">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: branch.color }}
                  aria-hidden="true"
                />
                <h4 className="text-xs font-bold text-slate-900 dark:text-dashboard-text">
                  {branch.title}
                </h4>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-dashboard-muted">
                {branch.detail}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Tabbed Showcase Wrapper                                               */
/* -------------------------------------------------------------------------- */
export function LandingFeatureShowcase() {
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('mindmap');

  return (
    <section id="showcase" aria-labelledby="showcase-title" className="py-16 sm:py-22">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-xl">
          <h2
            id="showcase-title"
            className="font-display text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance] sm:text-4xl dark:text-dashboard-text"
          >
            One fast workspace for maps, flows, whiteboards, and docs
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-dashboard-muted">
            Switch tabs below to try how MindWeave takes you from rough brainstorming to clear
            process flows, interactive workshops, and imported PDFs without switching apps.
          </p>
        </div>

        {/* Interactive Segmented Tab Control */}
        <div
          role="tablist"
          aria-label="MindWeave interactive product demos"
          className="inline-flex max-w-full flex-wrap self-start rounded-xl border border-slate-200/90 bg-slate-100/80 p-1 dark:border-dashboard-border dark:bg-dashboard-surface"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveTab(id)}
                className={`relative inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                  isActive
                    ? 'text-slate-950 dark:text-dashboard-text'
                    : 'text-slate-600 hover:text-slate-900 dark:text-dashboard-muted dark:hover:text-dashboard-text'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="landing-showcase-tab"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 32 }
                    }
                    className="absolute inset-0 rounded-lg bg-white shadow-xs dark:bg-dashboard-raised"
                  />
                )}
                <Icon className="relative z-10 size-4 shrink-0 text-dashboard-accent" aria-hidden="true" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-7">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            role="tabpanel"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'mindmap' && <MindMapShowcaseDemo />}
            {activeTab === 'processflow' && <ProcessFlowShowcaseDemo />}
            {activeTab === 'whiteboard' && <WhiteboardShowcaseDemo />}
            {activeTab === 'import' && <ImportShowcaseDemo />}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
