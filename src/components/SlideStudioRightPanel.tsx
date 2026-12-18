import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bold,
  BookOpen,
  BookOpenText,
  Brain,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Dices,
  Eye,
  EyeOff,
  FileText,
  Grid2x2,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LayoutPanelLeft,
  Link2,
  Maximize2,
  MessageSquareQuote,
  PanelLeft,
  PanelRight,
  PenLine,
  Play,
  Plus,
  Search,
  Shapes,
  Sparkles,
  Square,
  StickyNote,
  Table2,
  Timer,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { CANVAS_THEME_PRESETS, type CanvasThemePreset } from '../lib/canvasThemes';
import {
  SLIDE_HEIGHT,
  SLIDE_MARGIN,
  SLIDE_WIDTH,
  type SlideArrangePreset,
  type SlideDescriptor,
  type SlideRect,
} from '../lib/lessonSlides';
import { createId } from '../lib/mindmapLayout';
import { STICKY_NOTE_COLORS } from '../lib/whiteboardStickers';
import type {
  ChecklistWidgetData,
  ClozeWidgetData,
  DiceWidgetData,
  FlashcardsWidgetData,
  GrammarWidgetData,
  ListeningWidgetData,
  MatchingWidgetData,
  MemoryGameThemeMode,
  MemoryGameWidgetData,
  MindMapTheme,
  PollWidgetData,
  QuizWidgetData,
  ReadingWidgetData,
  RoleplayWidgetData,
  SpinnerWidgetData,
  TimerWidgetData,
  WhiteboardFontSize,
  WhiteboardItemRecord,
  WhiteboardTextAlign,
  WhiteboardWidgetData,
  WhiteboardWidgetType,
} from '../types/mindmap';
import { WIDGET_CATALOG } from './WhiteboardWidgetCard';

export type RightPanelTab = 'widgets' | 'layout' | 'layers';

const TEXT_COLOR_SWATCHES = [
  '#00305B',
  '#334155',
  '#14B8A6',
  '#753FE5',
  '#F59E0B',
  '#E11D48',
  '#164B7B',
  '#FEFEFE',
] as const;

interface SlideStudioRightPanelProps {
  activeTab: RightPanelTab;
  collapsed: boolean;
  canEdit: boolean;
  themePreset: CanvasThemePreset;
  currentTheme: MindMapTheme;
  activeSlide: SlideDescriptor | null;
  slideItems: WhiteboardItemRecord[];
  selectedItem: WhiteboardItemRecord | null;
  onTabChange: (tab: RightPanelTab) => void;
  onToggleCollapse: () => void;
  onSelectItem: (itemId: string) => void;
  onReorderLayer: (itemId: string, direction: 'up' | 'down') => void;
  onToggleLayerVisibility: (itemId: string) => void;
  onAddWidget: (type: WhiteboardWidgetType) => void;
  onAddHeading: () => void;
  onAddText: () => void;
  onAddSticky: () => void;
  onAddImageFile: (e: ChangeEvent<HTMLInputElement>) => void;
  onAddImageUrl: (url: string) => void;
  onAddYouTubeUrl: (url: string) => void;
  onAddLinkUrl: (url: string) => void;
  onApplyArrangePreset: (preset: SlideArrangePreset) => void;
  onSelectTheme: (theme: MindMapTheme) => void;
  onUpdateSlideTitle: (title: string) => void;
  onUpdateSlideNotes: (notes: string) => void;
  onUpdateItem: (itemId: string, patch: Partial<WhiteboardItemRecord>) => void;
  onUpdateWidgetData: (itemId: string, nextData: WhiteboardWidgetData) => void;
  onApplyQuickFrame: (itemId: string, rect: SlideRect) => void;
  onDuplicateItem: (itemId: string) => void;
  onDeleteItem: (itemId: string) => void;
}

function getWidgetIcon(type: WhiteboardWidgetType) {
  switch (type) {
    case 'flashcards':
      return <BookOpen className="size-4 text-indigo-500" />;
    case 'quiz':
      return <HelpCircle className="size-4 text-indigo-500" />;
    case 'listening':
      return <Headphones className="size-4 text-sky-500" />;
    case 'cloze':
      return <PenLine className="size-4 text-emerald-500" />;
    case 'matching':
      return <Link2 className="size-4 text-violet-500" />;
    case 'roleplay':
      return <MessageSquareQuote className="size-4 text-teal-500" />;
    case 'grammar':
      return <Table2 className="size-4 text-amber-500" />;
    case 'reading':
      return <BookOpenText className="size-4 text-indigo-500" />;
    case 'timer':
      return <Timer className="size-4 text-indigo-500" />;
    case 'poll':
      return <BarChart3 className="size-4 text-emerald-500" />;
    case 'spinner':
      return <Dices className="size-4 text-amber-500" />;
    case 'dice':
      return <Dices className="size-4 text-violet-500" />;
    case 'memory':
      return <Brain className="size-4 text-violet-500" />;
    case 'checklist':
      return <CheckSquare className="size-4 text-sky-500" />;
  }
}

function summarizeItemTitle(item: WhiteboardItemRecord): string {
  if (item.kind === 'text') return item.text?.trim().split('\n')[0]?.slice(0, 36) || 'Text block';
  if (item.kind === 'sticky') return item.text?.trim().split('\n')[0]?.slice(0, 36) || 'Callout note';
  if (item.kind === 'image') return item.title || 'Image';
  if (item.kind === 'youtube') return item.title || 'YouTube Video';
  if (item.kind === 'browser') return item.title || 'Web Link';
  if (item.kind === 'widget') {
    const d = item.widgetData as { title?: string; question?: string } | undefined;
    if (d?.title) return d.title.slice(0, 36);
    if (d?.question) return d.question.slice(0, 36);
    return WIDGET_CATALOG.find((w) => w.type === item.widgetType)?.label || 'Widget';
  }
  return 'Slide element';
}

function getLayerTypeLabel(item: WhiteboardItemRecord): string {
  if (item.kind === 'widget') {
    const widgetLabel = WIDGET_CATALOG.find((w) => w.type === item.widgetType)?.label;
    return widgetLabel ? `Widget · ${widgetLabel}` : 'Widget';
  }
  if (item.kind === 'text') return item.fontSize === 'xl' ? 'Heading' : 'Text';
  if (item.kind === 'sticky') return 'Callout';
  if (item.kind === 'image') return 'Image';
  if (item.kind === 'youtube') return 'YouTube';
  if (item.kind === 'browser') return 'Link';
  if (item.kind === 'shape') return 'Shape';
  if (item.kind === 'drawing') return 'Drawing';
  return 'Element';
}

