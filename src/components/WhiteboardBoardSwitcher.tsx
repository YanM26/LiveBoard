import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Copy, LayoutTemplate, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import type { CanvasThemePreset } from '../lib/canvasThemes';
import { getStickyPalette } from '../lib/whiteboardStickers';
import type { WhiteboardItemRecord } from '../types/mindmap';

export interface WhiteboardPageInfo {
  id: string;
  title: string;
  order: number;
  items: WhiteboardItemRecord[];
}

interface WhiteboardBoardSwitcherProps {
  pages: WhiteboardPageInfo[];
  activePageId: string;
  canEdit: boolean;
  themePreset: CanvasThemePreset;
  onSelectPage: (pageId: string) => void;
  onCreatePage: () => void;
  onRenamePage: (pageId: string, nextTitle: string) => void;
  onDuplicatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
}

function StackedPagesCountIcon({ count }: { count: number }) {
  const label = count > 99 ? '99' : String(count);
  return (
    <svg
      viewBox="0 0 22 22"
      fill="none"
      className="size-4.5 shrink-0"
      aria-hidden="true"
    >
      {/* Back stacked sheet */}
      <path
        d="M6.5 4.25H16.25C17.2165 4.25 18 5.0335 18 6V15.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.65"
      />
      {/* Front sheet with page count */}
      <rect
        x="3.25"
        y="6.75"
        width="12.25"
        height="12.25"
        rx="2.6"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <text
        x="9.375"
        y="13.2"
        fill="currentColor"
        fontSize={count >= 10 ? '7.2' : '8.4'}
        fontWeight="700"
        textAnchor="middle"
        dominantBaseline="central"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {label}
      </text>
    </svg>
  );
}

