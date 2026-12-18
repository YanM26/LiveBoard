import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Pencil,
  Radio,
  Sparkles,
  Star,
  Unlock,
  X,
} from 'lucide-react';
import type { CanvasThemePreset } from '../lib/canvasThemes';
import type { SlideDescriptor } from '../lib/lessonSlides';

interface LessonPresentBarProps {
  slides: SlideDescriptor[];
  activeSlide: SlideDescriptor;
  activeIndex: number;
  paceLocked: boolean;
  laserActive: boolean;
  curtainActive: boolean;
  drawActive: boolean;
  notesOpen: boolean;
  classStars: number;
  canEdit: boolean;
  themePreset: CanvasThemePreset;
  onPrevSlide: () => void;
  onNextSlide: () => void;
  onTogglePaceLock: () => void;
  onToggleLaser: () => void;
  onToggleCurtain: () => void;
  onToggleDraw: () => void;
  onToggleNotes: () => void;
  onAwardStar: () => void;
  onExitPresent: () => void;
}

export function LessonPresentBar({
  slides,
  activeSlide,
  activeIndex,
  paceLocked,
  laserActive,
  curtainActive,
  drawActive,
  notesOpen,
  classStars,
  canEdit,
  themePreset,
  onPrevSlide,
  onNextSlide,
  onTogglePaceLock,
  onToggleLaser,
  onToggleCurtain,
  onToggleDraw,
  onToggleNotes,
  onAwardStar,
  onExitPresent,
}: LessonPresentBarProps) {
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-2xl border px-2.5 py-2 shadow-2xl backdrop-blur-xl"
      style={{
        backgroundColor: themePreset.mode === 'dark' ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)',
        borderColor: themePreset.mode === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)',
      }}
    >
      {/* Slide Prev / Counter / Next */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={activeIndex <= 0}
          onClick={onPrevSlide}
          aria-label="Previous slide"
          className={`grid size-8 cursor-pointer place-items-center rounded-xl transition-colors disabled:opacity-30 ${themePreset.hoverClass}`}
        >
          <ChevronLeft className="size-4" />
        </button>
        <div className="min-w-[110px] px-1.5 text-center">
          <p className="truncate font-display text-xs font-bold">{activeSlide.title}</p>
          <p className={`text-[10px] font-medium tabular-nums ${themePreset.mutedTextClass}`}>
            Slide {activeIndex + 1} / {slides.length}
          </p>
        </div>
        <button
          type="button"
          disabled={activeIndex >= slides.length - 1}
          onClick={onNextSlide}
          aria-label="Next slide"
          className={`grid size-8 cursor-pointer place-items-center rounded-xl transition-colors disabled:opacity-30 ${themePreset.hoverClass}`}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <span className="h-6 w-px bg-current opacity-15" aria-hidden="true" />

      {/* Live Teaching Tools */}
      <button
        type="button"
        onClick={onToggleLaser}
        title="Laser pointer (point without leaving marks)"
        className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          laserActive ? 'bg-rose-500 text-white' : themePreset.hoverClass
        }`}
      >
        <Radio className="size-3.5 shrink-0" />
        <span className="hidden sm:inline">Laser</span>
      </button>

      {canEdit && (
        <button
          type="button"
          onClick={onToggleDraw}
          title="Quick pen annotation"
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            drawActive ? 'bg-indigo-600 text-white' : themePreset.hoverClass
          }`}
        >
          <Pencil className="size-3.5 shrink-0" />
          <span className="hidden sm:inline">Annotate</span>
        </button>
      )}

      <button
        type="button"
        onClick={onToggleCurtain}
        title="Hide or reveal lower half of slide (answer reveal curtain)"
        className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          curtainActive ? 'bg-amber-500 text-white' : themePreset.hoverClass
        }`}
      >
        {curtainActive ? <EyeOff className="size-3.5 shrink-0" /> : <Eye className="size-3.5 shrink-0" />}
        <span className="hidden sm:inline">{curtainActive ? 'Reveal' : 'Curtain'}</span>
      </button>

      <button
        type="button"
        onClick={onTogglePaceLock}
        title="Sync connected students to your current slide"
        className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          paceLocked ? 'bg-emerald-600 text-white' : themePreset.hoverClass
        }`}
      >
        {paceLocked ? <Lock className="size-3.5 shrink-0" /> : <Unlock className="size-3.5 shrink-0" />}
        <span className="hidden md:inline">{paceLocked ? 'Sync On' : 'Sync Class'}</span>
      </button>

      <button
        type="button"
        onClick={onToggleNotes}
        title="Toggle private teacher notes"
        className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          notesOpen ? 'bg-indigo-600 text-white' : themePreset.hoverClass
        }`}
      >
        <FileText className="size-3.5 shrink-0" />
        <span className="hidden md:inline">Notes</span>
      </button>

      <button
        type="button"
        onClick={onAwardStar}
        title="Award class participation star"
        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold text-amber-500 transition-colors ${themePreset.hoverClass}`}
      >
        <Star className="size-3.5 shrink-0 fill-amber-400" />
        <span className="tabular-nums">{classStars}</span>
      </button>

      <span className="h-6 w-px shrink-0 bg-current opacity-15" aria-hidden="true" />

      <button
        type="button"
        onClick={onExitPresent}
        className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
      >
        <X className="size-3.5 shrink-0" />
        <span>Exit</span>
      </button>
    </div>
  );
}

interface TeacherNotesDrawerProps {
  open: boolean;
  slideTitle: string;
  slideNumber: number;
  notes: string;
  canEdit: boolean;
  themePreset: CanvasThemePreset;
  onChangeNotes: (nextNotes: string) => void;
  onClose: () => void;
}

export function TeacherNotesDrawer({
  open,
  slideTitle,
  slideNumber,
  notes,
  canEdit,
  themePreset,
  onChangeNotes,
  onClose,
}: TeacherNotesDrawerProps) {
  if (!open) return null;

  return (
    <aside
      aria-label="Teacher speaker notes"
      onPointerDown={(e) => e.stopPropagation()}
      className={`pointer-events-auto fixed bottom-20 right-4 z-40 flex w-[320px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${themePreset.popoverClass}`}
    >
      <div className={`flex items-center justify-between border-b px-3.5 py-2.5 ${themePreset.borderClass}`}>
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 font-display text-xs font-bold">
            <Sparkles className="size-3.5 text-indigo-500" />
            <span>Teacher Notes · Slide {slideNumber}</span>
          </p>
          <p className={`truncate text-[11px] ${themePreset.mutedTextClass}`}>{slideTitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close teacher notes"
          className={`grid size-6 cursor-pointer place-items-center rounded-lg ${themePreset.hoverClass}`}
        >
          <X className="size-3.5" />
        </button>
      </div>
      <div className="p-3">
        <textarea
          value={notes}
          readOnly={!canEdit}
          onChange={(e) => onChangeNotes(e.target.value)}
          rows={6}
          placeholder="Add pacing tips, CEFR objectives, answer keys, or follow-up speaking prompts for this slide…"
          className={`w-full resize-none rounded-xl border p-2.5 text-xs leading-relaxed focus:outline-none select-text ${themePreset.inputClass}`}
        />
        <p className={`mt-1.5 text-[10px] ${themePreset.mutedTextClass}`}>
          Saved per slide · Visible only when Notes drawer is open
        </p>
      </div>
    </aside>
  );
}
