import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { signOut } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Folder,
  FolderInput,
  FolderPlus,
  LayoutGrid,
  Link2,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Presentation,
  Search,
  Share2,
  Sun,
  Trash2,
  User as UserIcon,
  UserCog,
  UserRoundPen,
  Users,
  X,
} from 'lucide-react';
import type { AppTheme } from '../hooks/useAppTheme';
import { auth } from '../lib/firebase';
import {
  createWhiteboard,
  createWorkspace,
  deleteMindMap,
  deleteWorkspace,
  moveMapToWorkspace,
  updateWorkspace,
} from '../lib/firestoreSync';
import type { GamificationSummary } from '../lib/gamification';
import {
  LESSON_TEMPLATES,
  type LessonTemplateCategory,
  type LessonTemplateId,
} from '../lib/lessonTemplates';
import type { PixelAvatarConfig } from '../lib/pixelAvatar';
import {
  WORKSPACE_COLORS,
  type MindMapMeta,
  type UserProfileDoc,
  type UserRole,
  type WorkspaceMeta,
} from '../types/mindmap';
import { BrandLogo, FlexgeBrandLockup } from './BrandLogo';
import {
  NotificationCenter,
  type NotificationCenterProps,
} from './NotificationCenter';
import { PixelAvatar } from './PixelAvatar';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareModal } from './ShareModal';
import { Tooltip } from './Tooltip';
import { WorkspaceShareModal } from './WorkspaceShareModal';

interface DashboardProps {
  user: User;
  userProfile: UserProfileDoc | null;
  gamification: GamificationSummary;
  maps: MindMapMeta[];
  workspaces: WorkspaceMeta[];
  selectedWorkspaceId: string | null;
  onSelectWorkspace: (workspaceId: string | null) => void;
  loading: boolean;
  appTheme: AppTheme;
  onToggleTheme: () => void;
  onOpenMap: (mapId: string) => void;
  onOpenProfile: (tab?: 'details' | 'achievements' | 'account') => void;
  avatar: PixelAvatarConfig;
  onCustomizeAvatar: () => void;
  notificationProps: Omit<NotificationCenterProps, 'tone' | 'isInsideBoard'>;
}

type MapFilter = 'all' | 'owned' | 'shared';

function getTimestampMs(timestamp: unknown): number {
  if (!timestamp || typeof timestamp !== 'object') return 0;
  const obj = timestamp as { toMillis?: () => number; seconds?: number };
  if (typeof obj.toMillis === 'function') return obj.toMillis();
  if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  return 0;
}

function formatRelativeTime(timestamp: unknown): string {
  const ms = getTimestampMs(timestamp);
  if (!ms) return 'recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
  });
}

function getWorkspaceRole(ws: WorkspaceMeta, uid: string): UserRole {
  if (ws.ownerId === uid) return 'owner';
  return ws.roles?.[uid] || 'viewer';
}

function canEditWorkspace(ws: WorkspaceMeta, uid: string): boolean {
  const r = getWorkspaceRole(ws, uid);
  return r === 'owner' || r === 'editor';
}

