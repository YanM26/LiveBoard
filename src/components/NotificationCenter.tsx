import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Bell,
  BellOff,
  CheckCheck,
  Folder,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AppNotification, NotificationType } from '../types/mindmap';
import { Tooltip } from './Tooltip';

export interface NotificationCenterProps {
  notifications: AppNotification[];
  unreadCount: number;
  focusMode: boolean;
  isInsideBoard?: boolean;
  onToggleFocusMode: () => void;
  onSelectNotification: (notification: AppNotification) => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDeleteNotification: (id: string) => void;
  onClearAll: () => void;
  tone?: 'dashboard' | 'canvas-dark' | 'canvas-light';
}

type FilterTab = 'all' | 'unread' | 'achievements' | 'collaboration';

function getNotificationTimeMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'object') {
    const obj = value as { toMillis?: () => number; seconds?: number };
    if (typeof obj.toMillis === 'function') return obj.toMillis();
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  }
  return 0;
}

function formatNotificationTime(value: unknown): string {
  const ms = getNotificationTimeMs(value);
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function getNotificationVisual(type: NotificationType) {
  switch (type) {
    case 'achievement_unlocked':
      return {
        icon: Award,
        accentClass: 'bg-amber-500/12 text-amber-500',
        actionHint: 'View 3D badge',
      };
    case 'board_member_joined':
      return {
        icon: UserPlus,
        accentClass: 'bg-emerald-500/12 text-emerald-500',
        actionHint: 'Open board',
      };
    case 'workspace_member_joined':
      return {
        icon: Folder,
        accentClass: 'bg-indigo-500/12 text-indigo-500',
        actionHint: 'Open workspace',
      };
    case 'board_live_join':
      return {
        icon: Users,
        accentClass: 'bg-sky-500/12 text-sky-500',
        actionHint: 'Live activity',
      };
    case 'role_changed':
      return {
        icon: ShieldCheck,
        accentClass: 'bg-violet-500/12 text-violet-500',
        actionHint: 'Open',
      };
    case 'access_revoked':
      return {
        icon: ShieldAlert,
        accentClass: 'bg-rose-500/12 text-rose-500',
        actionHint: null,
      };
  }
}

export function NotificationCenter({
  notifications,
  unreadCount,
  focusMode,
  isInsideBoard = false,
  onToggleFocusMode,
  onSelectNotification,
  onMarkRead,
  onMarkAllRead,
  onDeleteNotification,
  onClearAll,
  tone = 'dashboard',
}: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<FilterTab>('all');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filtered = useMemo(() => {
    return notifications.filter((item) => {
      if (tab === 'unread') return !item.read;
      if (tab === 'achievements') return item.type === 'achievement_unlocked';
      if (tab === 'collaboration') {
        return (
          item.type === 'board_member_joined' ||
          item.type === 'workspace_member_joined' ||
          item.type === 'board_live_join' ||
          item.type === 'role_changed' ||
          item.type === 'access_revoked'
        );
      }
      return true;
    });
  }, [notifications, tab]);

  const triggerClass =
    tone === 'dashboard'
      ? 'relative grid size-9 cursor-pointer place-items-center rounded-xl border border-dashboard-border/80 bg-dashboard-bg/70 text-dashboard-muted transition-colors hover:border-dashboard-border-hover hover:text-dashboard-text'
      : tone === 'canvas-dark'
      ? 'relative grid size-8 cursor-pointer place-items-center rounded-xl text-slate-200 transition-colors hover:bg-white/10 hover:text-white'
      : 'relative grid size-8 cursor-pointer place-items-center rounded-xl text-slate-600 transition-colors hover:bg-slate-900/8 hover:text-slate-900';

  const tooltipTone = tone === 'dashboard' ? 'system' : tone;

  const triggerLabel = focusMode
    ? unreadCount > 0
      ? `Notifications (${unreadCount} unread · Focus Mode on)`
      : 'Notifications (Focus Mode on)'
    : unreadCount > 0
    ? `Notifications (${unreadCount} unread)`
    : 'Notifications';

  return (
    <div ref={containerRef} className="relative">
      <Tooltip content={triggerLabel} side="bottom" tone={tooltipTone}>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={triggerLabel}
          aria-expanded={open}
          className={triggerClass}
        >
          {focusMode ? (
            <BellOff className="size-4 text-amber-500" />
          ) : (
            <Bell className="size-4" />
          )}
          {unreadCount > 0 && (
            <span className="pointer-events-none absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white shadow-xs tabular-nums">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </Tooltip>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-full z-50 mt-2 w-[min(390px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-dashboard-border bg-dashboard-surface text-dashboard-text shadow-2xl font-dashboard"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-dashboard-border px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="font-display text-sm font-semibold text-dashboard-text">
                  Notifications
                </h3>
                {unreadCount > 0 && (
                  <span className="text-xs font-semibold tabular-nums text-dashboard-accent">
                    {unreadCount} unread
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    title="Mark all as read"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
                  >
                    <CheckCheck className="size-3.5" />
                    <span>Mark read</span>
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    title="Clear all notifications"
                    className="grid size-7 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-danger-text"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="grid size-7 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>

            {/* Focus Mode Control */}
            <div className="flex items-center justify-between gap-3 border-b border-dashboard-border bg-dashboard-bg/65 px-4 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-dashboard-text">
                  <BellOff className="size-3.5 text-amber-500 shrink-0" />
                  <span>Focus Mode</span>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-dashboard-muted">
                  {focusMode
                    ? 'Popups & achievement modals are silenced and saved here.'
                    : isInsideBoard
                    ? 'Achievements are automatically saved here while editing.'
                    : 'Silence live popups and defer achievement modals for later.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={focusMode}
                aria-label="Toggle Focus Mode"
                onClick={onToggleFocusMode}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  focusMode ? 'bg-amber-500' : 'bg-dashboard-border-hover'
                }`}
              >
                <span
                  className={`inline-block size-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    focusMode ? 'translate-x-[18px]' : 'translate-x-[3px]'
                  }`}
                />
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 border-b border-dashboard-border px-3 py-2">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unread', label: 'Unread' },
                  { id: 'collaboration', label: 'Collab' },
                  { id: 'achievements', label: 'Badges' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    tab === item.id
                      ? 'bg-dashboard-active text-dashboard-accent'
                      : 'text-dashboard-muted hover:bg-dashboard-raised hover:text-dashboard-text'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Notification Feed */}
            <div className="max-h-[360px] overflow-y-auto divide-y divide-dashboard-border/70">
              {filtered.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <div className="mx-auto mb-2.5 grid size-10 place-items-center rounded-xl bg-dashboard-bg text-dashboard-muted">
                    <Bell className="size-4.5" />
                  </div>
                  <p className="text-xs font-semibold text-dashboard-text">
                    {tab === 'unread'
                      ? 'All caught up'
                      : tab === 'achievements'
                      ? 'No saved badge alerts'
                      : 'No notifications yet'}
                  </p>
                  <p className="mt-1 text-[11px] text-dashboard-muted">
                    {tab === 'achievements'
                      ? 'Achievements earned while focused will appear here to view anytime.'
                      : 'Collaborator joins, permission updates, and badges will appear here.'}
                  </p>
                </div>
              ) : (
                filtered.map((item) => {
                  const visual = getNotificationVisual(item.type);
                  const Icon = visual.icon;
                  const canOpen =
                    item.type === 'achievement_unlocked' ||
                    (item.type !== 'access_revoked' && Boolean(item.targetId));

                  return (
                    <div
                      key={item.id}
                      className={`group relative flex items-start gap-3 px-4 py-3 transition-colors ${
                        item.read
                          ? 'bg-dashboard-surface hover:bg-dashboard-bg/70'
                          : 'bg-dashboard-active/35 hover:bg-dashboard-active/55'
                      }`}
                    >
                      <div
                        className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl ${visual.accentClass}`}
                      >
                        <Icon className="size-4" />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (canOpen) {
                            onSelectNotification(item);
                            setOpen(false);
                          } else if (!item.read) {
                            onMarkRead(item.id);
                          }
                        }}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold leading-snug text-dashboard-text">
                            {item.title}
                          </p>
                          {!item.read && (
                            <span
                              className="mt-1 size-2 shrink-0 rounded-full bg-dashboard-accent"
                              aria-label="Unread"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs leading-relaxed text-dashboard-muted">
                          {item.message}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 text-[11px] text-dashboard-muted/85">
                          <span>{formatNotificationTime(item.createdAt)}</span>
                          {visual.actionHint && canOpen && (
                            <>
                              <span>·</span>
                              <span className="font-medium text-dashboard-accent">
                                {visual.actionHint}
                              </span>
                            </>
                          )}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNotification(item.id);
                        }}
                        aria-label="Dismiss notification"
                        className="mt-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-dashboard-muted opacity-0 transition-opacity hover:bg-dashboard-raised hover:text-dashboard-danger-text group-hover:opacity-100 focus:opacity-100"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
