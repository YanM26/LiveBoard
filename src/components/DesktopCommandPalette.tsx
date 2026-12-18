import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  CornerDownLeft,
  Folder,
  LayoutGrid,
  MonitorDown,
  Moon,
  Plus,
  Presentation,
  Search,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import type { AppTheme } from '../hooks/useAppTheme';
import type { LessonTemplateId } from '../lib/lessonTemplates';
import type { MindMapMeta, WorkspaceMeta } from '../types/mindmap';

interface DesktopCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  maps: MindMapMeta[];
  workspaces: WorkspaceMeta[];
  activeMapId: string | null;
  appTheme: AppTheme;
  isInstalled: boolean;
  isMac: boolean;
  onOpenMap: (mapId: string) => void;
  onSelectWorkspace: (workspaceId: string | null) => void;
  onCreateLesson: (templateId?: LessonTemplateId) => void;
  onToggleTheme: () => void;
  onOpenProfile: (tab: 'details' | 'achievements' | 'account') => void;
  onOpenDesktopInstall: () => void;
}

interface PaletteEntry {
  id: string;
  section: 'Actions' | 'Lessons' | 'Classes';
  label: string;
  subtitle?: string;
  keywords: string;
  icon:
    | 'lesson'
    | 'folder'
    | 'dashboard'
    | 'theme'
    | 'profile'
    | 'badges'
    | 'install'
    | 'new-lesson';
  color?: string;
  shortcut?: string;
  onSelect: () => void;
}