function getLayerIcon(item: WhiteboardItemRecord) {
  if (item.kind === 'widget' && item.widgetType) {
    return getWidgetIcon(item.widgetType);
  }
  if (item.kind === 'text') return <Type className="size-3.5 text-[#753FE5]" />;
  if (item.kind === 'sticky') return <StickyNote className="size-3.5 text-[#F59E0B]" />;
  if (item.kind === 'image') return <ImageIcon className="size-3.5 text-[#14B8A6]" />;
  if (item.kind === 'youtube') return <Play className="size-3.5 text-rose-500" />;
  if (item.kind === 'browser') return <Link2 className="size-3.5 text-[#14B8A6]" />;
  if (item.kind === 'shape') return <Shapes className="size-3.5 text-[#753FE5]" />;
  return <Layers className="size-3.5 text-[#14B8A6]" />;
}

export function SlideStudioRightPanel({
  activeTab,
  collapsed,
  canEdit,
  themePreset,
  currentTheme,
  activeSlide,
  slideItems,
  selectedItem,
  onTabChange,
  onToggleCollapse,
  onSelectItem,
  onReorderLayer,
  onToggleLayerVisibility,
  onAddWidget,
  onAddHeading,
  onAddText,
  onAddSticky,
  onAddImageFile,
  onAddImageUrl,
  onAddYouTubeUrl,
  onAddLinkUrl,
  onApplyArrangePreset,
  onSelectTheme,
  onUpdateSlideTitle,
  onUpdateSlideNotes,
  onUpdateItem,
  onUpdateWidgetData,
  onApplyQuickFrame,
  onDuplicateItem,
  onDeleteItem,
}: SlideStudioRightPanelProps) {
  const [widgetSearch, setWidgetSearch] = useState('');
  const [mediaDrawer, setMediaDrawer] = useState<'image' | 'youtube' | 'link' | null>(null);
  const [mediaInput, setMediaInput] = useState('');
  const [quickEditExpanded, setQuickEditExpanded] = useState(true);

  const isDark = themePreset.mode === 'dark';
  const inputClass = `w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#753FE5]/35 select-text ${themePreset.inputClass}`;
  const subtleBtn = `cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`;

  const orderedLayers = useMemo(
    () =>
      [...slideItems].sort(
        (a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0) || b.updatedAtMs - a.updatedAtMs
      ),
    [slideItems]
  );

  const filteredWidgets = useMemo(() => {
    const q = widgetSearch.trim().toLowerCase();
    if (!q) return WIDGET_CATALOG;
    return WIDGET_CATALOG.filter(
      (w) => w.label.toLowerCase().includes(q) || w.description.toLowerCase().includes(q)
    );
  }, [widgetSearch]);

  const handleSubmitMedia = (e: FormEvent) => {
    e.preventDefault();
    const clean = mediaInput.trim();
    if (!clean) return;
    if (mediaDrawer === 'image') onAddImageUrl(clean);
    else if (mediaDrawer === 'youtube') onAddYouTubeUrl(clean);
    else if (mediaDrawer === 'link') onAddLinkUrl(clean);
    setMediaInput('');
    setMediaDrawer(null);
  };

  if (collapsed) {
    return (
      <aside
        aria-label="Slide studio tools collapsed"
        className={`flex h-full w-12 shrink-0 flex-col items-center gap-2 border-l py-3 ${
          isDark ? 'border-[#164B7B]/60 bg-[#001D37]' : 'border-[#E2E8F0] bg-[#FEFEFE]'
        }`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand studio panel"
          aria-label="Expand studio panel"
          className={`grid size-8 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            onTabChange('widgets');
            onToggleCollapse();
          }}
          title="Widgets library"
          aria-label="Open widgets library"
          className={`grid size-8 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
        >
          <Sparkles className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            onTabChange('layout');
            onToggleCollapse();
          }}
          title="Slide layout & notes"
          aria-label="Open slide layout"
          className={`grid size-8 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
        >
          <LayoutGrid className="size-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            onTabChange('layers');
            onToggleCollapse();
          }}
          title="Slide layers"
          aria-label="Open slide layers"
          className={`grid size-8 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
        >
          <Layers className="size-4" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Slide widgets, layout, and layers"
      className={`relative z-20 flex h-full w-[320px] shrink-0 flex-col border-l transition-colors ${
        isDark
          ? 'border-[#164B7B]/60 bg-[#001D37] text-[#FEFEFE]'
          : 'border-[#E2E8F0] bg-[#FEFEFE] text-[#00305B]'
      }`}
    >
      {/* Top Tab Bar */}
      <div className={`flex shrink-0 items-center justify-between gap-2 border-b px-2.5 py-2 ${themePreset.borderClass}`}>
        <div
          className={`grid flex-1 grid-cols-3 gap-1 rounded-xl p-1 ${
            isDark ? 'bg-[#00305B]/70' : 'bg-[#F1F5F9]'
          }`}
        >
          {(
            [
              { id: 'widgets', label: 'Widgets' },
              { id: 'layout', label: 'Layout' },
              { id: 'layers', label: 'Layers' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? isDark
                      ? 'bg-[#14B8A6] text-[#001D37] shadow-xs'
                      : 'bg-[#FEFEFE] text-[#00305B] shadow-xs'
                    : themePreset.mutedTextClass
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Collapse panel"
          aria-label="Collapse right panel"
          className={`grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      {/* PANEL BODY */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {/* ======================== TAB 1: WIDGETS ======================== */}
        {activeTab === 'widgets' && (
          <div className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className={`pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 ${themePreset.mutedTextClass}`} />
              <input
                type="text"
                value={widgetSearch}
                onChange={(e) => setWidgetSearch(e.target.value)}
                placeholder="Search English widgets…"
                className={`${inputClass} pl-8`}
              />
            </div>

            {!canEdit ? (
              <p className={`text-xs ${themePreset.mutedTextClass}`}>
                View-only mode. Sign in or ask the teacher for editor access to add widgets.
              </p>
            ) : (
              <>
                {/* Quick Text & Media Blocks */}
                <section className="space-y-2">
                  <p className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                    Slide Text & Media
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={onAddHeading}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-semibold transition-colors hover:border-indigo-500/50 ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                    >
                      <Type className="size-4 text-indigo-500" />
                      <span>Heading</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAddText}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-semibold transition-colors hover:border-indigo-500/50 ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                    >
                      <FileText className="size-4 text-slate-500" />
                      <span>Text</span>
                    </button>
                    <button
                      type="button"
                      onClick={onAddSticky}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-semibold transition-colors hover:border-indigo-500/50 ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                    >
                      <StickyNote className="size-4 text-amber-500" />
                      <span>Callout</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaDrawer(mediaDrawer === 'image' ? null : 'image');
                        setMediaInput('');
                      }}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-semibold transition-colors hover:border-indigo-500/50 ${
                        mediaDrawer === 'image'
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                          : `${themePreset.subSurfaceClass} ${themePreset.hoverClass}`
                      }`}
                    >
                      <ImageIcon className="size-4 text-sky-500" />
                      <span>Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaDrawer(mediaDrawer === 'youtube' ? null : 'youtube');
                        setMediaInput('');
                      }}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-semibold transition-colors hover:border-indigo-500/50 ${
                        mediaDrawer === 'youtube'
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                          : `${themePreset.subSurfaceClass} ${themePreset.hoverClass}`
                      }`}
                    >
                      <Play className="size-4 text-rose-500" />
                      <span>YouTube</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaDrawer(mediaDrawer === 'link' ? null : 'link');
                        setMediaInput('');
                      }}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-semibold transition-colors hover:border-indigo-500/50 ${
                        mediaDrawer === 'link'
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                          : `${themePreset.subSurfaceClass} ${themePreset.hoverClass}`
                      }`}
                    >
                      <Link2 className="size-4 text-emerald-500" />
                      <span>Link</span>
                    </button>
                  </div>

                  {/* Inline Media Insert Form */}
                  {mediaDrawer && (
                    <form
                      onSubmit={handleSubmitMedia}
                      className={`space-y-2 rounded-xl border p-2.5 ${themePreset.subSurfaceClass}`}
                    >
                      {mediaDrawer === 'image' && (
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-indigo-400/50 py-2 text-xs font-semibold text-indigo-500 hover:bg-indigo-500/10">
                          <Upload className="size-3.5" />
                          <span>Upload image file</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              onAddImageFile(e);
                              setMediaDrawer(null);
                            }}
                            className="hidden"
                          />
                        </label>
                      )}
                      <div className="flex gap-1.5">
                        <input
                          type="url"
                          value={mediaInput}
                          onChange={(e) => setMediaInput(e.target.value)}
                          placeholder={
                            mediaDrawer === 'youtube'
                              ? 'Paste YouTube URL…'
                              : mediaDrawer === 'image'
                              ? 'Or paste image URL…'
                              : 'Paste web resource URL…'
                          }
                          className={inputClass}
                        />
                        <button
                          type="submit"
                          disabled={!mediaInput.trim()}
                          className="shrink-0 cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
                        >
                          Add
                        </button>
                      </div>
                    </form>
                  )}
                </section>

                {/* Categorized ESL Widgets */}
                {(
                  [
                    { key: 'practice', label: 'Language Practice' },
                    { key: 'speaking', label: 'Speaking, Reading & Grammar' },
                    { key: 'classroom', label: 'Classroom Tools' },
                  ] as const
                ).map((group) => {
                  const items = filteredWidgets.filter((w) => w.category === group.key);
                  if (items.length === 0) return null;
                  return (
                    <section key={group.key} className="space-y-2">
                      <p className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                        {group.label}
                      </p>
                      <div className="space-y-1.5">
                        {items.map((w) => (
                          <button
                            key={w.type}
                            type="button"
                            onClick={() => onAddWidget(w.type)}
                            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors hover:border-indigo-500/60 ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                          >
                            <span
                              className={`grid size-8 shrink-0 place-items-center rounded-lg ${
                                isDark ? 'bg-white/6' : 'bg-slate-100'
                              }`}
                            >
                              {getWidgetIcon(w.type)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-display text-xs font-semibold">
                                {w.label}
                              </p>
                              <p className={`truncate text-[10px] ${themePreset.mutedTextClass}`}>
                                {w.description}
                              </p>
                            </div>
                            <Plus className="size-3.5 shrink-0 opacity-50" />
                          </button>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </>
            )}
          </div>
        )}

        {/* ======================== TAB 2: LAYOUT & NOTES ======================== */}
        {activeTab === 'layout' && (
          <div className="space-y-5">
            {activeSlide && (
              <section className="space-y-1.5">
                <label className={`block text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                  Slide Title
                </label>
                <input
                  type="text"
                  value={activeSlide.title}
                  readOnly={!canEdit}
                  maxLength={80}
                  onChange={(e) => onUpdateSlideTitle(e.target.value)}
                  className={inputClass}
                />
              </section>
            )}

            {canEdit && (
              <section className="space-y-2">
                <p className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                  Arrange Slide Widgets
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'auto', label: 'Auto-Tidy', icon: <Sparkles className="size-3.5" /> },
                      { id: 'focus', label: 'Single Focus', icon: <Square className="size-3.5" /> },
                      { id: 'two-col', label: '2 Columns', icon: <Columns2 className="size-3.5" /> },
                      { id: 'main-side', label: 'Main + Side', icon: <LayoutPanelLeft className="size-3.5" /> },
                      { id: 'grid-2x2', label: '2×2 Grid', icon: <Grid2x2 className="size-3.5" /> },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onApplyArrangePreset(p.id)}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-colors hover:border-indigo-500/60 ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                    >
                      <span className="text-indigo-500">{p.icon}</span>
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
                <p className={`text-[10px] leading-relaxed ${themePreset.mutedTextClass}`}>
                  Snaps all widgets on this slide into clean non-overlapping zones while keeping your slide heading at the top.
                </p>
              </section>
            )}

            {/* Slide Theme */}
            <section className="space-y-2">
              <p className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                Slide Theme
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {CANVAS_THEME_PRESETS.map((preset) => {
                  const active = currentTheme === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => onSelectTheme(preset.id)}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-1.5 transition-all disabled:opacity-50 ${
                        active
                          ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                          : `${themePreset.subSurfaceClass} hover:border-indigo-400/50`
                      }`}
                    >
                      <div
                        className="h-7 w-full rounded-md border"
                        style={{
                          backgroundColor: preset.bgColor,
                          borderColor: preset.previewBorder,
                        }}
                      />
                      <span className="text-[10px] font-medium">{preset.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Teacher Speaker Notes */}
            {activeSlide && (
              <section className="space-y-1.5">
                <label className={`block text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                  Teacher Speaker Notes
                </label>
                <textarea
                  value={activeSlide.notes}
                  readOnly={!canEdit}
                  rows={5}
                  onChange={(e) => onUpdateSlideNotes(e.target.value)}
                  placeholder="Add CEFR goals, answer keys, pacing tips, or follow-up questions for this slide…"
                  className={`${inputClass} resize-none leading-relaxed`}
                />
                <p className={`text-[10px] ${themePreset.mutedTextClass}`}>
                  Private notes saved per slide · Also accessible during Teach Live.
                </p>
              </section>
            )}
          </div>
        )}

        {/* ======================== TAB 3: LAYERS & QUICK EDIT ======================== */}
        {activeTab === 'layers' && (
          <div className="space-y-4">
            {/* Layer Stack (Top = Front-most, Bottom = Back-most) */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <p className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                  Slide Layers ({orderedLayers.length})
                </p>
                <span className={`text-[10px] ${themePreset.mutedTextClass}`}>
                  Front to back
                </span>
              </div>

              {orderedLayers.length === 0 ? (
                <div className={`rounded-xl border border-dashed p-4 text-center ${themePreset.subSurfaceClass}`}>
                  <Layers className={`mx-auto mb-1.5 size-5 opacity-60 ${themePreset.mutedTextClass}`} />
                  <p className="text-xs font-semibold">This slide is blank</p>
                  <p className={`mt-0.5 text-[11px] ${themePreset.mutedTextClass}`}>
                    Switch to Widgets to add flashcards, quizzes, headings, or media.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {orderedLayers.map((it, idx) => {
                    const isSelected = selectedItem?.id === it.id;
                    const isHidden = Boolean(it.hidden);
                    return (
                      <div
                        key={it.id}
                        className={`group flex items-center gap-1.5 rounded-xl border px-2 py-1.5 transition-colors ${
                          isSelected
                            ? isDark
                              ? 'border-[#753FE5] bg-[#753FE5]/20'
                              : 'border-[#753FE5] bg-[#DAD7FE]/35'
                            : `${themePreset.subSurfaceClass} hover:border-[#753FE5]/45`
                        } ${isHidden ? 'opacity-60' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectItem(it.id)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                        >
                          <span
                            className={`grid size-7 shrink-0 place-items-center rounded-lg ${
                              isDark ? 'bg-white/6' : 'bg-[#F1F5F9]'
                            }`}
                          >
                            {getLayerIcon(it)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className={`truncate text-xs font-semibold ${isHidden ? 'line-through' : ''}`}>
                              {summarizeItemTitle(it)}
                            </p>
                            <p className={`truncate text-[10px] ${themePreset.mutedTextClass}`}>
                              {getLayerTypeLabel(it)}
                              {isHidden ? ' · Hidden' : ''}
                            </p>
                          </div>
                        </button>

                        {canEdit && (
                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => onReorderLayer(it.id, 'up')}
                              title="Bring forward"
                              aria-label="Bring layer forward"
                              className={`grid size-6 cursor-pointer place-items-center rounded-md disabled:cursor-not-allowed disabled:opacity-25 ${themePreset.hoverClass}`}
                            >
                              <ArrowUp className="size-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === orderedLayers.length - 1}
                              onClick={() => onReorderLayer(it.id, 'down')}
                              title="Send backward"
                              aria-label="Send layer backward"
                              className={`grid size-6 cursor-pointer place-items-center rounded-md disabled:cursor-not-allowed disabled:opacity-25 ${themePreset.hoverClass}`}
                            >
                              <ArrowDown className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleLayerVisibility(it.id)}
                              title={isHidden ? 'Show layer on slide' : 'Hide layer on slide'}
                              aria-label={isHidden ? 'Show layer' : 'Hide layer'}
                              aria-pressed={isHidden}
                              className={`grid size-6 cursor-pointer place-items-center rounded-md transition-colors ${
                                isHidden
                                  ? 'bg-[#F59E0B]/15 text-[#D97706] dark:text-[#FBBF24]'
                                  : themePreset.hoverClass
                              }`}
                            >
                              {isHidden ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateItem(it.id)}
                              title="Duplicate layer"
                              aria-label="Duplicate layer"
                              className={`grid size-6 cursor-pointer place-items-center rounded-md ${themePreset.hoverClass}`}
                            >
                              <Copy className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteItem(it.id)}
                              title="Delete layer"
                              aria-label="Delete layer"
                              className="grid size-6 cursor-pointer place-items-center rounded-md text-rose-500 hover:bg-rose-500/15"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Quick Edit Section for Selected Layer */}
            {selectedItem && (
              <section className={`space-y-3 border-t pt-3.5 ${themePreset.borderClass}`}>
                <button
                  type="button"
                  onClick={() => setQuickEditExpanded((v) => !v)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <p className="truncate font-display text-xs font-bold">
                      Quick Edit · {summarizeItemTitle(selectedItem)}
                    </p>
                    <p className={`text-[10px] tabular-nums ${themePreset.mutedTextClass}`}>
                      {Math.round(selectedItem.width)} × {Math.round(selectedItem.height)} px
                      {selectedItem.hidden ? ' · Hidden on slide' : ''}
                    </p>
                  </div>
                  <ChevronDown
                    className={`size-4 shrink-0 transition-transform ${
                      quickEditExpanded ? 'rotate-180' : ''
                    } ${themePreset.mutedTextClass}`}
                  />
                </button>

                {quickEditExpanded && (
                  <div className="space-y-3.5">

                {/* Quick Frame Placement inside 16:9 Slide */}
                {canEdit && (
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onApplyQuickFrame(selectedItem.id, {
                          x: SLIDE_MARGIN + 16,
                          y: 124,
                          width: Math.round((SLIDE_WIDTH - (SLIDE_MARGIN + 16) * 2 - 20) / 2),
                          height: SLIDE_HEIGHT - 124 - (SLIDE_MARGIN + 12),
                        })
                      }
                      className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                    >
                      <PanelLeft className="size-3" />
                      <span>Left</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const halfW = Math.round((SLIDE_WIDTH - (SLIDE_MARGIN + 16) * 2 - 20) / 2);
                        onApplyQuickFrame(selectedItem.id, {
                          x: SLIDE_MARGIN + 16 + halfW + 20,
                          y: 124,
                          width: halfW,
                          height: SLIDE_HEIGHT - 124 - (SLIDE_MARGIN + 12),
                        });
                      }}
                      className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                    >
                      <PanelRight className="size-3" />
                      <span>Right</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onApplyQuickFrame(selectedItem.id, {
                          x: SLIDE_MARGIN + 16,
                          y: 124,
                          width: SLIDE_WIDTH - (SLIDE_MARGIN + 16) * 2,
                          height: SLIDE_HEIGHT - 124 - (SLIDE_MARGIN + 12),
                        })
                      }
                      className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-semibold ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                    >
                      <Maximize2 className="size-3" />
                      <span>Full</span>
                    </button>
                  </div>
                )}

                {/* TEXT / STICKY INSPECTOR */}
                {(selectedItem.kind === 'text' || selectedItem.kind === 'sticky') && (
                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <span className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                        Text Content
                      </span>
                      <textarea
                        value={selectedItem.text || ''}
                        readOnly={!canEdit}
                        rows={5}
                        onChange={(e) => onUpdateItem(selectedItem.id, { text: e.target.value })}
                        className={`${inputClass} resize-y leading-relaxed`}
                      />
                    </label>

                    {selectedItem.kind === 'text' && canEdit && (
                      <>
                        <div className="space-y-1.5">
                          <span className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                            Size & Alignment
                          </span>
                          <div className="flex items-center gap-1">
                            {(['sm', 'md', 'lg', 'xl'] as WhiteboardFontSize[]).map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => onUpdateItem(selectedItem.id, { fontSize: sz })}
                                className={`flex-1 cursor-pointer rounded-lg border py-1 text-xs font-semibold uppercase ${
                                  (selectedItem.fontSize || 'md') === sz
                                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-500'
                                    : `${themePreset.subSurfaceClass} ${themePreset.hoverClass}`
                                }`}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateItem(selectedItem.id, {
                                  fontWeight: selectedItem.fontWeight === 'bold' ? 'normal' : 'bold',
                                })
                              }
                              className={`grid h-8 flex-1 cursor-pointer place-items-center rounded-lg border ${
                                selectedItem.fontWeight === 'bold'
                                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-500'
                                  : `${themePreset.subSurfaceClass} ${themePreset.hoverClass}`
                              }`}
                            >
                              <Bold className="size-3.5" />
                            </button>
                            {(
                              [
                                { v: 'left', icon: <AlignLeft className="size-3.5" /> },
                                { v: 'center', icon: <AlignCenter className="size-3.5" /> },
                                { v: 'right', icon: <AlignRight className="size-3.5" /> },
                              ] as Array<{ v: WhiteboardTextAlign; icon: React.ReactNode }>
                            ).map((al) => (
                              <button
                                key={al.v}
                                type="button"
                                onClick={() => onUpdateItem(selectedItem.id, { textAlign: al.v })}
                                className={`grid h-8 flex-1 cursor-pointer place-items-center rounded-lg border ${
                                  (selectedItem.textAlign || 'left') === al.v
                                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-500'
                                    : `${themePreset.subSurfaceClass} ${themePreset.hoverClass}`
                                }`}
                              >
                                {al.icon}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <span className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                            Text Color
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {TEXT_COLOR_SWATCHES.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => onUpdateItem(selectedItem.id, { color: c })}
                                aria-label={`Text color ${c}`}
                                className={`size-6 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                                  selectedItem.color === c ? 'ring-2 ring-indigo-500 ring-offset-1' : 'border-slate-300'
                                }`}
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    {selectedItem.kind === 'sticky' && canEdit && (
                      <div className="space-y-1.5">
                        <span className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                          Callout Background
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {STICKY_NOTE_COLORS.map((c) => (
                            <button
                              key={c.bg}
                              type="button"
                              onClick={() => onUpdateItem(selectedItem.id, { color: c.bg })}
                              aria-label={c.label}
                              className={`size-6 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                                selectedItem.color === c.bg ? 'ring-2 ring-indigo-500 ring-offset-1' : 'border-slate-300'
                              }`}
                              style={{ backgroundColor: c.bg }}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* IMAGE / YOUTUBE / LINK TITLE INSPECTOR */}
                {(selectedItem.kind === 'image' ||
                  selectedItem.kind === 'youtube' ||
                  selectedItem.kind === 'browser') && (
                  <div className="space-y-2.5">
                    <label className="block space-y-1">
                      <span className={`text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                        Caption / Title
                      </span>
                      <input
                        type="text"
                        value={selectedItem.title || ''}
                        readOnly={!canEdit}
                        onChange={(e) => onUpdateItem(selectedItem.id, { title: e.target.value })}
                        placeholder="Add slide label…"
                        className={inputClass}
                      />
                    </label>
                    {selectedItem.url && (
                      <p className={`break-all text-[11px] ${themePreset.mutedTextClass}`}>
                        {selectedItem.url}
                      </p>
                    )}
                  </div>
                )}

                {/* ALL 12 INTERACTIVE WIDGET TEXT EDITORS */}
                {selectedItem.kind === 'widget' && selectedItem.widgetType && (
                  <WidgetContentInspector
                    item={selectedItem}
                    canEdit={canEdit}
                    inputClass={inputClass}
                    subtleBtn={subtleBtn}
                    mutedTextClass={themePreset.mutedTextClass}
                    subSurfaceClass={themePreset.subSurfaceClass}
                    onUpdateWidgetData={(next) => onUpdateWidgetData(selectedItem.id, next)}
                  />
                )}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

/* ============================================================================
 * COMPLETE ALL-TEXT INSPECTOR FOR EVERY SINGLE WIDGET TYPE (12 WIDGETS)
 * ========================================================================== */
function WidgetContentInspector({
  item,
  canEdit,
  inputClass,
  subtleBtn,
  mutedTextClass,
  subSurfaceClass,
  onUpdateWidgetData,
}: {
  item: WhiteboardItemRecord;
  canEdit: boolean;
  inputClass: string;
  subtleBtn: string;
  mutedTextClass: string;
  subSurfaceClass: string;
  onUpdateWidgetData: (next: WhiteboardWidgetData) => void;
}) {
  const type = item.widgetType;

  if (type === 'flashcards') {
    const data = item.widgetData as FlashcardsWidgetData;
    const cards = data.cards || [];
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Deck Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
              Cards ({cards.length})
            </span>
            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  onUpdateWidgetData({
                    ...data,
                    cards: [
                      ...cards,
                      {
                        id: createId('card'),
                        term: 'new phrase',
                        phonetic: '',
                        partOfSpeech: 'expression',
                        definition: 'Add clear meaning here.',
                        example: 'Write a natural English example.',
                      },
                    ],
                  })
                }
                className={subtleBtn}
              >
                + Card
              </button>
            )}
          </div>
          {cards.map((card, idx) => (
            <div key={card.id} className={`space-y-1.5 rounded-xl border p-2.5 ${subSurfaceClass}`}>
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[10px] font-bold ${mutedTextClass}`}>Card {idx + 1}</span>
                {canEdit && cards.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWidgetData({
                        ...data,
                        cards: cards.filter((c) => c.id !== card.id),
                      })
                    }
                    className="cursor-pointer text-rose-500 hover:opacity-80"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
              <input
                type="text"
                value={card.term}
                readOnly={!canEdit}
                placeholder="Term"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    cards: cards.map((c) => (c.id === card.id ? { ...c, term: e.target.value } : c)),
                  })
                }
                className={inputClass}
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={card.phonetic || ''}
                  readOnly={!canEdit}
                  placeholder="IPA"
                  onChange={(e) =>
                    onUpdateWidgetData({
                      ...data,
                      cards: cards.map((c) => (c.id === card.id ? { ...c, phonetic: e.target.value } : c)),
                    })
                  }
                  className={inputClass}
                />
                <input
                  type="text"
                  value={card.partOfSpeech || ''}
                  readOnly={!canEdit}
                  placeholder="Part of speech"
                  onChange={(e) =>
                    onUpdateWidgetData({
                      ...data,
                      cards: cards.map((c) => (c.id === card.id ? { ...c, partOfSpeech: e.target.value } : c)),
                    })
                  }
                  className={inputClass}
                />
              </div>
              <textarea
                value={card.definition}
                readOnly={!canEdit}
                rows={2}
                placeholder="Definition"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    cards: cards.map((c) => (c.id === card.id ? { ...c, definition: e.target.value } : c)),
                  })
                }
                className={inputClass}
              />
              <input
                type="text"
                value={card.example}
                readOnly={!canEdit}
                placeholder="Example sentence"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    cards: cards.map((c) => (c.id === card.id ? { ...c, example: e.target.value } : c)),
                  })
                }
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'quiz') {
    const data = item.widgetData as QuizWidgetData;
    const questions = data.questions || [];
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Quiz Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
            Questions ({questions.length})
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                onUpdateWidgetData({
                  ...data,
                  questions: [
                    ...questions,
                    {
                      id: createId('q'),
                      prompt: 'Write your English question here…',
                      options: ['Option A', 'Option B', 'Option C'],
                      correctIndex: 0,
                      explanation: 'Explain why this answer is correct.',
                    },
                  ],
                })
              }
              className={subtleBtn}
            >
              + Question
            </button>
          )}
        </div>
        {questions.map((q, qIdx) => (
          <div key={q.id} className={`space-y-2 rounded-xl border p-2.5 ${subSurfaceClass}`}>
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-bold ${mutedTextClass}`}>Question {qIdx + 1}</span>
              {canEdit && questions.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWidgetData({
                      ...data,
                      questions: questions.filter((x) => x.id !== q.id),
                    })
                  }
                  className="cursor-pointer text-rose-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
            <textarea
              value={q.prompt}
              readOnly={!canEdit}
              rows={2}
              onChange={(e) =>
                onUpdateWidgetData({
                  ...data,
                  questions: questions.map((x) => (x.id === q.id ? { ...x, prompt: e.target.value } : x)),
                })
              }
              className={inputClass}
            />
            <div className="space-y-1">
              {q.options.map((opt, oIdx) => (
                <div key={`${q.id}-opt-${oIdx}`} className="flex items-center gap-1.5">
                  <input
                    type="radio"
                    name={`correct-${q.id}`}
                    checked={q.correctIndex === oIdx}
                    disabled={!canEdit}
                    title="Mark as correct answer"
                    onChange={() =>
                      onUpdateWidgetData({
                        ...data,
                        questions: questions.map((x) =>
                          x.id === q.id ? { ...x, correctIndex: oIdx } : x
                        ),
                      })
                    }
                  />
                  <input
                    type="text"
                    value={opt}
                    readOnly={!canEdit}
                    onChange={(e) =>
                      onUpdateWidgetData({
                        ...data,
                        questions: questions.map((x) =>
                          x.id === q.id
                            ? {
                                ...x,
                                options: x.options.map((o, i) => (i === oIdx ? e.target.value : o)),
                              }
                            : x
                        ),
                      })
                    }
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
            <input
              type="text"
              value={q.explanation || ''}
              readOnly={!canEdit}
              placeholder="Answer explanation…"
              onChange={(e) =>
                onUpdateWidgetData({
                  ...data,
                  questions: questions.map((x) =>
                    x.id === q.id ? { ...x, explanation: e.target.value } : x
                  ),
                })
              }
              className={inputClass}
            />
          </div>
        ))}
      </div>
    );
  }

  if (type === 'listening') {
    const data = item.widgetData as ListeningWidgetData;
    const lines = data.lines || [];
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Listening Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
            Dialogue Lines ({lines.length})
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                onUpdateWidgetData({
                  ...data,
                  lines: [
                    ...lines,
                    { id: createId('ln'), speaker: 'Speaker', text: 'Add spoken line…' },
                  ],
                })
              }
              className={subtleBtn}
            >
              + Line
            </button>
          )}
        </div>
        {lines.map((line) => (
          <div key={line.id} className={`space-y-1.5 rounded-xl border p-2 ${subSurfaceClass}`}>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={line.speaker}
                readOnly={!canEdit}
                placeholder="Speaker"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    lines: lines.map((l) => (l.id === line.id ? { ...l, speaker: e.target.value } : l)),
                  })
                }
                className={inputClass}
              />
              {canEdit && lines.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWidgetData({
                      ...data,
                      lines: lines.filter((l) => l.id !== line.id),
                    })
                  }
                  className="cursor-pointer text-rose-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
            <textarea
              value={line.text}
              readOnly={!canEdit}
              rows={2}
              onChange={(e) =>
                onUpdateWidgetData({
                  ...data,
                  lines: lines.map((l) => (l.id === line.id ? { ...l, text: e.target.value } : l)),
                })
              }
              className={inputClass}
            />
          </div>
        ))}
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Comprehension Question</span>
          <input
            type="text"
            value={data.comprehensionQuestion || ''}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, comprehensionQuestion: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Expected Answer</span>
          <input
            type="text"
            value={data.comprehensionAnswer || ''}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, comprehensionAnswer: e.target.value })}
            className={inputClass}
          />
        </label>
      </div>
    );
  }

  if (type === 'grammar') {
    const data = item.widgetData as GrammarWidgetData;
    const headers = data.headers || [];
    const rows = data.rows || [];
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Table Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Subtitle</span>
          <input
            type="text"
            value={data.subtitle || ''}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, subtitle: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="space-y-1.5">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Column Headers</span>
          <div className="grid grid-cols-3 gap-1">
            {headers.map((h, idx) => (
              <input
                key={`gh-${idx}`}
                type="text"
                value={h}
                readOnly={!canEdit}
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    headers: headers.map((old, i) => (i === idx ? e.target.value : old)),
                  })
                }
                className={inputClass}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Rows ({rows.length})</span>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                onUpdateWidgetData({
                  ...data,
                  rows: [...rows, { id: createId('row'), cells: headers.map(() => '') }],
                })
              }
              className={subtleBtn}
            >
              + Row
            </button>
          )}
        </div>
        {rows.map((row, rIdx) => (
          <div key={row.id} className={`space-y-1.5 rounded-xl border p-2 ${subSurfaceClass}`}>
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-bold ${mutedTextClass}`}>Row {rIdx + 1}</span>
              {canEdit && rows.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWidgetData({ ...data, rows: rows.filter((r) => r.id !== row.id) })
                  }
                  className="cursor-pointer text-rose-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
            {headers.map((h, cIdx) => (
              <input
                key={`${row.id}-c-${cIdx}`}
                type="text"
                value={row.cells[cIdx] || ''}
                readOnly={!canEdit}
                placeholder={h}
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    rows: rows.map((r) =>
                      r.id === row.id
                        ? {
                            ...r,
                            cells: headers.map((_, i) => (i === cIdx ? e.target.value : r.cells[i] || '')),
                          }
                        : r
                    ),
                  })
                }
                className={inputClass}
              />
            ))}
          </div>
        ))}
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Grammar Tip</span>
          <input
            type="text"
            value={data.tip || ''}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, tip: e.target.value })}
            className={inputClass}
          />
        </label>
      </div>
    );
  }

  if (type === 'reading') {
    const data = item.widgetData as ReadingWidgetData;
    const paragraphs = data.paragraphs || [];
    const highlights = data.highlights || [];
    const questions = data.questions || [];
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-1.5">
          <label className="col-span-2 block space-y-1">
            <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Passage Title</span>
            <input
              type="text"
              value={data.title}
              readOnly={!canEdit}
              onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1">
            <span className={`text-[11px] font-semibold ${mutedTextClass}`}>CEFR</span>
            <input
              type="text"
              value={data.cefrLevel || ''}
              readOnly={!canEdit}
              onChange={(e) => onUpdateWidgetData({ ...data, cefrLevel: e.target.value })}
              className={inputClass}
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
            Reading Paragraphs (blank line separates paragraphs)
          </span>
          <textarea
            value={paragraphs.join('\n\n')}
            readOnly={!canEdit}
            rows={5}
            onChange={(e) =>
              onUpdateWidgetData({
                ...data,
                paragraphs: e.target.value
                  .split(/\n{2,}/)
                  .map((p) => p.trim())
                  .filter(Boolean),
              })
            }
            className={inputClass}
          />
        </label>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
              Highlighted Vocabulary ({highlights.length})
            </span>
            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  onUpdateWidgetData({
                    ...data,
                    highlights: [
                      ...highlights,
                      { id: createId('hl'), term: 'keyword', definition: 'Meaning in context.' },
                    ],
                  })
                }
                className={subtleBtn}
              >
                + Term
              </button>
            )}
          </div>
          {highlights.map((h) => (
            <div key={h.id} className={`space-y-1 rounded-xl border p-2 ${subSurfaceClass}`}>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={h.term}
                  readOnly={!canEdit}
                  placeholder="Word in passage"
                  onChange={(e) =>
                    onUpdateWidgetData({
                      ...data,
                      highlights: highlights.map((x) =>
                        x.id === h.id ? { ...x, term: e.target.value } : x
                      ),
                    })
                  }
                  className={inputClass}
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWidgetData({
                        ...data,
                        highlights: highlights.filter((x) => x.id !== h.id),
                      })
                    }
                    className="cursor-pointer text-rose-500"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
              <input
                type="text"
                value={h.definition}
                readOnly={!canEdit}
                placeholder="Definition"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    highlights: highlights.map((x) =>
                      x.id === h.id ? { ...x, definition: e.target.value } : x
                    ),
                  })
                }
                className={inputClass}
              />
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
              Comprehension Q&A ({questions.length})
            </span>
            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  onUpdateWidgetData({
                    ...data,
                    questions: [
                      ...questions,
                      { id: createId('rq'), question: 'New question?', answer: 'Sample answer.' },
                    ],
                  })
                }
                className={subtleBtn}
              >
                + Q&A
              </button>
            )}
          </div>
          {questions.map((q) => (
            <div key={q.id} className={`space-y-1 rounded-xl border p-2 ${subSurfaceClass}`}>
              <input
                type="text"
                value={q.question}
                readOnly={!canEdit}
                placeholder="Question"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    questions: questions.map((x) =>
                      x.id === q.id ? { ...x, question: e.target.value } : x
                    ),
                  })
                }
                className={inputClass}
              />
              <input
                type="text"
                value={q.answer}
                readOnly={!canEdit}
                placeholder="Answer"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    questions: questions.map((x) =>
                      x.id === q.id ? { ...x, answer: e.target.value } : x
                    ),
                  })
                }
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'cloze') {
    const data = item.widgetData as ClozeWidgetData;
    const blanks = data.blanks || [];
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Instruction</span>
          <input
            type="text"
            value={data.instruction || ''}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, instruction: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
            Sentence (use {'{{1}}'}, {'{{2}}'} for blanks)
          </span>
          <textarea
            value={data.template}
            readOnly={!canEdit}
            rows={4}
            onChange={(e) => onUpdateWidgetData({ ...data, template: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Blanks ({blanks.length})</span>
            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  onUpdateWidgetData({
                    ...data,
                    blanks: [...blanks, { id: createId('blk'), answer: 'answer', hint: '' }],
                  })
                }
                className={subtleBtn}
              >
                + Blank
              </button>
            )}
          </div>
          {blanks.map((b, idx) => (
            <div key={b.id} className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={b.answer}
                readOnly={!canEdit}
                placeholder={`Answer #${idx + 1}`}
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    blanks: blanks.map((x) => (x.id === b.id ? { ...x, answer: e.target.value } : x)),
                  })
                }
                className={inputClass}
              />
              <input
                type="text"
                value={b.hint || ''}
                readOnly={!canEdit}
                placeholder="Hint (optional)"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    blanks: blanks.map((x) => (x.id === b.id ? { ...x, hint: e.target.value } : x)),
                  })
                }
                className={inputClass}
              />
            </div>
          ))}
        </div>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
            Word Bank (comma-separated)
          </span>
          <input
            type="text"
            value={(data.wordBank || []).join(', ')}
            readOnly={!canEdit}
            onChange={(e) =>
              onUpdateWidgetData({
                ...data,
                wordBank: e.target.value
                  .split(',')
                  .map((w) => w.trim())
                  .filter(Boolean),
              })
            }
            className={inputClass}
          />
        </label>
      </div>
    );
  }

  if (type === 'matching') {
    const data = item.widgetData as MatchingWidgetData;
    const pairs = data.pairs || [];
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Activity Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="flex items-center justify-between">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Pairs ({pairs.length})</span>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                onUpdateWidgetData({
                  ...data,
                  pairs: [...pairs, { id: createId('pair'), left: 'expression', right: 'meaning' }],
                })
              }
              className={subtleBtn}
            >
              + Pair
            </button>
          )}
        </div>
        {pairs.map((p) => (
          <div key={p.id} className={`space-y-1.5 rounded-xl border p-2 ${subSurfaceClass}`}>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={p.left}
                readOnly={!canEdit}
                placeholder="Expression"
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    pairs: pairs.map((x) => (x.id === p.id ? { ...x, left: e.target.value } : x)),
                  })
                }
                className={inputClass}
              />
              {canEdit && pairs.length > 2 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWidgetData({
                      ...data,
                      pairs: pairs.filter((x) => x.id !== p.id),
                    })
                  }
                  className="cursor-pointer text-rose-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
            <input
              type="text"
              value={p.right}
              readOnly={!canEdit}
              placeholder="Meaning / match"
              onChange={(e) =>
                onUpdateWidgetData({
                  ...data,
                  pairs: pairs.map((x) => (x.id === p.id ? { ...x, right: e.target.value } : x)),
                })
              }
              className={inputClass}
            />
          </div>
        ))}
      </div>
    );
  }

  if (type === 'roleplay') {
    const data = item.widgetData as RoleplayWidgetData;
    const phrases = data.targetPhrases || [];
    return (
      <div className="space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          <label className="col-span-2 block space-y-1">
            <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Title</span>
            <input
              type="text"
              value={data.title}
              readOnly={!canEdit}
              onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
              className={inputClass}
            />
          </label>
          <label className="block space-y-1">
            <span className={`text-[11px] font-semibold ${mutedTextClass}`}>CEFR</span>
            <input
              type="text"
              value={data.cefrLevel || ''}
              readOnly={!canEdit}
              onChange={(e) => onUpdateWidgetData({ ...data, cefrLevel: e.target.value })}
              className={inputClass}
            />
          </label>
        </div>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Scenario</span>
          <textarea
            value={data.scenario}
            readOnly={!canEdit}
            rows={2}
            onChange={(e) => onUpdateWidgetData({ ...data, scenario: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Role A Label & Cue</span>
          <input
            type="text"
            value={data.roleALabel}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, roleALabel: e.target.value })}
            className={inputClass}
          />
          <textarea
            value={data.roleAPrompt}
            readOnly={!canEdit}
            rows={2}
            onChange={(e) => onUpdateWidgetData({ ...data, roleAPrompt: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Role B Label & Cue</span>
          <input
            type="text"
            value={data.roleBLabel}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, roleBLabel: e.target.value })}
            className={inputClass}
          />
          <textarea
            value={data.roleBPrompt}
            readOnly={!canEdit}
            rows={2}
            onChange={(e) => onUpdateWidgetData({ ...data, roleBPrompt: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="space-y-1.5">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Target Expressions</span>
          {phrases.map((p) => (
            <div key={p.id} className="flex items-center gap-1.5">
              <input
                type="text"
                value={p.phrase}
                readOnly={!canEdit}
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    targetPhrases: phrases.map((x) =>
                      x.id === p.id ? { ...x, phrase: e.target.value } : x
                    ),
                  })
                }
                className={inputClass}
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWidgetData({
                      ...data,
                      targetPhrases: phrases.filter((x) => x.id !== p.id),
                    })
                  }
                  className="cursor-pointer text-rose-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'poll') {
    const data = item.widgetData as PollWidgetData;
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Poll Question</span>
          <input
            type="text"
            value={data.question}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, question: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="space-y-1.5">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Options</span>
          {data.options.map((opt) => (
            <div key={opt.id} className="flex items-center gap-1.5">
              <input
                type="text"
                value={opt.label}
                readOnly={!canEdit}
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    options: data.options.map((o) =>
                      o.id === opt.id ? { ...o, label: e.target.value } : o
                    ),
                  })
                }
                className={inputClass}
              />
              {canEdit && data.options.length > 2 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWidgetData({
                      ...data,
                      options: data.options.filter((o) => o.id !== opt.id),
                    })
                  }
                  className="cursor-pointer text-rose-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'spinner') {
    const data = item.widgetData as SpinnerWidgetData;
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Wheel Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
            Topics / Names (one per line)
          </span>
          <textarea
            value={(data.entries || []).join('\n')}
            readOnly={!canEdit}
            rows={6}
            onChange={(e) =>
              onUpdateWidgetData({
                ...data,
                entries: e.target.value
                  .split('\n')
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .slice(0, 16),
              })
            }
            className={inputClass}
          />
        </label>
      </div>
    );
  }

  if (type === 'dice') {
    const data = item.widgetData as DiceWidgetData;
    const prompts = Array.from({ length: 6 }, (_, idx) => data.facePrompts?.[idx] || '');
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Dice Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="space-y-1.5">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>
            Optional Prompts by Face (1–6)
          </span>
          {prompts.map((promptText, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <span className={`w-4 shrink-0 text-center text-[11px] font-bold ${mutedTextClass}`}>
                {idx + 1}
              </span>
              <input
                type="text"
                value={promptText}
                readOnly={!canEdit}
                placeholder={`Face ${idx + 1} prompt (optional)`}
                onChange={(e) => {
                  const next = [...prompts];
                  next[idx] = e.target.value.slice(0, 80);
                  onUpdateWidgetData({ ...data, facePrompts: next });
                }}
                className={inputClass}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'memory') {
    const data = item.widgetData as MemoryGameWidgetData;
    const themeOptions: Array<{ id: MemoryGameThemeMode; label: string }> = [
      { id: 'inherit', label: 'Slide' },
      { id: 'light', label: 'Claro' },
      { id: 'dark', label: 'Escuro' },
    ];
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Game Title</span>
          <input
            type="text"
            value={data.title || ''}
            readOnly={!canEdit}
            maxLength={80}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>

        <div className="space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Rive Game Theme</span>
          <div className="grid grid-cols-3 gap-1.5">
            {themeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!canEdit}
                onClick={() => onUpdateWidgetData({ ...data, themeMode: opt.id })}
                className={`${subtleBtn} ${
                  (data.themeMode || 'inherit') === opt.id
                    ? 'border-violet-500 bg-violet-500/15 text-violet-600 dark:text-violet-300'
                    : ''
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className={mutedTextClass}>
            {data.pairs?.length || 0} pares · {data.playerCount || 2} jogadores
          </span>
          <span className={`font-semibold ${data.configured ? 'text-emerald-500' : 'text-amber-500'}`}>
            {data.configured ? 'Configurado' : 'Pendente'}
          </span>
        </div>

        {canEdit && data.configured && (
          <button
            type="button"
            onClick={() =>
              onUpdateWidgetData({
                ...data,
                restartNonce: (data.restartNonce || 0) + 1,
              })
            }
            className="w-full cursor-pointer rounded-lg bg-violet-600 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
          >
            Reiniciar partida
          </button>
        )}
      </div>
    );
  }

  if (type === 'checklist') {
    const data = item.widgetData as ChecklistWidgetData;
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Checklist Title</span>
          <input
            type="text"
            value={data.title}
            readOnly={!canEdit}
            onChange={(e) => onUpdateWidgetData({ ...data, title: e.target.value })}
            className={inputClass}
          />
        </label>
        <div className="space-y-1.5">
          <span className={`text-[11px] font-semibold ${mutedTextClass}`}>Items</span>
          {data.items.map((it) => (
            <div key={it.id} className="flex items-center gap-1.5">
              <input
                type="text"
                value={it.text}
                readOnly={!canEdit}
                onChange={(e) =>
                  onUpdateWidgetData({
                    ...data,
                    items: data.items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)),
                  })
                }
                className={inputClass}
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWidgetData({
                      ...data,
                      items: data.items.filter((x) => x.id !== it.id),
                    })
                  }
                  className="cursor-pointer text-rose-500"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Timer widget
  const timerData = item.widgetData as TimerWidgetData;
  return (
    <div className="space-y-2.5">
      <p className={`text-[11px] font-semibold ${mutedTextClass}`}>Default Duration</p>
      <div className="grid grid-cols-4 gap-1.5">
        {[60, 180, 300, 600].map((sec) => (
          <button
            key={sec}
            type="button"
            disabled={!canEdit}
            onClick={() =>
              onUpdateWidgetData({
                ...timerData,
                durationSec: sec,
                remainingSec: sec,
                running: false,
                startedAtMs: null,
              })
            }
            className={subtleBtn}
          >
            {sec / 60}m
          </button>
        ))}
      </div>
    </div>
  );
}