function BoardMiniThumbnail({
  items,
  themePreset,
}: {
  items: WhiteboardItemRecord[];
  themePreset: CanvasThemePreset;
}) {
  const previewW = 264;
  const previewH = 160;

  const { viewBox, sorted } = useMemo(() => {
    const sortedList = [...items].sort((a, b) => a.zIndex - b.zIndex);
    if (sortedList.length === 0) {
      return { viewBox: '0 0 800 500', sorted: sortedList };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const item of sortedList) {
      minX = Math.min(minX, item.x);
      minY = Math.min(minY, item.y);
      maxX = Math.max(maxX, item.x + item.width);
      maxY = Math.max(maxY, item.y + item.height);
    }
    const pad = 76;
    const w = Math.max(460, maxX - minX + pad * 2);
    const h = Math.max(280, maxY - minY + pad * 2);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    return {
      viewBox: `${cx - w / 2} ${cy - h / 2} ${w} ${h}`,
      sorted: sortedList,
    };
  }, [items]);

  const isDark = themePreset.mode === 'dark';

  return (
    <div
      className="relative overflow-hidden rounded-xl border border-current/12"
      style={{
        width: previewW,
        height: previewH,
        backgroundColor: themePreset.bgColor,
        backgroundImage: `radial-gradient(${themePreset.dotColor} 1px, transparent 1px)`,
        backgroundSize: '12px 12px',
      }}
    >
      {sorted.length === 0 ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 opacity-45">
          <LayoutTemplate className="size-4.5" />
          <span className="text-[11px] font-medium">Empty board</span>
        </div>
      ) : (
        <svg
          width={previewW}
          height={previewH}
          viewBox={viewBox}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full"
        >
          {sorted.map((item) => {
            if (item.kind === 'sticky') {
              const pal = getStickyPalette(item.color);
              return (
                <rect
                  key={item.id}
                  x={item.x}
                  y={item.y}
                  width={item.width}
                  height={item.height}
                  rx={12}
                  fill={pal.bg}
                  stroke={pal.border}
                  strokeWidth={6}
                />
              );
            }

            if (item.kind === 'shape') {
              const fill = item.fillColor === 'transparent' ? 'none' : item.fillColor || '#e0e7ff';
              const stroke = item.strokeColor || '#4f46e5';
              if (item.shapeType === 'circle') {
                return (
                  <ellipse
                    key={item.id}
                    cx={item.x + item.width / 2}
                    cy={item.y + item.height / 2}
                    rx={item.width / 2}
                    ry={item.height / 2}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={8}
                  />
                );
              }
              if (item.shapeType === 'diamond') {
                return (
                  <polygon
                    key={item.id}
                    points={`${item.x + item.width / 2},${item.y} ${item.x + item.width},${
                      item.y + item.height / 2
                    } ${item.x + item.width / 2},${item.y + item.height} ${item.x},${
                      item.y + item.height / 2
                    }`}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={8}
                    strokeLinejoin="round"
                  />
                );
              }
              if (item.shapeType === 'triangle') {
                return (
                  <polygon
                    key={item.id}
                    points={`${item.x + item.width / 2},${item.y} ${item.x + item.width},${
                      item.y + item.height
                    } ${item.x},${item.y + item.height}`}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={8}
                    strokeLinejoin="round"
                  />
                );
              }
              if (item.shapeType === 'arrow-right') {
                return (
                  <polygon
                    key={item.id}
                    points={`${item.x},${item.y + item.height * 0.28} ${
                      item.x + item.width * 0.62
                    },${item.y + item.height * 0.28} ${item.x + item.width * 0.62},${item.y} ${
                      item.x + item.width
                    },${item.y + item.height / 2} ${item.x + item.width * 0.62},${
                      item.y + item.height
                    } ${item.x + item.width * 0.62},${item.y + item.height * 0.72} ${item.x},${
                      item.y + item.height * 0.72
                    }`}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={8}
                    strokeLinejoin="round"
                  />
                );
              }
              return (
                <rect
                  key={item.id}
                  x={item.x}
                  y={item.y}
                  width={item.width}
                  height={item.height}
                  rx={item.shapeType === 'rectangle' ? 4 : 18}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={8}
                />
              );
            }

            if (item.kind === 'drawing' && item.svgPath) {
              const vbW = item.viewBoxWidth || item.width || 100;
              const vbH = item.viewBoxHeight || item.height || 100;
              const scaleX = item.width / vbW;
              const scaleY = item.height / vbH;
              return (
                <g
                  key={item.id}
                  transform={`translate(${item.x}, ${item.y}) scale(${scaleX}, ${scaleY})`}
                >
                  <path
                    d={item.svgPath}
                    fill="none"
                    stroke={item.strokeColor || (isDark ? '#f8fafc' : '#0f172a')}
                    strokeWidth={Math.max(4, (item.strokeWidth || 4) * 1.4)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            }

            if (item.kind === 'text') {
              return (
                <g key={item.id}>
                  <rect
                    x={item.x}
                    y={item.y + item.height * 0.22}
                    width={item.width * 0.85}
                    height={Math.max(12, item.height * 0.22)}
                    rx={6}
                    fill={item.color || (isDark ? '#cbd5e1' : '#334155')}
                    opacity={0.72}
                  />
                  <rect
                    x={item.x}
                    y={item.y + item.height * 0.56}
                    width={item.width * 0.55}
                    height={Math.max(10, item.height * 0.18)}
                    rx={5}
                    fill={item.color || (isDark ? '#94a3b8' : '#64748b')}
                    opacity={0.45}
                  />
                </g>
              );
            }

            if (item.kind === 'widget') {
              const accent =
                item.widgetType === 'timer'
                  ? '#6366f1'
                  : item.widgetType === 'poll'
                  ? '#10b981'
                  : item.widgetType === 'spinner'
                  ? '#f59e0b'
                  : item.widgetType === 'dice' || item.widgetType === 'memory'
                  ? '#8b5cf6'
                  : '#0ea5e9';
              return (
                <g key={item.id}>
                  <rect
                    x={item.x}
                    y={item.y}
                    width={item.width}
                    height={item.height}
                    rx={16}
                    fill={isDark ? '#1e293b' : '#ffffff'}
                    stroke={accent}
                    strokeWidth={8}
                  />
                  <rect
                    x={item.x + 18}
                    y={item.y + 18}
                    width={item.width - 36}
                    height={22}
                    rx={8}
                    fill={accent}
                    opacity={0.75}
                  />
                </g>
              );
            }

            if (item.kind === 'youtube') {
              return (
                <g key={item.id}>
                  <rect
                    x={item.x}
                    y={item.y}
                    width={item.width}
                    height={item.height}
                    rx={14}
                    fill="#0f172a"
                    stroke="#ef4444"
                    strokeWidth={7}
                  />
                  <circle
                    cx={item.x + item.width / 2}
                    cy={item.y + item.height / 2}
                    r={Math.min(item.width, item.height) * 0.18}
                    fill="#ef4444"
                  />
                </g>
              );
            }

            if (item.kind === 'browser') {
              return (
                <rect
                  key={item.id}
                  x={item.x}
                  y={item.y}
                  width={item.width}
                  height={item.height}
                  rx={14}
                  fill={isDark ? '#1e293b' : '#f8fafc'}
                  stroke="#6366f1"
                  strokeWidth={6}
                />
              );
            }

            if (item.kind === 'sticker') {
              return (
                <circle
                  key={item.id}
                  cx={item.x + item.width / 2}
                  cy={item.y + item.height / 2}
                  r={Math.min(item.width, item.height) / 2.2}
                  fill="#f59e0b"
                  opacity={0.78}
                />
              );
            }

            return (
              <rect
                key={item.id}
                x={item.x}
                y={item.y}
                width={item.width}
                height={item.height}
                rx={12}
                fill={isDark ? '#334155' : '#e2e8f0'}
                stroke={isDark ? '#64748b' : '#94a3b8'}
                strokeWidth={6}
              />
            );
          })}
        </svg>
      )}
    </div>
  );
}

export function WhiteboardBoardSwitcher({
  pages,
  activePageId,
  canEdit,
  themePreset,
  onSelectPage,
  onCreatePage,
  onRenamePage,
  onDuplicatePage,
  onDeletePage,
}: WhiteboardBoardSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [hoveredPageId, setHoveredPageId] = useState<string | null>(null);
  const [menuPageId, setMenuPageId] = useState<string | null>(null);
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const activePage = pages.find((p) => p.id === activePageId) || pages[0];
  const hoveredPage = hoveredPageId ? pages.find((p) => p.id === hoveredPageId) || null : null;

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent | PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setHoveredPageId(null);
        setMenuPageId(null);
        setRenamingPageId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setHoveredPageId(null);
        setMenuPageId(null);
        setRenamingPageId(null);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const commitRename = (page: WhiteboardPageInfo) => {
    const clean = renameDraft.trim().slice(0, 40) || page.title;
    setRenamingPageId(null);
    if (clean !== page.title) {
      onRenamePage(page.id, clean);
    }
  };

  const triggerClass = open
    ? `${themePreset.activeClass} ring-1 ring-current/20`
    : `${themePreset.subSurfaceClass} border ${themePreset.hoverClass}`;

  const panelSurfaceClass = themePreset.popoverClass;

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => e.stopPropagation()}
      className="relative flex items-center"
    >
      {/* Top-Left Trigger Pill Next to Whiteboard Title */}
      <button
        type="button"
        onClick={() => {
          setOpen((v) => {
            const next = !v;
            if (!next) {
              setHoveredPageId(null);
              setMenuPageId(null);
              setRenamingPageId(null);
            }
            return next;
          });
        }}
        aria-expanded={open}
        aria-label="Switch or manage boards"
        className={`inline-flex h-8 max-w-[180px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${triggerClass}`}
      >
        <StackedPagesCountIcon count={pages.length} />
        <span className="truncate">{activePage?.title || 'Board 1'}</span>
      </button>

      {/* Dropdown List + Side-by-Side Hover Thumbnail Preview */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            onMouseLeave={() => setHoveredPageId(null)}
            className="absolute left-0 top-full z-50 mt-2.5 flex items-start gap-2.5"
          >
            {/* Pages List Card */}
            <div
              className={`w-64 rounded-2xl border p-2 backdrop-blur-xl ${panelSurfaceClass}`}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-2.5 pb-2 pt-1">
                <span className="font-display text-xs font-semibold tracking-tight opacity-85">
                  Boards
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onCreatePage();
                      setMenuPageId(null);
                    }}
                    title="Add new board"
                    aria-label="Add new board"
                    className={`grid size-6 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
                  >
                    <Plus className="size-3.5" />
                  </button>
                )}
              </div>

              {/* Vertical Pages List */}
              <div className="max-h-[320px] space-y-0.5 overflow-y-auto">
                {pages.map((page) => {
                  const isActive = page.id === activePageId;
                  const isHovered = hoveredPageId === page.id;
                  const isRenaming = renamingPageId === page.id;
                  const isMenuOpen = menuPageId === page.id;

                  return (
                    <div
                      key={page.id}
                      onMouseEnter={() => setHoveredPageId(page.id)}
                      className="relative"
                    >
                      {isRenaming ? (
                        <div className="px-1.5 py-1">
                          <input
                            type="text"
                            autoFocus
                            maxLength={40}
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onBlur={() => commitRename(page)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(page);
                              if (e.key === 'Escape') setRenamingPageId(null);
                            }}
                            className={`h-8 w-full rounded-lg border px-2.5 text-xs font-semibold focus:outline-none select-text ${themePreset.inputClass}`}
                          />
                        </div>
                      ) : (
                        <div
                          className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors ${
                            isActive
                              ? themePreset.activeClass
                              : isHovered
                              ? `${themePreset.subSurfaceClass}`
                              : themePreset.hoverClass
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPage(page.id);
                              setOpen(false);
                              setHoveredPageId(null);
                              setMenuPageId(null);
                            }}
                            onDoubleClick={(e) => {
                              if (!canEdit) return;
                              e.stopPropagation();
                              setRenamingPageId(page.id);
                              setRenameDraft(page.title);
                              setMenuPageId(null);
                            }}
                            className={`min-w-0 flex-1 cursor-pointer truncate text-left text-[13px] leading-snug ${
                              isActive ? 'font-semibold' : 'font-medium'
                            }`}
                          >
                            {page.title}
                          </button>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuPageId((curr) => (curr === page.id ? null : page.id));
                              }}
                              aria-label={`Board actions for ${page.title}`}
                              className={`grid size-6 shrink-0 cursor-pointer place-items-center rounded-md transition-opacity ${
                                isActive || isMenuOpen
                                  ? 'opacity-85 hover:opacity-100'
                                  : 'opacity-0 group-hover:opacity-80 hover:opacity-100'
                              } ${themePreset.hoverClass}`}
                            >
                              <MoreHorizontal className="size-3.5" />
                            </button>
                          )}
                        </div>
                      )}

                      {/* Inline Action Row when "..." is clicked */}
                      {isMenuOpen && canEdit && !isRenaming && (
                        <div
                          className={`mt-1 mb-1 flex items-center gap-1 rounded-xl border px-1.5 py-1 ${themePreset.subSurfaceClass}`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingPageId(page.id);
                              setRenameDraft(page.title);
                              setMenuPageId(null);
                            }}
                            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${themePreset.hoverClass}`}
                          >
                            <Pencil className="size-3" />
                            <span>Rename</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDuplicatePage(page.id);
                              setMenuPageId(null);
                            }}
                            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${themePreset.hoverClass}`}
                          >
                            <Copy className="size-3" />
                            <span>Copy</span>
                          </button>
                          {pages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                setMenuPageId(null);
                                setHoveredPageId(null);
                                onDeletePage(page.id);
                              }}
                              aria-label={`Delete ${page.title}`}
                              title="Delete board"
                              className="grid size-6.5 shrink-0 cursor-pointer place-items-center rounded-lg text-rose-500 transition-colors hover:bg-rose-500/15"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Side-by-Side Live Miniature Preview Card on Row Hover */}
            <AnimatePresence mode="wait">
              {hoveredPage && !renamingPageId && (
                <motion.div
                  key={hoveredPage.id}
                  initial={{ opacity: 0, x: -6, scale: 0.98 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -4, scale: 0.98 }}
                  transition={{ duration: 0.12 }}
                  className={`pointer-events-none hidden w-[288px] shrink-0 rounded-2xl border p-3 backdrop-blur-xl sm:block ${panelSurfaceClass}`}
                >
                  <BoardMiniThumbnail items={hoveredPage.items} themePreset={themePreset} />
                  <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                    <p className="truncate font-display text-sm font-semibold">
                      {hoveredPage.title}
                    </p>
                    <span className={`shrink-0 text-[11px] tabular-nums ${themePreset.mutedTextClass}`}>
                      {hoveredPage.items.length}{' '}
                      {hoveredPage.items.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
