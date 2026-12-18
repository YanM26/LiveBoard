import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { MotionConfig } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { AchievementUnlockModal } from './components/AchievementUnlockModal';
import { AuthLanding } from './components/AuthLanding';
import { AvatarCustomizer, AvatarOnboarding } from './components/AvatarCustomizer';
import { Dashboard } from './components/Dashboard';
import { DesktopCommandPalette } from './components/DesktopCommandPalette';
import { DesktopUpdateBanner } from './components/DesktopUpdateBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InviteJoinCard } from './components/InviteJoinCard';
import type { NotificationCenterProps } from './components/NotificationCenter';
import {
  NotificationToastStack,
  type NotificationToastItem,
} from './components/NotificationToastStack';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { WhiteboardWorkspace } from './components/WhiteboardWorkspace';
import { useAppTheme } from './hooks/useAppTheme';
import { useDesktopBridge } from './hooks/useDesktopBridge';
import { usePWAInstall } from './hooks/usePWAInstall';
import { auth } from './lib/firebase';
import {
  clearAllNotifications,
  createUserNotification,
  createWhiteboard,
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
  recordGamificationProgress,
  subscribeToIndividualMaps,
  subscribeToUserMaps,
  subscribeToUserNotifications,
  subscribeToUserProfile,
  subscribeToUserWorkspaces,
  syncUserProfile,
} from './lib/firestoreSync';
import {
  ACHIEVEMENT_BY_ID,
  evaluateGamification,
  type AchievementDefinition,
} from './lib/gamification';
import { LESSON_TEMPLATES, type LessonTemplateId } from './lib/lessonTemplates';
import {
  defaultPixelAvatar,
  parsePixelAvatar,
  type PixelAvatarConfig,
} from './lib/pixelAvatar';
import type {
  AchievementId,
  AppNotification,
  CollaboratorPresence,
  MindMapMeta,
  UserProfileDoc,
  WorkspaceMeta,
} from './types/mindmap';

const VALID_LESSON_TEMPLATES = new Set<string>(LESSON_TEMPLATES.map((t) => t.id));

function parseUrlParams(): {
  mapId: string | null;
  workspaceId: string | null;
  code: string | null;
  action: 'new-whiteboard' | 'new-lesson' | null;
  demoTemplateId: LessonTemplateId | null;
} {
  const params = new URLSearchParams(window.location.search);
  const mapId = params.get('map');
  const workspaceId = params.get('workspace');
  const code = params.get('code');
  const rawAction = params.get('action');
  const action =
    rawAction === 'new-whiteboard' || rawAction === 'new-lesson' ? rawAction : null;
  const autostart = params.get('autostart') === '1' || params.get('demo') === '1';
  const rawTemplate = params.get('template');
  const resolvedTemplate: LessonTemplateId =
    rawTemplate && VALID_LESSON_TEMPLATES.has(rawTemplate)
      ? (rawTemplate as LessonTemplateId)
      : 'cafe-conversation';

  return {
    mapId: mapId && /^[a-zA-Z0-9_-]{1,128}$/.test(mapId) ? mapId : null,
    workspaceId:
      workspaceId && /^[a-zA-Z0-9_-]{1,128}$/.test(workspaceId) ? workspaceId : null,
    code: code && /^[a-zA-Z0-9_-]{8,64}$/.test(code) ? code : null,
    action,
    demoTemplateId: autostart ? resolvedTemplate : null,
  };
}

function avatarStorageKey(uid: string): string {
  return `mindweave-avatar:${uid}`;
}

function loadAvatar(uid: string): PixelAvatarConfig | null {
  try {
    const saved = window.localStorage.getItem(avatarStorageKey(uid));
    return saved ? parsePixelAvatar(JSON.parse(saved)) ?? null : null;
  } catch {
    return null;
  }
}

const FOCUS_MODE_STORAGE_KEY = 'mindweave-focus-mode';