function SidebarProfile({
  user,
  userProfile,
  gamification,
  avatar,
  onCustomizeAvatar,
  onOpenProfile,
  appTheme,
  onToggleTheme,
  collapsed = false,
}: Pick<
  DashboardProps,
  | 'user'
  | 'userProfile'
  | 'gamification'
  | 'avatar'
  | 'onCustomizeAvatar'
  | 'onOpenProfile'
  | 'appTheme'
  | 'onToggleTheme'
> & { collapsed?: boolean }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !profileRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(false);
    try {
      await signOut(auth);
    } catch {
      setSignOutError(true);
      setSigningOut(false);
    }
  };

  const displayName =
    userProfile?.displayName ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'Your profile';

  return (
    <div
      ref={profileRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      {collapsed ? (
        <Tooltip content={displayName} side="right" wrapperClassName="flex justify-center">
          <button
            ref={triggerRef}
            type="button"
            aria-label="Profile options"
            aria-expanded={open}
            aria-controls="sidebar-profile-menu"
            onClick={() => setOpen((current) => !current)}
            className="flex size-10 cursor-pointer items-center justify-center rounded-xl bg-dashboard-surface/75 transition-colors hover:bg-dashboard-surface"
          >
            <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-dashboard-active">
              <PixelAvatar avatar={avatar} size={32} circular />
            </div>
          </button>
        </Tooltip>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          aria-label="Profile options"
          aria-expanded={open}
          aria-controls="sidebar-profile-menu"
          onClick={() => setOpen((current) => !current)}
          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl bg-dashboard-surface/75 px-2.5 py-2 text-left transition-colors hover:bg-dashboard-surface"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-dashboard-active">
              <PixelAvatar avatar={avatar} size={32} circular />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-dashboard-text">{displayName}</p>
              <p className="truncate text-[11px] tabular-nums text-dashboard-muted">
                Lv. {gamification.level} · {gamification.unlockedCount}/{gamification.totalCount} badges
              </p>
            </div>
          </div>
          <ChevronDown className="size-3.5 shrink-0 text-dashboard-muted" aria-hidden="true" />
        </button>
      )}

      <section
        id="sidebar-profile-menu"
        aria-label="Profile options"
        hidden={!open}
        className={`absolute z-40 rounded-xl border border-dashboard-border bg-dashboard-surface p-1.5 text-sm shadow-xl ${
          collapsed
            ? 'bottom-0 left-full ml-2 w-56'
            : 'bottom-full left-0 right-0 mb-2'
        }`}
      >
        <button
          type="button"
          disabled={signingOut}
          onClick={() => {
            setOpen(false);
            onOpenProfile('details');
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-dashboard-text hover:bg-dashboard-raised disabled:opacity-60"
        >
          <UserCog className="size-4 text-dashboard-accent" />
          Profile & Settings
        </button>
        <button
          type="button"
          disabled={signingOut}
          onClick={() => {
            setOpen(false);
            onOpenProfile('achievements');
          }}
          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-dashboard-text hover:bg-dashboard-raised disabled:opacity-60"
        >
          <span className="flex items-center gap-2.5">
            <Award className="size-4 text-dashboard-accent" />
            <span>Achievements</span>
          </span>
          <span className="text-[11px] tabular-nums text-dashboard-muted">
            {gamification.unlockedCount}/{gamification.totalCount}
          </span>
        </button>
        <button
          type="button"
          disabled={signingOut}
          onClick={() => {
            setOpen(false);
            triggerRef.current?.focus();
            onCustomizeAvatar();
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-dashboard-text hover:bg-dashboard-raised disabled:opacity-60"
        >
          <UserRoundPen className="size-4 text-dashboard-accent" />
          Customize 3D avatar
        </button>
        <button
          type="button"
          disabled={signingOut}
          onClick={onToggleTheme}
          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-dashboard-text hover:bg-dashboard-raised disabled:opacity-60"
        >
          <span className="flex items-center gap-2.5">
            {appTheme === 'dark' ? (
              <Sun className="size-4 text-dashboard-accent" />
            ) : (
              <Moon className="size-4 text-dashboard-accent" />
            )}
            <span>{appTheme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
          </span>
          <span className="text-[11px] text-dashboard-muted">
            {appTheme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>
        <div className="my-1 border-t border-dashboard-border" />
        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-dashboard-danger-text hover:bg-dashboard-raised disabled:opacity-60"
        >
          <LogOut className="size-4" />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
        {signOutError && (
          <p role="alert" className="px-2.5 py-1 text-xs text-dashboard-danger-text">
            Could not sign out. Try again.
          </p>
        )}
      </section>
    </div>
  );
}

interface BoardActionsMenuProps {
  map: MindMapMeta;
  editableWorkspaces: WorkspaceMeta[];
  onMove: (targetWorkspaceId: string | null) => Promise<void>;
  onDelete: () => void;
}

function BoardActionsMenu({
  map,
  editableWorkspaces,
  onMove,
  onDelete,
}: BoardActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'main' | 'move'>('main');
  const [moving, setMoving] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setView('main');
      return;
    }
    const handleOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelectWorkspace = async (targetId: string | null) => {
    if (moving) return;
    setMoving(true);
    try {
      await onMove(targetId);
      setOpen(false);
    } finally {
      setMoving(false);
    }
  };

  return (
    <div ref={menuRef} className={`relative inline-flex items-center ${open ? 'z-30' : 'z-20'}`}>
      <Tooltip content="More actions" side="top" wrapperClassName="inline-flex items-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((v) => !v);
          }}
          aria-label={`More actions for ${map.title}`}
          aria-expanded={open}
          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
        >
          <MoreHorizontal className="size-4" />
        </button>
      </Tooltip>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-full mt-1.5 z-30 w-52 rounded-xl border border-dashboard-border bg-dashboard-surface p-1.5 shadow-xl"
        >
          {view === 'main' ? (
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => setView('move')}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-dashboard-text transition-colors hover:bg-dashboard-raised"
              >
                <span className="flex items-center gap-2">
                  <FolderInput className="size-3.5 text-dashboard-muted" />
                  <span>Move to class</span>
                </span>
                <ChevronRight className="size-3.5 text-dashboard-muted" />
              </button>

              <div className="my-1 border-t border-dashboard-border" />

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-dashboard-danger-text transition-colors hover:bg-dashboard-danger-text/10"
              >
                <Trash2 className="size-3.5" />
                <span>Delete lesson</span>
              </button>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => setView('main')}
                className="mb-1 flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-left text-[11px] font-semibold text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
              >
                <ChevronLeft className="size-3.5" />
                <span>Move to class</span>
              </button>

              <button
                type="button"
                disabled={moving}
                onClick={() => void handleSelectWorkspace(null)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-dashboard-text hover:bg-dashboard-raised disabled:opacity-50"
              >
                <span className="truncate text-dashboard-muted">No class (Unfiled)</span>
                {!map.workspaceId && <Check className="size-3.5 shrink-0 text-dashboard-accent" />}
              </button>

              {editableWorkspaces.length > 0 && (
                <div className="my-1 border-t border-dashboard-border" />
              )}

              <div className="max-h-44 space-y-0.5 overflow-y-auto">
                {editableWorkspaces.map((ws) => {
                  const isCurrent = map.workspaceId === ws.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      disabled={moving}
                      onClick={() => void handleSelectWorkspace(ws.id)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-dashboard-text hover:bg-dashboard-raised disabled:opacity-50"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Folder className="size-3.5 shrink-0" style={{ color: ws.color }} />
                        <span className="truncate">{ws.name}</span>
                      </span>
                      {isCurrent && <Check className="size-3.5 shrink-0 text-dashboard-accent" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Dashboard({
  user,
  userProfile,
  gamification,
  maps,
  workspaces,
  selectedWorkspaceId,
  onSelectWorkspace,
  loading,
  appTheme,
  onToggleTheme,
  onOpenMap,
  onOpenProfile,
  avatar,
  onCustomizeAvatar,
  notificationProps,
}: DashboardProps) {
  const [filter, setFilter] = useState<MapFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Create Lesson modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [selectedLessonTemplate, setSelectedLessonTemplate] =
    useState<LessonTemplateId>('global-street-food');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<
    'all' | LessonTemplateCategory
  >('all');
  const [createMapWorkspaceId, setCreateMapWorkspaceId] = useState<string>('');
  const [creating, setCreating] = useState(false);

  // Workspace modals state
  const [workspaceFormMode, setWorkspaceFormMode] = useState<'create' | 'edit' | null>(null);
  const [editingWorkspace, setEditingWorkspace] = useState<WorkspaceMeta | null>(null);
  const [wsNameDraft, setWsNameDraft] = useState('');
  const [wsColorDraft, setWsColorDraft] = useState<string>(WORKSPACE_COLORS[0]);
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const [shareWorkspaceId, setShareWorkspaceId] = useState<string | null>(null);
  const [shareMapId, setShareMapId] = useState<string | null>(null);
  const [confirmDeleteWorkspace, setConfirmDeleteWorkspace] = useState<WorkspaceMeta | null>(null);
  const [deletingWorkspace, setDeletingWorkspace] = useState(false);

  // Delete Map modal state
  const [confirmDeleteMap, setConfirmDeleteMap] = useState<MindMapMeta | null>(null);
  const [deleting, setDeleting] = useState(false);

  const actorDisplayName =
    userProfile?.displayName || user.displayName || user.email?.split('@')[0] || 'Owner';

  const workspacesById = useMemo(() => {
    const record = new Map<string, WorkspaceMeta>();
    for (const ws of workspaces) record.set(ws.id, ws);
    return record;
  }, [workspaces]);

  const sortedWorkspaces = useMemo(() => {
    return [...workspaces].sort((a, b) => {
      const aOwned = a.ownerId === user.uid ? 0 : 1;
      const bOwned = b.ownerId === user.uid ? 0 : 1;
      if (aOwned !== bOwned) return aOwned - bOwned;
      return a.name.localeCompare(b.name);
    });
  }, [workspaces, user.uid]);

  const editableWorkspaces = useMemo(
    () => sortedWorkspaces.filter((ws) => canEditWorkspace(ws, user.uid)),
    [sortedWorkspaces, user.uid]
  );

  const activeWorkspace = useMemo(
    () => (selectedWorkspaceId ? workspacesById.get(selectedWorkspaceId) || null : null),
    [selectedWorkspaceId, workspacesById]
  );

  // If the selected workspace was deleted or user lost access, gracefully clear selection
  useEffect(() => {
    if (!loading && selectedWorkspaceId && !workspacesById.has(selectedWorkspaceId)) {
      onSelectWorkspace(null);
    }
  }, [loading, selectedWorkspaceId, workspacesById, onSelectWorkspace]);

  // Desktop keyboard shortcut: Cmd/Ctrl + \ toggles sidebar collapse
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const shareWorkspace = useMemo(
    () => (shareWorkspaceId ? workspacesById.get(shareWorkspaceId) || null : null),
    [shareWorkspaceId, workspacesById]
  );

  const shareMap = useMemo(
    () => (shareMapId ? maps.find((m) => m.id === shareMapId) || null : null),
    [maps, shareMapId]
  );

  const canCreateInActiveWorkspace =
    !activeWorkspace || canEditWorkspace(activeWorkspace, user.uid);

  const lessonMaps = useMemo(
    () => maps.filter((m) => m.boardType === 'whiteboard'),
    [maps]
  );

  const counts = useMemo(() => {
    let owned = 0;
    let shared = 0;
    const perWorkspace = new Map<string, number>();

    for (const m of lessonMaps) {
      if (m.ownerId === user.uid) owned += 1;
      else shared += 1;
      if (m.workspaceId && workspacesById.has(m.workspaceId)) {
        perWorkspace.set(m.workspaceId, (perWorkspace.get(m.workspaceId) || 0) + 1);
      }
    }
    return {
      all: lessonMaps.length,
      owned,
      shared,
      perWorkspace,
    };
  }, [lessonMaps, user.uid, workspacesById]);

  const filteredMaps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lessonMaps
      .filter((m) => {
        if (activeWorkspace) {
          if (m.workspaceId !== activeWorkspace.id) return false;
        } else {
          if (filter === 'owned' && m.ownerId !== user.uid) return false;
          if (filter === 'shared' && m.ownerId === user.uid) return false;
        }
        if (q && !m.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => getTimestampMs(b.updatedAt) - getTimestampMs(a.updatedAt));
  }, [lessonMaps, activeWorkspace, filter, searchQuery, user.uid]);

  const openCreateMapModal = (preferredTemplate: LessonTemplateId = 'cafe-conversation') => {
    setCreateMapWorkspaceId(
      activeWorkspace && canEditWorkspace(activeWorkspace, user.uid)
        ? activeWorkspace.id
        : ''
    );
    setNewTitle('');
    setSelectedLessonTemplate(preferredTemplate);
    setShowCreateModal(true);
  };

  const openCreateWorkspaceModal = () => {
    setEditingWorkspace(null);
    setWsNameDraft('');
    setWsColorDraft(WORKSPACE_COLORS[workspaces.length % WORKSPACE_COLORS.length]);
    setWorkspaceFormMode('create');
  };

  const openEditWorkspaceModal = (ws: WorkspaceMeta) => {
    setEditingWorkspace(ws);
    setWsNameDraft(ws.name);
    setWsColorDraft(ws.color || WORKSPACE_COLORS[0]);
    setWorkspaceFormMode('edit');
  };

  const handleCreateMap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const targetWsId = createMapWorkspaceId || null;
      const surfaceTheme = appTheme === 'light' ? 'paper' : 'slate';
      const chosenTemplate = LESSON_TEMPLATES.find((t) => t.id === selectedLessonTemplate);
      const boardId = await createWhiteboard(
        user,
        newTitle.trim() || chosenTemplate?.title || 'New English Lesson',
        selectedLessonTemplate,
        surfaceTheme,
        targetWsId
      );
      setShowCreateModal(false);
      setNewTitle('');
      onOpenMap(boardId);
    } finally {
      setCreating(false);
    }
  };

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = wsNameDraft.trim();
    if (!trimmed || savingWorkspace) return;
    setSavingWorkspace(true);
    try {
      if (workspaceFormMode === 'create') {
        const wsId = await createWorkspace(user, trimmed, wsColorDraft);
        setWorkspaceFormMode(null);
        onSelectWorkspace(wsId);
        setMobileNavOpen(false);
      } else if (workspaceFormMode === 'edit' && editingWorkspace) {
        await updateWorkspace(editingWorkspace, {
          name: trimmed,
          color: wsColorDraft,
        });
        setWorkspaceFormMode(null);
        setEditingWorkspace(null);
      }
    } finally {
      setSavingWorkspace(false);
    }
  };

  const handleConfirmDeleteWorkspace = async () => {
    if (!confirmDeleteWorkspace || deletingWorkspace) return;
    setDeletingWorkspace(true);
    try {
      const ownedMapsInWs = maps.filter(
        (m) => m.workspaceId === confirmDeleteWorkspace.id && m.ownerId === user.uid
      );
      const deletedId = confirmDeleteWorkspace.id;
      await deleteWorkspace(confirmDeleteWorkspace, ownedMapsInWs);
      setConfirmDeleteWorkspace(null);
      if (selectedWorkspaceId === deletedId) {
        onSelectWorkspace(null);
      }
    } finally {
      setDeletingWorkspace(false);
    }
  };

  const handleConfirmDeleteMap = async () => {
    if (!confirmDeleteMap || deleting) return;
    setDeleting(true);
    try {
      const parentWs = confirmDeleteMap.workspaceId
        ? workspacesById.get(confirmDeleteMap.workspaceId)
        : null;
      const canUnlink = Boolean(parentWs && canEditWorkspace(parentWs, user.uid));
      await deleteMindMap(confirmDeleteMap, canUnlink);
      setConfirmDeleteMap(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleMoveMap = async (map: MindMapMeta, targetWorkspaceId: string | null) => {
    const prevWs = map.workspaceId ? workspacesById.get(map.workspaceId) : null;
    const canEditPrev = Boolean(prevWs && canEditWorkspace(prevWs, user.uid));
    await moveMapToWorkspace(map, targetWorkspaceId, canEditPrev);
  };

  const viewTitle = activeWorkspace
    ? activeWorkspace.name
    : filter === 'owned'
    ? 'My Lessons'
    : filter === 'shared'
    ? 'Shared with Me'
    : 'English Lesson Decks';

  const viewSubtitle = activeWorkspace
    ? activeWorkspace.ownerId === user.uid
      ? 'Class folder · Share this class so students or co-teachers access only the lesson decks inside.'
      : `Shared class by ${activeWorkspace.ownerName}`
    : filter === 'owned'
    ? 'Interactive slide-based English lesson whiteboards you created.'
    : filter === 'shared'
    ? 'Lesson decks and class folders shared with you by co-teachers.'
    : 'Interactive 16:9 English lesson whiteboards with flashcards, cloze, matching, and live Teach Mode.';

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      {/* Borderless Top Brand Row — Logo only, hover reveals collapse/expand toggle on desktop */}
      <div
        className={`flex h-16 shrink-0 items-center pt-1 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {/* Mobile drawer brand button */}
        <button
          type="button"
          onClick={() => {
            onSelectWorkspace(null);
            setFilter('all');
            setMobileNavOpen(false);
          }}
          aria-label="Flexge Live Board Home"
          className="inline-flex cursor-pointer items-center rounded-xl text-dashboard-text transition-opacity hover:opacity-80 lg:hidden"
        >
          <FlexgeBrandLockup size="sm" />
        </button>

        {/* Desktop brand lockup with collapse/expand affordance */}
        {collapsed ? (
          <Tooltip content="Expand sidebar" side="right">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              className="group/brand relative hidden size-10 cursor-pointer items-center justify-center rounded-xl text-dashboard-text transition-colors hover:bg-dashboard-raised lg:inline-flex"
            >
              <BrandLogo className="size-7 transition-all duration-150 group-hover/brand:scale-90 group-hover/brand:opacity-0 group-focus-visible/brand:scale-90 group-focus-visible/brand:opacity-0" />
              <PanelLeftOpen
                className="absolute size-4.5 scale-90 text-dashboard-muted opacity-0 transition-all duration-150 group-hover/brand:scale-100 group-hover/brand:text-dashboard-text group-hover/brand:opacity-100 group-focus-visible/brand:scale-100 group-focus-visible/brand:text-dashboard-text group-focus-visible/brand:opacity-100"
                aria-hidden="true"
              />
            </button>
          </Tooltip>
        ) : (
          <div className="hidden w-full items-center justify-between gap-2 lg:flex">
            <button
              type="button"
              onClick={() => {
                onSelectWorkspace(null);
                setFilter('all');
              }}
              aria-label="Flexge Live Board Home"
              className="inline-flex cursor-pointer items-center rounded-lg transition-opacity hover:opacity-85"
            >
              <FlexgeBrandLockup size="sm" />
            </button>
            <Tooltip content="Collapse sidebar" side="right">
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label="Collapse sidebar"
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
              >
                <PanelLeftClose className="size-4" aria-hidden="true" />
              </button>
            </Tooltip>
          </div>
        )}

        {!collapsed && (
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text lg:hidden"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Primary Sidebar Action CTA */}
      {canCreateInActiveWorkspace && (
        <div className={`shrink-0 pb-2 pt-1 ${collapsed ? 'px-2' : 'px-3'}`}>
          {collapsed ? (
            <Tooltip content="New lesson" side="right" wrapperClassName="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  openCreateMapModal();
                }}
                aria-label="New lesson"
                className="grid size-10 cursor-pointer place-items-center rounded-xl bg-dashboard-primary text-white shadow-xs transition-colors hover:bg-dashboard-primary-hover"
              >
                <Plus className="size-4" />
              </button>
            </Tooltip>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                openCreateMapModal();
              }}
              className="flex w-full cursor-pointer items-center justify-between gap-2 whitespace-nowrap rounded-xl bg-dashboard-primary px-3.5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-dashboard-primary-hover"
            >
              <span>New lesson</span>
              <Plus className="size-4 shrink-0" />
            </button>
          )}
        </div>
      )}

      <nav
        aria-label="Dashboard navigation"
        className={`flex-1 overflow-y-auto py-3 ${collapsed ? 'space-y-4 px-2' : 'space-y-6 px-3'}`}
      >
        <div className="space-y-1">
          {(
            [
              { id: 'all', label: 'All Lessons', icon: LayoutGrid, count: counts.all },
              { id: 'owned', label: 'My Lessons', icon: UserIcon, count: counts.owned },
              { id: 'shared', label: 'Shared with Me', icon: Users, count: counts.shared },
            ] as const
          ).map(({ id, label, icon: Icon, count }) => {
            const active = !activeWorkspace && filter === id;
            if (collapsed) {
              return (
                <Tooltip
                  key={id}
                  content={`${label} (${count})`}
                  side="right"
                  wrapperClassName="flex justify-center"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectWorkspace(null);
                      setFilter(id);
                      setMobileNavOpen(false);
                    }}
                    aria-label={label}
                    aria-current={active ? 'page' : undefined}
                    className={`grid size-10 cursor-pointer place-items-center rounded-xl transition-colors ${
                      active
                        ? 'bg-dashboard-surface text-dashboard-accent shadow-2xs'
                        : 'text-dashboard-muted hover:bg-dashboard-raised/70 hover:text-dashboard-text'
                    }`}
                  >
                    <Icon className="size-4.5" />
                  </button>
                </Tooltip>
              );
            }
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectWorkspace(null);
                  setFilter(id);
                  setMobileNavOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-dashboard-surface text-dashboard-text shadow-2xs'
                    : 'text-dashboard-muted hover:bg-dashboard-raised/70 hover:text-dashboard-text'
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon
                    className={`size-4 shrink-0 ${
                      active ? 'text-dashboard-accent' : ''
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </span>
                <span className="text-xs tabular-nums opacity-65">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          {collapsed ? (
            <div className="mx-auto my-1 w-7 border-t border-dashboard-border/70" />
          ) : (
            <div className="flex items-center justify-between px-3">
              <p className="text-xs font-medium text-dashboard-muted/80">
                Classes &amp; Courses
              </p>
              <Tooltip content="New class folder" side="right">
                <button
                  type="button"
                  onClick={openCreateWorkspaceModal}
                  aria-label="Create new class folder"
                  className="grid size-6 cursor-pointer place-items-center rounded-md text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
                >
                  <Plus className="size-3.5" />
                </button>
              </Tooltip>
            </div>
          )}

          {collapsed ? (
            <div className="space-y-1">
              {sortedWorkspaces.map((ws) => {
                const active = activeWorkspace?.id === ws.id;
                const mapCount = counts.perWorkspace.get(ws.id) || 0;
                return (
                  <Tooltip
                    key={ws.id}
                    content={`${ws.name} (${mapCount})`}
                    side="right"
                    wrapperClassName="flex justify-center"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectWorkspace(ws.id);
                        setMobileNavOpen(false);
                      }}
                      aria-label={ws.name}
                      aria-current={active ? 'page' : undefined}
                      className={`grid size-10 cursor-pointer place-items-center rounded-xl transition-colors ${
                        active
                          ? 'bg-dashboard-surface text-dashboard-text shadow-2xs'
                          : 'text-dashboard-muted hover:bg-dashboard-raised/70 hover:text-dashboard-text'
                      }`}
                    >
                      <Folder className="size-4.5" style={{ color: ws.color }} />
                    </button>
                  </Tooltip>
                );
              })}

              <Tooltip content="New workspace" side="right" wrapperClassName="flex justify-center">
                <button
                  type="button"
                  onClick={openCreateWorkspaceModal}
                  aria-label="Create new workspace"
                  className="grid size-10 cursor-pointer place-items-center rounded-xl text-dashboard-muted transition-colors hover:bg-dashboard-raised/70 hover:text-dashboard-text"
                >
                  <FolderPlus className="size-4.5" />
                </button>
              </Tooltip>
            </div>
          ) : sortedWorkspaces.length === 0 ? (
            <button
              type="button"
              onClick={openCreateWorkspaceModal}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-dashboard-muted transition-colors hover:bg-dashboard-raised/70 hover:text-dashboard-text"
            >
              <FolderPlus className="size-4 shrink-0 text-dashboard-accent" />
              <span>Create a workspace</span>
            </button>
          ) : (
            <div className="space-y-0.5">
              {sortedWorkspaces.map((ws) => {
                const active = activeWorkspace?.id === ws.id;
                const mapCount = counts.perWorkspace.get(ws.id) || 0;
                const isSharedWs =
                  ws.memberIds.length > 1 || ws.shareRole !== 'none' || ws.ownerId !== user.uid;

                return (
                  <div
                    key={ws.id}
                    className={`group flex items-center gap-1 rounded-xl pr-2 transition-colors ${
                      active
                        ? 'bg-dashboard-surface text-dashboard-text shadow-2xs'
                        : 'text-dashboard-muted hover:bg-dashboard-raised/70 hover:text-dashboard-text'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectWorkspace(ws.id);
                        setMobileNavOpen(false);
                      }}
                      aria-current={active ? 'page' : undefined}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pl-3 text-left text-sm font-medium"
                    >
                      <Folder
                        className="size-4 shrink-0"
                        style={{ color: ws.color }}
                      />
                      <span className="truncate">{ws.name}</span>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      {isSharedWs && (
                        <Tooltip content="Workspace sharing settings" side="right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShareWorkspaceId(ws.id);
                            }}
                            aria-label={`Share ${ws.name}`}
                            className="cursor-pointer rounded-md p-1 text-dashboard-muted hover:text-dashboard-accent"
                          >
                            <Link2 className="size-3.5" />
                          </button>
                        </Tooltip>
                      )}
                      {!isSharedWs && ws.ownerId === user.uid && (
                        <Tooltip content="Share workspace" side="right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShareWorkspaceId(ws.id);
                            }}
                            aria-label={`Share ${ws.name}`}
                            className="cursor-pointer rounded-md p-1 text-dashboard-muted opacity-0 transition-opacity hover:text-dashboard-accent group-hover:opacity-100 focus:opacity-100"
                          >
                            <Share2 className="size-3.5" />
                          </button>
                        </Tooltip>
                      )}
                      <span className="min-w-[1.25rem] text-right text-xs tabular-nums opacity-65">
                        {mapCount}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Borderless Sidebar Footer */}
      <div className={`shrink-0 space-y-2 ${collapsed ? 'px-2 py-3' : 'p-3'}`}>
        <PWAInstallButton variant={collapsed ? 'sidebar-icon' : 'sidebar'} />

        {/* Compact Level & Gamification Progress Shortcut */}
        {collapsed ? (
          <Tooltip
            content={`Lv. ${gamification.level} · ${gamification.levelTitle} (${gamification.totalXp} XP)`}
            side="right"
            wrapperClassName="flex justify-center"
          >
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onOpenProfile('achievements');
              }}
              aria-label={`Achievements: Level ${gamification.level}`}
              className="grid size-10 cursor-pointer place-items-center rounded-xl bg-dashboard-surface/75 text-dashboard-accent transition-colors hover:bg-dashboard-surface"
            >
              <Award className="size-4" />
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              onOpenProfile('achievements');
            }}
            className="block w-full cursor-pointer rounded-xl bg-dashboard-surface/75 px-3 py-2 text-left transition-colors hover:bg-dashboard-surface"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-dashboard-text">
                <Award className="size-3.5 text-dashboard-accent" />
                <span>
                  Lv. {gamification.level} · {gamification.levelTitle}
                </span>
              </span>
              <span className="tabular-nums text-dashboard-muted">
                {gamification.totalXp} XP
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-dashboard-raised">
              <div
                className="h-full rounded-full bg-dashboard-primary transition-all duration-300"
                style={{ width: `${gamification.levelProgressPct}%` }}
              />
            </div>
          </button>
        )}

        <SidebarProfile
          user={user}
          userProfile={userProfile}
          gamification={gamification}
          avatar={avatar}
          collapsed={collapsed}
          onCustomizeAvatar={onCustomizeAvatar}
          onOpenProfile={(tab) => {
            setMobileNavOpen(false);
            onOpenProfile(tab);
          }}
          appTheme={appTheme}
          onToggleTheme={onToggleTheme}
        />
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-dashboard-bg font-dashboard text-dashboard-text [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-dashboard-focus">
      {/* Desktop Left Borderless Sidebar (Expanded or Compact Icon Rail) */}
      <aside
        className={`hidden h-dvh shrink-0 flex-col bg-dashboard-bg transition-[width] duration-200 ease-out lg:flex ${
          sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-dashboard-overlay lg:hidden"
          >
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-72 max-w-[85vw] bg-dashboard-bg shadow-2xl"
            >
              {renderSidebarContent(false)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inset Rounded Content Container for Selected Menu Item */}
      <div className="flex min-w-0 flex-1 flex-col p-2 sm:p-2.5 lg:py-3 lg:pl-0 lg:pr-3">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[22px] bg-dashboard-surface ring-1 ring-dashboard-border/45">
          {/* Clean Container Top Bar (no hard bottom border line) */}
          <header className="flex shrink-0 items-center justify-between gap-3 px-4 pb-2 pt-4 sm:px-6 lg:px-8 lg:pt-5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl bg-dashboard-bg text-dashboard-muted transition-colors hover:text-dashboard-text lg:hidden"
              >
                <Menu className="size-4" />
              </button>

              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-dashboard-muted" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    activeWorkspace
                      ? `Search in ${activeWorkspace.name}...`
                      : 'Search boards by title...'
                  }
                  aria-label="Search boards by title"
                  className="w-full rounded-xl border border-dashboard-border/75 bg-dashboard-bg/80 py-2 pl-9 pr-3 text-sm text-dashboard-text placeholder:text-dashboard-muted focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/20"
                />
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {activeWorkspace && (
                <button
                  type="button"
                  onClick={() => setShareWorkspaceId(activeWorkspace.id)}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-dashboard-border/80 bg-dashboard-bg/70 px-3 py-2 text-xs font-semibold text-dashboard-text transition-colors hover:border-dashboard-border-hover"
                >
                  <Share2 className="size-3.5 text-dashboard-accent" />
                  <span className="hidden sm:inline">Share Workspace</span>
                  <span className="sm:hidden">Share</span>
                </button>
              )}

              {canCreateInActiveWorkspace && (
                <button
                  type="button"
                  onClick={() => openCreateMapModal()}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-dashboard-primary px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-dashboard-primary-hover lg:hidden"
                >
                  <Plus className="size-4" />
                  <span>New Lesson</span>
                </button>
              )}

              <NotificationCenter {...notificationProps} tone="dashboard" />
            </div>
          </header>

          <main className="flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-6 lg:px-8 lg:pt-5">
            <div className="mx-auto w-full max-w-6xl">
              {/* Active View / Workspace Header */}
              <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                  {activeWorkspace && (
                    <div className="mb-2 flex items-center gap-2 text-xs text-dashboard-muted">
                      <button
                        type="button"
                        onClick={() => onSelectWorkspace(null)}
                        className="cursor-pointer hover:text-dashboard-text"
                      >
                        Classes
                      </button>
                      <span>/</span>
                      <span className="truncate font-medium text-dashboard-text">
                        {activeWorkspace.name}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    {activeWorkspace && (
                      <span
                        className="grid size-10 shrink-0 place-items-center rounded-xl border border-dashboard-border/75 bg-dashboard-bg"
                        style={{ color: activeWorkspace.color }}
                      >
                        <Folder className="size-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <h1 className="truncate font-display text-2xl font-bold tracking-tight text-dashboard-text">
                        {viewTitle}
                      </h1>
                      <p className="mt-0.5 text-sm text-dashboard-muted">{viewSubtitle}</p>
                    </div>
                  </div>

                  {activeWorkspace && (
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-dashboard-muted tabular-nums">
                      <span>
                        {filteredMaps.length}{' '}
                        {filteredMaps.length === 1 ? 'lesson' : 'lessons'}
                      </span>
                      <span>·</span>
                      <span>
                        {activeWorkspace.memberIds.length}{' '}
                        {activeWorkspace.memberIds.length === 1 ? 'member' : 'members'}
                      </span>
                      <span>·</span>
                      <span>
                        Link access:{' '}
                        <strong className="font-medium text-dashboard-text">
                          {activeWorkspace.shareRole === 'editor'
                            ? 'Can edit'
                            : activeWorkspace.shareRole === 'viewer'
                            ? 'View only'
                            : 'Private'}
                        </strong>
                      </span>
                      {!canCreateInActiveWorkspace && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-dashboard-accent">
                            Read-only access
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {activeWorkspace && activeWorkspace.ownerId === user.uid && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditWorkspaceModal(activeWorkspace)}
                        className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-dashboard-border/80 bg-dashboard-bg/70 px-3 py-1.5 text-xs font-medium text-dashboard-muted transition-colors hover:border-dashboard-border-hover hover:text-dashboard-text"
                      >
                        <Pencil className="size-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteWorkspace(activeWorkspace)}
                        className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-dashboard-border/80 bg-dashboard-bg/70 px-3 py-1.5 text-xs font-medium text-dashboard-muted transition-colors hover:border-dashboard-danger-text/40 hover:text-dashboard-danger-text"
                      >
                        <Trash2 className="size-3.5" />
                        <span>Delete</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Content Grid */}
              {loading ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="h-36 animate-pulse rounded-2xl border border-dashboard-border/70 bg-dashboard-bg/60 p-5"
                    >
                      <div className="mb-3 h-4 w-2/3 rounded bg-dashboard-raised" />
                      <div className="h-3 w-1/2 rounded bg-dashboard-raised" />
                    </div>
                  ))}
                </div>
              ) : filteredMaps.length === 0 ? (
                <div className="rounded-2xl border border-dashboard-border/70 bg-dashboard-bg/50 p-10 text-center sm:p-12">
                  <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-xl bg-dashboard-surface text-teal-500">
                    {activeWorkspace ? (
                      <Folder className="size-5" style={{ color: activeWorkspace.color }} />
                    ) : (
                      <Presentation className="size-5" />
                    )}
                  </div>
                  <h2 className="font-display text-base font-semibold text-dashboard-text">
                    {searchQuery
                      ? 'No lessons match your search'
                      : activeWorkspace
                      ? `No lessons in ${activeWorkspace.name} yet`
                      : 'Start your first interactive English lesson'}
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-dashboard-muted">
                    {activeWorkspace
                      ? canCreateInActiveWorkspace
                        ? 'Create a multi-slide English lesson whiteboard inside this class folder, or move an existing lesson here.'
                        : 'Lessons added to this class folder by your teacher will appear here automatically.'
                      : 'Launch a ready-to-teach 16:9 slide deck with audio flashcards, fill-in-the-blanks, matching pairs, roleplay cards, and Live Teach Mode.'}
                  </p>
                  {!searchQuery && canCreateInActiveWorkspace && (
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => openCreateMapModal('cafe-conversation')}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-dashboard-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-dashboard-primary-hover"
                      >
                        <Plus className="size-4" />
                        <span>New English Lesson</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateMapModal('grammar-tenses')}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashboard-border bg-dashboard-surface px-4 py-2 text-sm font-medium text-dashboard-text transition-colors hover:border-dashboard-border-hover"
                      >
                        <BookOpen className="size-4 text-teal-500" />
                        <span>Grammar Lab Template</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateMapModal('blank-lesson')}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashboard-border bg-dashboard-surface px-4 py-2 text-sm font-medium text-dashboard-text transition-colors hover:border-dashboard-border-hover"
                      >
                        <Presentation className="size-4 text-dashboard-accent" />
                        <span>Blank 3-Slide Deck</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredMaps.map((map) => {
                    const isOwner = map.ownerId === user.uid;
                    const parentWs = map.workspaceId
                      ? workspacesById.get(map.workspaceId) || null
                      : null;
                    const directRole = map.roles?.[user.uid];
                    const effectiveRole: UserRole = isOwner
                      ? 'owner'
                      : directRole === 'editor'
                      ? 'editor'
                      : parentWs && canEditWorkspace(parentWs, user.uid)
                      ? 'editor'
                      : directRole || 'viewer';

                    const roleLabel =
                      effectiveRole === 'owner'
                        ? 'Teacher · Owner'
                        : effectiveRole === 'editor'
                        ? 'Co-teacher'
                        : 'Student · Viewer';

                    const isShared = map.shareRole !== 'none' || map.memberIds.length > 1;

                    return (
                      <motion.div
                        key={map.id}
                        whileHover={{ y: -2 }}
                        transition={{ duration: 0.15 }}
                        className="group relative flex min-h-[152px] flex-col justify-between rounded-2xl border border-dashboard-border/75 bg-dashboard-bg/60 p-5 transition-colors hover:border-dashboard-border-hover hover:bg-dashboard-bg focus-within:border-dashboard-focus"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-dashboard-muted">
                              <Presentation className="size-3.5 text-teal-500" />
                              <span>Interactive Lesson Deck</span>
                            </div>
                            <h2 className="font-display text-base font-semibold text-dashboard-text">
                              <button
                                type="button"
                                onClick={() => onOpenMap(map.id)}
                                className="block max-w-full cursor-pointer truncate rounded-sm text-left after:absolute after:inset-0 group-hover:text-dashboard-accent"
                              >
                                {map.title}
                              </button>
                            </h2>
                            <p className="mt-1 truncate text-xs text-dashboard-muted">
                              {roleLabel}
                              {!isOwner && map.ownerName ? ` · by ${map.ownerName}` : ''}
                            </p>
                            {!activeWorkspace && parentWs && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectWorkspace(parentWs.id);
                                }}
                                className="relative z-10 mt-2 inline-flex max-w-full cursor-pointer items-center gap-1.5 text-xs font-medium text-dashboard-muted hover:text-dashboard-text"
                              >
                                <Folder
                                  className="size-3.5 shrink-0"
                                  style={{ color: parentWs.color }}
                                />
                                <span className="truncate">{parentWs.name}</span>
                              </button>
                            )}
                          </div>

                          {isOwner ? (
                            <div className="relative z-10 -mr-1 -mt-1 flex shrink-0 items-center gap-0.5">
                              <Tooltip
                                content={isShared ? 'Manage or remove sharing' : 'Share lesson'}
                                side="top"
                                wrapperClassName="inline-flex items-center"
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShareMapId(map.id);
                                  }}
                                  aria-label={`Manage sharing for ${map.title}`}
                                  className={`grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors hover:bg-dashboard-raised ${
                                    isShared
                                      ? 'text-dashboard-accent'
                                      : 'text-dashboard-muted hover:text-dashboard-text'
                                  }`}
                                >
                                  {isShared ? (
                                    <Link2 className="size-4" />
                                  ) : (
                                    <Share2 className="size-4" />
                                  )}
                                </button>
                              </Tooltip>
                              <BoardActionsMenu
                                map={map}
                                editableWorkspaces={editableWorkspaces}
                                onMove={(targetId) => handleMoveMap(map, targetId)}
                                onDelete={() => setConfirmDeleteMap(map)}
                              />
                            </div>
                          ) : map.memberIds.includes(user.uid) ? (
                            <div className="relative z-10 -mr-1 -mt-1 flex shrink-0 items-center">
                              <Tooltip
                                content="Shared members & access"
                                side="top"
                                wrapperClassName="inline-flex items-center"
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShareMapId(map.id);
                                  }}
                                  aria-label={`View sharing for ${map.title}`}
                                  className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
                                >
                                  <Users className="size-4" />
                                </button>
                              </Tooltip>
                            </div>
                          ) : null}
                        </div>

                        <div className="mt-4 flex items-center border-t border-dashboard-border/60 pt-3 text-xs text-dashboard-muted tabular-nums">
                          <span>Updated {formatRelativeTime(map.updatedAt)}</span>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {/* Create New English Lesson Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setShowCreateModal(false)}
            className="fixed inset-0 z-40 flex items-center justify-center bg-dashboard-overlay p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-dashboard-border bg-dashboard-surface p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-semibold text-dashboard-text">
                    Create Interactive English Lesson
                  </h2>
                  <p className="mt-0.5 text-xs text-dashboard-muted">
                    Each lesson opens as a 16:9 interactive slide whiteboard ready for live teaching.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  aria-label="Close modal"
                  className="cursor-pointer rounded-md p-1 text-dashboard-muted hover:text-dashboard-text"
                >
                  <X className="size-5" />
                </button>
              </div>

              <form onSubmit={handleCreateMap} className="space-y-4">
                <div>
                  <label
                    htmlFor="new-map-title"
                    className="mb-1.5 block text-xs font-medium text-dashboard-muted"
                  >
                    Lesson Title (optional — uses template name if blank)
                  </label>
                  <input
                    id="new-map-title"
                    type="text"
                    autoFocus
                    maxLength={120}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., B1 Travel Conversation — Airport & Hotel"
                    className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                  />
                </div>

                {editableWorkspaces.length > 0 && (
                  <div>
                    <label
                      htmlFor="new-map-workspace"
                      className="mb-1.5 block text-xs font-medium text-dashboard-muted"
                    >
                      Class / Course Folder
                    </label>
                    <select
                      id="new-map-workspace"
                      value={createMapWorkspaceId}
                      onChange={(e) => setCreateMapWorkspaceId(e.target.value)}
                      className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                    >
                      <option value="">No class folder (Unfiled)</option>
                      {editableWorkspaces.map((ws) => (
                        <option key={ws.id} value={ws.id}>
                          {ws.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-dashboard-muted">
                      Lesson Template
                    </span>
                    <div className="flex items-center gap-1 rounded-xl bg-dashboard-bg p-1">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'cultural', label: 'Cultural' },
                          { id: 'general', label: 'General' },
                          { id: 'blank', label: 'Blank' },
                        ] as const
                      ).map((tab) => {
                        const active = templateCategoryFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setTemplateCategoryFilter(tab.id);
                              if (tab.id === 'blank') {
                                setSelectedLessonTemplate('blank-lesson');
                              }
                            }}
                            className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'bg-[#00305B] text-white dark:bg-[#14B8A6] dark:text-[#001D37]'
                                : 'text-dashboard-muted hover:text-dashboard-text'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid max-h-[300px] grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2">
                    {LESSON_TEMPLATES.filter((tpl) =>
                      templateCategoryFilter === 'all'
                        ? true
                        : tpl.category === templateCategoryFilter
                    ).map((tpl) => {
                      const active = selectedLessonTemplate === tpl.id;
                      const catLabel =
                        tpl.category === 'cultural'
                          ? 'Cultural'
                          : tpl.category === 'general'
                          ? 'General'
                          : 'Blank';
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setSelectedLessonTemplate(tpl.id)}
                          aria-pressed={active}
                          className={`flex w-full cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? 'border-[#753FE5] bg-dashboard-active ring-1 ring-[#753FE5]/30'
                              : 'border-dashboard-border bg-dashboard-bg hover:border-dashboard-border-hover'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0 text-[#14B8A6]">
                            <Presentation className="size-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold leading-snug text-dashboard-text">
                              {tpl.title}
                            </div>
                            <div className="mt-0.5 text-[10px] font-semibold tabular-nums text-dashboard-accent">
                              {catLabel} · {tpl.cefr} · {tpl.slideCount}{' '}
                              {tpl.slideCount === 1 ? 'slide' : 'slides'}
                            </div>
                            <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-dashboard-muted">
                              {tpl.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-dashboard-muted hover:text-dashboard-text"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="cursor-pointer rounded-lg bg-[#00305B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#164B7B] disabled:opacity-60 dark:bg-[#14B8A6] dark:text-[#001D37] dark:hover:bg-[#2DD4BF]"
                  >
                    {creating
                      ? 'Creating lesson...'
                      : selectedLessonTemplate === 'blank-lesson'
                      ? 'Create Blank Deck'
                      : 'Create Lesson Deck'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create / Edit Workspace Modal */}
      <AnimatePresence>
        {workspaceFormMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setWorkspaceFormMode(null)}
            className="fixed inset-0 z-40 flex items-center justify-center bg-dashboard-overlay p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-dashboard-border bg-dashboard-surface p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-dashboard-text">
                  {workspaceFormMode === 'create' ? 'New Workspace' : 'Edit Workspace'}
                </h2>
                <button
                  type="button"
                  onClick={() => setWorkspaceFormMode(null)}
                  aria-label="Close modal"
                  className="cursor-pointer rounded-md p-1 text-dashboard-muted hover:text-dashboard-text"
                >
                  <X className="size-5" />
                </button>
              </div>

              <form onSubmit={handleSaveWorkspace} className="space-y-5">
                <div>
                  <label
                    htmlFor="workspace-name-input"
                    className="mb-1.5 block text-xs font-medium text-dashboard-muted"
                  >
                    Workspace Name
                  </label>
                  <input
                    id="workspace-name-input"
                    type="text"
                    autoFocus
                    required
                    maxLength={80}
                    value={wsNameDraft}
                    onChange={(e) => setWsNameDraft(e.target.value)}
                    placeholder="e.g., Product Strategy, Client Alpha..."
                    className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                  />
                </div>

                <div>
                  <span className="mb-2 block text-xs font-medium text-dashboard-muted">
                    Accent Color
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {WORKSPACE_COLORS.map((hex) => {
                      const active = wsColorDraft.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setWsColorDraft(hex)}
                          aria-label={`Select color ${hex}`}
                          aria-pressed={active}
                          className={`grid size-8 cursor-pointer place-items-center rounded-lg border transition-transform ${
                            active
                              ? 'scale-105 border-dashboard-text ring-2 ring-dashboard-focus/40'
                              : 'border-dashboard-border hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        >
                          {active && <Check className="size-4 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setWorkspaceFormMode(null)}
                    className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-dashboard-muted hover:text-dashboard-text"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingWorkspace || !wsNameDraft.trim()}
                    className="cursor-pointer rounded-lg bg-dashboard-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-dashboard-primary-hover disabled:opacity-60"
                  >
                    {savingWorkspace
                      ? 'Saving...'
                      : workspaceFormMode === 'create'
                      ? 'Create Workspace'
                      : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Workspace Share Modal */}
      <AnimatePresence>
        {shareWorkspace && (
          <WorkspaceShareModal
            workspace={shareWorkspace}
            currentUid={user.uid}
            actorName={actorDisplayName}
            onClose={() => setShareWorkspaceId(null)}
            onLeftWorkspace={() => {
              if (selectedWorkspaceId === shareWorkspace.id) {
                onSelectWorkspace(null);
              }
            }}
          />
        )}
      </AnimatePresence>

      {/* Board Share / Revoke Sharing Modal */}
      <AnimatePresence>
        {shareMap && (
          <ShareModal
            map={shareMap}
            currentUid={user.uid}
            actorName={actorDisplayName}
            onClose={() => setShareMapId(null)}
            onLeftBoard={() => setShareMapId(null)}
          />
        )}
      </AnimatePresence>

      {/* Delete Workspace Modal */}
      <AnimatePresence>
        {confirmDeleteWorkspace && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setConfirmDeleteWorkspace(null)}
            className="fixed inset-0 z-40 flex items-center justify-center bg-dashboard-overlay p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-dashboard-border bg-dashboard-surface p-6 shadow-2xl"
            >
              <h2 className="font-display text-base font-semibold text-dashboard-text">
                Delete workspace?
              </h2>
              <p className="mt-2 text-sm text-dashboard-muted">
                The workspace{' '}
                <strong className="text-dashboard-text">
                  {confirmDeleteWorkspace.name}
                </strong>{' '}
                and its invite link will be removed. Boards you own will remain
                safe in <strong className="text-dashboard-text">All Boards</strong>.
              </p>
              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteWorkspace(null)}
                  className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-dashboard-muted hover:text-dashboard-text"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDeleteWorkspace()}
                  disabled={deletingWorkspace}
                  className="cursor-pointer rounded-lg bg-dashboard-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-dashboard-danger-hover disabled:opacity-60"
                >
                  {deletingWorkspace ? 'Deleting...' : 'Delete Workspace'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Lesson Modal */}
      <AnimatePresence>
        {confirmDeleteMap && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setConfirmDeleteMap(null)}
            className="fixed inset-0 z-40 flex items-center justify-center bg-dashboard-overlay p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-dashboard-border bg-dashboard-surface p-6 shadow-2xl"
            >
              <h2 className="font-display text-base font-semibold text-dashboard-text">
                Delete lesson deck?
              </h2>
              <p className="mt-2 text-sm text-dashboard-muted">
                The lesson{' '}
                <strong className="text-dashboard-text">
                  {confirmDeleteMap.title}
                </strong>{' '}
                and all its slides and interactive widgets will be permanently removed.
              </p>
              <div className="mt-5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteMap(null)}
                  className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-dashboard-muted hover:text-dashboard-text"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmDeleteMap()}
                  disabled={deleting}
                  className="cursor-pointer rounded-lg bg-dashboard-danger px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-dashboard-danger-hover disabled:opacity-60"
                >
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
