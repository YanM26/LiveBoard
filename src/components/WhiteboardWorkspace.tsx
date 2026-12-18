import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import type { User } from 'firebase/auth';
import { AnimatePresence } from 'motion/react';
import { useStore } from 'zustand';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  EyeOff,
  FileText,
  GripHorizontal,
  Loader2,
  LogIn,
  Pencil,
  Play,
  Presentation,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AppTheme } from '../hooks/useAppTheme';
import { useCollaboration } from '../hooks/useCollaboration';
import { CANVAS_SAVE_DEBOUNCE_MS, useDebouncedCanvasSave } from '../hooks/useDebouncedCanvasSave';
import { getAvatarDisplacements, type CursorPoint } from '../lib/avatarCollision';
import { getCanvasThemePreset } from '../lib/canvasThemes';
import { runThemeViewTransition } from '../lib/themeTransition';
import {
  persistWhiteboardBatch,
  subscribeToWhiteboard,
  updateMapMeta,
} from '../lib/firestoreSync';
import {
  applySlideLayoutPreset,
  clampRectToSlide,
  computeSlideFitViewport,
  extractOrderedSlides,
  findNextOpenSlot,
  getAdjacentSlideId,
  reorderLayerZIndices,
  reorderSlideOrder,
  SLIDE_HEIGHT,
  SLIDE_MARGIN,
  SLIDE_WIDTH,
  snapRectWithGuides,
  type AlignmentGuide,
  type SlideArrangePreset,
  type SlideRect,
} from '../lib/lessonSlides';
import {
  buildEnglishLessonDeck,
  buildSlidePresetItems,
  SLIDE_LAYOUT_PRESETS,
  type LessonTemplateId,
  type SlideLayoutPresetId,
} from '../lib/lessonTemplates';
import { createId } from '../lib/mindmapLayout';
import { defaultPixelAvatar, type PixelAvatarConfig } from '../lib/pixelAvatar';
import {
  buildSmoothRoundedSvgPath,
  normalizeStrokeToDrawingBox,
  shouldAppendStrokePoint,
  smoothStrokePoints,
  type Point2D,
} from '../lib/whiteboardDrawing';
import {
  compressImageFileToDataUrl,
  extractYouTubeVideoId,
  getHostnameLabel,
  getStickerById,
  getStickyPalette,
  sanitizeBoardUrl,
} from '../lib/whiteboardStickers';
import type {
  CollaboratorPresence,
  MindMapMeta,
  MindMapTheme,
  UserRole,
  WhiteboardFontSize,
  WhiteboardItemRecord,
  WhiteboardWidgetData,
  WhiteboardWidgetType,
  WorkspaceMeta,
} from '../types/mindmap';
import { LessonPresentBar, TeacherNotesDrawer } from './LessonPresentBar';
import type { NotificationCenterProps } from './NotificationCenter';
import { PixelAvatar } from './PixelAvatar';
import { ShareModal } from './ShareModal';
import { SlideFilmstripRail } from './SlideFilmstripRail';
import { SlideStudioRightPanel, type RightPanelTab } from './SlideStudioRightPanel';
import { Tooltip } from './Tooltip';
import { WhiteboardLinkCard } from './WhiteboardLinkCard';
import { WhiteboardShapeItem } from './WhiteboardShapeItem';
import {
  createDefaultWidgetData,
  WIDGET_CATALOG,
  WhiteboardWidgetCard,
} from './WhiteboardWidgetCard';
import { WorkspaceTopHeader } from './WorkspaceTopHeader';

interface WhiteboardWorkspaceProps {
  mapId: string;
  user: User | null;
  workspaces?: WorkspaceMeta[];
  appTheme: AppTheme;
  onToggleTheme: () => void;
  onBack: () => void;
  avatar: PixelAvatarConfig;
  onCustomizeAvatar: () => void;
  notificationProps: Omit<NotificationCenterProps, 'tone' | 'isInsideBoard'>;
  onPeerEnteredBoard: (peer: CollaboratorPresence, boardTitle: string, mapId: string) => void;
  demoMode?: {
    templateId?: LessonTemplateId;
    onRequestSignIn?: () => void;
  };
}

const DEFAULT_PAGE_ID = 'page_main';
const MAX_UNDO_HISTORY = 40;

const FONT_SIZE_CLASSES: Record<WhiteboardFontSize, string> = {
  sm: 'text-sm leading-relaxed',
  md: 'text-base leading-relaxed',
  lg: 'text-xl leading-snug',
  xl: 'text-3xl leading-tight font-display',
};

type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se' | 'e' | 's';

function formatSavedTime(ms: number | null): string {
  if (!ms) return 'Not saved yet';
  return `Last saved ${new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })}`;
}

function extractTimestampMs(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'object') {
    const v = value as { toMillis?: () => number; seconds?: number };
    if (typeof v.toMillis === 'function') return v.toMillis();
    if (typeof v.seconds === 'number') return v.seconds * 1000;
  }
  return null;
}

function sameWhiteboardItem(a: WhiteboardItemRecord, b: WhiteboardItemRecord): boolean {
  const keysA = Object.keys(a) as (keyof WhiteboardItemRecord)[];
  const keysB = Object.keys(b) as (keyof WhiteboardItemRecord)[];
  if (keysA.length !== keysB.length) return false;
  return keysB.every((k) => {
    if (k === 'widgetData') {
      return JSON.stringify(a.widgetData) === JSON.stringify(b.widgetData);
    }
    return a[k] === b[k];
  });
}

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function getMinSizeForItem(item: WhiteboardItemRecord): { minW: number; minH: number } {
  if (item.kind === 'widget') return { minW: 260, minH: 180 };
  if (item.kind === 'text') return { minW: 140, minH: 48 };
  if (item.kind === 'sticky') return { minW: 160, minH: 96 };
  if (item.kind === 'youtube') return { minW: 280, minH: 180 };
  if (item.kind === 'image') return { minW: 140, minH: 100 };
  return { minW: 100, minH: 60 };
}

function RemoteCanvasAvatar({ user }: { user: CollaboratorPresence }) {
  const fallback = useMemo(() => defaultPixelAvatar(user.uid), [user.uid]);
  return <PixelAvatar avatar={user.avatar ?? fallback} size={30} circular trackPointer={false} />;
}