export function DesktopCommandPalette({
  open,
  onClose,
  maps,
  workspaces,
  activeMapId,
  appTheme,
  isInstalled,
  isMac,
  onOpenMap,
  onSelectWorkspace,
  onCreateLesson,
  onToggleTheme,
  onOpenProfile,
  onOpenDesktopInstall,
}: DesktopCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const actions: PaletteEntry[] = [
      {
        id: 'action:new-lesson',
        section: 'Actions',
        label: 'New English Lesson (At the Café)',
        subtitle: 'Create a 5-slide interactive ESL whiteboard deck',
        keywords: 'new create lesson whiteboard slides english esl cafe',
        icon: 'new-lesson',
        onSelect: () => {
          onClose();
          onCreateLesson('cafe-conversation');
        },
      },
      {
        id: 'action:new-grammar-lesson',
        section: 'Actions',
        label: 'New Grammar Lab Lesson',
        subtitle: 'Past Simple vs. Present Perfect interactive slides',
        keywords: 'new create grammar tenses lesson slides cloze',
        icon: 'new-lesson',
        onSelect: () => {
          onClose();
          onCreateLesson('grammar-tenses');
        },
      },
      {
        id: 'action:new-blank-lesson',
        section: 'Actions',
        label: 'New Blank Lesson Deck',
        subtitle: 'Clean 3-slide whiteboard deck for custom lessons',
        keywords: 'new create blank empty whiteboard lesson slides',
        icon: 'new-lesson',
        onSelect: () => {
          onClose();
          onCreateLesson('blank-lesson');
        },
      },
      ...(activeMapId
        ? [
            {
              id: 'action:dashboard',
              section: 'Actions' as const,
              label: 'Back to Lesson Library',
              subtitle: 'View all English lesson whiteboards and classes',
              keywords: 'home dashboard all lessons back library',
              icon: 'dashboard' as const,
              onSelect: () => {
                onClose();
                onSelectWorkspace(null);
              },
            },
          ]
        : []),
      {
        id: 'action:theme',
        section: 'Actions',
        label: appTheme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme',
        subtitle: 'Toggle studio appearance',
        keywords: 'theme dark light mode appearance',
        icon: 'theme',
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        id: 'action:achievements',
        section: 'Actions',
        label: 'View Achievements & XP',
        subtitle: 'Open your teacher badges and progress',
        keywords: 'achievements badges xp level gamification profile',
        icon: 'badges',
        onSelect: () => {
          onClose();
          onOpenProfile('achievements');
        },
      },
      {
        id: 'action:profile',
        section: 'Actions',
        label: 'Account & Profile',
        subtitle: 'Manage display name and avatar',
        keywords: 'profile account settings user avatar',
        icon: 'profile',
        onSelect: () => {
          onClose();
          onOpenProfile('details');
        },
      },
      {
        id: 'action:install-desktop',
        section: 'Actions',
        label: isInstalled ? 'Desktop App & Updates' : 'Download Windows Native App',
        subtitle: isInstalled
          ? 'Check native app version and release sync status'
          : 'Get the native Windows installer (.exe) with tray & notifications',
        keywords: 'install download desktop app windows exe native updates sync',
        icon: 'install',
        onSelect: () => {
          onClose();
          onOpenDesktopInstall();
        },
      },
    ];

    const lessonEntries: PaletteEntry[] = maps
      .filter((m) => m.boardType === 'whiteboard')
      .slice(0, 40)
      .map((m) => ({
        id: `board:${m.id}`,
        section: 'Lessons',
        label: m.title || 'Untitled English Lesson',
        subtitle: 'Interactive Lesson Whiteboard',
        keywords: `${m.title} lesson whiteboard slides english`,
        icon: 'lesson',
        onSelect: () => {
          onClose();
          onOpenMap(m.id);
        },
      }));

    const workspaceEntries: PaletteEntry[] = workspaces.map((ws) => ({
      id: `ws:${ws.id}`,
      section: 'Classes',
      label: ws.name,
      subtitle: 'Class / Course Folder',
      keywords: `${ws.name} class course workspace folder`,
      icon: 'folder',
      color: ws.color,
      onSelect: () => {
        onClose();
        onSelectWorkspace(ws.id);
      },
    }));

    return [...lessonEntries, ...workspaceEntries, ...actions];
  }, [
    activeMapId,
    appTheme,
    isInstalled,
    maps,
    onClose,
    onCreateLesson,
    onOpenDesktopInstall,
    onOpenMap,
    onOpenProfile,
    onSelectWorkspace,
    onToggleTheme,
    workspaces,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.slice(0, 14);
    return entries
      .filter(
        (entry) =>
          entry.label.toLowerCase().includes(q) ||
          entry.keywords.toLowerCase().includes(q) ||
          (entry.subtitle?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 14);
  }, [entries, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length > 0 ? (idx + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) =>
          filtered.length > 0 ? (idx - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered, onClose, open]);

  const renderIcon = (entry: PaletteEntry) => {
    switch (entry.icon) {
      case 'lesson':
        return <Presentation className="size-4 shrink-0 text-teal-500" />;
      case 'folder':
        return (
          <Folder
            className="size-4 shrink-0"
            style={{ color: entry.color || 'var(--dashboard-accent)' }}
          />
        );
      case 'dashboard':
        return <LayoutGrid className="size-4 shrink-0 text-dashboard-muted" />;
      case 'theme':
        return appTheme === 'dark' ? (
          <Sun className="size-4 shrink-0 text-amber-400" />
        ) : (
          <Moon className="size-4 shrink-0 text-indigo-500" />
        );
      case 'badges':
        return <Award className="size-4 shrink-0 text-dashboard-accent" />;
      case 'profile':
        return <UserIcon className="size-4 shrink-0 text-dashboard-muted" />;
      case 'install':
        return <MonitorDown className="size-4 shrink-0 text-dashboard-accent" />;
      case 'new-lesson':
        return <Plus className="size-4 shrink-0 text-dashboard-accent" />;
    }
  };

  const modKey = isMac ? '⌘' : 'Ctrl';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-dashboard-overlay px-4 pt-[12vh] backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.14 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Quick command palette"
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-dashboard-border bg-dashboard-surface text-dashboard-text shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-dashboard-border px-4 py-3">
              <Search className="size-4 shrink-0 text-dashboard-muted" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a lesson, class folder, or action..."
                className="w-full bg-transparent text-sm text-dashboard-text placeholder:text-dashboard-muted focus:outline-none"
              />
              <kbd className="shrink-0 rounded-md border border-dashboard-border bg-dashboard-bg px-1.5 py-0.5 font-mono text-[10px] text-dashboard-muted">
                Esc
              </kbd>
            </div>

            <div className="max-h-[52vh] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-dashboard-muted">
                  No matching lessons or commands for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="space-y-0.5">
                  {filtered.map((entry, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={entry.onSelect}
                        className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                          isActive
                            ? 'bg-dashboard-active text-dashboard-text'
                            : 'text-dashboard-text/85 hover:bg-dashboard-raised/70'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          {renderIcon(entry)}
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">
                              {entry.label}
                            </span>
                            {entry.subtitle && (
                              <span className="block truncate text-[11px] text-dashboard-muted">
                                {entry.subtitle}
                              </span>
                            )}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-[11px] text-dashboard-muted">
                          <span>{entry.section}</span>
                          {isActive && <CornerDownLeft className="size-3.5 text-dashboard-accent" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-dashboard-border bg-dashboard-bg/50 px-4 py-2 text-[11px] text-dashboard-muted">
              <span>Navigate with ↑ ↓ · Enter to open</span>
              <span className="font-mono tabular-nums">{modKey}+K</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
