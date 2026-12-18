import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { CanvasThemePreset } from '../lib/canvasThemes';
import { SLIDE_HEIGHT, SLIDE_WIDTH, type SlideDescriptor } from '../lib/lessonSlides';
import {
  SLIDE_LAYOUT_PRESETS,
  type SlideLayoutPresetId,
  type SlidePresetCategory,
} from '../lib/lessonTemplates';
import type { WhiteboardItemRecord } from '../types/mindmap';

interface SlideFilmstripRailProps {
  slides: SlideDescriptor[];
  activeSlideId: string;
  allItems: WhiteboardItemRecord[];
  collapsed: boolean;
  canEdit: boolean;
  themePreset: CanvasThemePreset;
  onToggleCollapse: () => void;
  onSelectSlide: (slideId: string) => void;
  onCreateSlide: (presetId: SlideLayoutPresetId) => void;
  onRenameSlide: (slideId: string, nextTitle: string) => void;
  onDuplicateSlide: (slideId: string) => void;
  onDeleteSlide: (slideId: string) => void;
  onReorderSlide: (fromIndex: number, toIndex: number) => void;
  onOpenNotes: () => void;
}

function SlideMiniPreview({
  items,
  isDark,
}: {
  items: WhiteboardItemRecord[];
  isDark: boolean;
}) {
  return (
    <svg
      viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`}
      className={`h-full w-full rounded-md ${isDark ? 'bg-slate-900' : 'bg-white'}`}
      aria-hidden="true"
    >
      {items.slice(0, 24).map((item) => {
        const x = Math.max(0, Math.min(SLIDE_WIDTH - 40, item.x));
        const y = Math.max(0, Math.min(SLIDE_HEIGHT - 24, item.y));
        const w = Math.max(40, Math.min(SLIDE_WIDTH - x, item.width));
        const h = Math.max(24, Math.min(SLIDE_HEIGHT - y, item.height));
        let fill = isDark ? '#334155' : '#e2e8f0';
        if (item.kind === 'sticky') fill = item.color || '#FEF3C7';
        else if (item.kind === 'text') fill = isDark ? '#94a3b8' : '#334155';
        else if (item.kind === 'widget') {
          if (item.widgetType === 'flashcards') fill = '#6366f1';
          else if (item.widgetType === 'quiz') fill = '#4f46e5';
          else if (item.widgetType === 'listening') fill = '#0284c7';
          else if (item.widgetType === 'grammar') fill = '#d97706';
          else if (item.widgetType === 'reading') fill = '#7c3aed';
          else if (item.widgetType === 'cloze') fill = '#10b981';
          else if (item.widgetType === 'matching') fill = '#8b5cf6';
          else if (item.widgetType === 'roleplay') fill = '#14b8a6';
          else if (item.widgetType === 'poll') fill = '#059669';
          else if (item.widgetType === 'timer') fill = '#4f46e5';
          else fill = '#0284c7';
        } else if (item.kind === 'shape') {
          fill = item.fillColor && item.fillColor !== 'transparent' ? item.fillColor : '#c7d2fe';
        }
        return (
          <rect
            key={item.id}
            x={x}
            y={y}
            width={w}
            height={item.kind === 'text' ? Math.min(h, 44) : h}
            rx={item.kind === 'text' ? 12 : 24}
            fill={fill}
            opacity={item.kind === 'widget' ? 0.85 : 0.9}
          />
        );
      })}
    </svg>
  );
}

export function SlideFilmstripRail({
  slides,
  activeSlideId,
  allItems,
  collapsed,
  canEdit,
  themePreset,
  onToggleCollapse,
  onSelectSlide,
  onCreateSlide,
  onRenameSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onReorderSlide,
  onOpenNotes,
}: SlideFilmstripRailProps) {
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [presetCategory, setPresetCategory] = useState<SlidePresetCategory>('cultural');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const isDark = themePreset.mode === 'dark';

  const itemsBySlide = useMemo(() => {
    const map = new Map<string, WhiteboardItemRecord[]>();
    for (const item of allItems) {
      if (item.kind === 'page' || item.hidden) continue;
      const pid = item.pageId || 'page_main';
      const arr = map.get(pid);
      if (arr) arr.push(item);
      else map.set(pid, [item]);
    }
    return map;
  }, [allItems]);

  const filteredPresets = useMemo(
    () => SLIDE_LAYOUT_PRESETS.filter((p) => p.category === presetCategory),
    [presetCategory]
  );

  const activeIdx = Math.max(
    0,
    slides.findIndex((s) => s.id === activeSlideId)
  );

  if (collapsed) {
    return (
      <aside
        aria-label="Lesson slides collapsed"
        className={`flex h-full w-12 shrink-0 flex-col items-center gap-2 border-r py-3 ${
          isDark ? 'border-[#164B7B]/60 bg-[#001D37]' : 'border-[#E2E8F0] bg-[#FEFEFE]'
        }`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand lesson slides"
          aria-label="Expand lesson slides"
          className={`grid size-8 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
        >
          <ChevronRight className="size-4" />
        </button>
        <div className="flex flex-1 flex-col items-center gap-1.5 overflow-y-auto py-1">
          {slides.map((slide, idx) => {
            const isActive = slide.id === activeSlideId;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => onSelectSlide(slide.id)}
                title={`${idx + 1}. ${slide.title}`}
                className={`grid size-8 cursor-pointer place-items-center rounded-lg font-mono text-[11px] font-bold tabular-nums transition-colors ${
                  isActive
                    ? 'bg-[#14B8A6] text-[#001D37]'
                    : `${themePreset.mutedTextClass} ${themePreset.hoverClass}`
                }`}
              >
                {String(idx + 1).padStart(2, '0')}
              </button>
            );
          })}
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => onCreateSlide('blank')}
            title="Add blank slide"
            aria-label="Add blank slide"
            className={`grid size-8 cursor-pointer place-items-center rounded-lg border transition-colors ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
          >
            <Plus className="size-4" />
          </button>
        )}
      </aside>
    );
  }

  return (
    <aside
      aria-label="Lesson slides"
      className={`relative z-20 flex h-full w-[224px] shrink-0 flex-col border-r transition-colors ${
        isDark
          ? 'border-[#164B7B]/60 bg-[#001D37] text-[#FEFEFE]'
          : 'border-[#E2E8F0] bg-[#FEFEFE] text-[#00305B]'
      }`}
    >
      {/* Header */}
      <div className={`flex shrink-0 items-center justify-between border-b px-3 py-2.5 ${themePreset.borderClass}`}>
        <div className="min-w-0">
          <p className="font-display text-xs font-bold tracking-tight">Slides</p>
          <p className={`text-[11px] tabular-nums ${themePreset.mutedTextClass}`}>
            {activeIdx + 1} of {slides.length}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenNotes}
            title="Teacher speaker notes"
            aria-label="Teacher speaker notes"
            className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
          >
            <FileText className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse slides rail"
            aria-label="Collapse slides rail"
            className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
          >
            <ChevronLeft className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Filmstrip Scroll List */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5">
        {slides.map((slide, index) => {
          const isActive = slide.id === activeSlideId;
          const isEditing = editingId === slide.id;
          const slideItems = itemsBySlide.get(slide.id) || [];

          return (
            <div
              key={slide.id}
              className={`group relative rounded-xl border p-2 transition-all ${
                isActive
                  ? isDark
                    ? 'border-[#14B8A6] bg-[#14B8A6]/15 ring-1 ring-[#14B8A6]/35'
                    : 'border-[#14B8A6] bg-[#14B8A6]/10 ring-1 ring-[#14B8A6]/25'
                  : `${themePreset.subSurfaceClass} hover:border-[#753FE5]/45`
              }`}
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => onSelectSlide(slide.id)}
                  className="block w-full cursor-pointer text-left"
                >
                  {/* 16:9 Thumbnail */}
                  <div
                    className={`relative aspect-video w-full overflow-hidden rounded-lg border ${
                      isDark ? 'border-white/10' : 'border-slate-200/90'
                    }`}
                  >
                    <SlideMiniPreview items={slideItems} isDark={isDark} />
                    <span className="absolute left-1.5 top-1 rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                </button>

                {canEdit && !isEditing && (
                  <div
                    className={`absolute right-1 top-1 flex items-center gap-0.5 rounded-lg border p-0.5 opacity-0 shadow-sm backdrop-blur-md transition-opacity group-hover:opacity-100 focus-within:opacity-100 ${
                      isDark
                        ? 'border-white/15 bg-slate-900/90 text-slate-100'
                        : 'border-slate-200/90 bg-white/95 text-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onReorderSlide(index, index - 1)}
                      title="Move slide up"
                      aria-label="Move slide up"
                      className={`grid size-5 cursor-pointer place-items-center rounded disabled:opacity-25 ${themePreset.hoverClass}`}
                    >
                      <ArrowUp className="size-2.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === slides.length - 1}
                      onClick={() => onReorderSlide(index, index + 1)}
                      title="Move slide down"
                      aria-label="Move slide down"
                      className={`grid size-5 cursor-pointer place-items-center rounded disabled:opacity-25 ${themePreset.hoverClass}`}
                    >
                      <ArrowDown className="size-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(slide.id);
                        setDraftTitle(slide.title);
                      }}
                      title="Rename slide"
                      aria-label="Rename slide"
                      className={`grid size-5 cursor-pointer place-items-center rounded ${themePreset.hoverClass}`}
                    >
                      <Pencil className="size-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateSlide(slide.id)}
                      title="Duplicate slide"
                      aria-label="Duplicate slide"
                      className={`grid size-5 cursor-pointer place-items-center rounded ${themePreset.hoverClass}`}
                    >
                      <Copy className="size-2.5" />
                    </button>
                    {slides.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteSlide(slide.id)}
                        title="Delete slide"
                        aria-label="Delete slide"
                        className="grid size-5 cursor-pointer place-items-center rounded text-rose-500 hover:bg-rose-500/15"
                      >
                        <Trash2 className="size-2.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Full-Width Slide Title (double-click or click pencil to edit) */}
              <div className="mt-1.5 flex items-center gap-1">
                {isEditing ? (
                  <div className="flex min-w-0 flex-1 items-center gap-1">
                    <input
                      type="text"
                      autoFocus
                      value={draftTitle}
                      maxLength={80}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onBlur={() => {
                        onRenameSlide(slide.id, draftTitle.trim() || slide.title);
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          onRenameSlide(slide.id, draftTitle.trim() || slide.title);
                          setEditingId(null);
                        } else if (e.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                      className={`min-w-0 flex-1 rounded border px-1.5 py-0.5 text-[11px] focus:outline-none select-text ${themePreset.inputClass}`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onRenameSlide(slide.id, draftTitle.trim() || slide.title);
                        setEditingId(null);
                      }}
                      aria-label="Save slide title"
                      className="grid size-5 cursor-pointer place-items-center rounded text-emerald-500 hover:bg-emerald-500/15"
                    >
                      <Check className="size-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectSlide(slide.id)}
                    onDoubleClick={() => {
                      if (!canEdit) return;
                      setEditingId(slide.id);
                      setDraftTitle(slide.title);
                    }}
                    title={`${slide.title} (double-click to rename)`}
                    className="min-w-0 flex-1 cursor-pointer truncate text-left text-[11px] font-semibold"
                  >
                    {slide.title}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Action: Categorized Add Slide Template Picker */}
      {canEdit && (
        <div className={`relative shrink-0 border-t p-2.5 ${themePreset.borderClass}`}>
          {presetMenuOpen && (
            <div
              className={`absolute bottom-full left-2 z-40 mb-2 w-[264px] overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${themePreset.popoverClass}`}
            >
              <div className={`flex items-center justify-between border-b px-3 py-2 ${themePreset.borderClass}`}>
                <span className="font-display text-xs font-bold">Add Slide Template</span>
                <button
                  type="button"
                  onClick={() => setPresetMenuOpen(false)}
                  aria-label="Close slide template menu"
                  className={`grid size-5 cursor-pointer place-items-center rounded ${themePreset.hoverClass}`}
                >
                  <X className="size-3" />
                </button>
              </div>

              {/* Category Tabs: Cultural / General / Blank */}
              <div className="p-2 pb-1">
                <div
                  className={`grid grid-cols-3 gap-1 rounded-xl p-1 ${
                    isDark ? 'bg-[#00305B]/75' : 'bg-[#F1F5F9]'
                  }`}
                >
                  {(
                    [
                      { id: 'cultural', label: 'Cultural' },
                      { id: 'general', label: 'General' },
                      { id: 'blank', label: 'Blank' },
                    ] as const
                  ).map((tab) => {
                    const active = presetCategory === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPresetCategory(tab.id)}
                        className={`cursor-pointer whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? isDark
                              ? 'bg-[#14B8A6] text-[#001D37]'
                              : 'bg-[#FEFEFE] text-[#00305B] shadow-2xs'
                            : themePreset.mutedTextClass
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="max-h-[300px] space-y-1 overflow-y-auto p-2 pt-1">
                {filteredPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onCreateSlide(preset.id);
                      setPresetMenuOpen(false);
                    }}
                    className={`flex w-full cursor-pointer flex-col rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors hover:border-[#14B8A6]/45 ${themePreset.hoverClass}`}
                  >
                    <span className="text-xs font-semibold">{preset.label}</span>
                    <span className={`text-[10px] leading-snug ${themePreset.mutedTextClass}`}>
                      {preset.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setPresetMenuOpen((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#00305B] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#164B7B] dark:bg-[#14B8A6] dark:text-[#001D37] dark:hover:bg-[#2DD4BF]"
          >
            <Plus className="size-3.5" />
            <span>Add Slide</span>
          </button>
        </div>
      )}
    </aside>
  );
}
