import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Cloud,
  CloudOff,
  Loader2,
  Moon,
  Network,
  Palette,
  Presentation,
  Redo2,
  Share2,
  Sun,
  Undo2,
  Waypoints,
} from 'lucide-react';
import { CANVAS_THEME_PRESETS, type CanvasThemePreset } from '../lib/canvasThemes';
import { defaultPixelAvatar } from '../lib/pixelAvatar';
import type { BoardType, CollaboratorPresence, MindMapTheme } from '../types/mindmap';
import { BrandLogo } from './BrandLogo';
import { NotificationCenter, type NotificationCenterProps } from './NotificationCenter';
import { PixelAvatar } from './PixelAvatar';
import { Tooltip } from './Tooltip';

export type WorkspaceSyncState = 'saved' | 'pending' | 'saving' | 'error';

export interface WorkspaceTopHeaderProps {
  boardType: BoardType;
  title: string;
  canEdit: boolean;
  onBack: () => void;
  onRenameTitle: (nextTitle: string) => void | Promise<void>;
  syncState: WorkspaceSyncState;
  lastSavedDescription: string;
  onRetrySave: () => void;
  themePreset: CanvasThemePreset;
  currentTheme: MindMapTheme;
  onSelectTheme: (nextTheme: MindMapTheme) => void;
  remoteUsers: CollaboratorPresence[];
  wsConnected?: boolean;
  followingClientId?: string | null;
  onToggleFollowUser?: (clientId: string) => void;
  leftExtraSlot?: ReactNode;
  canUndo: boolean;
  canRedo: boolean;
  undoShortcut?: string;
  redoShortcut?: string;
  onUndo: () => void;
  onRedo: () => void;
  rightToolsSlot?: ReactNode;
  onShare: () => void;
  notificationProps: Omit<NotificationCenterProps, 'tone' | 'isInsideBoard'>;
  closeMenusTrigger?: number;
  onBackgroundMenuOpenChange?: (open: boolean) => void;
  isDemoMode?: boolean;
  docked?: boolean;
}

const BOARD_TYPE_META: Record<
  BoardType,
  {
    label: string;
    renameLabel: string;
    lightBadgeClass: string;
    darkBadgeClass: string;
  }
> = {
  mindmap: {
    label: 'Mind Map',
    renameLabel: 'Rename mind map',
    lightBadgeClass: 'bg-[#00305B]/10 text-[#00305B]',
    darkBadgeClass: 'bg-[#79AEDE]/20 text-[#B5DCFF]',
  },
  whiteboard: {
    label: 'Flexge Live Board',
    renameLabel: 'Rename lesson',
    lightBadgeClass: 'bg-[#14B8A6]/12 text-[#0F766E]',
    darkBadgeClass: 'bg-[#14B8A6]/18 text-[#2DD4BF]',
  },
  processflow: {
    label: 'Process Flow',
    renameLabel: 'Rename process flow',
    lightBadgeClass: 'bg-[#F59E0B]/15 text-[#B45309]',
    darkBadgeClass: 'bg-[#F59E0B]/20 text-[#FBBF24]',
  },
};

