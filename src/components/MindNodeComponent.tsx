import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Handle, NodeToolbar, Position, type Node, type NodeProps } from '@xyflow/react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronsDownUp,
  ExternalLink,
  FileText,
  Link2,
  MessageSquare,
  PaintBucket,
  Paintbrush,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BRANCH_PALETTE, sanitizeExternalUrl } from '../lib/mindmapLayout';
import { getNodeIconOption, NODE_ICON_CATALOG } from '../lib/nodeIcons';
import type { CollaboratorPresence, MindNodeRecord } from '../types/mindmap';
import { Tooltip } from './Tooltip';

export interface MindFlowNodeData extends Record<string, unknown> {
  record: MindNodeRecord;
  depth: number;
  childCount: number;
  isDark: boolean;
  canEdit: boolean;
  isEditing: boolean;
  isCreationLocked: boolean;
  isActive: boolean;
  selectionSize: number;
  searchQuery?: string;
  isSearchMatch?: boolean;
  isActiveSearchMatch?: boolean;
  onExtendSelection: (id: string, range: boolean) => void;
  remoteEditors: CollaboratorPresence[];
  onStartEdit: (id: string) => void;
  onCommitEdit: (id: string, text: string) => void;
  onCancelEdit: () => void;
  onAddChild: (parentId: string) => void;
  onAddSibling: (nodeId: string) => void;
  onUpdateNode: (nodeId: string, patch: Partial<MindNodeRecord>) => void;
  onDeleteNode: (nodeId: string) => void;
  onToggleCollapse: (id: string) => void;
}

export type MindFlowNode = Node<MindFlowNodeData, 'mindNode'>;

type PopoverTab = 'color' | 'fill' | 'icon' | 'link' | 'note' | null;

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 158;
}