function loadFocusMode(): boolean {
  try {
    return window.localStorage.getItem(FOCUS_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function AppContent() {
  const { appTheme, toggleAppTheme } = useAppTheme();
  const { isInstalled, isMac } = usePWAInstall();
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [desktopModalOpen, setDesktopModalOpen] = useState(false);
  const handledLaunchActionRef = useRef(false);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [directMaps, setDirectMaps] = useState<MindMapMeta[]>([]);
  const [workspaceMaps, setWorkspaceMaps] = useState<MindMapMeta[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceMeta[]>([]);
  const [loadingMaps, setLoadingMaps] = useState(true);
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);

  const initialParams = useMemo(() => parseUrlParams(), []);
  const [activeMapId, setActiveMapId] = useState<string | null>(initialParams.mapId);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(
    initialParams.workspaceId
  );
  const [inviteCode, setInviteCode] = useState<string | null>(initialParams.code);
  const [demoTemplateId, setDemoTemplateId] = useState<LessonTemplateId | null>(
    initialParams.demoTemplateId
  );
  const [profileTab, setProfileTab] = useState<'details' | 'achievements' | 'account' | null>(null);
  const [avatarEditorUserId, setAvatarEditorUserId] = useState<string | null>(null);
  const [avatarOverride, setAvatarOverride] = useState<{
    uid: string;
    avatar: PixelAvatarConfig;
  } | null>(null);

  // Achievement unlock celebration queue & replay inspection modal
  const [unlockQueue, setUnlockQueue] = useState<AchievementDefinition[]>([]);
  const [unlockQueueIdx, setUnlockQueueIdx] = useState(0);
  const [replayAchievement, setReplayAchievement] = useState<AchievementDefinition | null>(null);
  const hydratedGamificationUidRef = useRef<string | null>(null);
  const persistedUnlockIdsRef = useRef<Set<AchievementId>>(new Set());

  // Persistent notifications, live toast queue & Focus Mode
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [focusMode, setFocusMode] = useState<boolean>(() => loadFocusMode());
  const [toasts, setToasts] = useState<NotificationToastItem[]>([]);
  const focusModeRef = useRef(focusMode);
  focusModeRef.current = focusMode;
  const notificationsHydratedUidRef = useRef<string | null>(null);
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const peerJoinDedupeRef = useRef<Map<string, number>>(new Map());

  const userId = user?.uid;
  const emailVerified = user?.emailVerified === true;
  const savedAvatar = useMemo(() => (userId ? loadAvatar(userId) : null), [userId]);
  const avatar =
    avatarOverride && avatarOverride.uid === userId ? avatarOverride.avatar : savedAvatar;

  const dismissToast = useCallback((toastId: string) => {
    const timer = toastTimersRef.current.get(toastId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(toastId);
    }
    setToasts((prev) => prev.filter((item) => item.id !== toastId));
  }, []);

  const pushToast = useCallback(
    (notification: AppNotification) => {
      if (focusModeRef.current) return;
      const toastId = `toast_${notification.id}_${Date.now()}`;
      setToasts((prev) => [{ id: toastId, notification }, ...prev].slice(0, 3));
      const timer = window.setTimeout(() => {
        toastTimersRef.current.delete(toastId);
        setToasts((prev) => prev.filter((item) => item.id !== toastId));
      }, 5500);
      toastTimersRef.current.set(toastId, timer);
    },
    []
  );

  const setFocusModeExplicit = useCallback((next: boolean) => {
    setFocusMode(next);
    try {
      window.localStorage.setItem(FOCUS_MODE_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
    if (next) {
      for (const timer of toastTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      toastTimersRef.current.clear();
      setToasts([]);
    }
  }, []);

  const handleToggleFocusMode = useCallback(() => {
    setFocusModeExplicit(!focusModeRef.current);
  }, [setFocusModeExplicit]);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser?.emailVerified) {
        setUserProfile(null);
        setDirectMaps([]);
        setWorkspaceMaps([]);
        setWorkspaces([]);
        setNotifications([]);
        setToasts([]);
        setLoadingProfile(false);
        setLoadingMaps(false);
        setLoadingWorkspaces(false);
        setProfileTab(null);
        setUnlockQueue([]);
        setUnlockQueueIdx(0);
        setReplayAchievement(null);
        hydratedGamificationUidRef.current = null;
        persistedUnlockIdsRef.current.clear();
        notificationsHydratedUidRef.current = null;
        seenNotificationIdsRef.current.clear();
        peerJoinDedupeRef.current.clear();
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !emailVerified) return;
    void syncUserProfile(user);
    setLoadingProfile(true);
    setLoadingMaps(true);
    setLoadingWorkspaces(true);
    hydratedGamificationUidRef.current = null;
    persistedUnlockIdsRef.current.clear();
    notificationsHydratedUidRef.current = null;
    seenNotificationIdsRef.current.clear();

    const unsubProfile = subscribeToUserProfile(
      user.uid,
      (profile) => {
        setUserProfile(profile);
        setLoadingProfile(false);
      },
      (err) => {
        console.error(err);
        setLoadingProfile(false);
      }
    );

    const unsubMaps = subscribeToUserMaps(
      user.uid,
      (list) => {
        setDirectMaps(list);
        setLoadingMaps(false);
      },
      (err) => {
        console.error(err);
        setLoadingMaps(false);
      }
    );

    const unsubWorkspaces = subscribeToUserWorkspaces(
      user.uid,
      (list) => {
        setWorkspaces(list);
        setLoadingWorkspaces(false);
      },
      (err) => {
        console.error(err);
        setLoadingWorkspaces(false);
      }
    );

    const unsubNotifications = subscribeToUserNotifications(
      user.uid,
      (list) => {
        setNotifications(list);
        if (notificationsHydratedUidRef.current !== user.uid) {
          notificationsHydratedUidRef.current = user.uid;
          for (const item of list) {
            seenNotificationIdsRef.current.add(item.id);
          }
          return;
        }
        const newlyArrived = list.filter(
          (item) => !seenNotificationIdsRef.current.has(item.id)
        );
        for (const item of list) {
          seenNotificationIdsRef.current.add(item.id);
        }
        for (const item of newlyArrived.slice(0, 3)) {
          if (!item.read) {
            pushToast(item);
            if (!focusModeRef.current && window.mindweaveDesktop?.isElectron) {
              window.mindweaveDesktop.showNativeNotification({
                id: item.id,
                title: item.title,
                body: item.message,
                targetKind: item.targetKind,
                targetId: item.targetId,
                achievementId: item.achievementId,
              });
            }
          }
        }
      },
      (err) => {
        console.error(err);
      }
    );

    return () => {
      unsubProfile();
      unsubMaps();
      unsubWorkspaces();
      unsubNotifications();
    };
  }, [emailVerified, pushToast, user]);

  // Subscribe to individual boards inside shared workspaces not already in directMaps
  const directMapIdSet = useMemo(() => new Set(directMaps.map((m) => m.id)), [directMaps]);
  const extraWorkspaceMapIdsKey = useMemo(() => {
    const ids: string[] = [];
    for (const ws of workspaces) {
      if (!Array.isArray(ws.mapIds)) continue;
      for (const mapId of ws.mapIds) {
        if (!directMapIdSet.has(mapId)) {
          ids.push(mapId);
        }
      }
    }
    return Array.from(new Set(ids)).sort().join(',');
  }, [workspaces, directMapIdSet]);

  useEffect(() => {
    if (!user || !emailVerified) {
      setWorkspaceMaps([]);
      return;
    }
    const ids = extraWorkspaceMapIdsKey ? extraWorkspaceMapIdsKey.split(',') : [];
    if (ids.length === 0) {
      setWorkspaceMaps([]);
      return;
    }
    const unsub = subscribeToIndividualMaps(ids, setWorkspaceMaps);
    return () => unsub();
  }, [emailVerified, user, extraWorkspaceMapIdsKey]);

  const maps = useMemo(() => {
    const byId = new Map<string, MindMapMeta>();
    for (const m of workspaceMaps) byId.set(m.id, m);
    for (const m of directMaps) byId.set(m.id, m);
    return Array.from(byId.values()).filter((m) => m.boardType === 'whiteboard');
  }, [directMaps, workspaceMaps]);

  // Gamification evaluation & automatic glowing 3D unlock celebration
  const gamification = useMemo(
    () =>
      evaluateGamification({
        uid: user?.uid || '',
        profile: userProfile,
        maps,
        workspaces,
      }),
    [maps, user?.uid, userProfile, workspaces]
  );

  useEffect(() => {
    if (!user || !emailVerified || loadingProfile || loadingMaps || loadingWorkspaces || !userProfile) {
      return;
    }

    const existingIds = userProfile.unlockedAchievements ?? [];
    for (const id of existingIds) {
      persistedUnlockIdsRef.current.add(id);
    }

    const freshToPersist = gamification.newlyUnlocked.filter(
      (ach) => !persistedUnlockIdsRef.current.has(ach.id)
    );

    // First hydration pass: silently backfill any historical achievements already met
    // so reloading the page does not pop up old badges.
    if (hydratedGamificationUidRef.current !== user.uid) {
      hydratedGamificationUidRef.current = user.uid;
      if (freshToPersist.length > 0) {
        const ids = freshToPersist.map((a) => a.id);
        for (const id of ids) persistedUnlockIdsRef.current.add(id);
        void recordGamificationProgress(user.uid, { unlockIds: ids });
      }
      return;
    }

    // Live earned achievements during this session: persist and either defer to
    // notifications when focused (inside a board or Focus Mode enabled) or celebrate immediately.
    if (freshToPersist.length > 0) {
      const ids = freshToPersist.map((a) => a.id);
      for (const id of ids) persistedUnlockIdsRef.current.add(id);
      void recordGamificationProgress(user.uid, { unlockIds: ids });

      const isUserFocused = focusMode || activeMapId !== null;
      if (isUserFocused) {
        const actorName =
          userProfile.displayName || user.displayName || user.email?.split('@')[0] || 'You';
        for (const ach of freshToPersist) {
          void createUserNotification(user.uid, {
            actorUid: user.uid,
            actorName,
            type: 'achievement_unlocked',
            title: `Achievement unlocked: ${ach.title}`,
            message: `${ach.description} (+${ach.xp} XP) — Open anytime to view your 3D badge.`,
            targetKind: 'achievement',
            achievementId: ach.id,
          });
        }
      } else {
        setUnlockQueue((prev) => {
          const existingQueueIds = new Set(prev.map((p) => p.id));
          const additions = freshToPersist.filter((a) => !existingQueueIds.has(a.id));
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      }
    }
  }, [
    activeMapId,
    emailVerified,
    focusMode,
    gamification.newlyUnlocked,
    loadingMaps,
    loadingProfile,
    loadingWorkspaces,
    user,
    userProfile,
  ]);

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseUrlParams();
      setActiveMapId(parsed.mapId);
      setActiveWorkspaceId(parsed.workspaceId);
      setInviteCode(parsed.code);
      setDemoTemplateId(parsed.demoTemplateId);
      setProfileTab(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Global desktop Cmd/Ctrl + K command palette shortcut
  useEffect(() => {
    if (!user || !emailVerified || !avatar) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [avatar, emailVerified, user]);

  // Execute desktop taskbar/dock launch shortcut (?action=new-whiteboard | ?action=new-lesson)
  useEffect(() => {
    if (
      handledLaunchActionRef.current ||
      !initialParams.action ||
      !user ||
      !emailVerified ||
      !avatar
    ) {
      return;
    }
    handledLaunchActionRef.current = true;
    const surfaceTheme = appTheme === 'light' ? 'paper' : 'slate';
    void createWhiteboard(
      user,
      'Everyday Conversation: At the Café',
      'cafe-conversation',
      surfaceTheme,
      null
    )
      .then((newId) => {
        const nextUrl = `${window.location.pathname}?map=${encodeURIComponent(newId)}`;
        window.history.replaceState({}, '', nextUrl);
        setActiveMapId(newId);
        setProfileTab(null);
      })
      .catch((err) => {
        console.error('Failed to run desktop shortcut action:', err);
      });
  }, [appTheme, avatar, emailVerified, initialParams.action, user]);

  const handleQuickCreateLesson = async (
    templateId: LessonTemplateId = 'cafe-conversation'
  ) => {
    if (!user || !emailVerified) return;
    const surfaceTheme = appTheme === 'light' ? 'paper' : 'slate';
    const tpl = LESSON_TEMPLATES.find((t) => t.id === templateId);
    const newId = await createWhiteboard(
      user,
      tpl?.title || 'New English Lesson',
      templateId,
      surfaceTheme,
      activeWorkspaceId
    );
    navigateToMap(newId);
  };

  const navigateToMap = useCallback((mapId: string) => {
    const nextUrl = `${window.location.pathname}?map=${encodeURIComponent(mapId)}`;
    window.history.pushState({}, '', nextUrl);
    setActiveMapId(mapId);
    setProfileTab(null);
    setInviteCode(null);
  }, []);

  const navigateToWorkspace = useCallback((workspaceId: string | null) => {
    const nextUrl = workspaceId
      ? `${window.location.pathname}?workspace=${encodeURIComponent(workspaceId)}`
      : window.location.pathname;
    window.history.pushState({}, '', nextUrl);
    setActiveMapId(null);
    setActiveWorkspaceId(workspaceId);
    setProfileTab(null);
    setInviteCode(null);
  }, []);

  const navigateToDashboard = useCallback(() => {
    navigateToWorkspace(activeWorkspaceId);
  }, [activeWorkspaceId, navigateToWorkspace]);

  const openProfile = (tab: 'details' | 'achievements' | 'account' = 'details') => {
    setActiveMapId(null);
    setProfileTab(tab);
  };

  const unreadNotificationsCount = useMemo(
    () => notifications.reduce((acc, item) => (item.read ? acc : acc + 1), 0),
    [notifications]
  );

  const quickCreateRef = useRef(handleQuickCreateLesson);
  quickCreateRef.current = handleQuickCreateLesson;

  const {
    nativeUpdateState,
    publicationUpdateAvailable,
    dismissPublicationUpdate,
    installNativeUpdate,
    applyPublicationUpdate,
  } = useDesktopBridge({
    unreadCount: unreadNotificationsCount,
    focusMode,
    onTrayAction: (payload) => {
      if (payload.action === 'new-mindmap' || payload.action === 'new-whiteboard') {
        void quickCreateRef.current('cafe-conversation');
      } else if (payload.action === 'toggle-focus-mode') {
        if (typeof payload.enabled === 'boolean') {
          setFocusModeExplicit(payload.enabled);
        } else {
          handleToggleFocusMode();
        }
      }
    },
    onNotificationClick: (payload) => {
      if (user && payload.id) {
        void markNotificationRead(user.uid, payload.id);
      }
      if (payload.achievementId) {
        const ach = ACHIEVEMENT_BY_ID[payload.achievementId as AchievementId];
        if (ach) {
          setReplayAchievement(ach);
        }
        return;
      }
      if (payload.targetKind === 'map' && payload.targetId) {
        navigateToMap(payload.targetId);
      } else if (payload.targetKind === 'workspace' && payload.targetId) {
        navigateToWorkspace(payload.targetId);
      }
    },
  });

  const handleMarkNotificationRead = useCallback(
    (id: string) => {
      if (!user) return;
      void markNotificationRead(user.uid, id);
    },
    [user]
  );

  const handleMarkAllNotificationsRead = useCallback(() => {
    if (!user) return;
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length > 0) {
      void markAllNotificationsRead(user.uid, unreadIds);
    }
  }, [notifications, user]);

  const handleDeleteNotification = useCallback(
    (id: string) => {
      if (!user) return;
      void deleteNotification(user.uid, id);
    },
    [user]
  );

  const handleClearNotifications = useCallback(() => {
    if (!user) return;
    const allIds = notifications.map((n) => n.id);
    if (allIds.length > 0) {
      void clearAllNotifications(user.uid, allIds);
    }
  }, [notifications, user]);

  const handleSelectNotification = useCallback(
    (notification: AppNotification) => {
      if (user && !notification.read) {
        void markNotificationRead(user.uid, notification.id);
      }
      if (notification.achievementId) {
        const ach = ACHIEVEMENT_BY_ID[notification.achievementId];
        if (ach) {
          setReplayAchievement(ach);
        }
        return;
      }
      if (notification.type === 'access_revoked') {
        return;
      }
      if (notification.targetKind === 'map' && notification.targetId) {
        navigateToMap(notification.targetId);
      } else if (notification.targetKind === 'workspace' && notification.targetId) {
        navigateToWorkspace(notification.targetId);
      }
    },
    [navigateToMap, navigateToWorkspace, user]
  );

  const handlePeerEnteredBoard = useCallback(
    (peer: CollaboratorPresence, boardTitle: string, mapId: string) => {
      if (!user || peer.uid === user.uid) return;
      const dedupeKey = `${mapId}:${peer.uid}`;
      const now = Date.now();
      const lastSeen = peerJoinDedupeRef.current.get(dedupeKey) ?? 0;
      if (now - lastSeen < 5 * 60 * 1000) return;
      peerJoinDedupeRef.current.set(dedupeKey, now);

      const peerName = (peer.displayName || 'Collaborator').slice(0, 80);
      const safeTitle = (boardTitle || 'Shared Board').slice(0, 80);
      void createUserNotification(user.uid, {
        actorUid: user.uid,
        actorName: peerName,
        type: 'board_live_join',
        title: `${peerName} entered "${safeTitle}"`,
        message: `${peerName} joined the live session on this board.`,
        targetId: mapId,
        targetKind: 'map',
      });
    },
    [user]
  );

  const notificationCenterProps: Omit<NotificationCenterProps, 'tone' | 'isInsideBoard'> = useMemo(
    () => ({
      notifications,
      unreadCount: unreadNotificationsCount,
      focusMode,
      onToggleFocusMode: handleToggleFocusMode,
      onSelectNotification: handleSelectNotification,
      onMarkRead: handleMarkNotificationRead,
      onMarkAllRead: handleMarkAllNotificationsRead,
      onDeleteNotification: handleDeleteNotification,
      onClearAll: handleClearNotifications,
    }),
    [
      focusMode,
      handleClearNotifications,
      handleDeleteNotification,
      handleMarkAllNotificationsRead,
      handleMarkNotificationRead,
      handleSelectNotification,
      handleToggleFocusMode,
      notifications,
      unreadNotificationsCount,
    ]
  );

  const demoAvatar = useMemo(() => defaultPixelAvatar('demo-teacher'), []);

  const handleStartDemo = useCallback((templateId: LessonTemplateId = 'cafe-conversation') => {
    setDemoTemplateId(templateId);
    try {
      const nextUrl = `${window.location.pathname}?demo=1&template=${encodeURIComponent(templateId)}`;
      window.history.pushState({}, '', nextUrl);
    } catch {
      // Ignore history errors
    }
  }, []);

  const handleExitDemo = useCallback(() => {
    setDemoTemplateId(null);
    try {
      window.history.pushState({}, '', window.location.pathname);
    } catch {
      // Ignore history errors
    }
  }, []);

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-dashboard-bg">
        <Loader2 className="size-5 animate-spin text-dashboard-accent" />
      </div>
    );
  }

  if (!user || !emailVerified) {
    if (demoTemplateId) {
      return (
        <WhiteboardWorkspace
          key={`demo:${demoTemplateId}`}
          mapId={`demo-${demoTemplateId}`}
          user={null}
          workspaces={[]}
          appTheme={appTheme}
          onToggleTheme={toggleAppTheme}
          onBack={handleExitDemo}
          avatar={demoAvatar}
          onCustomizeAvatar={handleExitDemo}
          notificationProps={notificationCenterProps}
          onPeerEnteredBoard={() => {}}
          demoMode={{
            templateId: demoTemplateId,
            onRequestSignIn: handleExitDemo,
          }}
        />
      );
    }

    return (
      <AuthLanding
        hasPendingInvite={Boolean((activeMapId || activeWorkspaceId) && inviteCode)}
        appTheme={appTheme}
        onToggleTheme={toggleAppTheme}
        hasUnverifiedSession={Boolean(user)}
        onStartDemo={handleStartDemo}
      />
    );
  }

  const onSaveAvatar = (nextAvatar: PixelAvatarConfig) => {
    try {
      window.localStorage.setItem(avatarStorageKey(user.uid), JSON.stringify(nextAvatar));
    } catch {
      // Keep the saved choice available for this session.
    }
    setAvatarOverride({ uid: user.uid, avatar: nextAvatar });
    setAvatarEditorUserId(null);
    void recordGamificationProgress(user.uid, { avatarCustomized: true });
  };

  if (!avatar) {
    return <AvatarOnboarding key={user.uid} onSave={onSaveAvatar} />;
  }

  if (activeWorkspaceId && inviteCode && !loadingWorkspaces) {
    const alreadyWorkspaceMember = workspaces.some((ws) => ws.id === activeWorkspaceId);
    if (!alreadyWorkspaceMember) {
      return (
        <InviteJoinCard
          user={user}
          kind="workspace"
          targetId={activeWorkspaceId}
          code={inviteCode}
          onJoined={(wsId) => navigateToWorkspace(wsId)}
          onCancel={() => navigateToWorkspace(null)}
        />
      );
    }
  }

  if (activeMapId && inviteCode && !loadingMaps) {
    const alreadyMember = maps.some((m) => m.id === activeMapId);
    if (!alreadyMember) {
      return (
        <InviteJoinCard
          user={user}
          kind="map"
          targetId={activeMapId}
          code={inviteCode}
          onJoined={navigateToMap}
          onCancel={() => navigateToWorkspace(null)}
        />
      );
    }
  }

  const onCustomizeAvatar = () => setAvatarEditorUserId(user.uid);

  const activeCelebration = unlockQueue[unlockQueueIdx] ?? null;

  const handleDismissCelebration = () => {
    if (unlockQueueIdx + 1 < unlockQueue.length) {
      setUnlockQueueIdx((idx) => idx + 1);
    } else {
      setUnlockQueue([]);
      setUnlockQueueIdx(0);
    }
  };

  return (
    <>
      {activeMapId ? (
        <WhiteboardWorkspace
          mapId={activeMapId}
          user={user}
          workspaces={workspaces}
          appTheme={appTheme}
          onToggleTheme={toggleAppTheme}
          onBack={navigateToDashboard}
          avatar={avatar}
          onCustomizeAvatar={onCustomizeAvatar}
          notificationProps={notificationCenterProps}
          onPeerEnteredBoard={handlePeerEnteredBoard}
        />
      ) : profileTab ? (
        <ProfileView
          user={user}
          profile={userProfile}
          maps={maps}
          workspaces={workspaces}
          gamification={gamification}
          avatar={avatar}
          appTheme={appTheme}
          initialTab={profileTab}
          onBack={() => setProfileTab(null)}
          onCustomizeAvatar={onCustomizeAvatar}
          onInspectAchievement={(ach) => setReplayAchievement(ach)}
        />
      ) : (
        <Dashboard
          user={user}
          userProfile={userProfile}
          gamification={gamification}
          maps={maps}
          workspaces={workspaces}
          selectedWorkspaceId={activeWorkspaceId}
          onSelectWorkspace={navigateToWorkspace}
          loading={loadingMaps || loadingWorkspaces}
          appTheme={appTheme}
          onToggleTheme={toggleAppTheme}
          onOpenMap={navigateToMap}
          onOpenProfile={openProfile}
          avatar={avatar}
          onCustomizeAvatar={onCustomizeAvatar}
          notificationProps={notificationCenterProps}
        />
      )}

      {avatarEditorUserId === user.uid && (
        <AvatarCustomizer
          avatar={avatar}
          onClose={() => setAvatarEditorUserId(null)}
          onSave={onSaveAvatar}
        />
      )}

      {/* Celebratory 3D Achievement Unlock Modal (live unlocks when not focused) */}
      <AchievementUnlockModal
        achievement={activeCelebration}
        queueIndex={unlockQueueIdx}
        queueTotal={unlockQueue.length}
        onNext={handleDismissCelebration}
        onViewProfile={() => openProfile('achievements')}
      />

      {/* 3D Emblem Showcase Replay Modal (clicking earned badge in Profile or Notification) */}
      <AchievementUnlockModal
        achievement={activeCelebration ? null : replayAchievement}
        isReplay
        onNext={() => setReplayAchievement(null)}
      />

      {/* Live non-blocking notification toasts (silenced automatically in Focus Mode) */}
      <NotificationToastStack
        toasts={toasts}
        focusMode={focusMode}
        onSelect={handleSelectNotification}
        onDismiss={dismissToast}
      />

      {/* Global Desktop Command Palette (Cmd/Ctrl + K) */}
      <DesktopCommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        maps={maps}
        workspaces={workspaces}
        activeMapId={activeMapId}
        appTheme={appTheme}
        isInstalled={isInstalled}
        isMac={isMac}
        onOpenMap={navigateToMap}
        onSelectWorkspace={navigateToWorkspace}
        onCreateLesson={(templateId) => void handleQuickCreateLesson(templateId)}
        onToggleTheme={toggleAppTheme}
        onOpenProfile={openProfile}
        onOpenDesktopInstall={() => setDesktopModalOpen(true)}
      />

      {/* External Desktop App Modal triggered from Command Palette */}
      {desktopModalOpen && (
        <PWAInstallButton
          openExternalModal
          onExternalModalClose={() => setDesktopModalOpen(false)}
        />
      )}

      {/* Hybrid Auto-Update Banner (silenced automatically in Focus Mode) */}
      <DesktopUpdateBanner
        focusMode={focusMode}
        nativeUpdateState={nativeUpdateState}
        publicationUpdateAvailable={publicationUpdateAvailable}
        onInstallNativeUpdate={() => void installNativeUpdate()}
        onApplyPublicationUpdate={() => void applyPublicationUpdate()}
        onDismissPublicationUpdate={dismissPublicationUpdate}
      />

      {/* Offline Status Indicator */}
      <OfflineIndicator />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AppContent />
      </ErrorBoundary>
    </MotionConfig>
  );
}