export function WhiteboardWorkspace({
  mapId,
  user,
  workspaces = [],
  appTheme,
  onBack,
  avatar,
  notificationProps,
  onPeerEnteredBoard,
  demoMode,
}: WhiteboardWorkspaceProps) {
  const isDemoMode = Boolean(demoMode);
  const effectiveUid = user?.uid || 'demo-teacher';
  const demoStorageKey = `mindweave-demo-lesson-v2:${demoMode?.templateId || 'cafe-conversation'}`;

  const [meta, setMeta] = useState<MindMapMeta | null>(null);
  const [items, setItems] = useState<Record<string, WhiteboardItemRecord>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [canvasTheme, setCanvasTheme] = useState<MindMapTheme>(
    appTheme === 'light' ? 'paper' : 'slate'
  );
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);

  // 3-Pane Studio Panel State
  const [filmstripCollapsed, setFilmstripCollapsed] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState<RightPanelTab>('widgets');

  // Slide & Selection State
  const [activePageId, setActivePageId] = useState<string>(DEFAULT_PAGE_ID);
  const activePageIdRef = useRef(activePageId);
  activePageIdRef.current = activePageId;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const editingTextIdRef = useRef<string | null>(null);
  editingTextIdRef.current = editingTextId;

  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuide[]>([]);
  const [loadingLinkIds, setLoadingLinkIds] = useState<Record<string, boolean>>({});
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Fixed 16:9 Stage Auto-Fit Scale
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const slideSurfaceRef = useRef<HTMLDivElement>(null);
  const [stageScale, setStageScale] = useState(0.8);
  const stageScaleRef = useRef(stageScale);
  stageScaleRef.current = stageScale;

  // Live Teach Mode State
  const [presentMode, setPresentMode] = useState(false);
  const [paceLocked, setPaceLocked] = useState(false);
  const [laserActive, setLaserActive] = useState(false);
  const [curtainActive, setCurtainActive] = useState(false);
  const [curtainTopPct, setCurtainTopPct] = useState(50);
  const [drawActive, setDrawActive] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [classStars, setClassStars] = useState(0);
  const [localLaserPoint, setLocalLaserPoint] = useState<{ x: number; y: number } | null>(null);
  const [remoteLaserPoint, setRemoteLaserPoint] = useState<{ x: number; y: number } | null>(null);
  const [remoteSyncNotice, setRemoteSyncNotice] = useState<string | null>(null);
  const [activeStrokePoints, setActiveStrokePoints] = useState<Point2D[] | null>(null);
  const activeStrokeRef = useRef<Point2D[] | null>(null);

  // Undo / Redo Stacks
  const [undoStack, setUndoStack] = useState<Array<Record<string, WhiteboardItemRecord>>>([]);
  const [redoStack, setRedoStack] = useState<Array<Record<string, WhiteboardItemRecord>>>([]);

  // Refs for sync & drag/resize
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const hasLoadedBoardRef = useRef(false);
  const activeInteractionIdRef = useRef<string | null>(null);
  const broadcastTimerRef = useRef<number | null>(null);
  const queuedBroadcastRef = useRef<Map<string, WhiteboardItemRecord>>(new Map());
  const lastLaserEmitRef = useRef(0);

  const interactionRef = useRef<{
    type: 'drag' | 'resize';
    itemId: string;
    handle?: ResizeHandle;
    startClientX: number;
    startClientY: number;
    origRect: SlideRect;
    liveRect: SlideRect;
    snapshotBefore: Record<string, WhiteboardItemRecord>;
    moved: boolean;
  } | null>(null);

  // Effective role & permissions
  const parentWorkspace = useMemo(
    () => (meta?.workspaceId ? workspaces.find((ws) => ws.id === meta.workspaceId) || null : null),
    [meta?.workspaceId, workspaces]
  );

  const role: UserRole = useMemo(() => {
    if (isDemoMode) return 'owner';
    if (!meta) return 'viewer';
    if (meta.ownerId === effectiveUid) return 'owner';
    const direct = meta.roles?.[effectiveUid];
    if (direct === 'editor') return 'editor';
    if (parentWorkspace) {
      const wsRole =
        parentWorkspace.ownerId === effectiveUid
          ? 'owner'
          : parentWorkspace.roles?.[effectiveUid] || 'viewer';
      if (wsRole === 'owner' || wsRole === 'editor') return 'editor';
    }
    return direct || 'viewer';
  }, [effectiveUid, isDemoMode, meta, parentWorkspace]);

  const canEdit = role === 'owner' || role === 'editor';
  const themePreset = useMemo(() => getCanvasThemePreset(canvasTheme), [canvasTheme]);
  const isDarkCanvas = themePreset.mode === 'dark';

  // Auto-dismiss transient toast notices
  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  // Auto-fit 16:9 Slide Stage via ResizeObserver (no infinite pan/zoom drift)
  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const fit = computeSlideFitViewport(
        rect.width,
        rect.height,
        presentMode ? 24 : 28,
        SLIDE_WIDTH,
        SLIDE_HEIGHT,
        0.25,
        1.5
      );
      setStageScale(fit.zoom);
    };

    recompute();
    const observer = new ResizeObserver(recompute);
    observer.observe(el);
    return () => observer.disconnect();
  }, [presentMode, filmstripCollapsed, rightPanelCollapsed, loading]);

  // Debounced Persistence (Firestore in cloud mode, localStorage in demo mode)
  const {
    saveState: savingState,
    schedule: scheduleSave,
    flush: flushDebouncedSave,
    markInitialSyncedCount,
    isLocalWriteProtected,
    isLocalDeleteProtected,
    reconcileIncomingMap,
  } = useDebouncedCanvasSave<WhiteboardItemRecord>({
    boardId: mapId,
    canEdit,
    debounceMs: isDemoMode ? 350 : CANVAS_SAVE_DEBOUNCE_MS,
    getTotalCount: () =>
      Object.values(itemsRef.current).filter((item) => item.kind !== 'page').length,
    persistBatch: async (targetBoardId, upserts, deletes, totalCount, touchMeta) => {
      if (isDemoMode) {
        try {
          window.localStorage.setItem(
            demoStorageKey,
            JSON.stringify({
              title: meta?.title || 'Everyday Conversation: Ordering at a Café',
              theme: canvasTheme,
              items: itemsRef.current,
              updatedAtMs: Date.now(),
            })
          );
        } catch {
          // Ignore storage quota errors in demo mode
        }
        return;
      }
      return persistWhiteboardBatch(
        targetBoardId,
        effectiveUid,
        upserts,
        deletes,
        totalCount,
        touchMeta
      );
    },
    onSaved: (savedAt) => setLastSavedAt(savedAt),
  });

  const flushSave = useCallback(
    (forceTouchMeta = false) =>
      flushDebouncedSave({ forceTouchMeta, drainAll: forceTouchMeta }),
    [flushDebouncedSave]
  );

  // Load Deck (Firestore real-time subscription or instant demo lesson)
  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    hasLoadedBoardRef.current = false;
    setActivePageId(DEFAULT_PAGE_ID);
    setSelectedId(null);
    setEditingTextId(null);
    setUndoStack([]);
    setRedoStack([]);

    if (isDemoMode) {
      let initialItems: Record<string, WhiteboardItemRecord> | null = null;
      let initialTitle = 'Everyday Conversation: Ordering at a Café';
      let initialTheme: MindMapTheme = appTheme === 'light' ? 'paper' : 'slate';
      try {
        const raw = window.localStorage.getItem(demoStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as {
            title?: string;
            theme?: MindMapTheme;
            items?: Record<string, WhiteboardItemRecord>;
          };
          if (parsed?.items && Object.keys(parsed.items).length > 0) {
            initialItems = parsed.items;
            if (parsed.title) initialTitle = parsed.title;
            if (parsed.theme) initialTheme = parsed.theme;
          }
        }
      } catch {
        // Fallback to fresh demo deck
      }

      if (!initialItems) {
        initialItems = buildEnglishLessonDeck(
          demoMode?.templateId || 'cafe-conversation',
          initialTitle,
          effectiveUid
        );
      }

      const slides = extractOrderedSlides(initialItems, DEFAULT_PAGE_ID);
      const demoMeta: MindMapMeta = {
        id: mapId,
        title: initialTitle,
        boardType: 'whiteboard',
        ownerId: effectiveUid,
        ownerName: 'Demo Teacher',
        memberIds: [effectiveUid],
        roles: { [effectiveUid]: 'owner' },
        memberNames: { [effectiveUid]: 'Demo Teacher' },
        shareRole: 'none',
        shareCode: 'demo-preview',
        theme: initialTheme,
        layoutMode: 'free',
        nodeCount: Object.values(initialItems).filter((it) => it.kind !== 'page').length,
        updatedAt: Date.now(),
      };
      setMeta(demoMeta);
      setCanvasTheme(initialTheme);
      setItems(initialItems);
      if (slides[0]?.id) setActivePageId(slides[0].id);
      setLastSavedAt(Date.now());
      hasLoadedBoardRef.current = true;
      setLoading(false);
      return;
    }

    const unsub = subscribeToWhiteboard(
      mapId,
      (nextMeta) => {
        if (!nextMeta) {
          setMeta(null);
          setLoadError('This lesson deck could not be found or you no longer have access.');
          setLoading(false);
          return;
        }
        setMeta(nextMeta);
        if (nextMeta.theme) setCanvasTheme(nextMeta.theme);
        const ts = extractTimestampMs(nextMeta.updatedAt);
        if (ts) setLastSavedAt((prev) => (prev && prev > ts ? prev : ts));
      },
      (boardDoc, syncMeta) => {
        if (boardDoc) {
          if (hasLoadedBoardRef.current && syncMeta.hasPendingWrites) {
            return;
          }
          const isFirstLoad = !hasLoadedBoardRef.current;
          hasLoadedBoardRef.current = true;
          if (isFirstLoad) {
            const visualCount = Object.values(boardDoc.items || {}).filter(
              (it) => it.kind !== 'page'
            ).length;
            markInitialSyncedCount(visualCount);
          }

          setItems((prev) => {
            const lockedIds = new Set<string>();
            if (activeInteractionIdRef.current) lockedIds.add(activeInteractionIdRef.current);
            if (editingTextIdRef.current) lockedIds.add(editingTextIdRef.current);

            const reconciled = reconcileIncomingMap(
              boardDoc.items || {},
              prev,
              lockedIds,
              sameWhiteboardItem
            );

            const prevKeys = Object.keys(prev);
            const nextKeys = Object.keys(reconciled);
            if (
              prevKeys.length === nextKeys.length &&
              nextKeys.every((k) => prev[k] === reconciled[k])
            ) {
              return prev;
            }
            return reconciled;
          });

          const ts = extractTimestampMs(boardDoc.updatedAt);
          if (ts) setLastSavedAt((prev) => (prev && prev > ts ? prev : ts));
        }
        setLoading(false);
      },
      (err) => {
        setLoadError(err.message || 'Could not load lesson slides.');
        setLoading(false);
      }
    );

    return () => {
      unsub();
      if (broadcastTimerRef.current !== null) {
        window.clearTimeout(broadcastTimerRef.current);
        broadcastTimerRef.current = null;
      }
    };
  }, [
    appTheme,
    demoMode?.templateId,
    demoStorageKey,
    effectiveUid,
    isDemoMode,
    mapId,
    markInitialSyncedCount,
    reconcileIncomingMap,
  ]);

  // Real-time WebSocket Collaboration
  const handleRemoteBoardUpsert = useCallback(
    (remoteItems: WhiteboardItemRecord[]) => {
      setItems((prev) => {
        let next: Record<string, WhiteboardItemRecord> | undefined;
        const lockedId = activeInteractionIdRef.current;
        const editingId = editingTextIdRef.current;
        for (const item of remoteItems) {
          if (
            item.id === lockedId ||
            item.id === editingId ||
            isLocalWriteProtected(item.id, item.updatedAtMs)
          ) {
            continue;
          }
          const current = (next ?? prev)[item.id];
          if (current && sameWhiteboardItem(current, item)) continue;
          next ??= { ...prev };
          next[item.id] = item;
        }
        return next ?? prev;
      });
    },
    [isLocalWriteProtected]
  );

  const handleRemoteBoardDelete = useCallback(
    (itemIds: string[]) => {
      const allowedIds = itemIds.filter(
        (id) =>
          id !== activeInteractionIdRef.current &&
          id !== editingTextIdRef.current &&
          !isLocalDeleteProtected(id)
      );
      if (allowedIds.length === 0) return;
      setItems((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const id of allowedIds) {
          if (next[id]) {
            delete next[id];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      setSelectedId((curr) => (curr && allowedIds.includes(curr) ? null : curr));
    },
    [isLocalDeleteProtected]
  );

  const handleRemoteMetaUpdate = useCallback(
    (patch: Partial<Pick<MindMapMeta, 'title' | 'theme' | 'layoutMode'>>) => {
      setMeta((prev) => (prev ? { ...prev, ...patch } : prev));
      if (patch.theme) setCanvasTheme(patch.theme);
    },
    []
  );

  const handleRemoteSlideSync = useCallback(
    (payload: {
      pageId: string;
      paceLocked: boolean;
      laser?: { x: number; y: number } | null;
      stars?: number;
      fromName: string;
    }) => {
      if (payload.laser !== undefined) {
        setRemoteLaserPoint(payload.laser);
      }
      if (typeof payload.stars === 'number') {
        setClassStars(payload.stars);
      }
      if (payload.paceLocked && payload.pageId && payload.pageId !== activePageIdRef.current) {
        setActivePageId(payload.pageId);
        setRemoteSyncNotice(`Synced to ${payload.fromName}’s slide`);
      } else if (!payload.paceLocked) {
        setRemoteSyncNotice(null);
      }
    },
    []
  );

  const {
    status: wsStatus,
    remoteUsers,
    cursorStore,
    emitCursorMove,
    emitCursorLeave,
    emitNodeFocus,
    emitBoardUpsert,
    emitBoardDelete,
    emitMapMeta,
    emitSlideSync,
  } = useCollaboration({
    mapId: isDemoMode ? null : mapId,
    user: isDemoMode ? null : user,
    avatar,
    onRemoteBoardUpsert: handleRemoteBoardUpsert,
    onRemoteBoardDelete: handleRemoteBoardDelete,
    onRemoteMetaUpdate: handleRemoteMetaUpdate,
    onRemoteSlideSync: handleRemoteSlideSync,
    onPeerJoined: (peer) => {
      onPeerEnteredBoard(peer, meta?.title || 'English Lesson', mapId);
    },
  });

  const remoteCursors = useStore(cursorStore);

  useEffect(() => {
    emitNodeFocus(selectedId, editingTextId);
  }, [selectedId, editingTextId, emitNodeFocus]);

  const queueRealtimeUpsert = useCallback(
    (item: WhiteboardItemRecord, immediate = false) => {
      if (immediate) {
        queuedBroadcastRef.current.delete(item.id);
        emitBoardUpsert([item]);
        return;
      }
      queuedBroadcastRef.current.set(item.id, item);
      if (broadcastTimerRef.current !== null) return;
      broadcastTimerRef.current = window.setTimeout(() => {
        broadcastTimerRef.current = null;
        const batch = Array.from(queuedBroadcastRef.current.values());
        queuedBroadcastRef.current.clear();
        if (batch.length > 0) emitBoardUpsert(batch);
      }, 50);
    },
    [emitBoardUpsert]
  );

  // Ordered Slides & Items for Active Slide
  const slides = useMemo(
    () => extractOrderedSlides(items, DEFAULT_PAGE_ID),
    [items]
  );

  useEffect(() => {
    if (slides.length === 0) return;
    if (!slides.some((s) => s.id === activePageId)) {
      setActivePageId(slides[0].id);
    }
  }, [activePageId, slides]);

  const activeSlideIndex = useMemo(
    () => Math.max(0, slides.findIndex((s) => s.id === activePageId)),
    [activePageId, slides]
  );
  const activeSlide = slides[activeSlideIndex] ?? slides[0] ?? null;
  const primarySlideId = slides[0]?.id ?? DEFAULT_PAGE_ID;

  const activeSlideItems = useMemo(() => {
    const validIds = new Set(slides.map((s) => s.id));
    return Object.values(items)
      .filter((it) => {
        if (it.kind === 'page') return false;
        const pid = it.pageId && validIds.has(it.pageId) ? it.pageId : primarySlideId;
        return pid === activePageId;
      })
      .sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0));
  }, [activePageId, items, primarySlideId, slides]);

  const visibleSlideItems = useMemo(
    () => activeSlideItems.filter((it) => !it.hidden),
    [activeSlideItems]
  );

  const selectedItem = useMemo(
    () => (selectedId ? activeSlideItems.find((it) => it.id === selectedId) ?? null : null),
    [activeSlideItems, selectedId]
  );

  const allItemsList = useMemo(() => Object.values(items), [items]);

  const getNextZIndex = useCallback(() => {
    let maxZ = 1;
    for (const item of Object.values(itemsRef.current)) {
      if (item.kind !== 'page' && (item.zIndex ?? 0) > maxZ) {
        maxZ = item.zIndex ?? 0;
      }
    }
    return maxZ + 1;
  }, []);

  // History Helpers
  const pushUndoSnapshot = useCallback((snapshot?: Record<string, WhiteboardItemRecord>) => {
    const snap = snapshot ?? itemsRef.current;
    setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_HISTORY - 1)), snap]);
    setRedoStack([]);
  }, []);

  const commitBatchMutation = useCallback(
    (
      upserts: WhiteboardItemRecord[],
      deletes: string[] = [],
      recordUndo = true,
      customSnapshot?: Record<string, WhiteboardItemRecord>
    ) => {
      if (!canEdit) return;
      if (recordUndo) {
        pushUndoSnapshot(customSnapshot);
      }
      setItems((prev) => {
        const next = { ...prev };
        for (const id of deletes) delete next[id];
        for (const item of upserts) next[item.id] = item;
        return next;
      });
      if (upserts.length > 0) emitBoardUpsert(upserts);
      if (deletes.length > 0) emitBoardDelete(deletes);
      scheduleSave(upserts, deletes);
    },
    [canEdit, emitBoardDelete, emitBoardUpsert, pushUndoSnapshot, scheduleSave]
  );

  const handleUndo = useCallback(() => {
    if (!canEdit || undoStack.length === 0) return;
    const prevSnap = undoStack[undoStack.length - 1];
    const currSnap = itemsRef.current;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-(MAX_UNDO_HISTORY - 1)), currSnap]);

    const upserts: WhiteboardItemRecord[] = [];
    const deletes: string[] = [];
    for (const [id, item] of Object.entries(prevSnap)) {
      const curr = currSnap[id];
      if (!curr || !sameWhiteboardItem(curr, item)) {
        upserts.push({ ...item, updatedAtMs: Date.now() });
      }
    }
    for (const id of Object.keys(currSnap)) {
      if (!prevSnap[id]) deletes.push(id);
    }

    setItems(prevSnap);
    if (upserts.length > 0) emitBoardUpsert(upserts);
    if (deletes.length > 0) emitBoardDelete(deletes);
    scheduleSave(upserts, deletes);
  }, [canEdit, emitBoardDelete, emitBoardUpsert, scheduleSave, undoStack]);

  const handleRedo = useCallback(() => {
    if (!canEdit || redoStack.length === 0) return;
    const nextSnap = redoStack[redoStack.length - 1];
    const currSnap = itemsRef.current;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-(MAX_UNDO_HISTORY - 1)), currSnap]);

    const upserts: WhiteboardItemRecord[] = [];
    const deletes: string[] = [];
    for (const [id, item] of Object.entries(nextSnap)) {
      const curr = currSnap[id];
      if (!curr || !sameWhiteboardItem(curr, item)) {
        upserts.push({ ...item, updatedAtMs: Date.now() });
      }
    }
    for (const id of Object.keys(currSnap)) {
      if (!nextSnap[id]) deletes.push(id);
    }

    setItems(nextSnap);
    if (upserts.length > 0) emitBoardUpsert(upserts);
    if (deletes.length > 0) emitBoardDelete(deletes);
    scheduleSave(upserts, deletes);
  }, [canEdit, emitBoardDelete, emitBoardUpsert, redoStack, scheduleSave]);

  // Meta Actions (Lesson Title & Slide Theme)
  const handleRenameLessonTitle = useCallback(
    async (nextTitle: string) => {
      if (!canEdit || !meta) return;
      const clean = nextTitle.trim().slice(0, 120);
      if (!clean || clean === meta.title) return;
      setMeta((prev) => (prev ? { ...prev, title: clean } : prev));
      if (isDemoMode) {
        scheduleSave([], []);
        return;
      }
      emitMapMeta({ title: clean });
      try {
        await updateMapMeta(mapId, { title: clean });
      } catch {
        // Non-fatal
      }
    },
    [canEdit, emitMapMeta, isDemoMode, mapId, meta, scheduleSave]
  );

  const handleSelectTheme = useCallback(
    async (nextTheme: MindMapTheme) => {
      if (nextTheme === canvasTheme) return;
      runThemeViewTransition(() => {
        flushSync(() => {
          setCanvasTheme(nextTheme);
          setMeta((prev) => (prev ? { ...prev, theme: nextTheme } : prev));
        });
      }, true);
      if (!canEdit) return;
      if (isDemoMode) {
        scheduleSave([], []);
        return;
      }
      emitMapMeta({ theme: nextTheme });
      try {
        await updateMapMeta(mapId, { theme: nextTheme });
      } catch {
        // Non-fatal
      }
    },
    [canEdit, canvasTheme, emitMapMeta, isDemoMode, mapId, scheduleSave]
  );

  // Slide Navigation & CRUD
  const ensureExplicitPageRecord = useCallback(
    (targetPageId: string): WhiteboardItemRecord => {
      const existing = itemsRef.current[targetPageId];
      if (existing && existing.kind === 'page') return existing;
      const descriptor = slides.find((s) => s.id === targetPageId);
      return {
        id: targetPageId,
        kind: 'page',
        title: descriptor?.title || 'Slide 1',
        text: descriptor?.notes || '',
        pageOrder: descriptor?.order ?? 0,
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        zIndex: 0,
        updatedBy: effectiveUid,
        updatedAtMs: Date.now(),
      };
    },
    [effectiveUid, slides]
  );

  const handleSelectSlide = useCallback(
    (slideId: string) => {
      setActivePageId(slideId);
      setSelectedId(null);
      setEditingTextId(null);
      setAlignmentGuides([]);
      if (paceLocked) {
        emitSlideSync({ pageId: slideId, paceLocked: true });
      }
    },
    [emitSlideSync, paceLocked]
  );

  const handleStepSlide = useCallback(
    (direction: 'prev' | 'next') => {
      const target = getAdjacentSlideId(slides, activePageIdRef.current, direction);
      if (target) handleSelectSlide(target);
    },
    [handleSelectSlide, slides]
  );

  const handleCreateSlide = useCallback(
    (presetId: SlideLayoutPresetId) => {
      if (!canEdit) return;
      const now = Date.now();
      const upserts: WhiteboardItemRecord[] = [];
      // Ensure existing implicit first page becomes explicit before adding slide 2
      if (slides.length === 1 && !slides[0].hasPageRecord) {
        upserts.push(ensureExplicitPageRecord(slides[0].id));
      }

      const newSlideId = createId('page');
      const nextSlideNumber = slides.length + 1;
      const presetMeta = SLIDE_LAYOUT_PRESETS.find((p) => p.id === presetId);
      const slideTitle =
        presetId === 'blank'
          ? `${nextSlideNumber}. Blank Slide`
          : `${nextSlideNumber}. ${presetMeta?.label || `Slide ${nextSlideNumber}`}`;
      const presetItems = buildSlidePresetItems(
        presetId,
        newSlideId,
        nextSlideNumber,
        effectiveUid
      );
      const newPageRecord: WhiteboardItemRecord = {
        id: newSlideId,
        kind: 'page',
        title: slideTitle,
        text: '',
        pageOrder: slides.length,
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        zIndex: 0,
        updatedBy: effectiveUid,
        updatedAtMs: now,
      };
      upserts.push(newPageRecord, ...presetItems);
      commitBatchMutation(upserts, [], true);
      setActivePageId(newSlideId);
      setSelectedId(null);
      setEditingTextId(null);
      if (paceLocked) {
        emitSlideSync({ pageId: newSlideId, paceLocked: true });
      }
    },
    [canEdit, commitBatchMutation, effectiveUid, emitSlideSync, ensureExplicitPageRecord, paceLocked, slides]
  );

  const handleRenameSlide = useCallback(
    (slideId: string, nextTitle: string) => {
      if (!canEdit) return;
      const clean = nextTitle.slice(0, 80);
      const base = ensureExplicitPageRecord(slideId);
      const updated: WhiteboardItemRecord = {
        ...base,
        title: clean,
        updatedAtMs: Date.now(),
      };
      commitBatchMutation([updated], [], false);
    },
    [canEdit, commitBatchMutation, ensureExplicitPageRecord]
  );

  const handleUpdateSlideNotes = useCallback(
    (nextNotes: string) => {
      if (!canEdit || !activeSlide) return;
      const base = ensureExplicitPageRecord(activeSlide.id);
      const updated: WhiteboardItemRecord = {
        ...base,
        text: nextNotes,
        updatedAtMs: Date.now(),
      };
      commitBatchMutation([updated], [], false);
    },
    [activeSlide, canEdit, commitBatchMutation, ensureExplicitPageRecord]
  );

  const handleDuplicateSlide = useCallback(
    (slideId: string) => {
      if (!canEdit) return;
      const now = Date.now();
      const sourceMeta = slides.find((s) => s.id === slideId);
      if (!sourceMeta) return;

      const upserts: WhiteboardItemRecord[] = [];
      if (slides.length === 1 && !slides[0].hasPageRecord) {
        upserts.push(ensureExplicitPageRecord(slides[0].id));
      }

      const newSlideId = createId('page');
      const sourceIndex = slides.findIndex((s) => s.id === slideId);
      const newPage: WhiteboardItemRecord = {
        id: newSlideId,
        kind: 'page',
        title: `${sourceMeta.title} (Copy)`.slice(0, 80),
        text: sourceMeta.notes,
        pageOrder: sourceIndex + 1,
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        zIndex: 0,
        updatedBy: effectiveUid,
        updatedAtMs: now,
      };
      upserts.push(newPage);

      // Re-index slides after the duplicated one
      slides.forEach((s, idx) => {
        if (idx > sourceIndex) {
          const rec = ensureExplicitPageRecord(s.id);
          upserts.push({ ...rec, pageOrder: idx + 1, updatedAtMs: now });
        }
      });

      // Duplicate all items belonging to source slide
      const validIds = new Set(slides.map((s) => s.id));
      Object.values(itemsRef.current).forEach((item) => {
        if (item.kind === 'page') return;
        const pid = item.pageId && validIds.has(item.pageId) ? item.pageId : primarySlideId;
        if (pid !== slideId) return;
        upserts.push({
          ...item,
          id: createId('wb'),
          pageId: newSlideId,
          widgetData: item.widgetData ? structuredClone(item.widgetData) : undefined,
          updatedBy: effectiveUid,
          updatedAtMs: now,
        });
      });

      commitBatchMutation(upserts, [], true);
      setActivePageId(newSlideId);
      setSelectedId(null);
    },
    [canEdit, commitBatchMutation, effectiveUid, ensureExplicitPageRecord, primarySlideId, slides]
  );

  const handleDeleteSlide = useCallback(
    (slideId: string) => {
      if (!canEdit || slides.length <= 1) return;
      const deletes: string[] = [];
      if (itemsRef.current[slideId]) deletes.push(slideId);

      const validIds = new Set(slides.map((s) => s.id));
      Object.values(itemsRef.current).forEach((item) => {
        if (item.kind === 'page') return;
        const pid = item.pageId && validIds.has(item.pageId) ? item.pageId : primarySlideId;
        if (pid === slideId) deletes.push(item.id);
      });

      const remaining = slides.filter((s) => s.id !== slideId);
      const now = Date.now();
      const reorderedUpserts = remaining.map((s, idx) => ({
        ...ensureExplicitPageRecord(s.id),
        pageOrder: idx,
        updatedAtMs: now,
      }));

      commitBatchMutation(reorderedUpserts, deletes, true);
      if (activePageIdRef.current === slideId && remaining[0]) {
        setActivePageId(remaining[0].id);
      }
      setSelectedId(null);
    },
    [canEdit, commitBatchMutation, ensureExplicitPageRecord, primarySlideId, slides]
  );

  const handleReorderSlide = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (!canEdit || fromIndex === toIndex) return;
      const nextOrder = reorderSlideOrder(slides, fromIndex, toIndex);
      const now = Date.now();
      const upserts = nextOrder.map((entry) => ({
        ...ensureExplicitPageRecord(entry.id),
        pageOrder: entry.pageOrder,
        updatedAtMs: now,
      }));
      commitBatchMutation(upserts, [], true);
    },
    [canEdit, commitBatchMutation, ensureExplicitPageRecord, slides]
  );

  // Item CRUD & Smart Non-Overlapping Insertion
  const handleUpdateItem = useCallback(
    (itemId: string, patch: Partial<WhiteboardItemRecord>, recordUndo = false) => {
      if (!canEdit) return;
      const current = itemsRef.current[itemId];
      if (!current) return;
      const updated: WhiteboardItemRecord = {
        ...current,
        ...patch,
        updatedAtMs: Date.now(),
      };
      commitBatchMutation([updated], [], recordUndo);
    },
    [canEdit, commitBatchMutation]
  );

  const handleUpdateWidgetData = useCallback(
    (itemId: string, nextData: WhiteboardWidgetData) => {
      const current = itemsRef.current[itemId];
      if (!current) return;
      const updated: WhiteboardItemRecord = {
        ...current,
        widgetData: nextData,
        updatedAtMs: Date.now(),
      };
      // Allow interactive widget play (quiz answers, card flips, listening transcript) in demo or editor mode
      setItems((prev) => ({ ...prev, [itemId]: updated }));
      if (canEdit) {
        queueRealtimeUpsert(updated, true);
        scheduleSave([updated], []);
      }
    },
    [canEdit, queueRealtimeUpsert, scheduleSave]
  );

  const handleApplyQuickFrame = useCallback(
    (itemId: string, rect: SlideRect) => {
      if (!canEdit) return;
      const current = itemsRef.current[itemId];
      if (!current) return;
      const { minW, minH } = getMinSizeForItem(current);
      const clamped = clampRectToSlide(rect, SLIDE_MARGIN, minW, minH);
      handleUpdateItem(itemId, clamped, true);
    },
    [canEdit, handleUpdateItem]
  );

  const handleDuplicateItem = useCallback(
    (itemId: string) => {
      if (!canEdit) return;
      const source = itemsRef.current[itemId];
      if (!source || source.kind === 'page') return;
      const slot = findNextOpenSlot(activeSlideItems, source.width, source.height);
      const copy: WhiteboardItemRecord = {
        ...source,
        id: createId('wb'),
        pageId: activePageIdRef.current,
        x: slot.x,
        y: slot.y,
        width: slot.width,
        height: slot.height,
        zIndex: getNextZIndex(),
        widgetData: source.widgetData ? structuredClone(source.widgetData) : undefined,
        updatedBy: effectiveUid,
        updatedAtMs: Date.now(),
      };
      commitBatchMutation([copy], [], true);
      setSelectedId(copy.id);
    },
    [activeSlideItems, canEdit, commitBatchMutation, effectiveUid, getNextZIndex]
  );

  const handleDeleteItem = useCallback(
    (itemId: string) => {
      if (!canEdit || !itemsRef.current[itemId]) return;
      commitBatchMutation([], [itemId], true);
      setSelectedId((curr) => (curr === itemId ? null : curr));
      setEditingTextId((curr) => (curr === itemId ? null : curr));
    },
    [canEdit, commitBatchMutation]
  );

  const insertSlideItem = useCallback(
    (
      partial: Omit<
        WhiteboardItemRecord,
        'id' | 'pageId' | 'x' | 'y' | 'width' | 'height' | 'zIndex' | 'updatedBy' | 'updatedAtMs'
      >,
      preferredW: number,
      preferredH: number,
      options?: { startEditingText?: boolean; openInspector?: boolean }
    ): WhiteboardItemRecord | null => {
      if (!canEdit) return null;
      const slot = findNextOpenSlot(activeSlideItems, preferredW, preferredH);
      const item: WhiteboardItemRecord = {
        ...partial,
        id: createId('wb'),
        pageId: activePageIdRef.current,
        x: slot.x,
        y: slot.y,
        width: slot.width,
        height: slot.height,
        zIndex: getNextZIndex(),
        updatedBy: effectiveUid,
        updatedAtMs: Date.now(),
      };
      commitBatchMutation([item], [], true);
      setSelectedId(item.id);
      if (options?.startEditingText) {
        setEditingTextId(item.id);
      } else {
        setEditingTextId(null);
      }
      if (options?.openInspector) {
        setRightPanelTab('layers');
        setRightPanelCollapsed(false);
      }
      return item;
    },
    [activeSlideItems, canEdit, commitBatchMutation, effectiveUid, getNextZIndex]
  );

  const handleAddWidget = useCallback(
    (widgetType: WhiteboardWidgetType) => {
      const metaEntry = WIDGET_CATALOG.find((w) => w.type === widgetType);
      const defaultW = metaEntry?.defaultW ?? 520;
      const defaultH = metaEntry?.defaultH ?? 360;
      insertSlideItem(
        {
          kind: 'widget',
          widgetType,
          widgetData: createDefaultWidgetData(widgetType),
        },
        defaultW,
        defaultH
      );
      setStatusNotice(`Added ${metaEntry?.label ?? 'widget'} to slide`);
    },
    [insertSlideItem]
  );

  const handleAddHeading = useCallback(() => {
    insertSlideItem(
      {
        kind: 'text',
        text: 'Slide Heading — Click to Edit',
        fontSize: 'xl',
        fontWeight: 'bold',
        textAlign: 'left',
        color: isDarkCanvas ? '#f8fafc' : '#0f172a',
      },
      760,
      72,
      { startEditingText: true }
    );
  }, [insertSlideItem, isDarkCanvas]);

  const handleAddText = useCallback(() => {
    insertSlideItem(
      {
        kind: 'text',
        text: 'Type lesson notes, instructions, or example sentences here…',
        fontSize: 'md',
        fontWeight: 'normal',
        textAlign: 'left',
        color: isDarkCanvas ? '#e2e8f0' : '#334155',
      },
      480,
      110,
      { startEditingText: true }
    );
  }, [insertSlideItem, isDarkCanvas]);

  const handleAddSticky = useCallback(() => {
    insertSlideItem(
      {
        kind: 'sticky',
        text: 'Teacher Tip\nAdd key language cue or speaking reminder.',
        color: '#FEF3C7',
      },
      300,
      176,
      { startEditingText: true }
    );
  }, [insertSlideItem]);

  const handleAddImageFile = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file || !canEdit) return;
      try {
        const compressed = await compressImageFileToDataUrl(file);
        insertSlideItem(
          {
            kind: 'image',
            url: compressed.dataUrl,
            title: file.name.replace(/\.[^.]+$/, ''),
          },
          Math.min(540, Math.max(260, compressed.width)),
          Math.min(380, Math.max(180, compressed.height))
        );
      } catch {
        setStatusNotice('Could not load image file.');
      }
    },
    [canEdit, insertSlideItem]
  );

  const handleAddImageUrl = useCallback(
    (rawUrl: string) => {
      const safe = sanitizeBoardUrl(rawUrl);
      if (!safe) {
        setStatusNotice('Enter a valid https:// image URL.');
        return;
      }
      insertSlideItem(
        {
          kind: 'image',
          url: safe,
          title: 'Slide Image',
        },
        480,
        320
      );
    },
    [insertSlideItem]
  );

  const handleAddYouTubeUrl = useCallback(
    (rawUrl: string) => {
      const videoId = extractYouTubeVideoId(rawUrl);
      if (!videoId) {
        setStatusNotice('Paste a valid YouTube link.');
        return;
      }
      insertSlideItem(
        {
          kind: 'youtube',
          url: `https://www.youtube.com/watch?v=${videoId}`,
          videoId,
          title: 'Listening Video',
        },
        560,
        340
      );
    },
    [insertSlideItem]
  );

  const handleAddLinkUrl = useCallback(
    async (rawUrl: string) => {
      const safe = sanitizeBoardUrl(rawUrl);
      if (!safe) {
        setStatusNotice('Enter a valid https:// URL.');
        return;
      }
      const created = insertSlideItem(
        {
          kind: 'browser',
          url: safe,
          title: getHostnameLabel(safe),
          siteName: getHostnameLabel(safe),
        },
        420,
        240
      );
      if (!created) return;

      setLoadingLinkIds((prev) => ({ ...prev, [created.id]: true }));
      try {
        const res = await fetch(`/api/link-preview?url=${encodeURIComponent(safe)}`);
        if (res.ok) {
          const data = (await res.json()) as {
            title?: string;
            image?: string;
            siteName?: string;
            favicon?: string;
          };
          const latest = itemsRef.current[created.id];
          if (latest) {
            const enriched: WhiteboardItemRecord = {
              ...latest,
              title: data.title || latest.title,
              thumbnailUrl: data.image || latest.thumbnailUrl,
              siteName: data.siteName || latest.siteName,
              faviconUrl: data.favicon || latest.faviconUrl,
              updatedAtMs: Date.now(),
            };
            commitBatchMutation([enriched], [], false);
          }
        }
      } catch {
        // Fallback hostname card already rendered
      } finally {
        setLoadingLinkIds((prev) => {
          const next = { ...prev };
          delete next[created.id];
          return next;
        });
      }
    },
    [commitBatchMutation, insertSlideItem]
  );

  const handleApplyArrangePreset = useCallback(
    (preset: SlideArrangePreset) => {
      if (!canEdit) return;
      const layoutMap = applySlideLayoutPreset(activeSlideItems, preset);
      const entries = Object.entries(layoutMap);
      if (entries.length === 0) return;

      const now = Date.now();
      const upserts: WhiteboardItemRecord[] = [];
      for (const [id, rect] of entries) {
        const existing = itemsRef.current[id];
        if (!existing) continue;
        upserts.push({
          ...existing,
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
          updatedAtMs: now,
        });
      }
      if (upserts.length > 0) {
        commitBatchMutation(upserts, [], true);
        setStatusNotice('Arranged slide layout cleanly');
      }
    },
    [activeSlideItems, canEdit, commitBatchMutation]
  );

  const handleReorderLayer = useCallback(
    (itemId: string, direction: 'up' | 'down') => {
      if (!canEdit) return;
      const reordered = reorderLayerZIndices(activeSlideItems, itemId, direction);
      const now = Date.now();
      const upserts: WhiteboardItemRecord[] = [];
      for (const entry of reordered) {
        const existing = itemsRef.current[entry.id];
        if (!existing || existing.zIndex === entry.zIndex) continue;
        upserts.push({
          ...existing,
          zIndex: entry.zIndex,
          updatedBy: effectiveUid,
          updatedAtMs: now,
        });
      }
      if (upserts.length > 0) {
        commitBatchMutation(upserts, [], true);
      }
    },
    [activeSlideItems, canEdit, commitBatchMutation, effectiveUid]
  );

  const handleToggleLayerVisibility = useCallback(
    (itemId: string) => {
      if (!canEdit) return;
      const existing = itemsRef.current[itemId];
      if (!existing || existing.kind === 'page') return;
      const nextHidden = !existing.hidden;
      commitBatchMutation(
        [
          {
            ...existing,
            hidden: nextHidden,
            updatedBy: effectiveUid,
            updatedAtMs: Date.now(),
          },
        ],
        [],
        true
      );
      if (nextHidden && editingTextId === itemId) {
        setEditingTextId(null);
      }
    },
    [canEdit, commitBatchMutation, editingTextId, effectiveUid]
  );

  // Present / Teach Live Mode Toggle
  const togglePresentMode = useCallback(
    (nextValue?: boolean) => {
      setPresentMode((prev) => {
        const target = typeof nextValue === 'boolean' ? nextValue : !prev;
        if (target) {
          setSelectedId(null);
          setEditingTextId(null);
          setAlignmentGuides([]);
          setDrawActive(false);
        } else {
          setLaserActive(false);
          setCurtainActive(false);
          setDrawActive(false);
          setLocalLaserPoint(null);
          setActiveStrokePoints(null);
          activeStrokeRef.current = null;
          if (paceLocked) {
            setPaceLocked(false);
            emitSlideSync({ pageId: activePageIdRef.current, paceLocked: false, laser: null });
          }
        }
        return target;
      });
    },
    [emitSlideSync, paceLocked]
  );

  // Coordinate Conversion: Client -> 1280×720 Slide Coordinates
  const clientToSlidePoint = useCallback((clientX: number, clientY: number): Point2D | null => {
    const surface = slideSurfaceRef.current;
    if (!surface) return null;
    const rect = surface.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const scale = stageScaleRef.current || 1;
    return {
      x: Math.max(0, Math.min(SLIDE_WIDTH, (clientX - rect.left) / scale)),
      y: Math.max(0, Math.min(SLIDE_HEIGHT, (clientY - rect.top) / scale)),
    };
  }, []);

  // Drag & Resize Handlers (Strictly Clamped inside 1280×720 with Magnetic Alignment Guides)
  const startItemDrag = useCallback(
    (e: ReactPointerEvent<HTMLElement>, item: WhiteboardItemRecord) => {
      if (!canEdit || presentMode) return;
      if (e.button !== 0) return;
      if (isEditableEventTarget(e.target)) return;
      e.stopPropagation();

      setSelectedId(item.id);
      if (editingTextIdRef.current && editingTextIdRef.current !== item.id) {
        setEditingTextId(null);
      }

      const origRect: SlideRect = {
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
      };
      activeInteractionIdRef.current = item.id;
      interactionRef.current = {
        type: 'drag',
        itemId: item.id,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origRect,
        liveRect: origRect,
        snapshotBefore: itemsRef.current,
        moved: false,
      };
    },
    [canEdit, presentMode]
  );

  const startItemResize = useCallback(
    (e: ReactPointerEvent<HTMLElement>, item: WhiteboardItemRecord, handle: ResizeHandle) => {
      if (!canEdit || presentMode) return;
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();

      setSelectedId(item.id);
      setEditingTextId(null);

      const origRect: SlideRect = {
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
      };
      activeInteractionIdRef.current = item.id;
      interactionRef.current = {
        type: 'resize',
        itemId: item.id,
        handle,
        startClientX: e.clientX,
        startClientY: e.clientY,
        origRect,
        liveRect: origRect,
        snapshotBefore: itemsRef.current,
        moved: false,
      };
    },
    [canEdit, presentMode]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const state = interactionRef.current;
      if (!state) return;

      const scale = stageScaleRef.current || 1;
      const dx = (e.clientX - state.startClientX) / scale;
      const dy = (e.clientY - state.startClientY) / scale;
      if (!state.moved && Math.hypot(dx, dy) < 3) return;
      state.moved = true;

      const currentItem = itemsRef.current[state.itemId];
      if (!currentItem) return;

      const { minW, minH } = getMinSizeForItem(currentItem);

      let nextRect: SlideRect;
      let nextGuides: AlignmentGuide[] = [];

      if (state.type === 'drag') {
        const draft: SlideRect = {
          x: state.origRect.x + dx,
          y: state.origRect.y + dy,
          width: state.origRect.width,
          height: state.origRect.height,
        };
        const peers = activeSlideItems
          .filter((it) => it.id !== state.itemId && it.kind !== 'drawing')
          .map((it) => ({ x: it.x, y: it.y, width: it.width, height: it.height }));
        const snapped = snapRectWithGuides(draft, peers);
        nextRect = clampRectToSlide(snapped.rect, SLIDE_MARGIN, minW, minH);
        nextGuides = snapped.guides;
      } else {
        const h = state.handle || 'se';
        let x = state.origRect.x;
        let y = state.origRect.y;
        let width = state.origRect.width;
        let height = state.origRect.height;

        if (h.includes('e')) {
          width = Math.max(minW, state.origRect.width + dx);
        }
        if (h.includes('s')) {
          height = Math.max(minH, state.origRect.height + dy);
        }
        if (h.includes('w')) {
          const maxLeftDelta = state.origRect.width - minW;
          const appliedDx = Math.min(maxLeftDelta, dx);
          x = state.origRect.x + appliedDx;
          width = state.origRect.width - appliedDx;
        }
        if (h.includes('n')) {
          const maxTopDelta = state.origRect.height - minH;
          const appliedDy = Math.min(maxTopDelta, dy);
          y = state.origRect.y + appliedDy;
          height = state.origRect.height - appliedDy;
        }

        // Prevent overflowing right/bottom margins while resizing
        if (x < SLIDE_MARGIN) {
          width -= SLIDE_MARGIN - x;
          x = SLIDE_MARGIN;
        }
        if (y < SLIDE_MARGIN) {
          height -= SLIDE_MARGIN - y;
          y = SLIDE_MARGIN;
        }
        if (x + width > SLIDE_WIDTH - SLIDE_MARGIN) {
          width = SLIDE_WIDTH - SLIDE_MARGIN - x;
        }
        if (y + height > SLIDE_HEIGHT - SLIDE_MARGIN) {
          height = SLIDE_HEIGHT - SLIDE_MARGIN - y;
        }

        nextRect = clampRectToSlide({ x, y, width, height }, SLIDE_MARGIN, minW, minH);
      }

      state.liveRect = nextRect;
      setAlignmentGuides(nextGuides);

      const updated: WhiteboardItemRecord = {
        ...currentItem,
        x: nextRect.x,
        y: nextRect.y,
        width: nextRect.width,
        height: nextRect.height,
        updatedAtMs: Date.now(),
      };
      setItems((prev) => ({ ...prev, [state.itemId]: updated }));
      queueRealtimeUpsert(updated, false);
    };

    const handlePointerUp = () => {
      const state = interactionRef.current;
      if (!state) return;
      interactionRef.current = null;
      activeInteractionIdRef.current = null;
      setAlignmentGuides([]);

      if (state.moved) {
        const finalItem = itemsRef.current[state.itemId];
        if (finalItem) {
          pushUndoSnapshot(state.snapshotBefore);
          queueRealtimeUpsert(finalItem, true);
          scheduleSave([finalItem], []);
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [activeSlideItems, pushUndoSnapshot, queueRealtimeUpsert, scheduleSave]);

  // Slide Stage Pointer Handlers (Laser Pointer & Quick Pen Annotate in Teach Live Mode + Remote Cursor)
  const handleSlidePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (presentMode && drawActive && canEdit) {
        const pt = clientToSlidePoint(e.clientX, e.clientY);
        if (!pt) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        activeStrokeRef.current = [pt];
        setActiveStrokePoints([pt]);
        return;
      }

      if (!presentMode && e.target === e.currentTarget) {
        setSelectedId(null);
        setEditingTextId(null);
      }
    },
    [canEdit, clientToSlidePoint, drawActive, presentMode]
  );

  const handleSlidePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const pt = clientToSlidePoint(e.clientX, e.clientY);
      if (!pt) return;

      if (!isDemoMode) {
        emitCursorMove(pt.x, pt.y);
      }

      if (presentMode && laserActive) {
        setLocalLaserPoint(pt);
        const now = Date.now();
        if (now - lastLaserEmitRef.current > 45) {
          lastLaserEmitRef.current = now;
          emitSlideSync({ pageId: activePageIdRef.current, paceLocked, laser: pt });
        }
      }

      if (presentMode && drawActive && activeStrokeRef.current) {
        const pts = activeStrokeRef.current;
        if (shouldAppendStrokePoint(pts, pt, 2.5)) {
          const nextPts = [...pts, pt];
          activeStrokeRef.current = nextPts;
          setActiveStrokePoints(nextPts);
        }
      }
    },
    [clientToSlidePoint, drawActive, emitCursorMove, emitSlideSync, isDemoMode, laserActive, paceLocked, presentMode]
  );

  const handleSlidePointerUp = useCallback(() => {
    if (!presentMode || !drawActive || !activeStrokeRef.current) return;
    const rawPoints = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setActiveStrokePoints(null);
    if (rawPoints.length < 2 || !canEdit) return;

    const smoothed = smoothStrokePoints(rawPoints);
    const strokeColor = isDarkCanvas ? '#38bdf8' : '#4f46e5';
    const strokeWidth = 4;
    const normalized = normalizeStrokeToDrawingBox(smoothed, strokeWidth);
    if (!normalized) return;

    const drawingItem: WhiteboardItemRecord = {
      id: createId('wb'),
      pageId: activePageIdRef.current,
      kind: 'drawing',
      x: normalized.x,
      y: normalized.y,
      width: normalized.width,
      height: normalized.height,
      zIndex: getNextZIndex(),
      svgPath: normalized.svgPath,
      viewBoxWidth: normalized.viewBoxWidth,
      viewBoxHeight: normalized.viewBoxHeight,
      strokeColor,
      strokeWidth,
      updatedBy: effectiveUid,
      updatedAtMs: Date.now(),
    };
    commitBatchMutation([drawingItem], [], true);
  }, [canEdit, commitBatchMutation, drawActive, effectiveUid, getNextZIndex, isDarkCanvas, presentMode]);

  const handleSlidePointerLeave = useCallback(() => {
    if (!isDemoMode) emitCursorLeave();
    if (laserActive) {
      setLocalLaserPoint(null);
      emitSlideSync({ pageId: activePageIdRef.current, paceLocked, laser: null });
    }
  }, [emitCursorLeave, emitSlideSync, isDemoMode, laserActive, paceLocked]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const typing = isEditableEventTarget(e.target);

      if (e.key === 'F5') {
        e.preventDefault();
        togglePresentMode();
        return;
      }

      if (e.key === 'Escape') {
        if (editingTextIdRef.current) {
          setEditingTextId(null);
          return;
        }
        if (presentMode) {
          togglePresentMode(false);
          return;
        }
        setSelectedId(null);
        return;
      }

      if (typing) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (presentMode) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
          e.preventDefault();
          handleStepSlide('next');
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          handleStepSlide('prev');
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && canEdit) {
        e.preventDefault();
        handleDeleteItem(selectedId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    canEdit,
    handleDeleteItem,
    handleRedo,
    handleStepSlide,
    handleUndo,
    presentMode,
    selectedId,
    togglePresentMode,
  ]);

  // Remote collaborator cursors projected onto the 1280×720 stage
  const visibleRemotePeers = useMemo(() => {
    if (isDemoMode || remoteUsers.length === 0) return [];
    const peers: Array<{ id: string; x: number; y: number; user: CollaboratorPresence }> = [];
    for (const peer of remoteUsers) {
      const pt: CursorPoint | undefined = remoteCursors.get(peer.clientId);
      if (pt) {
        peers.push({ id: peer.clientId, x: pt.x, y: pt.y, user: peer });
      }
    }
    return peers;
  }, [isDemoMode, remoteCursors, remoteUsers]);

  const remotePeerOffsets = useMemo(
    () => getAvatarDisplacements(visibleRemotePeers),
    [visibleRemotePeers]
  );

  // Loading & Error States
  if (loading) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-700 dark:bg-slate-950 dark:text-slate-200">
        <Loader2 className="size-7 animate-spin text-indigo-500" />
        <p className="font-display text-sm font-semibold">Loading interactive English slides…</p>
      </div>
    );
  }

  if (loadError || !meta) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-slate-50 px-6 text-center text-slate-800 dark:bg-slate-950 dark:text-slate-100">
        <p className="max-w-md font-display text-base font-semibold">
          {loadError || 'Lesson deck unavailable.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          Back to Lessons
        </button>
      </div>
    );
  }

  const activeLaser = localLaserPoint || remoteLaserPoint;

  return (
    <div
      className={`flex h-screen w-screen flex-col overflow-hidden select-none ${
        isDarkCanvas ? 'bg-[#0B1120] text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* 1. SINGLE DOCKED TOP STUDIO HEADER (Hidden in Teach Live Mode) */}
      {!presentMode && (
        <WorkspaceTopHeader
          docked
          boardType="whiteboard"
          title={meta.title}
          canEdit={canEdit}
          onBack={onBack}
          onRenameTitle={handleRenameLessonTitle}
          syncState={savingState}
          lastSavedDescription={formatSavedTime(lastSavedAt)}
          onRetrySave={() => {
            void flushSave(true);
          }}
          themePreset={themePreset}
          currentTheme={canvasTheme}
          onSelectTheme={handleSelectTheme}
          remoteUsers={remoteUsers}
          wsConnected={wsStatus === 'connected'}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          isDemoMode={isDemoMode}
          onShare={() => setShowShareModal(true)}
          notificationProps={notificationProps}
          rightToolsSlot={
            <div className="flex items-center gap-1.5">
              {isDemoMode && demoMode?.onRequestSignIn && (
                <button
                  type="button"
                  onClick={demoMode.onRequestSignIn}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                >
                  <LogIn className="size-3.5" />
                  <span className="hidden md:inline">Sign in to save</span>
                </button>
              )}
              <Tooltip
                content="Teach Live"
                shortcut="F5"
                description="Full-screen classroom slide presentation"
                side="bottom"
                tone={isDarkCanvas ? 'canvas-dark' : 'canvas-light'}
              >
                <button
                  type="button"
                  onClick={() => togglePresentMode(true)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#14B8A6] px-3.5 py-1.5 text-xs font-semibold text-[#001D37] shadow-sm transition-colors hover:bg-[#2DD4BF]"
                >
                  <Presentation className="size-3.5 shrink-0" />
                  <span>Teach Live</span>
                </button>
              </Tooltip>
            </div>
          }
        />
      )}

      {/* 2. 3-PANE SLIDE & MULTI-WIDGET STUDIO BODY */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANE: DOCKED SLIDE FILMSTRIP RAIL (Hidden in Teach Live Mode) */}
        {!presentMode && (
          <SlideFilmstripRail
            slides={slides}
            activeSlideId={activePageId}
            allItems={allItemsList}
            collapsed={filmstripCollapsed}
            canEdit={canEdit}
            themePreset={themePreset}
            onToggleCollapse={() => setFilmstripCollapsed((v) => !v)}
            onSelectSlide={handleSelectSlide}
            onCreateSlide={handleCreateSlide}
            onRenameSlide={handleRenameSlide}
            onDuplicateSlide={handleDuplicateSlide}
            onDeleteSlide={handleDeleteSlide}
            onReorderSlide={handleReorderSlide}
            onOpenNotes={() => setNotesOpen((v) => !v)}
          />
        )}

        {/* CENTER PANE: FIXED AUTO-FITTED 16:9 SLIDE STAGE + BOTTOM SLIDE NAVIGATOR */}
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Transient Notices */}
          {(statusNotice || remoteSyncNotice) && (
            <div className="pointer-events-none absolute left-1/2 top-3 z-40 -translate-x-1/2">
              <div className="rounded-xl bg-slate-900/90 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-md dark:bg-white/95 dark:text-slate-950">
                {statusNotice || remoteSyncNotice}
              </div>
            </div>
          )}

          {/* Fixed Auto-Fitted Stage Viewport (Zero Infinite Void / Zero Wheel Drift) */}
          <div
            ref={stageContainerRef}
            onPointerDown={(e) => {
              if (!presentMode && e.target === e.currentTarget) {
                setSelectedId(null);
                setEditingTextId(null);
              }
            }}
            className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden ${
              presentMode
                ? isDarkCanvas
                  ? 'bg-slate-950 p-3 sm:p-5'
                  : 'bg-slate-200/80 p-3 sm:p-5'
                : 'p-4 sm:p-6'
            }`}
          >
            {/* Scaled 16:9 Slide Frame Wrapper */}
            <div
              className="relative shrink-0"
              style={{
                width: Math.round(SLIDE_WIDTH * stageScale),
                height: Math.round(SLIDE_HEIGHT * stageScale),
              }}
            >
              {/* Fixed 1280×720 Slide Surface */}
              <div
                ref={slideSurfaceRef}
                onPointerDown={handleSlidePointerDown}
                onPointerMove={handleSlidePointerMove}
                onPointerUp={handleSlidePointerUp}
                onPointerLeave={handleSlidePointerLeave}
                style={{
                  width: SLIDE_WIDTH,
                  height: SLIDE_HEIGHT,
                  transform: `scale(${stageScale})`,
                  transformOrigin: 'top left',
                  backgroundColor: themePreset.bgColor,
                  cursor: presentMode
                    ? drawActive
                      ? 'crosshair'
                      : laserActive
                      ? 'none'
                      : 'default'
                    : 'default',
                }}
                className={`relative overflow-hidden rounded-2xl border shadow-2xl transition-colors ${
                  isDarkCanvas
                    ? 'border-slate-700/70 shadow-black/50'
                    : 'border-slate-300/80 shadow-slate-900/10'
                }`}
              >
                {/* Subtle Slide Number Watermark (Bottom-Right Corner) */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-3 right-4 z-0 font-mono text-[11px] font-semibold tabular-nums opacity-35 ${themePreset.mutedTextClass}`}
                >
                  {String(activeSlideIndex + 1).padStart(2, '0')} /{' '}
                  {String(slides.length).padStart(2, '0')}
                </div>

                {/* Live Magnetic Alignment Guides */}
                {alignmentGuides.map((guide, idx) =>
                  guide.axis === 'vertical' ? (
                    <div
                      key={`v-${guide.position}-${idx}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 z-50 w-px bg-[#753FE5]/85"
                      style={{ left: guide.position }}
                    />
                  ) : (
                    <div
                      key={`h-${guide.position}-${idx}`}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 z-50 h-px bg-[#753FE5]/85"
                      style={{ top: guide.position }}
                    />
                  )
                )}

                {/* Slide Items Layer (Hidden layers are excluded from stage while remaining editable in Layers tab) */}
                {visibleSlideItems.map((item) => {
                  const isSelected = !presentMode && selectedId === item.id;
                  const isEditing = !presentMode && editingTextId === item.id;

                  // Freehand SVG Annotation Layer
                  if (item.kind === 'drawing') {
                    return (
                      <div
                        key={item.id}
                        style={{
                          left: item.x,
                          top: item.y,
                          width: item.width,
                          height: item.height,
                          zIndex: item.zIndex ?? 5,
                        }}
                        className="pointer-events-none absolute"
                      >
                        <svg
                          width={item.width}
                          height={item.height}
                          viewBox={`0 0 ${item.viewBoxWidth || item.width} ${item.viewBoxHeight || item.height}`}
                          className="overflow-visible"
                        >
                          <path
                            d={item.svgPath || ''}
                            fill="none"
                            stroke={item.strokeColor || '#753FE5'}
                            strokeWidth={item.strokeWidth || 4}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      onPointerDown={(e) => {
                        if (presentMode) return;
                        if (item.kind !== 'widget') {
                          startItemDrag(e, item);
                        } else {
                          e.stopPropagation();
                          setSelectedId(item.id);
                        }
                      }}
                      style={{
                        left: item.x,
                        top: item.y,
                        width: item.width,
                        height: item.height,
                        zIndex: isSelected ? 40 : item.zIndex ?? 10,
                      }}
                      className={`group/item absolute transition-shadow ${
                        isSelected
                          ? 'ring-2 ring-[#753FE5] ring-offset-2 ring-offset-transparent rounded-2xl'
                          : !presentMode && canEdit && (item.kind === 'text' || item.kind === 'sticky')
                          ? 'rounded-xl hover:ring-1 hover:ring-[#753FE5]/50'
                          : ''
                      }`}
                    >
                      {/* Compact Selection Toolbar (Quick Edit / Duplicate / Delete) */}
                      {isSelected && canEdit && !isEditing && (
                        <div
                          onPointerDown={(e) => e.stopPropagation()}
                          className={`absolute -top-10 right-0 z-50 flex items-center gap-1 rounded-xl border px-1.5 py-1 shadow-lg backdrop-blur-md ${
                            isDarkCanvas
                              ? 'border-[#164B7B] bg-[#001D37]/95 text-[#FEFEFE]'
                              : 'border-[#E2E8F0] bg-[#FEFEFE]/95 text-[#00305B]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (item.kind === 'text' || item.kind === 'sticky' || item.kind === 'shape') {
                                setEditingTextId(item.id);
                              }
                              setRightPanelTab('layers');
                              setRightPanelCollapsed(false);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-semibold text-[#753FE5] transition-colors hover:bg-[#753FE5]/12 dark:text-[#BFB7FD]"
                          >
                            <Pencil className="size-3" />
                            <span>Quick Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateItem(item.id)}
                            title="Duplicate"
                            aria-label="Duplicate element"
                            className={`grid size-6 cursor-pointer place-items-center rounded-lg ${themePreset.hoverClass}`}
                          >
                            <Copy className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            title="Delete"
                            aria-label="Delete element"
                            className="grid size-6 cursor-pointer place-items-center rounded-lg text-rose-500 hover:bg-rose-500/15"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      )}

                      {/* 1. TEXT BLOCK (Click or double-click to edit inline + Quick Edit in Layers) */}
                      {item.kind === 'text' && (
                        <div
                          onClick={(e) => {
                            if (presentMode || !canEdit) return;
                            e.stopPropagation();
                            if (selectedId === item.id) {
                              setEditingTextId(item.id);
                            } else {
                              setSelectedId(item.id);
                              setRightPanelTab('layers');
                            }
                          }}
                          onDoubleClick={(e) => {
                            if (presentMode || !canEdit) return;
                            e.stopPropagation();
                            setSelectedId(item.id);
                            setEditingTextId(item.id);
                          }}
                          className="flex h-full w-full items-start rounded-xl px-2 py-1"
                        >
                          {isEditing && canEdit ? (
                            <textarea
                              autoFocus
                              value={item.text || ''}
                              onChange={(e) => handleUpdateItem(item.id, { text: e.target.value })}
                              onBlur={() => setEditingTextId(null)}
                              onPointerDown={(e) => e.stopPropagation()}
                              style={{
                                color:
                                  item.color || (isDarkCanvas ? '#f8fafc' : '#0f172a'),
                                textAlign: item.textAlign || 'left',
                              }}
                              className={`h-full w-full resize-none rounded-lg bg-indigo-500/8 px-1.5 py-0.5 focus:outline-none select-text ${
                                FONT_SIZE_CLASSES[item.fontSize || 'md']
                              } ${item.fontWeight === 'bold' ? 'font-bold' : 'font-normal'}`}
                            />
                          ) : (
                            <div
                              style={{
                                color:
                                  item.color || (isDarkCanvas ? '#f8fafc' : '#0f172a'),
                                textAlign: item.textAlign || 'left',
                              }}
                              className={`h-full w-full whitespace-pre-wrap break-words ${
                                FONT_SIZE_CLASSES[item.fontSize || 'md']
                              } ${item.fontWeight === 'bold' ? 'font-bold' : 'font-normal'} ${
                                canEdit && !presentMode ? 'cursor-text' : ''
                              }`}
                            >
                              {item.text || 'Click to edit text'}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 2. CALLOUT / STICKY NOTE (Inline Editable + Inspector) */}
                      {item.kind === 'sticky' && (() => {
                        const pal = getStickyPalette(item.color);
                        return (
                          <div
                            onDoubleClick={(e) => {
                              if (presentMode || !canEdit) return;
                              e.stopPropagation();
                              setSelectedId(item.id);
                              setEditingTextId(item.id);
                            }}
                            style={{
                              backgroundColor: pal.bg,
                              borderColor: pal.border,
                              color: pal.text,
                            }}
                            className="flex h-full w-full flex-col overflow-hidden rounded-2xl border p-3.5 shadow-sm"
                          >
                            {isEditing && canEdit ? (
                              <textarea
                                autoFocus
                                value={item.text || ''}
                                onChange={(e) => handleUpdateItem(item.id, { text: e.target.value })}
                                onBlur={() => setEditingTextId(null)}
                                onPointerDown={(e) => e.stopPropagation()}
                                className="h-full w-full resize-none bg-transparent text-sm leading-relaxed focus:outline-none select-text"
                              />
                            ) : (
                              <div
                                onClick={(e) => {
                                  if (presentMode || !canEdit) return;
                                  e.stopPropagation();
                                  if (selectedId === item.id) {
                                    setEditingTextId(item.id);
                                  } else {
                                    setSelectedId(item.id);
                                    setRightPanelTab('layers');
                                  }
                                }}
                                className="h-full w-full cursor-text overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed"
                              >
                                {item.text || 'Click to edit note'}
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* 3. INTERACTIVE WIDGET CARD (ALL 12 WIDGETS) */}
                      {item.kind === 'widget' && (
                        <WhiteboardWidgetCard
                          item={item}
                          canEdit={canEdit}
                          themePreset={themePreset}
                          onUpdateWidgetData={(nextData) =>
                            handleUpdateWidgetData(item.id, nextData)
                          }
                          onDragStartPointerDown={(e) => startItemDrag(e, item)}
                          onOpenInspector={
                            !presentMode
                              ? () => {
                                  setSelectedId(item.id);
                                  setRightPanelTab('layers');
                                  setRightPanelCollapsed(false);
                                }
                              : undefined
                          }
                        />
                      )}

                      {/* 4. IMAGE */}
                      {item.kind === 'image' && (
                        <div
                          className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border ${themePreset.cardSurfaceClass}`}
                        >
                          <img
                            src={item.url}
                            alt={item.title || 'Slide visual'}
                            draggable={false}
                            className="min-h-0 w-full flex-1 object-cover"
                          />
                          {item.title && (
                            <div
                              className={`shrink-0 border-t px-3 py-1.5 text-xs font-medium ${themePreset.cardHeaderClass}`}
                            >
                              {item.title}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 5. YOUTUBE VIDEO */}
                      {item.kind === 'youtube' && (
                        <div
                          className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border ${themePreset.cardSurfaceClass}`}
                        >
                          <div
                            onPointerDown={(e) => startItemDrag(e, item)}
                            className={`flex h-8 shrink-0 cursor-grab items-center justify-between border-b px-3 text-xs font-semibold ${themePreset.cardHeaderClass}`}
                          >
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <Play className="size-3.5 text-rose-500" />
                              <span className="truncate">{item.title || 'YouTube Video'}</span>
                            </span>
                            <GripHorizontal className="size-3.5 opacity-45" />
                          </div>
                          {item.videoId ? (
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${item.videoId}`}
                              title={item.title || 'YouTube video'}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              onPointerDown={(e) => e.stopPropagation()}
                              className="min-h-0 w-full flex-1 border-0"
                            />
                          ) : (
                            <div className="flex flex-1 items-center justify-center text-xs opacity-60">
                              Video unavailable
                            </div>
                          )}
                        </div>
                      )}

                      {/* 6. WEB RESOURCE LINK CARD */}
                      {item.kind === 'browser' && (
                        <WhiteboardLinkCard
                          item={item}
                          isLoading={Boolean(loadingLinkIds[item.id])}
                          themePreset={themePreset}
                        />
                      )}

                      {/* 7. LEGACY SHAPES (Backward-Compatible) */}
                      {item.kind === 'shape' && (
                        <div
                          onDoubleClick={(e) => {
                            if (presentMode || !canEdit) return;
                            e.stopPropagation();
                            setSelectedId(item.id);
                            setEditingTextId(item.id);
                          }}
                          className="h-full w-full"
                        >
                          <WhiteboardShapeItem
                            item={item}
                            isEditing={isEditing}
                            canEdit={canEdit}
                            isDarkCanvas={isDarkCanvas}
                            onTextChange={(nextText) => handleUpdateItem(item.id, { text: nextText })}
                            onStopEditing={() => setEditingTextId(null)}
                          />
                        </div>
                      )}

                      {/* 8. LEGACY STICKERS (Backward-Compatible) */}
                      {item.kind === 'sticker' && (() => {
                        const sticker = getStickerById(item.stickerId);
                        return (
                          <div className="flex h-full w-full items-center justify-center">
                            {sticker ? sticker.render() : null}
                          </div>
                        );
                      })()}

                      {/* RESIZE HANDLES (Only when Selected in Edit Mode) */}
                      {isSelected && canEdit && !isEditing && (
                        <>
                          {(
                            [
                              { h: 'nw', cls: '-left-1.5 -top-1.5 cursor-nwse-resize' },
                              { h: 'ne', cls: '-right-1.5 -top-1.5 cursor-nesw-resize' },
                              { h: 'sw', cls: '-bottom-1.5 -left-1.5 cursor-nesw-resize' },
                              { h: 'se', cls: '-bottom-1.5 -right-1.5 cursor-nwse-resize' },
                              { h: 'e', cls: '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
                              { h: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize' },
                            ] as Array<{ h: ResizeHandle; cls: string }>
                          ).map(({ h, cls }) => (
                            <div
                              key={h}
                              onPointerDown={(e) => startItemResize(e, item, h)}
                              className={`absolute z-50 size-3 rounded-full border-2 border-indigo-600 bg-white shadow-sm ${cls}`}
                            />
                          ))}
                        </>
                      )}
                    </div>
                  );
                })}

                {/* Active Live Pen Stroke Preview (Teach Live Mode) */}
                {activeStrokePoints && activeStrokePoints.length > 1 && (
                  <svg
                    width={SLIDE_WIDTH}
                    height={SLIDE_HEIGHT}
                    className="pointer-events-none absolute inset-0 z-50"
                  >
                    <path
                      d={buildSmoothRoundedSvgPath(activeStrokePoints)}
                      fill="none"
                      stroke={isDarkCanvas ? '#38bdf8' : '#4f46e5'}
                      strokeWidth={4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}

                {/* Answer Reveal Curtain Overlay (Teach Live Mode) */}
                {presentMode && curtainActive && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    style={{ top: `${curtainTopPct}%` }}
                    className="absolute inset-x-0 bottom-0 z-40 flex flex-col items-center justify-center border-t-2 border-amber-400 bg-slate-950/92 text-white backdrop-blur-md"
                  >
                    <div className="mb-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCurtainTopPct((p) => Math.max(20, p - 12))}
                        className="cursor-pointer rounded-lg border border-white/20 px-2.5 py-1 text-xs font-semibold hover:bg-white/10"
                      >
                        Cover More
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurtainTopPct((p) => Math.min(82, p + 12))}
                        className="cursor-pointer rounded-lg border border-white/20 px-2.5 py-1 text-xs font-semibold hover:bg-white/10"
                      >
                        Reveal Slowly
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurtainActive(false)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                      >
                        <EyeOff className="size-3.5" />
                        <span>Reveal All</span>
                      </button>
                    </div>
                    <p className="font-display text-sm font-semibold opacity-80">
                      Answer Curtain Active — Reveal when students are ready
                    </p>
                  </div>
                )}

                {/* Laser Pointer Overlay (Teach Live Mode) */}
                {activeLaser && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute z-50 -translate-x-1/2 -translate-y-1/2"
                    style={{ left: activeLaser.x, top: activeLaser.y }}
                  >
                    <span className="block size-5 rounded-full bg-rose-500/35 ring-4 ring-rose-500/25" />
                    <span className="absolute left-1/2 top-1/2 block size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 shadow-lg shadow-rose-500/70" />
                  </div>
                )}

                {/* Remote Collaborator Cursors inside 16:9 Slide */}
                {visibleRemotePeers.length > 0 && (
                  <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
                    {visibleRemotePeers.map(({ id, x, y, user: peer }) => {
                      const offset = remotePeerOffsets.get(id);
                      return (
                        <div
                          key={id}
                          className="absolute left-0 top-0 transition-transform duration-75"
                          style={{ transform: `translate3d(${x}px, ${y}px, 0)` }}
                        >
                          <svg
                            width="16"
                            height="19"
                            viewBox="0 0 17 20"
                            fill="none"
                            className="absolute -left-px -top-px drop-shadow-sm"
                          >
                            <path
                              d="M1 1L15.5 8L8.5 10L5.5 17.5Z"
                              fill={peer.color}
                              stroke="#fff"
                              strokeWidth="1.5"
                              strokeLinejoin="round"
                            />
                          </svg>
                          <div
                            className="absolute left-3 top-3"
                            style={{
                              transform: `translate3d(${offset?.x ?? 0}px, ${offset?.y ?? 0}px, 0)`,
                            }}
                          >
                            <div
                              className="flex w-fit items-center justify-center overflow-hidden rounded-full border-2 bg-white shadow-sm dark:bg-slate-900"
                              style={{ borderColor: peer.color }}
                            >
                              <RemoteCanvasAvatar user={peer} />
                            </div>
                            <span className="block w-max max-w-36 truncate rounded bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              {peer.displayName}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* BOTTOM SLIDE NAVIGATOR BAR (Edit Mode Only — Inline Slide Title + Auto-Tidy + Notes) */}
          {!presentMode && activeSlide && (
            <footer
              className={`flex h-11 shrink-0 items-center justify-between gap-3 border-t px-4 transition-colors ${
                isDarkCanvas
                  ? 'border-slate-800 bg-slate-950/95 text-slate-200'
                  : 'border-slate-200 bg-white text-slate-800'
              }`}
            >
              {/* Left: Prev / Counter / Next */}
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={activeSlideIndex <= 0}
                  onClick={() => handleStepSlide('prev')}
                  aria-label="Previous slide"
                  className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors disabled:opacity-30 ${themePreset.hoverClass}`}
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="min-w-[54px] text-center font-mono text-xs font-semibold tabular-nums">
                  {String(activeSlideIndex + 1).padStart(2, '0')} /{' '}
                  {String(slides.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  disabled={activeSlideIndex >= slides.length - 1}
                  onClick={() => handleStepSlide('next')}
                  aria-label="Next slide"
                  className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors disabled:opacity-30 ${themePreset.hoverClass}`}
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              {/* Center: Inline-Editable Slide Title */}
              <div className="flex min-w-0 max-w-md flex-1 items-center justify-center">
                {canEdit ? (
                  <input
                    type="text"
                    value={activeSlide.title}
                    maxLength={80}
                    onChange={(e) => handleRenameSlide(activeSlide.id, e.target.value)}
                    aria-label="Active slide title"
                    className="w-full truncate rounded-lg bg-transparent px-2.5 py-1 text-center font-display text-xs font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
                  />
                ) : (
                  <span className="truncate font-display text-xs font-semibold">
                    {activeSlide.title}
                  </span>
                )}
              </div>

              {/* Right: Quick Auto-Tidy & Notes */}
              <div className="flex shrink-0 items-center gap-1.5">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleApplyArrangePreset('auto')}
                    title="Auto-arrange all widgets cleanly inside this slide"
                    className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${themePreset.subSurfaceClass} ${themePreset.hoverClass}`}
                  >
                    <Sparkles className="size-3.5 text-indigo-500" />
                    <span className="hidden sm:inline">Auto-Tidy</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotesOpen((v) => !v)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    notesOpen
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                      : `${themePreset.subSurfaceClass} ${themePreset.hoverClass}`
                  }`}
                >
                  <FileText className="size-3.5" />
                  <span className="hidden sm:inline">Notes</span>
                </button>
              </div>
            </footer>
          )}
        </main>

        {/* RIGHT PANE: DOCKED WIDGETS / LAYOUT / LAYERS STUDIO PANEL (Hidden in Teach Live Mode) */}
        {!presentMode && (
          <SlideStudioRightPanel
            activeTab={rightPanelTab}
            collapsed={rightPanelCollapsed}
            canEdit={canEdit}
            themePreset={themePreset}
            currentTheme={canvasTheme}
            activeSlide={activeSlide}
            slideItems={activeSlideItems}
            selectedItem={selectedItem}
            onTabChange={setRightPanelTab}
            onToggleCollapse={() => setRightPanelCollapsed((v) => !v)}
            onSelectItem={(itemId) => {
              setSelectedId(itemId);
              setRightPanelTab('layers');
            }}
            onReorderLayer={handleReorderLayer}
            onToggleLayerVisibility={handleToggleLayerVisibility}
            onAddWidget={handleAddWidget}
            onAddHeading={handleAddHeading}
            onAddText={handleAddText}
            onAddSticky={handleAddSticky}
            onAddImageFile={handleAddImageFile}
            onAddImageUrl={handleAddImageUrl}
            onAddYouTubeUrl={handleAddYouTubeUrl}
            onAddLinkUrl={handleAddLinkUrl}
            onApplyArrangePreset={handleApplyArrangePreset}
            onSelectTheme={handleSelectTheme}
            onUpdateSlideTitle={(nextTitle) => {
              if (activeSlide) handleRenameSlide(activeSlide.id, nextTitle);
            }}
            onUpdateSlideNotes={handleUpdateSlideNotes}
            onUpdateItem={(itemId, patch) => handleUpdateItem(itemId, patch, false)}
            onUpdateWidgetData={handleUpdateWidgetData}
            onApplyQuickFrame={handleApplyQuickFrame}
            onDuplicateItem={handleDuplicateItem}
            onDeleteItem={handleDeleteItem}
          />
        )}
      </div>

      {/* LIVE TEACH MODE FLOATING BAR */}
      {presentMode && activeSlide && (
        <LessonPresentBar
          slides={slides}
          activeSlide={activeSlide}
          activeIndex={activeSlideIndex}
          paceLocked={paceLocked}
          laserActive={laserActive}
          curtainActive={curtainActive}
          drawActive={drawActive}
          notesOpen={notesOpen}
          classStars={classStars}
          canEdit={canEdit}
          themePreset={themePreset}
          onPrevSlide={() => handleStepSlide('prev')}
          onNextSlide={() => handleStepSlide('next')}
          onTogglePaceLock={() => {
            const next = !paceLocked;
            setPaceLocked(next);
            emitSlideSync({ pageId: activePageIdRef.current, paceLocked: next });
          }}
          onToggleLaser={() => {
            setLaserActive((prev) => {
              const next = !prev;
              if (next) setDrawActive(false);
              else {
                setLocalLaserPoint(null);
                emitSlideSync({ pageId: activePageIdRef.current, paceLocked, laser: null });
              }
              return next;
            });
          }}
          onToggleCurtain={() => setCurtainActive((v) => !v)}
          onToggleDraw={() => {
            setLaserActive(false);
            setLocalLaserPoint(null);
            setDrawActive((prev) => !prev);
          }}
          onToggleNotes={() => setNotesOpen((v) => !v)}
          onAwardStar={() => {
            const nextStars = classStars + 1;
            setClassStars(nextStars);
            emitSlideSync({
              pageId: activePageIdRef.current,
              paceLocked,
              stars: nextStars,
            });
          }}
          onExitPresent={() => togglePresentMode(false)}
        />
      )}

      {/* PRIVATE TEACHER SPEAKER NOTES DRAWER */}
      {activeSlide && (
        <TeacherNotesDrawer
          open={notesOpen}
          slideTitle={activeSlide.title}
          slideNumber={activeSlideIndex + 1}
          notes={activeSlide.notes}
          canEdit={canEdit}
          themePreset={themePreset}
          onChangeNotes={handleUpdateSlideNotes}
          onClose={() => setNotesOpen(false)}
        />
      )}

      {/* SHARE MODAL */}
      <AnimatePresence>
        {showShareModal && user && !isDemoMode && (
          <ShareModal
            map={meta}
            currentUid={user.uid}
            actorName={user.displayName || user.email?.split('@')[0] || undefined}
            onClose={() => setShowShareModal(false)}
            onLeftBoard={onBack}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
