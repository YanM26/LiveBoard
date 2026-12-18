import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Folder,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AppNotification, NotificationType } from '../types/mindmap';

export interface NotificationToastItem {
  id: string;
  notification: AppNotification;
}

interface NotificationToastStackProps {
  toasts: NotificationToastItem[];
  focusMode: boolean;
  onSelect: (notification: AppNotification) => void;
  onDismiss: (toastId: string) => void;
}

function getToastVisual(type: NotificationType) {
  switch (type) {
    case 'achievement_unlocked':
      return {
        icon: Award,
        accentClass: 'bg-amber-500/15 text-amber-500',
      };
    case 'board_member_joined':
      return {
        icon: UserPlus,
        accentClass: 'bg-emerald-500/15 text-emerald-500',
      };
    case 'workspace_member_joined':
      return {
        icon: Folder,
        accentClass: 'bg-indigo-500/15 text-indigo-500',
      };
    case 'board_live_join':
      return {
        icon: Users,
        accentClass: 'bg-sky-500/15 text-sky-500',
      };
    case 'role_changed':
      return {
        icon: ShieldCheck,
        accentClass: 'bg-violet-500/15 text-violet-500',
      };
    case 'access_revoked':
      return {
        icon: ShieldAlert,
        accentClass: 'bg-rose-500/15 text-rose-500',
      };
  }
}

export function NotificationToastStack({
  toasts,
  focusMode,
  onSelect,
  onDismiss,
}: NotificationToastStackProps) {
  if (focusMode || toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2 font-dashboard"
    >
      <AnimatePresence initial={false}>
        {toasts.map(({ id, notification }) => {
          const visual = getToastVisual(notification.type);
          const Icon = visual.icon;
          const actionable =
            notification.type === 'achievement_unlocked' ||
            (notification.type !== 'access_revoked' && Boolean(notification.targetId));

          return (
            <motion.div
              key={id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-dashboard-border bg-dashboard-surface/95 p-3.5 text-dashboard-text shadow-2xl backdrop-blur-xl"
            >
              <div
                className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl ${visual.accentClass}`}
              >
                <Icon className="size-4" />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (actionable) {
                    onSelect(notification);
                  }
                  onDismiss(id);
                }}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <p className="text-xs font-semibold leading-snug text-dashboard-text">
                  {notification.title}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-dashboard-muted">
                  {notification.message}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onDismiss(id)}
                aria-label="Dismiss alert"
                className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
              >
                <X className="size-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