export function WorkspaceTopHeader({
  boardType,
  title,
  canEdit,
  onBack,
  onRenameTitle,
  syncState,
  lastSavedDescription,
  onRetrySave,
  themePreset,
  currentTheme,
  onSelectTheme,
  remoteUsers,
  wsConnected = true,
  followingClientId = null,
  onToggleFollowUser,
  leftExtraSlot,
  canUndo,
  canRedo,
  undoShortcut = 'Ctrl+Z',
  redoShortcut = 'Ctrl+Shift+Z',
  onUndo,
  onRedo,
  rightToolsSlot,
  onShare,
  notificationProps,
  closeMenusTrigger,
  onBackgroundMenuOpenChange,
  isDemoMode = false,
  docked = false,
}: WorkspaceTopHeaderProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(title);
  const [showBgMenu, setShowBgMenu] = useState(false);
  const bgMenuRef = useRef<HTMLDivElement>(null);

  const lastLightThemeRef = useRef<MindMapTheme>('paper');
  const lastDarkThemeRef = useRef<MindMapTheme>('slate');

  const isDarkCanvas = themePreset.mode === 'dark';
  const canvasTooltipTone = isDarkCanvas ? 'canvas-dark' : 'canvas-light';
  const boardMeta = BOARD_TYPE_META[boardType];

  const lightPresets = useMemo(
    () => CANVAS_THEME_PRESETS.filter((preset) => preset.mode === 'light'),
    []
  );
  const darkPresets = useMemo(
    () => CANVAS_THEME_PRESETS.filter((preset) => preset.mode === 'dark'),
    []
  );

  useEffect(() => {
    if (!editingTitle) {
      setTitleDraft(title);
    }
  }, [editingTitle, title]);

  useEffect(() => {
    if (themePreset.mode === 'light') {
      lastLightThemeRef.current = themePreset.id;
    } else {
      lastDarkThemeRef.current = themePreset.id;
    }
  }, [themePreset.id, themePreset.mode]);

  useEffect(() => {
    if (closeMenusTrigger !== undefined && closeMenusTrigger > 0) {
      setShowBgMenu(false);
    }
  }, [closeMenusTrigger]);

  useEffect(() => {
    onBackgroundMenuOpenChange?.(showBgMenu);
  }, [onBackgroundMenuOpenChange, showBgMenu]);

  useEffect(() => {
    if (!showBgMenu) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !bgMenuRef.current?.contains(event.target)) {
        setShowBgMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowBgMenu(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showBgMenu]);

  const handleCommitTitle = () => {
    setEditingTitle(false);
    if (!canEdit) return;
    const clean = titleDraft.trim().slice(0, 120);
    if (!clean || clean === title) {
      setTitleDraft(title);
      return;
    }
    void onRenameTitle(clean);
  };

  const handleQuickToggleMode = () => {
    const nextTheme = isDarkCanvas ? lastLightThemeRef.current : lastDarkThemeRef.current;
    onSelectTheme(nextTheme);
  };

  const renderBoardTypeIcon = () => {
    switch (boardType) {
      case 'whiteboard':
        return <BrandLogo className="size-4.5" />;
      case 'processflow':
        return <Waypoints className="size-3.5" />;
      default:
        return <Network className="size-3.5" />;
    }
  };

  return (
    <header
      className={
        docked
          ? `relative z-30 flex h-13 shrink-0 items-center justify-between gap-3 border-b px-3.5 transition-colors ${
              isDarkCanvas
                ? 'border-[#164B7B]/60 bg-[#001D37] text-[#FEFEFE]'
                : 'border-[#E2E8F0] bg-[#FEFEFE] text-[#00305B]'
            }`
          : 'pointer-events-none fixed inset-x-4 top-4 z-30 flex items-center justify-between gap-3 sm:gap-4'
      }
    >
      {/* Top-Left Board Identity */}
      <motion.div
        initial={{ opacity: 0, y: docked ? 0 : -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className={
          docked
            ? 'flex min-w-0 items-center gap-2'
            : `pointer-events-auto flex max-w-[66vw] items-center gap-2 rounded-2xl border px-2.5 py-1.5 backdrop-blur-xl ${themePreset.islandClass}`
        }
      >
        <Tooltip content="Back to boards" side="bottom" tone={canvasTooltipTone}>
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to boards"
            className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl p-1.5 transition-colors ${themePreset.hoverClass}`}
          >
            <ArrowLeft className="size-4" />
          </button>
        </Tooltip>

        <span
          aria-label={boardMeta.label}
          title={boardMeta.label}
          className={`hidden size-7 shrink-0 place-items-center rounded-lg sm:grid ${
            isDarkCanvas ? boardMeta.darkBadgeClass : boardMeta.lightBadgeClass
          }`}
        >
          {renderBoardTypeIcon()}
        </span>

        <div className="flex min-w-0 items-center gap-1.5">
          {editingTitle && canEdit ? (
            <input
              type="text"
              autoFocus
              maxLength={120}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={handleCommitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCommitTitle();
                if (e.key === 'Escape') {
                  setTitleDraft(title);
                  setEditingTitle(false);
                }
              }}
              className="min-w-[140px] max-w-[220px] rounded-md border border-[#753FE5] bg-transparent px-1.5 py-0.5 font-display text-sm font-semibold focus:outline-none"
            />
          ) : (
            <Tooltip
              content={canEdit ? boardMeta.renameLabel : title}
              description={canEdit ? 'Click to edit title' : undefined}
              side="bottom"
              tone={canvasTooltipTone}
              wrapperClassName="inline-flex min-w-0"
            >
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => {
                  if (!canEdit) return;
                  setTitleDraft(title);
                  setEditingTitle(true);
                }}
                className={`max-w-[170px] truncate text-left font-display text-sm font-semibold transition-colors sm:max-w-[220px] ${
                  canEdit ? 'cursor-pointer hover:text-[#0F766E] dark:hover:text-[#2DD4BF]' : 'cursor-default'
                }`}
              >
                {title}
              </button>
            </Tooltip>
          )}

          {!canEdit && (
            <span
              className={`hidden whitespace-nowrap text-xs font-medium sm:inline ${themePreset.mutedTextClass}`}
            >
              · View only
            </span>
          )}
        </div>

        {/* Optional Board-Specific Slot (e.g., Whiteboard Multi-Page Switcher) */}
        {leftExtraSlot && (
          <div className="flex shrink-0 items-center border-l border-current/15 pl-2">
            {leftExtraSlot}
          </div>
        )}

        {/* Standardized Icon-Only Cloud Sync Indicator */}
        <div className="inline-flex shrink-0 items-center border-l border-current/15 pl-2">
          {syncState === 'error' ? (
            <Tooltip
              content="Sync failed"
              description="Click to retry saving changes"
              side="bottom"
              tone={canvasTooltipTone}
            >
              <button
                type="button"
                onClick={onRetrySave}
                aria-label="Sync failed, click to retry"
                className="inline-flex cursor-pointer items-center justify-center rounded-xl p-1.5 text-rose-500 transition-colors hover:bg-rose-500/15"
              >
                <CloudOff className="size-4" />
              </button>
            </Tooltip>
          ) : syncState === 'pending' ? (
            <Tooltip
              content="Pending sync"
              description="Saves automatically · Click to save now"
              side="bottom"
              tone={canvasTooltipTone}
            >
              <button
                type="button"
                onClick={onRetrySave}
                aria-label="Pending changes, click to save now"
                className="inline-flex cursor-pointer items-center justify-center rounded-xl p-1.5 text-amber-500 transition-colors hover:bg-amber-500/15"
              >
                <Cloud className="size-4" />
              </button>
            </Tooltip>
          ) : syncState === 'saving' ? (
            <Tooltip
              content="Saving changes..."
              description={lastSavedDescription}
              side="bottom"
              tone={canvasTooltipTone}
            >
              <span
                aria-label="Saving changes"
                className="inline-flex items-center justify-center rounded-xl p-1.5"
              >
                <Loader2 className="size-4 animate-spin text-[#753FE5]" />
              </span>
            </Tooltip>
          ) : (
            <Tooltip
              content={isDemoMode ? 'Saved locally (Demo)' : 'Saved to cloud'}
              description={lastSavedDescription}
              side="bottom"
              tone={canvasTooltipTone}
            >
              <span
                aria-label={isDemoMode ? 'Saved locally in demo' : 'Saved to cloud'}
                className="inline-flex items-center justify-center rounded-xl p-1.5"
              >
                <Cloud className="size-4 text-[#14B8A6]" />
              </span>
            </Tooltip>
          )}
        </div>

        {/* Remote Collaborators Only (User's Own Avatar Removed During Editing) */}
        {remoteUsers.length > 0 && (
          <div className="flex shrink-0 items-center gap-1.5 border-l border-current/15 pl-2">
            <div className="flex items-center -space-x-1.5">
              {remoteUsers.slice(0, 5).map((peer) => {
                const isFollowing = followingClientId === peer.clientId;
                const peerAvatar = peer.avatar ?? defaultPixelAvatar(peer.uid);
                if (onToggleFollowUser) {
                  return (
                    <Tooltip
                      key={peer.clientId}
                      content={
                        isFollowing
                          ? `Following ${peer.displayName}`
                          : `Follow ${peer.displayName}`
                      }
                      description={
                        isFollowing
                          ? 'Click again or pan canvas to stop'
                          : 'Click to follow live on canvas'
                      }
                      side="bottom"
                      tone={canvasTooltipTone}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleFollowUser(peer.clientId)}
                        aria-label={
                          isFollowing
                            ? `Stop following ${peer.displayName}`
                            : `Follow ${peer.displayName} on canvas`
                        }
                        aria-pressed={isFollowing}
                        className={`relative flex size-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 ${
                          isDarkCanvas ? 'bg-slate-900' : 'bg-slate-100'
                        } ${
                          isFollowing
                            ? 'z-10 scale-110 ring-2 ring-offset-1'
                            : 'hover:z-10 hover:scale-110'
                        }`}
                        style={{
                          borderColor: peer.color,
                          boxShadow: isFollowing ? `0 0 0 2px ${peer.color}66` : undefined,
                        }}
                      >
                        <PixelAvatar avatar={peerAvatar} size={28} circular trackPointer={false} />
                      </button>
                    </Tooltip>
                  );
                }
                return (
                  <Tooltip
                    key={peer.clientId}
                    content={`${peer.displayName} (Live)`}
                    side="bottom"
                    tone={canvasTooltipTone}
                  >
                    <div
                      className={`relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 ${
                        isDarkCanvas ? 'bg-slate-900' : 'bg-slate-100'
                      }`}
                      style={{ borderColor: peer.color }}
                    >
                      <PixelAvatar avatar={peerAvatar} size={28} circular trackPointer={false} />
                    </div>
                  </Tooltip>
                );
              })}
            </div>
            <span className="whitespace-nowrap text-[11px] tabular-nums opacity-75">
              {wsConnected ? `${remoteUsers.length + 1}` : '...'}
            </span>
          </div>
        )}
      </motion.div>

      {/* Top-Right Controls */}
      <motion.div
        initial={{ opacity: 0, y: docked ? 0 : -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="pointer-events-auto flex shrink-0 items-center gap-2"
      >
        {/* History Group (Undo / Redo) */}
        {canEdit && (
          <div
            className={
              docked
                ? 'flex items-center gap-0.5'
                : `flex items-center gap-0.5 rounded-2xl border px-1.5 py-1.5 backdrop-blur-xl ${themePreset.islandClass}`
            }
          >
            <Tooltip content="Undo" shortcut={undoShortcut} side="bottom" tone={canvasTooltipTone}>
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                aria-label="Undo"
                className={`cursor-pointer rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${themePreset.hoverClass}`}
              >
                <Undo2 className="size-4" />
              </button>
            </Tooltip>
            <Tooltip content="Redo" shortcut={redoShortcut} side="bottom" tone={canvasTooltipTone}>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                aria-label="Redo"
                className={`cursor-pointer rounded-xl p-2 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${themePreset.hoverClass}`}
              >
                <Redo2 className="size-4" />
              </button>
            </Tooltip>
          </div>
        )}

        {docked && canEdit && (
          <span className="h-5 w-px bg-current opacity-15" aria-hidden="true" />
        )}

        {/* Format Tools + Standardized Background Picker + Share + Notifications */}
        <div
          className={
            docked
              ? 'flex items-center gap-1.5'
              : `flex items-center gap-1.5 rounded-2xl border p-1.5 backdrop-blur-xl ${themePreset.islandClass}`
          }
        >
          {rightToolsSlot}

          {/* Quick Light / Dark Canvas Mode Toggle */}
          <Tooltip
            content={isDarkCanvas ? 'Switch canvas to light' : 'Switch canvas to dark'}
            side="bottom"
            tone={canvasTooltipTone}
          >
            <button
              type="button"
              onClick={handleQuickToggleMode}
              aria-label={isDarkCanvas ? 'Switch canvas to light' : 'Switch canvas to dark'}
              className={`cursor-pointer rounded-xl p-2 transition-colors ${themePreset.hoverClass}`}
            >
              {isDarkCanvas ? (
                <Sun className="size-4 text-amber-400" />
              ) : (
                <Moon className="size-4 text-slate-700" />
              )}
            </button>
          </Tooltip>

          {/* Standardized Visual Thumbnail Canvas Background Picker */}
          <div ref={bgMenuRef} className="relative flex items-center">
            <Tooltip
              content="Canvas background"
              description={`Current: ${themePreset.label}`}
              side="bottom"
              tone={canvasTooltipTone}
            >
              <button
                type="button"
                onClick={() => setShowBgMenu((open) => !open)}
                aria-label="Canvas background options"
                aria-expanded={showBgMenu}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2 py-2 transition-colors ${
                  showBgMenu
                    ? 'bg-[#753FE5]/15 text-[#753FE5] dark:text-[#A28EF7]'
                    : themePreset.hoverClass
                }`}
              >
                <Palette className="size-4" />
                <span
                  className="size-3 shrink-0 rounded-full border"
                  style={{
                    backgroundColor: themePreset.bgColor,
                    borderColor: themePreset.previewBorder,
                  }}
                />
              </button>
            </Tooltip>

            <AnimatePresence>
              {showBgMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.14 }}
                  className={`absolute right-0 top-full z-40 mt-2.5 w-64 space-y-3 rounded-2xl border p-3.5 backdrop-blur-xl ${themePreset.popoverClass}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Canvas Background</span>
                    <span className="text-[11px] opacity-65">{themePreset.label}</span>
                  </div>

                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold opacity-60">Light</div>
                    <div className="grid grid-cols-3 gap-2">
                      {lightPresets.map((preset) => {
                        const active = currentTheme === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              onSelectTheme(preset.id);
                              setShowBgMenu(false);
                            }}
                            className={`group flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-1.5 transition-all ${
                              active
                                ? 'border-[#753FE5] ring-2 ring-[#753FE5]/20'
                                : 'border-transparent hover:border-slate-300/70'
                            }`}
                          >
                            <div
                              className="relative flex h-10 w-full items-center justify-center overflow-hidden rounded-lg border shadow-xs"
                              style={{
                                backgroundColor: preset.bgColor,
                                backgroundImage: preset.bgImage,
                                borderColor: preset.previewBorder,
                              }}
                            >
                              <div
                                className="size-2.5 rounded-full opacity-80"
                                style={{ backgroundColor: preset.dotColor }}
                              />
                            </div>
                            <span className="w-full truncate text-center text-[10px] font-medium">
                              {preset.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold opacity-60">Dark</div>
                    <div className="grid grid-cols-3 gap-2">
                      {darkPresets.map((preset) => {
                        const active = currentTheme === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              onSelectTheme(preset.id);
                              setShowBgMenu(false);
                            }}
                            className={`group flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-1.5 transition-all ${
                              active
                                ? 'border-[#753FE5] ring-2 ring-[#753FE5]/25'
                                : 'border-transparent hover:border-white/20'
                            }`}
                          >
                            <div
                              className="relative flex h-10 w-full items-center justify-center overflow-hidden rounded-lg border shadow-xs"
                              style={{
                                backgroundColor: preset.bgColor,
                                backgroundImage: preset.bgImage,
                                borderColor: preset.previewBorder,
                              }}
                            >
                              <div
                                className="size-2.5 rounded-full opacity-90"
                                style={{ backgroundColor: preset.dotColor }}
                              />
                            </div>
                            <span className="w-full truncate text-center text-[10px] font-medium">
                              {preset.shortLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {!isDemoMode && (
            <>
              <button
                type="button"
                onClick={onShare}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#00305B] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#164B7B] dark:bg-[#14B8A6] dark:text-[#001D37] dark:hover:bg-[#2DD4BF]"
              >
                <Share2 className="size-3.5" />
                <span className="hidden sm:inline">Share</span>
              </button>

              <NotificationCenter
                {...notificationProps}
                isInsideBoard
                tone={isDarkCanvas ? 'canvas-dark' : 'canvas-light'}
              />
            </>
          )}
        </div>
      </motion.div>
    </header>
  );
}