function normalizeSearchChunk(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function renderHighlightedText(
  text: string,
  query: string | undefined,
  isActiveMatch: boolean,
  isSolidFill: boolean,
  isDark: boolean
) {
  const normalizedQuery = query ? normalizeSearchChunk(query.trim()) : '';
  if (!normalizedQuery) return text;

  const chars = Array.from(text);
  const normalizedChars: string[] = [];
  const indexMap: number[] = [];

  chars.forEach((ch, origIdx) => {
    const norm = normalizeSearchChunk(ch);
    for (const nc of norm) {
      normalizedChars.push(nc);
      indexMap.push(origIdx);
    }
  });

  const normalizedFull = normalizedChars.join('');
  const ranges: Array<[number, number]> = [];
  let cursor = 0;
  while (cursor <= normalizedFull.length - normalizedQuery.length) {
    const found = normalizedFull.indexOf(normalizedQuery, cursor);
    if (found === -1) break;
    const origStart = indexMap[found];
    const origEnd = indexMap[found + normalizedQuery.length - 1] + 1;
    ranges.push([origStart, origEnd]);
    cursor = found + normalizedQuery.length;
  }

  if (ranges.length === 0) return text;

  const markClass = isActiveMatch
    ? 'rounded px-0.5 bg-amber-400 text-slate-950 font-semibold shadow-[0_0_0_1px_rgba(245,158,11,0.75)]'
    : isSolidFill
    ? 'rounded px-0.5 bg-amber-300/90 text-slate-950'
    : isDark
    ? 'rounded px-0.5 bg-amber-400/35 text-amber-100'
    : 'rounded px-0.5 bg-amber-200 text-slate-950';

  const parts: React.ReactNode[] = [];
  let lastOrig = 0;
  ranges.forEach(([start, end], i) => {
    if (start > lastOrig) {
      parts.push(chars.slice(lastOrig, start).join(''));
    }
    parts.push(
      <mark key={`${start}-${end}-${i}`} className={markClass}>
        {chars.slice(start, end).join('')}
      </mark>
    );
    lastOrig = end;
  });
  if (lastOrig < chars.length) {
    parts.push(chars.slice(lastOrig).join(''));
  }

  return parts;
}

function MindNodeComponentInner({ data, selected }: NodeProps<MindFlowNode>) {
  const {
    record,
    depth,
    childCount,
    isDark,
    canEdit,
    isEditing,
    isCreationLocked,
    isActive,
    selectionSize,
    searchQuery,
    isSearchMatch,
    isActiveSearchMatch,
    onExtendSelection,
    remoteEditors,
    onStartEdit,
    onCommitEdit,
    onCancelEdit,
    onAddChild,
    onAddSibling,
    onUpdateNode,
    onDeleteNode,
    onToggleCollapse,
  } = data;

  const tooltipTone = isDark ? 'canvas-dark' : 'canvas-light';

  const [draftText, setDraftText] = useState(record.text);
  const [activeTab, setActiveTab] = useState<PopoverTab>(null);
  const [iconQuery, setIconQuery] = useState('');
  const [noteDraft, setNoteDraft] = useState(record.note || '');
  const [linkDraft, setLinkDraft] = useState(record.link || '');
  const [linkError, setLinkError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const isRoot = record.parentId === null || record.id === 'root';
  const isGroupSelection = selectionSize > 1;
  const showSingleTopicActions = isActive && !isGroupSelection;

  useEffect(() => {
    setDraftText(record.text);
  }, [record.text]);

  useEffect(() => {
    setNoteDraft(record.note || '');
    setLinkDraft(record.link || '');
    setLinkError(null);
  }, [record.id, record.note, record.link]);

  useEffect(() => {
    if (!isActive) {
      setActiveTab(null);
      setIconQuery('');
    }
  }, [isActive]);

  useEffect(() => {
    if (!isEditing) return;
    const focusInput = () => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      if (el.value.length > 0) {
        el.select();
      }
    };
    focusInput();
    const rafId = requestAnimationFrame(focusInput);
    return () => cancelAnimationFrame(rafId);
  }, [isEditing]);

  const filteredIcons = useMemo(() => {
    const q = iconQuery.trim().toLowerCase();
    if (!q) return NODE_ICON_CATALOG;
    return NODE_ICON_CATALOG.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
    );
  }, [iconQuery]);

  const activeRemote = remoteEditors[0] || null;
  const safeLink = sanitizeExternalUrl(record.link);
  const iconOpt = getNodeIconOption(record.icon);
  const NodeIcon = iconOpt?.Icon;

  const commit = () => {
    onCommitEdit(record.id, draftText);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation();
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setDraftText(record.text);
      onCancelEdit();
    } else if (e.key === 'Tab') {
      // Block creating additional topics while naming/editing a topic
      e.preventDefault();
      commit();
    }
  };

  const saveLink = () => {
    const trimmed = linkDraft.trim();
    if (!trimmed) {
      setLinkError(null);
      onUpdateNode(record.id, { link: undefined });
      setActiveTab(null);
      return;
    }
    const safe = sanitizeExternalUrl(trimmed);
    if (!safe) {
      setLinkError('Use a URL starting with https:// or http://');
      return;
    }
    setLinkError(null);
    onUpdateNode(record.id, { link: safe });
    setActiveTab(null);
  };

  const saveNote = () => {
    onUpdateNode(record.id, { note: noteDraft.trim() || undefined });
    setActiveTab(null);
  };

  const fillValue = record.fillColor;
  const hasCustomHexFill =
    typeof fillValue === 'string' && /^#[0-9a-fA-F]{6}$/.test(fillValue);
  const resolvedSolidHex = hasCustomHexFill
    ? fillValue
    : isRoot && fillValue === undefined
    ? '#2563EB'
    : null;
  const isSolidFill = Boolean(resolvedSolidHex);
  const solidUsesDarkText = resolvedSolidHex ? isLightHex(resolvedSolidHex) : false;

  let containerClass =
    'group relative min-w-[132px] max-w-[260px] rounded-full transition-all duration-150 select-none ';
  const containerStyle: React.CSSProperties = {};

  if (isRoot) {
    containerClass += 'px-6 py-3.5 border-2 ';
    containerStyle.borderColor = record.color || '#3B82F6';
    if (resolvedSolidHex) {
      containerStyle.backgroundColor = resolvedSolidHex;
      containerStyle.color = solidUsesDarkText ? '#0F172A' : '#FFFFFF';
      containerStyle.boxShadow = isDark
        ? '0 10px 28px rgba(0, 0, 0, 0.35)'
        : '0 8px 24px rgba(37, 99, 235, 0.22)';
    } else if (fillValue === 'tint') {
      containerClass += isDark ? 'text-slate-100 backdrop-blur-md ' : 'text-slate-900 backdrop-blur-md ';
      containerStyle.backgroundColor = `${record.color || '#3B82F6'}29`;
    } else {
      containerClass += isDark
        ? 'bg-slate-900/85 backdrop-blur-md text-slate-100 shadow-lg '
        : 'bg-white text-slate-900 shadow-[0_4px_18px_rgba(15,23,42,0.08)] ';
    }
  } else {
    containerClass += 'px-4 py-2 border-2 ';
    containerStyle.borderColor = record.color;
    if (resolvedSolidHex) {
      containerStyle.backgroundColor = resolvedSolidHex;
      containerStyle.color = solidUsesDarkText ? '#0F172A' : '#FFFFFF';
      containerStyle.boxShadow = isDark
        ? '0 4px 16px rgba(0, 0, 0, 0.28)'
        : '0 4px 14px rgba(15, 23, 42, 0.1)';
    } else if (fillValue === 'tint') {
      containerClass += isDark
        ? 'text-slate-100 backdrop-blur-md shadow-sm '
        : 'text-slate-900 backdrop-blur-md shadow-[0_3px_14px_rgba(15,23,42,0.06)] ';
      containerStyle.backgroundColor = `${record.color}26`;
    } else {
      containerClass += isDark
        ? 'bg-slate-900/80 backdrop-blur-md text-slate-100 shadow-sm '
        : 'bg-white text-slate-900 shadow-[0_3px_14px_rgba(15,23,42,0.06)] ';
    }
  }

  if (isActiveSearchMatch) {
    const insetColor = isDark ? '#0f172a' : '#ffffff';
    containerStyle.boxShadow = `0 0 0 2px ${insetColor}, 0 0 0 6px #f59e0b, 0 0 22px rgba(245, 158, 11, 0.45)`;
  } else if (selected) {
    const ringColor = isActive
      ? (isDark ? '#a5b4fc' : '#4338ca')
      : (isDark ? '#38bdf8' : '#0369a1');
    const insetColor = isDark ? '#0f172a' : '#ffffff';
    containerStyle.boxShadow = `0 0 0 2px ${insetColor}, 0 0 0 ${isActive ? 6 : 5}px ${ringColor}`;
  } else if (isSearchMatch) {
    const insetColor = isDark ? '#0f172a' : '#ffffff';
    containerStyle.boxShadow = `0 0 0 2px ${insetColor}, 0 0 0 4px rgba(245, 158, 11, 0.65)`;
  } else if (activeRemote) {
    containerStyle.boxShadow = `0 0 0 2.5px ${activeRemote.color}`;
  }

  const showRightAdd =
    canEdit && !isCreationLocked && (isRoot || record.side === 'right' || record.side === 'center');
  const showLeftAdd = canEdit && !isCreationLocked && record.side === 'left';
  const hasCollapseBtn = childCount > 0 && !isRoot;

  return (
    <>
      {/* Floating topic formatting toolbar; sub-panels open ABOVE the toolbar */}
      <NodeToolbar
        isVisible={Boolean(isActive && canEdit && !isEditing)}
        position={Position.Top}
        offset={14}
        className="z-50"
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Tab' || event.key === 'Enter' || event.key === ' ') {
            event.stopPropagation();
          }
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.14 }}
          className="relative flex flex-col items-center"
        >
          <AnimatePresence>
            {activeTab && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.97 }}
                transition={{ duration: 0.14 }}
                className={`absolute bottom-full mb-2.5 p-3 rounded-2xl backdrop-blur-xl border shadow-2xl min-w-[248px] max-w-[310px] ${
                  isDark
                    ? 'bg-slate-900/94 border-white/15 text-slate-100'
                    : 'bg-white/98 border-slate-200 text-slate-800'
                }`}
              >
                {activeTab === 'color' && (
                  <div>
                    <div
                      className={`text-[11px] font-medium mb-2 ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      Border & Branch Color
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {BRANCH_PALETTE.map((swatch) => (
                        <Tooltip
                          key={swatch.hex}
                          content={swatch.name}
                          side="top"
                          tone={tooltipTone}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateNode(record.id, { color: swatch.hex });
                              setActiveTab(null);
                            }}
                            aria-label={swatch.name}
                            className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                              record.color === swatch.hex
                                ? isDark
                                  ? 'ring-2 ring-offset-2 ring-white ring-offset-slate-900 scale-110'
                                  : 'ring-2 ring-offset-2 ring-slate-900 ring-offset-white scale-110'
                                : 'hover:scale-110'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          />
                        </Tooltip>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'fill' && (
                  <div className="space-y-2.5">
                    <div
                      className={`text-[11px] font-medium ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      Pill Fill
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateNode(record.id, { fillColor: null });
                          setActiveTab(null);
                        }}
                        className={`px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          fillValue === null || (!isRoot && !fillValue)
                            ? isDark
                              ? 'border-blue-500 bg-blue-500/15 text-blue-400'
                              : 'border-blue-500 bg-blue-50 text-blue-600'
                            : isDark
                            ? 'border-white/10 text-slate-300 hover:bg-white/5'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Outline
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateNode(record.id, { fillColor: 'tint' });
                          setActiveTab(null);
                        }}
                        className={`px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          fillValue === 'tint'
                            ? isDark
                              ? 'border-blue-500 bg-blue-500/15 text-blue-400'
                              : 'border-blue-500 bg-blue-50 text-blue-600'
                            : isDark
                            ? 'border-white/10 text-slate-300 hover:bg-white/5'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Tint
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateNode(record.id, { fillColor: record.color });
                          setActiveTab(null);
                        }}
                        className={`px-2 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          resolvedSolidHex === record.color
                            ? isDark
                              ? 'border-blue-500 bg-blue-500/15 text-blue-400'
                              : 'border-blue-500 bg-blue-50 text-blue-600'
                            : isDark
                            ? 'border-white/10 text-slate-300 hover:bg-white/5'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        Solid
                      </button>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap pt-0.5">
                      {BRANCH_PALETTE.map((swatch) => (
                        <Tooltip
                          key={swatch.hex}
                          content={`Fill with ${swatch.name}`}
                          side="top"
                          tone={tooltipTone}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateNode(record.id, { fillColor: swatch.hex });
                              setActiveTab(null);
                            }}
                            aria-label={`Fill with ${swatch.name}`}
                            className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                              resolvedSolidHex === swatch.hex
                                ? isDark
                                  ? 'ring-2 ring-offset-2 ring-white ring-offset-slate-900 scale-110'
                                  : 'ring-2 ring-offset-2 ring-slate-900 ring-offset-white scale-110'
                                : 'hover:scale-110'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          />
                        </Tooltip>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'icon' && (
                  <div className="w-[272px] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-medium ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        Topic Icon (Lucide)
                      </span>
                      {record.icon && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateNode(record.id, { icon: null });
                            setActiveTab(null);
                          }}
                          className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        value={iconQuery}
                        onChange={(e) => setIconQuery(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Escape') setActiveTab(null);
                        }}
                        placeholder="Search icon (e.g., rocket, data)..."
                        className={`w-full pl-8 pr-2.5 py-1.5 text-xs border rounded-lg focus:outline-none focus:border-blue-500 ${
                          isDark
                            ? 'bg-slate-950/70 border-white/15 text-slate-100'
                            : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>

                    <div className="grid grid-cols-6 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                      {filteredIcons.map((item) => {
                        const ItemIcon = item.Icon;
                        const active = record.icon === item.id;
                        return (
                          <Tooltip
                            key={item.id}
                            content={item.label}
                            side="top"
                            tone={tooltipTone}
                          >
                            <button
                              type="button"
                              aria-label={item.label}
                              onClick={() => {
                                onUpdateNode(record.id, { icon: item.id });
                                setActiveTab(null);
                              }}
                              className={`p-2 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                                active
                                  ? 'border-blue-500 bg-blue-500/20 text-blue-500'
                                  : isDark
                                  ? 'border-transparent hover:border-white/15 hover:bg-white/10 text-slate-200'
                                  : 'border-transparent hover:border-slate-200 hover:bg-slate-100 text-slate-700'
                              }`}
                            >
                              <ItemIcon className="w-4 h-4" />
                            </button>
                          </Tooltip>
                        );
                      })}
                      {filteredIcons.length === 0 && (
                        <div className="col-span-6 py-4 text-center text-xs text-slate-500">
                          No icons found
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'link' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[11px] font-medium ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        Attached Link
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab(null)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="url"
                      autoFocus
                      maxLength={500}
                      value={linkDraft}
                      onChange={(e) => setLinkDraft(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') saveLink();
                        if (e.key === 'Escape') setActiveTab(null);
                      }}
                      placeholder="https://..."
                      className={`w-full px-2.5 py-1.5 text-xs border rounded-lg focus:outline-none focus:border-blue-500 ${
                        isDark
                          ? 'bg-slate-950/60 border-white/15 text-slate-100'
                          : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                    {linkError && (
                      <p className="text-[11px] text-rose-500">{linkError}</p>
                    )}
                    <div className="flex items-center justify-end gap-1.5">
                      {record.link && (
                        <button
                          type="button"
                          onClick={() => {
                            setLinkDraft('');
                            onUpdateNode(record.id, { link: undefined });
                            setActiveTab(null);
                          }}
                          className="px-2.5 py-1 text-xs text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={saveLink}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'note' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[11px] font-medium ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        Topic Note
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab(null)}
                        className="text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      autoFocus
                      maxLength={2000}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Escape') setActiveTab(null);
                      }}
                      placeholder="Add details, context, or decisions..."
                      className={`w-full px-2.5 py-1.5 text-xs border rounded-lg focus:outline-none focus:border-blue-500 ${
                        isDark
                          ? 'bg-slate-950/60 border-white/15 text-slate-100'
                          : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={saveNote}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div
            className={`flex items-center gap-0.5 px-1.5 py-1 rounded-2xl backdrop-blur-xl border shadow-xl ${
              isDark
                ? 'bg-slate-900/88 border-white/15 text-slate-200'
                : 'bg-white/96 border-slate-200/90 text-slate-700'
            }`}
          >
            {isGroupSelection && (
              <span className="px-2 text-xs font-medium whitespace-nowrap">
                {selectionSize} topics selected
              </span>
            )}
            <Tooltip content="Edit text" shortcut="F2" side="top" tone={tooltipTone}>
              <button
                type="button"
                onClick={() => onStartEdit(record.id)}
                aria-label="Edit text"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
                }`}
              >
                <Pencil className="w-4 h-4" />
              </button>
            </Tooltip>

            {!isRoot && (
              <Tooltip content="Border & branch color" side="top" tone={tooltipTone}>
                <button
                  type="button"
                  onClick={() => setActiveTab((t) => (t === 'color' ? null : 'color'))}
                  aria-label="Border & branch color"
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    activeTab === 'color'
                      ? 'bg-blue-500/15 text-blue-500'
                      : isDark
                      ? 'hover:bg-white/10'
                      : 'hover:bg-slate-100'
                  }`}
                >
                  <Paintbrush className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            <Tooltip content="Fill color" side="top" tone={tooltipTone}>
              <button
                type="button"
                onClick={() => setActiveTab((t) => (t === 'fill' ? null : 'fill'))}
                aria-label="Fill color"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  activeTab === 'fill' || Boolean(record.fillColor)
                    ? 'bg-blue-500/15 text-blue-500'
                    : isDark
                    ? 'hover:bg-white/10'
                    : 'hover:bg-slate-100'
                }`}
              >
                <PaintBucket className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip content="Choose icon" side="top" tone={tooltipTone}>
              <button
                type="button"
                onClick={() => setActiveTab((t) => (t === 'icon' ? null : 'icon'))}
                aria-label="Choose icon"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  activeTab === 'icon' || record.icon
                    ? 'bg-blue-500/15 text-blue-500'
                    : isDark
                    ? 'hover:bg-white/10'
                    : 'hover:bg-slate-100'
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip content="Add link" side="top" tone={tooltipTone}>
              <button
                type="button"
                onClick={() => setActiveTab((t) => (t === 'link' ? null : 'link'))}
                aria-label="Add link"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  activeTab === 'link' || record.link
                    ? 'bg-blue-500/15 text-blue-500'
                    : isDark
                    ? 'hover:bg-white/10'
                    : 'hover:bg-slate-100'
                }`}
              >
                <Link2 className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip content="Add note" side="top" tone={tooltipTone}>
              <button
                type="button"
                onClick={() => setActiveTab((t) => (t === 'note' ? null : 'note'))}
                aria-label="Add note"
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  activeTab === 'note' || record.note
                    ? 'bg-blue-500/15 text-blue-500'
                    : isDark
                    ? 'hover:bg-white/10'
                    : 'hover:bg-slate-100'
                }`}
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            </Tooltip>

            {hasCollapseBtn && !isGroupSelection && (
              <Tooltip
                content={record.collapsed ? 'Expand branches' : 'Collapse branches'}
                side="top"
                tone={tooltipTone}
              >
                <button
                  type="button"
                  onClick={() => onToggleCollapse(record.id)}
                  aria-label={record.collapsed ? 'Expand branches' : 'Collapse branches'}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-white/10' : 'hover:bg-slate-100'
                  }`}
                >
                  <ChevronsDownUp className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            {!isRoot && !isGroupSelection && (
              <>
                <div
                  className={`w-px h-5 mx-0.5 ${
                    isDark ? 'bg-white/10' : 'bg-slate-200'
                  }`}
                />
                <Tooltip content="Delete topic" shortcut="Del" side="top" tone={tooltipTone}>
                  <button
                    type="button"
                    onClick={() => onDeleteNode(record.id)}
                    aria-label="Delete topic"
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </Tooltip>
              </>
            )}
          </div>
        </motion.div>
      </NodeToolbar>

      <div
        className={containerClass}
        style={containerStyle}
        onClick={(e) => {
          if (!e.shiftKey && !e.ctrlKey && !e.metaKey) return;
          if (e.target instanceof Element && e.target.closest('button, a, input, textarea')) return;
          e.preventDefault();
          e.stopPropagation();
          onExtendSelection(record.id, e.shiftKey);
        }}
        onDoubleClick={(e) => {
          if (!canEdit || e.shiftKey || e.ctrlKey || e.metaKey) return;
          e.stopPropagation();
          onStartEdit(record.id);
        }}
      >
        <Handle type="target" position={Position.Left} id="target-left" />
        <Handle type="target" position={Position.Right} id="target-right" />
        <Handle type="source" position={Position.Left} id="source-left" />
        <Handle type="source" position={Position.Right} id="source-right" />

        {/* Live remote collaborator badge */}
        {activeRemote && (
          <div
            className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md text-[10px] font-semibold text-white whitespace-nowrap shadow-xs pointer-events-none"
            style={{ backgroundColor: activeRemote.color }}
          >
            {activeRemote.editingNodeId === record.id
              ? `${activeRemote.displayName} editing`
              : activeRemote.displayName}
          </div>
        )}

        <div className="flex items-center gap-2">
          {NodeIcon && (
            <NodeIcon
              className="w-4 h-4 shrink-0"
              style={{
                color: isSolidFill
                  ? solidUsesDarkText
                    ? '#0F172A'
                    : '#FFFFFF'
                  : record.color,
              }}
            />
          )}

          {isEditing ? (
            <textarea
              ref={inputRef}
              autoFocus
              value={draftText}
              placeholder="Topic name..."
              maxLength={300}
              rows={1}
              onChange={(e) => setDraftText(e.target.value)}
              onBlur={commit}
              onKeyDown={handleKeyDown}
              onClick={(e) => e.stopPropagation()}
              className={`w-full min-w-[116px] resize-none bg-transparent outline-none text-sm leading-snug ${
                isRoot ? 'font-display font-semibold' : 'font-medium'
              } ${
                isSolidFill
                  ? solidUsesDarkText
                    ? 'placeholder:text-slate-600/70'
                    : 'placeholder:text-white/60'
                  : isDark
                  ? 'placeholder:text-slate-500'
                  : 'placeholder:text-slate-400'
              }`}
            />
          ) : (
            <span
              className={`text-sm leading-snug break-words ${
                isRoot
                  ? 'font-display font-semibold text-[15px]'
                  : depth === 1
                  ? 'font-semibold'
                  : 'font-medium text-[13px]'
              }`}
            >
              {renderHighlightedText(
                record.text,
                searchQuery,
                Boolean(isActiveSearchMatch),
                isSolidFill,
                isDark
              )}
            </span>
          )}

          {(record.note || safeLink) && !isEditing && (
            <div className="flex items-center gap-1 ml-0.5 shrink-0">
              {record.note && (
                <Tooltip
                  content="Topic note"
                  description={record.note}
                  side="top"
                  tone={tooltipTone}
                >
                  <span
                    className={
                      isSolidFill
                        ? solidUsesDarkText
                          ? 'text-slate-800/80'
                          : 'text-white/85'
                        : 'text-slate-400'
                    }
                  >
                    <FileText className="w-3.5 h-3.5" />
                  </span>
                </Tooltip>
              )}
              {safeLink && (
                <Tooltip
                  content="Open attached link"
                  description={safeLink}
                  side="top"
                  tone={tooltipTone}
                >
                  <a
                    href={safeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className={`hover:opacity-80 ${
                      isSolidFill
                        ? solidUsesDarkText
                          ? 'text-slate-900'
                          : 'text-white/95'
                        : 'text-blue-500'
                    }`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </Tooltip>
              )}
            </div>
          )}
        </div>

        {/* Collapse / Expand toggle: circle with center dot when collapsed, hollow circle when expanded */}
        {hasCollapseBtn && (
          <div
            className={`nodrag nopan absolute top-1/2 -translate-y-1/2 z-10 ${
              record.side === 'left' ? '-left-2.5' : '-right-2.5'
            }`}
          >
            <Tooltip
              content={
                record.collapsed
                  ? `Expand branch (+${childCount})`
                  : 'Collapse branch'
              }
              side="top"
              tone={tooltipTone}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCollapse(record.id);
                }}
                aria-label={
                  record.collapsed
                    ? `Expand branch (+${childCount})`
                    : 'Collapse branch'
                }
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shadow-xs transition-transform hover:scale-125 cursor-pointer ${
                  isDark ? 'bg-slate-900' : 'bg-white'
                }`}
                style={{ borderColor: record.color }}
              >
                {record.collapsed && (
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: record.color }}
                  />
                )}
              </button>
            </Tooltip>
          </div>
        )}

        {/* Right-side quick + button: hidden when another topic is being named/edited */}
        {showRightAdd && (
          <div
            className={`nodrag nopan absolute top-1/2 -translate-y-1/2 z-20 ${
              hasCollapseBtn ? 'left-[calc(100%+16px)]' : 'left-full ml-2.5'
            } flex items-center gap-2 ${
              showSingleTopicActions && !isEditing
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
            } transition-opacity`}
          >
            <Tooltip content="Add child topic" shortcut="Tab" side="top" tone={tooltipTone}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddChild(record.id);
                }}
                aria-label="Add child topic"
                className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md hover:bg-blue-500 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </Tooltip>
            {showSingleTopicActions && !isEditing && (
              <span
                className={`pointer-events-none hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg backdrop-blur-md border text-[11px] whitespace-nowrap shadow-sm ${
                  isDark
                    ? 'bg-slate-900/85 border-white/10 text-slate-300'
                    : 'bg-white/95 border-slate-200 text-slate-600'
                }`}
              >
                <kbd
                  className={`font-mono font-semibold ${
                    isDark ? 'text-white' : 'text-slate-800'
                  }`}
                >
                  Tab
                </kbd>
                <span>{isRoot ? 'child' : 'subtopic'}</span>
              </span>
            )}
          </div>
        )}

        {/* Left-side quick + button */}
        {showLeftAdd && (
          <div
            className={`nodrag nopan absolute top-1/2 -translate-y-1/2 z-20 ${
              hasCollapseBtn ? 'right-[calc(100%+18px)]' : 'right-full mr-2.5'
            } flex items-center gap-2 ${
              showSingleTopicActions && !isEditing
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
            } transition-opacity`}
          >
            {showSingleTopicActions && !isEditing && (
              <span
                className={`pointer-events-none hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg backdrop-blur-md border text-[11px] whitespace-nowrap shadow-sm ${
                  isDark
                    ? 'bg-slate-900/85 border-white/10 text-slate-300'
                    : 'bg-white/95 border-slate-200 text-slate-600'
                }`}
              >
                <kbd
                  className={`font-mono font-semibold ${
                    isDark ? 'text-white' : 'text-slate-800'
                  }`}
                >
                  Tab
                </kbd>
                <span>subtopic</span>
              </span>
            )}
            <Tooltip content="Add child topic" shortcut="Tab" side="top" tone={tooltipTone}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddChild(record.id);
                }}
                aria-label="Add child topic"
                className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md hover:bg-blue-500 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </Tooltip>
          </div>
        )}

        {/* Bottom quick + button for sibling topic (never rendered on root, hidden while naming/editing) */}
        {canEdit && !isCreationLocked && showSingleTopicActions && !isEditing && !isRoot && (
          <div className="nodrag nopan absolute top-full mt-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            <Tooltip content="Add sibling topic" shortcut="Enter" side="bottom" tone={tooltipTone}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddSibling(record.id);
                }}
                aria-label="Add sibling topic"
                className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md hover:bg-blue-500 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </Tooltip>
            <span
              className={`pointer-events-none hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg backdrop-blur-md border text-[11px] whitespace-nowrap shadow-sm ${
                isDark
                  ? 'bg-slate-900/85 border-white/10 text-slate-300'
                  : 'bg-white/95 border-slate-200 text-slate-600'
              }`}
            >
              <kbd
                className={`font-mono font-semibold ${
                  isDark ? 'text-white' : 'text-slate-800'
                }`}
              >
                Enter
              </kbd>
              <span>sibling</span>
            </span>
          </div>
        )}
      </div>
    </>
  );
}

export const MindNodeComponent = memo(MindNodeComponentInner);
