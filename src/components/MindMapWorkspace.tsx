import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type EdgeTypes,
  type NodeMouseHandler,
  type NodeTypes,
  type OnNodesChange,
} from '@xyflow/react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  Keyboard,
  LayoutGrid,
  Loader2,
  Maximize2,
  Search,
  X,
} from 'lucide-react';
import type { AppTheme } from '../hooks/useAppTheme';
import { useCollaboration } from '../hooks/useCollaboration';
import { CANVAS_SAVE_DEBOUNCE_MS, useDebouncedCanvasSave } from '../hooks/useDebouncedCanvasSave';
import { defaultPixelAvatar, type PixelAvatarConfig } from '../lib/pixelAvatar';
import { getCanvasThemePreset } from '../lib/canvasThemes';
import { runThemeViewTransition } from '../lib/themeTransition';
import {
  persistNodesBatch,
  subscribeToMapWorkspace,
  updateMapMeta,
} from '../lib/firestoreSync';
import {
  BRANCH_PALETTE,
  computeAutoLayout,
  createId,
  exportMindMapToMarkdown,
  getChildCountMap,
  getDepthMap,
  getDescendants,
  getHiddenNodeIds,
  getVisibleLevelRange,
} from '../lib/mindmapLayout';
import { useMindMapStore } from '../store/useMindMapStore';
import type {
  CollaboratorPresence,
  LayoutMode,
  MindMapMeta,
  MindMapTheme,
  MindNodeRecord,
  WorkspaceMeta,
} from '../types/mindmap';
import { LiveCursorsOverlay } from './LiveCursorsOverlay';
import { MindEdgeComponent, type MindFlowEdge } from './MindEdgeComponent';
import { MindNodeComponent, type MindFlowNode } from './MindNodeComponent';
import type { NotificationCenterProps } from './NotificationCenter';
import { PixelAvatar } from './PixelAvatar';
import { ShareModal } from './ShareModal';
import { Tooltip } from './Tooltip';
import { WorkspaceTopHeader } from './WorkspaceTopHeader';

interface MindMapWorkspaceProps {
  mapId: string;
  user: User;
  workspaces?: WorkspaceMeta[];
  appTheme: AppTheme;
  onToggleTheme: () => void;
  onBack: () => void;
  avatar: PixelAvatarConfig;
  onCustomizeAvatar: () => void;
  notificationProps: Omit<NotificationCenterProps, 'tone' | 'isInsideBoard'>;
  onPeerEnteredBoard: (peer: CollaboratorPresence, boardTitle: string, mapId: string) => void;
}

interface PendingDraftState {
  nodeId: string;
  parentId: string;
  snapshotBeforeDraft: Record<string, MindNodeRecord>;
}

const nodeTypes: NodeTypes = {
  mindNode: MindNodeComponent,
};

const edgeTypes: EdgeTypes = {
  mindEdge: MindEdgeComponent,
};

const NODE_ORIGIN: [number, number] = [0, 0.5];
const INITIAL_FIT_OPTIONS = { padding: 0.28 };

function normalizeSearchTerm(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function extractTimestampMs(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object') {
    const maybe = value as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') return maybe.toMillis();
    if (typeof maybe.seconds === 'number') return maybe.seconds * 1000;
  }
  return null;
}

function formatLastSavedDescription(savedAtMs: number | null, nowMs: number): string {
  if (!savedAtMs) return 'All changes synced to cloud';
  const diffSec = Math.max(0, Math.floor((nowMs - savedAtMs) / 1000));
  const timeStr = new Date(savedAtMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (diffSec < 45) return `Last saved just now · ${timeStr}`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Last saved ${diffMin}m ago · ${timeStr}`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Last saved ${diffHr}h ago · ${timeStr}`;
  const dateStr = new Date(savedAtMs).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `Last saved ${dateStr} · ${timeStr}`;
}

function WorkspaceInner({
  mapId,
  user,
  workspaces = [],
  appTheme,
  onBack,
  avatar,
  onCustomizeAvatar,
  notificationProps,
  onPeerEnteredBoard,
}: MindMapWorkspaceProps) {
  const { screenToFlowPosition, fitView, getNodes, setCenter, getZoom } = useReactFlow();
  const canvasRef = useRef<HTMLDivElement>(null);

  const nodes = useMindMapStore((s) => s.nodes);
  const selectedNodeId = useMindMapStore((s) => s.selectedNodeId);
  const editingNodeId = useMindMapStore((s) => s.editingNodeId);
  const undoStackLen = useMindMapStore((s) => s.undoStack.length);
  const redoStackLen = useMindMapStore((s) => s.redoStack.length);
  const setNodesFromCloud = useMindMapStore((s) => s.setNodesFromCloud);
  const applyLocalNodes = useMindMapStore((s) => s.applyLocalNodes);
  const applyRemoteUpserts = useMindMapStore((s) => s.applyRemoteUpserts);
  const applyRemoteDeletes = useMindMapStore((s) => s.applyRemoteDeletes);
  const setPrimarySelection = useMindMapStore((s) => s.setSelectedNodeId);
  const setEditingNodeId = useMindMapStore((s) => s.setEditingNodeId);
  const undo = useMindMapStore((s) => s.undo);
  const redo = useMindMapStore((s) => s.redo);
  const resetStore = useMindMapStore((s) => s.reset);
  const [additionalSelection, setAdditionalSelection] = useState<string[]>([]);
  const hiddenNodeIds = useMemo(() => getHiddenNodeIds(nodes), [nodes]);
  const additionalSelectedIds = useMemo(
    () => new Set(additionalSelection.filter((id) => nodes[id] && !hiddenNodeIds.has(id))),
    [additionalSelection, hiddenNodeIds, nodes],
  );
  const selectedIds = useMemo(
    () => selectedNodeId ? [selectedNodeId, ...additionalSelectedIds] : [],
    [selectedNodeId, additionalSelectedIds],
  );
  const activeSelectedNodeId = selectedIds.at(-1);
  const hasMultipleSelection = selectedIds.length > 1;

  const getEditTargets = useCallback(
    (id: string) => id === activeSelectedNodeId ? selectedIds : [id],
    [activeSelectedNodeId, selectedIds],
  );

  const setSelectedNodeId = useCallback((id: string | null) => {
    setPrimarySelection(id);
    setAdditionalSelection((current) => current.length ? [] : current);
  }, [setPrimarySelection]);

  const [mapMeta, setMapMeta] = useState<MindMapMeta | null>(null);
  const [loadingMap, setLoadingMap] = useState(true);
  const [loadingTree, setLoadingTree] = useState(true);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [showShareModal, setShowShareModal] = useState(false);
  const [closeHeaderMenusTrigger, setCloseHeaderMenusTrigger] = useState(0);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showShortcutsPopover, setShowShortcutsPopover] = useState(false);
  const [canvasTheme, setCanvasTheme] = useState<MindMapTheme>(() =>
    appTheme === 'light' ? 'paper' : 'slate'
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIndex, setActiveMatchIndex] = useState(0);
  const [followingClientId, setFollowingClientId] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const lastFollowedTargetRef = useRef<{ x: number; y: number } | null>(null);
  const lastFollowPanAtRef = useRef(0);
  const pendingDraftRef = useRef<PendingDraftState | null>(null);
  const hasLoadedTreeRef = useRef(false);
  const dragStartPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const dragLivePositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const [dragPositions, setDragPositions] = useState<Record<string, { x: number; y: number }>>({});

  const parentWorkspace = useMemo(() => {
    if (!mapMeta?.workspaceId) return null;
    return workspaces.find((ws) => ws.id === mapMeta.workspaceId) || null;
  }, [mapMeta?.workspaceId, workspaces]);

  const role = useMemo(() => {
    if (!mapMeta) return 'viewer' as const;
    if (mapMeta.ownerId === user.uid) return 'owner' as const;
    const directRole = mapMeta.roles?.[user.uid];
    if (directRole === 'owner' || directRole === 'editor') return directRole;
    if (parentWorkspace) {
      if (parentWorkspace.ownerId === user.uid) return 'editor' as const;
      const wsRole = parentWorkspace.roles?.[user.uid];
      if (wsRole === 'owner' || wsRole === 'editor') return 'editor' as const;
    }
    return directRole || 'viewer';
  }, [mapMeta, parentWorkspace, user.uid]);
  const canEdit = role === 'owner' || role === 'editor';
  const layoutMode: LayoutMode = mapMeta?.layoutMode || 'right';
  const themePreset = getCanvasThemePreset(canvasTheme);
  const canvasIsDark = themePreset.mode === 'dark';

  // 1.5s inactivity debounced Firestore persistence
  const {
    saveState: syncState,
    schedule: scheduleDebouncedWrite,
    flush: flushDebouncedWrites,
    markInitialSyncedCount,
    isLocalWriteProtected,
    isLocalDeleteProtected,
    reconcileIncomingMap,
  } = useDebouncedCanvasSave<MindNodeRecord>({
    boardId: mapId,
    canEdit,
    debounceMs: CANVAS_SAVE_DEBOUNCE_MS,
    getTotalCount: () => Object.keys(useMindMapStore.getState().nodes).length,
    persistBatch: (targetBoardId, upserts, deletes, totalCount, touchMeta) =>
      persistNodesBatch(targetBoardId, user.uid, upserts, deletes, totalCount, touchMeta),
    onSaved: (savedAt) => setLastSavedAt(savedAt),
  });

  const flushCloudWrites = useCallback(
    (forceTouchMeta = false) =>
      flushDebouncedWrites({ forceTouchMeta, drainAll: forceTouchMeta }),
    [flushDebouncedWrites]
  );

  const {
    status: wsStatus,
    myClientId,
    remoteUsers,
    cursorStore,
    emitCursorMove,
    emitCursorLeave,
    emitNodeFocus,
    emitNodesUpsert,
    emitNodesDelete,
    emitMapMeta,
  } = useCollaboration({
    mapId,
    user,
    avatar,
    onRemoteNodesUpsert: (incoming) => {
      const ready = incoming.filter((node) => {
        if (
          isLocalWriteProtected(node.id, node.updatedAtMs) ||
          dragStartPositionsRef.current.has(node.id) ||
          pendingDraftRef.current?.nodeId === node.id
        ) {
          return false;
        }
        return true;
      });
      if (ready.length > 0) applyRemoteUpserts(ready);
    },
    onRemoteNodesDelete: (ids) => {
      const allowed = ids.filter(
        (id) => !isLocalDeleteProtected(id) && !dragStartPositionsRef.current.has(id)
      );
      if (allowed.length === 0) return;
      const anchor = useMindMapStore.getState().selectedNodeId;
      applyRemoteDeletes(allowed);
      if (anchor && allowed.includes(anchor)) {
        setAdditionalSelection((current) => (current.length ? [] : current));
      }
    },
    onRemoteMetaUpdate: (patch) => {
      setMapMeta((prev) => (prev ? { ...prev, ...patch } : prev));
      if (patch.theme) setCanvasTheme(patch.theme);
    },
    onPeerJoined: (peer) => {
      onPeerEnteredBoard(peer, mapMeta?.title || 'Mind Map', mapId);
    },
  });

  useEffect(() => {
    pendingDraftRef.current = null;
    hasLoadedTreeRef.current = false;
    dragStartPositionsRef.current.clear();
    dragLivePositionsRef.current.clear();
    setDragPositions({});
    setAdditionalSelection((current) => (current.length ? [] : current));
    resetStore();
    setLoadingMap(true);
    setLoadingTree(true);
    setCloudError(null);

    const unsub = subscribeToMapWorkspace(
      mapId,
      (meta) => {
        if (!meta) {
          setCloudError('Map not found or access removed.');
          setLoadingMap(false);
          return;
        }
        setMapMeta(meta);
        if (meta.theme) setCanvasTheme(meta.theme);
        const metaUpdatedMs = extractTimestampMs(meta.updatedAt);
        if (metaUpdatedMs) {
          setLastSavedAt((prev) => (prev === null || metaUpdatedMs > prev ? metaUpdatedMs : prev));
        }
        setLoadingMap(false);
      },
      (tree, syncMeta) => {
        if (!tree?.nodes || !Object.values(tree.nodes).some((node) => node.parentId === null)) {
          setCloudError('The topic data for this map is unavailable.');
          setLoadingTree(false);
          return;
        }
        // Skip redundant local-cache write echoes once the tree is loaded
        if (hasLoadedTreeRef.current && syncMeta.hasPendingWrites) {
          return;
        }
        const isFirstLoad = !hasLoadedTreeRef.current;
        hasLoadedTreeRef.current = true;
        if (isFirstLoad) {
          markInitialSyncedCount(Object.keys(tree.nodes).length);
        }
        if (!pendingDraftRef.current) {
          const current = useMindMapStore.getState().nodes;
          const reconciled = reconcileIncomingMap(tree.nodes, current);
          for (const id of dragStartPositionsRef.current.keys()) {
            if (current[id] && reconciled[id]) {
              reconciled[id] = { ...reconciled[id], x: current[id].x, y: current[id].y };
            }
          }
          setNodesFromCloud(reconciled);
        }
        setLoadingTree(false);
      },
      (err) => {
        setCloudError(err.message);
        setLoadingMap(false);
      }
    );

    return () => {
      unsub();
      pendingDraftRef.current = null;
      resetStore();
    };
  }, [mapId, markInitialSyncedCount, reconcileIncomingMap, resetStore, setNodesFromCloud]);

  useEffect(() => {
    setAdditionalSelection((current) => {
      if (!current.length) return current;
      if (!selectedNodeId || !nodes[selectedNodeId] || hiddenNodeIds.has(selectedNodeId)) return [];
      const visible = current.filter((id) => nodes[id] && !hiddenNodeIds.has(id));
      return visible.length === current.length ? current : visible;
    });
  }, [hiddenNodeIds, nodes, selectedNodeId]);

  useEffect(() => {
    emitNodeFocus(activeSelectedNodeId ?? null, editingNodeId);
  }, [activeSelectedNodeId, editingNodeId, emitNodeFocus]);

  const schedulePersistence = useCallback(
    (upserts: MindNodeRecord[], deletes: string[] = []) => {
      if (!canEdit || (upserts.length === 0 && deletes.length === 0)) return;
      if (upserts.length > 0) emitNodesUpsert(upserts);
      if (deletes.length > 0) emitNodesDelete(deletes);
      scheduleDebouncedWrite(upserts, deletes);
    },
    [canEdit, emitNodesUpsert, emitNodesDelete, scheduleDebouncedWrite]
  );

  const getMeasuredWidths = useCallback((): Record<string, number> => {
    const map: Record<string, number> = {};
    for (const n of getNodes()) {
      const w = n.measured?.width;
      if (typeof w === 'number' && w > 0) {
        map[n.id] = w;
      }
    }
    return map;
  }, [getNodes]);

  const commitLayoutAndSync = useCallback(
    (
      rawNodes: Record<string, MindNodeRecord>,
      deletedIds: string[] = [],
      forceMode?: LayoutMode,
      recordUndo = true
    ) => {
      const effectiveMode: LayoutMode =
        forceMode ?? (layoutMode === 'free' ? 'balanced' : layoutMode);
      const laidOut = computeAutoLayout(rawNodes, effectiveMode, getMeasuredWidths());
      const prevNodes = useMindMapStore.getState().nodes;

      const changed: MindNodeRecord[] = [];
      for (const [id, node] of Object.entries(laidOut)) {
        const prev = prevNodes[id];
        if (
          !prev ||
          prev.text !== node.text ||
          prev.x !== node.x ||
          prev.y !== node.y ||
          prev.parentId !== node.parentId ||
          prev.color !== node.color ||
          prev.fillColor !== node.fillColor ||
          prev.side !== node.side ||
          prev.collapsed !== node.collapsed ||
          prev.note !== node.note ||
          prev.link !== node.link ||
          prev.icon !== node.icon ||
          prev.shape !== node.shape ||
          prev.order !== node.order
        ) {
          changed.push(node);
        }
      }

      applyLocalNodes(laidOut, recordUndo);
      schedulePersistence(changed, deletedIds);
    },
    [layoutMode, getMeasuredWidths, applyLocalNodes, schedulePersistence]
  );

  const discardPendingDraft = useCallback((): boolean => {
    const draft = pendingDraftRef.current;
    if (!draft) return false;
    pendingDraftRef.current = null;
    setEditingNodeId(null);
    applyLocalNodes(draft.snapshotBeforeDraft, false);
    setSelectedNodeId(draft.parentId || 'root');
    return true;
  }, [applyLocalNodes, setEditingNodeId, setSelectedNodeId]);

  const handleAddChild = useCallback(
    (parentId: string) => {
      if (!canEdit || editingNodeId || pendingDraftRef.current) return;
      const current = useMindMapStore.getState().nodes;
      const parent = current[parentId];
      if (!parent) return;

      const siblings = Object.values(current).filter((n) => n.parentId === parentId);
      const nextOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1) + 1;

      const isRootParent = parent.parentId === null || parent.id === 'root';
      let side: 'left' | 'right' = 'right';
      let color = parent.color;

      if (isRootParent) {
        if (layoutMode === 'right') {
          side = 'right';
        } else {
          const rightCount = siblings.filter((s) => s.side === 'right').length;
          const leftCount = siblings.filter((s) => s.side === 'left').length;
          side = rightCount <= leftCount ? 'right' : 'left';
        }
        color = BRANCH_PALETTE[siblings.length % BRANCH_PALETTE.length].hex;
      } else {
        side = parent.side === 'left' ? 'left' : 'right';
      }

      const newId = createId('n');
      const newNode: MindNodeRecord = {
        id: newId,
        parentId,
        text: '',
        color,
        side,
        order: nextOrder,
        x: parent.x + (side === 'left' ? -250 : 250),
        y: parent.y + siblings.length * 40,
        collapsed: false,
        shape: 'rounded',
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };

      const nextNodes: Record<string, MindNodeRecord> = {
        ...current,
        [parentId]: { ...parent, collapsed: false },
        [newId]: newNode,
      };

      pendingDraftRef.current = {
        nodeId: newId,
        parentId,
        snapshotBeforeDraft: current,
      };

      const effectiveMode: LayoutMode =
        layoutMode === 'free' ? 'balanced' : layoutMode;
      const laidOut = computeAutoLayout(nextNodes, effectiveMode, getMeasuredWidths());
      applyLocalNodes(laidOut, false);
      setSelectedNodeId(newId);
      setEditingNodeId(newId);
    },
    [
      canEdit,
      editingNodeId,
      layoutMode,
      user.uid,
      getMeasuredWidths,
      applyLocalNodes,
      setSelectedNodeId,
      setEditingNodeId,
    ]
  );

  const handleAddSibling = useCallback(
    (nodeId: string) => {
      if (!canEdit || editingNodeId || pendingDraftRef.current) return;
      const current = useMindMapStore.getState().nodes;
      const target = current[nodeId];
      // Root node never spawns siblings — only child topics.
      if (!target || !target.parentId || target.id === 'root') {
        return;
      }

      const parent = current[target.parentId];
      if (!parent) return;

      const siblings = Object.values(current)
        .filter((n) => n.parentId === parent.id)
        .sort((a, b) => a.order - b.order);

      const newId = createId('n');
      const isLevel1 = parent.parentId === null || parent.id === 'root';
      const newNode: MindNodeRecord = {
        id: newId,
        parentId: parent.id,
        text: '',
        color: isLevel1
          ? BRANCH_PALETTE[siblings.length % BRANCH_PALETTE.length].hex
          : target.color,
        side: target.side,
        order: target.order + 0.5,
        x: target.x,
        y: target.y + 64,
        collapsed: false,
        shape: 'rounded',
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };

      const nextNodes: Record<string, MindNodeRecord> = { ...current, [newId]: newNode };
      const reordered = Object.values(nextNodes)
        .filter((n) => n.parentId === parent.id)
        .sort((a, b) => a.order - b.order);
      reordered.forEach((n, idx) => {
        nextNodes[n.id] = { ...n, order: idx };
      });

      pendingDraftRef.current = {
        nodeId: newId,
        parentId: parent.id,
        snapshotBeforeDraft: current,
      };

      const effectiveMode: LayoutMode =
        layoutMode === 'free' ? 'balanced' : layoutMode;
      const laidOut = computeAutoLayout(nextNodes, effectiveMode, getMeasuredWidths());
      applyLocalNodes(laidOut, false);
      setSelectedNodeId(newId);
      setEditingNodeId(newId);
    },
    [
      canEdit,
      editingNodeId,
      layoutMode,
      user.uid,
      getMeasuredWidths,
      applyLocalNodes,
      setSelectedNodeId,
      setEditingNodeId,
    ]
  );

  const handleDeleteSubtree = useCallback(
    (nodeId: string) => {
      if (!canEdit || nodeId === 'root') return;
      if (pendingDraftRef.current?.nodeId === nodeId) {
        discardPendingDraft();
        return;
      }
      const current = useMindMapStore.getState().nodes;
      const target = current[nodeId];
      if (!target || target.parentId === null) return;

      const descendants = getDescendants(current, nodeId);
      const toDelete = [nodeId, ...Array.from(descendants)];
      const nextNodes = { ...current };
      for (const id of toDelete) {
        delete nextNodes[id];
      }

      const fallbackSelection = target.parentId || 'root';
      commitLayoutAndSync(nextNodes, toDelete);
      setSelectedNodeId(fallbackSelection);
      setEditingNodeId(null);
    },
    [canEdit, discardPendingDraft, commitLayoutAndSync, setSelectedNodeId, setEditingNodeId]
  );

  const handleStartEdit = useCallback(
    (id: string) => {
      if (!canEdit) return;
      if (pendingDraftRef.current && pendingDraftRef.current.nodeId !== id) {
        discardPendingDraft();
      }
      if (id !== activeSelectedNodeId) setSelectedNodeId(id);
      setEditingNodeId(id);
    },
    [canEdit, discardPendingDraft, activeSelectedNodeId, setSelectedNodeId, setEditingNodeId]
  );

  const handleCommitEdit = useCallback(
    (id: string, text: string) => {
      setEditingNodeId(null);
      const draft = pendingDraftRef.current;
      const isNewDraft = draft?.nodeId === id;

      if (!canEdit) {
        if (isNewDraft) discardPendingDraft();
        return;
      }

      const cleanText = text.trim().slice(0, 300);

      // If left blank, discard the newly drafted topic without assigning any default name
      if (!cleanText) {
        if (isNewDraft) {
          discardPendingDraft();
        }
        return;
      }

      const current = useMindMapStore.getState().nodes;
      const target = current[id];
      if (!target) {
        if (isNewDraft) pendingDraftRef.current = null;
        return;
      }

      if (isNewDraft && draft) {
        pendingDraftRef.current = null;
        const finalized: MindNodeRecord = {
          ...target,
          text: cleanText,
          updatedBy: user.uid,
          updatedAtMs: Date.now(),
        };
        const nextNodes = { ...current, [id]: finalized };
        applyLocalNodes(draft.snapshotBeforeDraft, false);
        commitLayoutAndSync(nextNodes, [], undefined, true);
        return;
      }

      if (cleanText === target.text) return;

      const nextNodes = { ...current };
      const updatedAtMs = Date.now();
      for (const targetId of getEditTargets(id)) {
        const node = current[targetId];
        if (!node || node.text === cleanText) continue;
        nextNodes[targetId] = { ...node, text: cleanText, updatedBy: user.uid, updatedAtMs };
      }
      commitLayoutAndSync(nextNodes);
    },
    [
      canEdit,
      user.uid,
      discardPendingDraft,
      applyLocalNodes,
      commitLayoutAndSync,
      getEditTargets,
      setEditingNodeId,
    ]
  );

  const handleCancelEdit = useCallback(() => {
    if (!discardPendingDraft()) {
      setEditingNodeId(null);
    }
  }, [discardPendingDraft, setEditingNodeId]);

  const handleToggleCollapse = useCallback(
    (id: string) => {
      if (pendingDraftRef.current) return;
      const current = useMindMapStore.getState().nodes;
      const target = current[id];
      if (!target) return;
      const updated: MindNodeRecord = {
        ...target,
        collapsed: !target.collapsed,
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };
      const nextNodes = { ...current, [id]: updated };
      commitLayoutAndSync(nextNodes, [], undefined, false);
    },
    [user.uid, commitLayoutAndSync]
  );

  const childCountsMap = useMemo(() => getChildCountMap(nodes), [nodes]);

  const hasAnyExpandedBranch = useMemo(() => {
    return Object.values(nodes).some(
      (n) =>
        n.id !== 'root' &&
        n.parentId !== null &&
        (childCountsMap[n.id] || 0) > 0 &&
        !n.collapsed
    );
  }, [nodes, childCountsMap]);

  const handleCollapseOrExpandAll = useCallback(
    (collapse: boolean) => {
      if (!canEdit || editingNodeId || pendingDraftRef.current) return;
      const current = useMindMapStore.getState().nodes;
      const counts = getChildCountMap(current);
      const nextNodes: Record<string, MindNodeRecord> = {};
      let anyChanged = false;

      for (const [id, node] of Object.entries(current)) {
        const isBranchWithKids =
          id !== 'root' && node.parentId !== null && (counts[id] || 0) > 0;
        if (isBranchWithKids && node.collapsed !== collapse) {
          nextNodes[id] = {
            ...node,
            collapsed: collapse,
            updatedBy: user.uid,
            updatedAtMs: Date.now(),
          };
          anyChanged = true;
        } else {
          nextNodes[id] = node;
        }
      }

      if (!anyChanged) return;
      commitLayoutAndSync(nextNodes, [], undefined, true);
      if (selectedNodeId && nextNodes[selectedNodeId]) {
        const hidden = getHiddenNodeIds(nextNodes);
        if (hidden.has(selectedNodeId)) {
          setSelectedNodeId('root');
        }
      }
      window.setTimeout(() => {
        void fitView({ padding: 0.28, duration: 240 });
      }, 60);
    },
    [
      canEdit,
      editingNodeId,
      user.uid,
      commitLayoutAndSync,
      selectedNodeId,
      setSelectedNodeId,
      fitView,
    ]
  );

  const handleUpdateNodePatch = useCallback(
    (nodeId: string, patch: Partial<MindNodeRecord>) => {
      if (!canEdit || pendingDraftRef.current?.nodeId === nodeId) return;
      const current = useMindMapStore.getState().nodes;
      if (!current[nodeId]) return;
      const updatedAtMs = Date.now();
      const nextNodes = { ...current };
      const changed: MindNodeRecord[] = [];
      for (const targetId of getEditTargets(nodeId)) {
        const target = current[targetId];
        if (!target) continue;
        const updated = { ...target, ...patch, updatedBy: user.uid, updatedAtMs };
        nextNodes[targetId] = updated;
        changed.push(updated);
      }
      applyLocalNodes(nextNodes, true);
      schedulePersistence(changed);
    },
    [canEdit, user.uid, getEditTargets, applyLocalNodes, schedulePersistence]
  );

  const handleUndo = useCallback(() => {
    if (!canEdit || editingNodeId || pendingDraftRef.current) return;
    const before = useMindMapStore.getState().nodes;
    const restored = undo();
    if (!restored) return;

    const upserts = Object.values(restored).filter((node) => before[node.id] !== node);
    const deletes = Object.keys(before).filter((id) => !restored[id]);
    schedulePersistence(upserts, deletes);
  }, [canEdit, editingNodeId, undo, schedulePersistence]);

  const handleRedo = useCallback(() => {
    if (!canEdit || editingNodeId || pendingDraftRef.current) return;
    const before = useMindMapStore.getState().nodes;
    const restored = redo();
    if (!restored) return;

    const upserts = Object.values(restored).filter((node) => before[node.id] !== node);
    const deletes = Object.keys(before).filter((id) => !restored[id]);
    schedulePersistence(upserts, deletes);
  }, [canEdit, editingNodeId, redo, schedulePersistence]);

  const handleReorganize = useCallback(
    (mode: LayoutMode) => {
      if (!canEdit || editingNodeId || pendingDraftRef.current) return;
      const current = useMindMapStore.getState().nodes;
      const nextMode = mode === 'free' ? 'balanced' : mode;
      setMapMeta((prev) => (prev ? { ...prev, layoutMode: nextMode } : prev));
      emitMapMeta({ layoutMode: nextMode });
      void updateMapMeta(mapId, { layoutMode: nextMode }).then(() => setLastSavedAt(Date.now()));
      commitLayoutAndSync(current, [], nextMode, true);
      window.setTimeout(() => {
        void fitView({ padding: 0.28, duration: 250 });
      }, 60);
    },
    [canEdit, editingNodeId, mapId, emitMapMeta, commitLayoutAndSync, fitView]
  );

  const handleSelectCanvasTheme = useCallback(
    (nextTheme: MindMapTheme) => {
      if (nextTheme === canvasTheme) return;
      runThemeViewTransition(() => {
        flushSync(() => {
          setCanvasTheme(nextTheme);
          if (canEdit) {
            setMapMeta((prev) => (prev ? { ...prev, theme: nextTheme } : prev));
          }
        });
      }, true);
      if (canEdit) {
        emitMapMeta({ theme: nextTheme });
        void updateMapMeta(mapId, { theme: nextTheme }).then(() => setLastSavedAt(Date.now()));
      }
    },
    [canEdit, canvasTheme, mapId, emitMapMeta]
  );

  const handleTitleCommit = async (nextTitle: string) => {
    if (!canEdit || !mapMeta) return;
    const clean = nextTitle.trim().slice(0, 120);
    if (!clean || clean === mapMeta.title) return;
    setMapMeta({ ...mapMeta, title: clean });
    emitMapMeta({ title: clean });
    await updateMapMeta(mapId, { title: clean });
    setLastSavedAt(Date.now());
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  // --- Topic Word Search (DFS-ordered, diacritic-insensitive, readable zoom focus) ---
  const normalizedSearchQuery = useMemo(
    () => (searchOpen ? normalizeSearchTerm(searchQuery.trim()) : ''),
    [searchOpen, searchQuery]
  );

  const matchedNodeIds = useMemo(() => {
    if (!normalizedSearchQuery) return [] as string[];
    const childrenMap: Record<string, MindNodeRecord[]> = {};
    for (const node of Object.values(nodes)) {
      const parentKey = node.parentId || '__root__';
      if (!childrenMap[parentKey]) childrenMap[parentKey] = [];
      childrenMap[parentKey].push(node);
    }
    for (const list of Object.values(childrenMap)) {
      list.sort((a, b) => a.order - b.order);
    }

    const ordered: MindNodeRecord[] = [];
    const visited = new Set<string>();
    const root = nodes['root'] || childrenMap['__root__']?.[0];
    const walk = (node: MindNodeRecord | undefined) => {
      if (!node || visited.has(node.id)) return;
      visited.add(node.id);
      ordered.push(node);
      for (const child of childrenMap[node.id] || []) {
        walk(child);
      }
    };
    walk(root);
    for (const node of Object.values(nodes)) {
      if (!visited.has(node.id)) walk(node);
    }

    return ordered
      .filter((node) => {
        const textMatch = normalizeSearchTerm(node.text).includes(normalizedSearchQuery);
        const noteMatch = node.note
          ? normalizeSearchTerm(node.note).includes(normalizedSearchQuery)
          : false;
        return textMatch || noteMatch;
      })
      .map((node) => node.id);
  }, [nodes, normalizedSearchQuery]);

  const matchedNodeIdSet = useMemo(() => new Set(matchedNodeIds), [matchedNodeIds]);
  const safeActiveMatchIndex =
    matchedNodeIds.length > 0
      ? ((activeMatchIndex % matchedNodeIds.length) + matchedNodeIds.length) % matchedNodeIds.length
      : 0;
  const activeMatchNodeId =
    matchedNodeIds.length > 0 ? matchedNodeIds[safeActiveMatchIndex] : null;

  const focusNodeForReading = useCallback(
    (targetId: string) => {
      const current = useMindMapStore.getState().nodes;
      const target = current[targetId];
      if (!target) return;

      // Expand any collapsed ancestors so hidden matched topics become visible
      const ancestorsToExpand: string[] = [];
      let cursorParent = target.parentId;
      const seen = new Set<string>();
      while (cursorParent && current[cursorParent] && !seen.has(cursorParent)) {
        seen.add(cursorParent);
        if (current[cursorParent].collapsed) {
          ancestorsToExpand.push(cursorParent);
        }
        cursorParent = current[cursorParent].parentId;
      }

      if (ancestorsToExpand.length > 0) {
        const nowMs = Date.now();
        const nextNodes = { ...current };
        for (const ancId of ancestorsToExpand) {
          nextNodes[ancId] = {
            ...current[ancId],
            collapsed: false,
            updatedBy: user.uid,
            updatedAtMs: nowMs,
          };
        }
        if (canEdit) {
          commitLayoutAndSync(nextNodes, [], undefined, false);
        } else {
          const effectiveMode: LayoutMode = layoutMode === 'free' ? 'balanced' : layoutMode;
          const laidOut = computeAutoLayout(nextNodes, effectiveMode, getMeasuredWidths());
          applyLocalNodes(laidOut, false);
        }
      }

      const centerOnTarget = () => {
        const latestNode = useMindMapStore.getState().nodes[targetId];
        if (!latestNode) return;
        const rfNode = getNodes().find((n) => n.id === targetId);
        const estimatedWidth = rfNode?.measured?.width ?? Math.min(244, Math.max(132, latestNode.text.length * 7.6 + 58));
        const centerX = latestNode.x + estimatedWidth / 2;
        const centerY = latestNode.y;
        // Comfortable reading zoom: neither overly zoomed in nor too far out
        const currentZoom = getZoom();
        const targetZoom = currentZoom < 0.72 || currentZoom > 0.92 ? 0.84 : currentZoom;
        void setCenter(centerX, centerY, { zoom: targetZoom, duration: 280 });
      };

      if (ancestorsToExpand.length > 0) {
        window.requestAnimationFrame(() => window.requestAnimationFrame(centerOnTarget));
      } else {
        centerOnTarget();
      }
    },
    [
      applyLocalNodes,
      canEdit,
      commitLayoutAndSync,
      getMeasuredWidths,
      getNodes,
      getZoom,
      layoutMode,
      setCenter,
      user.uid,
    ]
  );

  const openSearchBar = useCallback(() => {
    setFollowingClientId(null);
    setCloseHeaderMenusTrigger((v) => v + 1);
    setShowExportMenu(false);
    setShowShortcutsPopover(false);
    setSearchOpen(true);
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
  }, []);

  const closeSearchBar = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery('');
    setActiveMatchIndex(0);
  }, []);

  const stepSearchMatch = useCallback(
    (delta: 1 | -1) => {
      if (matchedNodeIds.length === 0) return;
      const nextIdx =
        (safeActiveMatchIndex + delta + matchedNodeIds.length) % matchedNodeIds.length;
      setActiveMatchIndex(nextIdx);
      focusNodeForReading(matchedNodeIds[nextIdx]);
    },
    [focusNodeForReading, matchedNodeIds, safeActiveMatchIndex]
  );

  useEffect(() => {
    if (!searchOpen) return;
    setActiveMatchIndex(0);
  }, [normalizedSearchQuery, searchOpen]);

  useEffect(() => {
    if (!searchOpen || !normalizedSearchQuery || !activeMatchNodeId) return;
    focusNodeForReading(activeMatchNodeId);
    // Focus smoothly whenever the active match changes via typing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMatchNodeId, normalizedSearchQuery, searchOpen]);

  // --- Follow Online Collaborator on Canvas ---
  const followedUser = useMemo(
    () => remoteUsers.find((peer) => peer.clientId === followingClientId) ?? null,
    [remoteUsers, followingClientId]
  );

  useEffect(() => {
    if (followingClientId && !followedUser) {
      setFollowingClientId(null);
    }
  }, [followingClientId, followedUser]);

  const getNodeCenterPoint = useCallback(
    (nodeId: string | null | undefined): { x: number; y: number } | null => {
      if (!nodeId) return null;
      const node = useMindMapStore.getState().nodes[nodeId];
      if (!node) return null;
      const rfNode = getNodes().find((n) => n.id === nodeId);
      const width = rfNode?.measured?.width ?? 160;
      return { x: node.x + width / 2, y: node.y };
    },
    [getNodes]
  );

  const panToFollowedPoint = useCallback(
    (point: { x: number; y: number }, initialJump = false) => {
      const prev = lastFollowedTargetRef.current;
      const now = performance.now();
      if (!initialJump) {
        if (prev && Math.hypot(point.x - prev.x, point.y - prev.y) < 12) return;
        if (now - lastFollowPanAtRef.current < 100) return;
      }
      lastFollowedTargetRef.current = point;
      lastFollowPanAtRef.current = now;
      const currentZoom = getZoom();
      const targetZoom = initialJump
        ? Math.min(Math.max(currentZoom, 0.78), 1.05)
        : currentZoom;
      void setCenter(point.x, point.y, {
        zoom: targetZoom,
        duration: initialJump ? 320 : 180,
      });
    },
    [getZoom, setCenter]
  );

  const handleToggleFollowUser = useCallback(
    (clientId: string) => {
      setFollowingClientId((prev) => {
        if (prev === clientId) {
          lastFollowedTargetRef.current = null;
          return null;
        }
        return clientId;
      });
    },
    []
  );

  // Initial jump + live cursor subscription while following a user
  useEffect(() => {
    if (!followingClientId || !followedUser) {
      lastFollowedTargetRef.current = null;
      return;
    }

    const initialCursor = cursorStore.getState().get(followingClientId);
    if (initialCursor) {
      panToFollowedPoint(initialCursor, true);
    } else {
      const nodePt = getNodeCenterPoint(
        followedUser.editingNodeId || followedUser.selectedNodeId
      );
      if (nodePt) {
        panToFollowedPoint(nodePt, true);
      }
    }

    const unsub = cursorStore.subscribe((positions) => {
      const cursor = positions.get(followingClientId);
      if (cursor) {
        panToFollowedPoint(cursor, false);
      }
    });

    return () => unsub();
    // Only re-run initial jump & subscription when switching which clientId is followed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followingClientId, cursorStore, panToFollowedPoint, getNodeCenterPoint]);

  // Also follow node focus/edit transitions when the followed collaborator navigates by keyboard or touch
  useEffect(() => {
    if (!followingClientId || !followedUser) return;
    const focusNodeId = followedUser.editingNodeId || followedUser.selectedNodeId;
    if (!focusNodeId) return;
    if (cursorStore.getState().has(followingClientId)) return;
    const nodePt = getNodeCenterPoint(focusNodeId);
    if (nodePt) {
      panToFollowedPoint(nodePt, false);
    }
  }, [
    followingClientId,
    followedUser?.editingNodeId,
    followedUser?.selectedNodeId,
    followedUser,
    cursorStore,
    getNodeCenterPoint,
    panToFollowedPoint,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void flushCloudWrites(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        openSearchBar();
        return;
      }

      if (e.key === 'Escape' && followingClientId && !isInputFocused) {
        setFollowingClientId(null);
        return;
      }

      if (e.key === 'Escape' && searchOpen && !isInputFocused) {
        closeSearchBar();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isInputFocused || editingNodeId || pendingDraftRef.current) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (isInputFocused || editingNodeId || pendingDraftRef.current) return;
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isInputFocused || editingNodeId || pendingDraftRef.current) return;
      if (hasMultipleSelection) {
        if (e.key === 'Escape') {
          setSelectedNodeId(null);
        } else if (e.key === 'F2' && canEdit && activeSelectedNodeId) {
          e.preventDefault();
          handleStartEdit(activeSelectedNodeId);
        }
        return;
      }
      if (!selectedNodeId || !canEdit) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        handleAddChild(selectedNodeId);
      } else if (e.key === 'Enter') {
        const currentNode = useMindMapStore.getState().nodes[selectedNodeId];
        if (currentNode && currentNode.parentId !== null && currentNode.id !== 'root') {
          e.preventDefault();
          handleAddSibling(selectedNodeId);
        }
      } else if (e.key === 'F2') {
        e.preventDefault();
        handleStartEdit(selectedNodeId);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSubtree(selectedNodeId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canEdit,
    selectedNodeId,
    hasMultipleSelection,
    activeSelectedNodeId,
    setSelectedNodeId,
    editingNodeId,
    followingClientId,
    searchOpen,
    openSearchBar,
    closeSearchBar,
    handleAddChild,
    handleAddSibling,
    handleStartEdit,
    handleDeleteSubtree,
    handleUndo,
    handleRedo,
    flushCloudWrites,
  ]);

  const isCreationLocked = Boolean(editingNodeId);

  const handleSelectRange = useCallback((target: string | number) => {
    if (!selectedNodeId || pendingDraftRef.current || editingNodeId) return;
    const ids = getVisibleLevelRange(nodes, hiddenNodeIds, selectedNodeId, target);
    if (ids.length) setAdditionalSelection(ids.slice(1));
  }, [editingNodeId, hiddenNodeIds, nodes, selectedNodeId]);

  const handleExtendSelection = useCallback((id: string, range: boolean) => {
    if (pendingDraftRef.current || editingNodeId) return;
    if (!selectedNodeId || !nodes[selectedNodeId] || hiddenNodeIds.has(selectedNodeId)) {
      setSelectedNodeId(id);
      return;
    }

    if (range) {
      handleSelectRange(id);
      return;
    }

    const ids = [...additionalSelectedIds];
    if (id === selectedNodeId) {
      const [nextPrimary, ...remaining] = ids;
      setPrimarySelection(nextPrimary ?? null);
      setAdditionalSelection(remaining);
    } else {
      setAdditionalSelection(additionalSelectedIds.has(id)
        ? ids.filter((nodeId) => nodeId !== id)
        : [...ids, id]);
    }
  }, [additionalSelectedIds, editingNodeId, handleSelectRange, hiddenNodeIds, nodes, selectedNodeId, setPrimarySelection, setSelectedNodeId]);

  const handleNodeClick = useCallback<NodeMouseHandler<MindFlowNode>>((_event, node) => {
    if (hasMultipleSelection && !pendingDraftRef.current) setSelectedNodeId(node.id);
  }, [hasMultipleSelection, setSelectedNodeId]);

  const { baseFlowNodes, flowEdges } = useMemo(() => {
    const depths = getDepthMap(nodes);

    const rfNodes: MindFlowNode[] = [];
    const rfEdges: MindFlowEdge[] = [];

    for (const record of Object.values(nodes)) {
      if (hiddenNodeIds.has(record.id)) continue;

      const remoteEditors = remoteUsers.filter(
        (u) => u.selectedNodeId === record.id || u.editingNodeId === record.id
      );

      rfNodes.push({
        id: record.id,
        type: 'mindNode',
        position: { x: record.x, y: record.y },
        selected: selectedNodeId === record.id || additionalSelectedIds.has(record.id),
        draggable: canEdit && !isCreationLocked && record.id !== 'root',
        data: {
          record,
          depth: depths[record.id] || 0,
          childCount: childCountsMap[record.id] || 0,
          isDark: canvasIsDark,
          canEdit,
          isEditing: editingNodeId === record.id,
          isCreationLocked,
          isActive: activeSelectedNodeId === record.id,
          selectionSize: selectedIds.length,
          searchQuery: searchOpen ? searchQuery : undefined,
          isSearchMatch: matchedNodeIdSet.has(record.id),
          isActiveSearchMatch: activeMatchNodeId === record.id,
          onExtendSelection: handleExtendSelection,
          remoteEditors,
          onStartEdit: handleStartEdit,
          onCommitEdit: handleCommitEdit,
          onCancelEdit: handleCancelEdit,
          onAddChild: handleAddChild,
          onAddSibling: handleAddSibling,
          onUpdateNode: handleUpdateNodePatch,
          onDeleteNode: handleDeleteSubtree,
          onToggleCollapse: handleToggleCollapse,
        },
      });

      if (record.parentId && nodes[record.parentId] && !hiddenNodeIds.has(record.parentId)) {
        const isLeft = record.side === 'left';
        rfEdges.push({
          id: `e_${record.parentId}_${record.id}`,
          source: record.parentId,
          target: record.id,
          type: 'mindEdge',
          sourceHandle: isLeft ? 'source-left' : 'source-right',
          targetHandle: isLeft ? 'target-right' : 'target-left',
          data: {
            color: record.color,
            depth: depths[record.id] || 1,
          },
        });
      }
    }

    return { baseFlowNodes: rfNodes, flowEdges: rfEdges };
  }, [
    nodes,
    hiddenNodeIds,
    additionalSelectedIds,
    activeSelectedNodeId,
    selectedIds.length,
    searchOpen,
    searchQuery,
    matchedNodeIdSet,
    activeMatchNodeId,
    handleExtendSelection,
    childCountsMap,
    remoteUsers,
    selectedNodeId,
    editingNodeId,
    isCreationLocked,
    canvasIsDark,
    canEdit,
    handleStartEdit,
    handleCommitEdit,
    handleCancelEdit,
    handleAddChild,
    handleAddSibling,
    handleUpdateNodePatch,
    handleDeleteSubtree,
    handleToggleCollapse,
  ]);

  // Apply active drag position overrides only to the dragged node(s), keeping all other nodes memoized
  const flowNodes = useMemo(() => {
    const draggedIds = Object.keys(dragPositions);
    if (draggedIds.length === 0) return baseFlowNodes;
    return baseFlowNodes.map((n) => {
      const override = dragPositions[n.id];
      return override ? { ...n, position: override } : n;
    });
  }, [baseFlowNodes, dragPositions]);

  const handleNodesChange: OnNodesChange<MindFlowNode> = useCallback(
    (changes) => {
      const current = useMindMapStore.getState().nodes;
      let updatedMap: Record<string, MindNodeRecord> | null = null;
      const movedNodes: MindNodeRecord[] = [];
      let dragOverlayUpdates: Record<string, { x: number; y: number } | null> | null = null;

      for (const change of changes) {
        if (change.type === 'select' && change.selected) {
          if (!pendingDraftRef.current || pendingDraftRef.current.nodeId === change.id) {
            setSelectedNodeId(change.id);
          }
        }
        if (
          change.type === 'position' &&
          canEdit &&
          !pendingDraftRef.current
        ) {
          const existingNode = (updatedMap || current)[change.id];
          if (!existingNode) continue;

          if (change.dragging && change.position) {
            if (!dragStartPositionsRef.current.has(change.id)) {
              dragStartPositionsRef.current.set(change.id, {
                x: existingNode.x,
                y: existingNode.y,
              });
            }
            const livePos = { x: change.position.x, y: change.position.y };
            dragLivePositionsRef.current.set(change.id, livePos);
            dragOverlayUpdates ??= {};
            dragOverlayUpdates[change.id] = livePos;
          } else if (!change.dragging) {
            const start = dragStartPositionsRef.current.get(change.id);
            const finalPos = change.position ?? dragLivePositionsRef.current.get(change.id);
            dragStartPositionsRef.current.delete(change.id);
            dragLivePositionsRef.current.delete(change.id);
            dragOverlayUpdates ??= {};
            dragOverlayUpdates[change.id] = null;

            if (finalPos) {
              const dist = start
                ? Math.hypot(finalPos.x - start.x, finalPos.y - start.y)
                : 0;
              if (dist >= 6) {
                if (!updatedMap) updatedMap = { ...current };
                const moved: MindNodeRecord = {
                  ...existingNode,
                  x: finalPos.x,
                  y: finalPos.y,
                  updatedBy: user.uid,
                  updatedAtMs: Date.now(),
                };
                updatedMap[change.id] = moved;
                movedNodes.push(moved);
              }
            }
          }
        }
      }

      if (dragOverlayUpdates) {
        const updates = dragOverlayUpdates;
        setDragPositions((prev) => {
          const next = { ...prev };
          for (const [id, pos] of Object.entries(updates)) {
            if (pos) next[id] = pos;
            else delete next[id];
          }
          return next;
        });
      }

      if (updatedMap && movedNodes.length > 0) {
        applyLocalNodes(updatedMap, true);
        schedulePersistence(movedNodes);
      }
    },
    [
      canEdit,
      user.uid,
      setSelectedNodeId,
      applyLocalNodes,
      schedulePersistence,
    ]
  );

  const handleExportMarkdown = () => {
    const md = exportMindMapToMarkdown(mapMeta?.title || 'Mind Map', nodes);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(mapMeta?.title || 'mind-map').toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExportMenu(false);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        title: mapMeta?.title || 'Mind Map',
        exportedAt: new Date().toISOString(),
        nodes: Object.values(nodes),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(mapMeta?.title || 'mind-map').toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExportMenu(false);
  };

  if ((loadingMap || loadingTree) && !cloudError) {
    return (
      <div className="h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
          <span>Loading mind map...</span>
        </div>
      </div>
    );
  }

  if (cloudError || !mapMeta) {
    return (
      <div className="h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200 dark:border-white/15 rounded-2xl p-6 text-center shadow-xl">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Could not open this map
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            {cloudError || 'Check if you have access or request a new invite link.'}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-500 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to My Maps</span>
          </button>
        </div>
      </div>
    );
  }

  const gridDotColor = themePreset.dotColor;
  const floatingIslandClass = themePreset.islandClass;
  const popoverClass = themePreset.popoverClass;
  const canvasTooltipTone = canvasIsDark ? 'canvas-dark' : 'canvas-light';
  const lastSavedDesc = formatLastSavedDescription(lastSavedAt, nowTick);

  return (
    <div
      className={`h-screen w-screen relative overflow-hidden transition-colors duration-200 ${
        canvasIsDark ? 'canvas-dark' : 'canvas-light'
      }`}
      style={{
        backgroundColor: themePreset.bgColor,
        backgroundImage: themePreset.bgImage,
      }}
    >
      {/* Subtle tinted viewport frame when following an online collaborator */}
      <AnimatePresence>
        {followedUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-none fixed inset-0 z-20"
            style={{ boxShadow: `inset 0 0 0 3px ${followedUser.color}99` }}
          />
        )}
      </AnimatePresence>

      {/* Full-bleed Canvas behind floating translucent toolbars */}
      <div
        ref={canvasRef}
        className="w-full h-full relative"
        onPointerMoveCapture={(e) => {
          if (e.pointerType === 'touch') return;
          const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
          emitCursorMove(flowPos.x, flowPos.y);
        }}
        onPointerCancel={emitCursorLeave}
      >
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodeOrigin={NODE_ORIGIN}
          onNodesChange={handleNodesChange}
          onNodeClick={handleNodeClick}
          onMoveStart={(event) => {
            if (event && followingClientId) {
              setFollowingClientId(null);
            }
          }}
          selectionKeyCode={null}
          onPaneClick={(event) => {
            if (event.shiftKey) {
              const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
              handleSelectRange(point.y);
              return;
            }
            if (pendingDraftRef.current) {
              discardPendingDraft();
            } else {
              setSelectedNodeId(null);
              if (editingNodeId) setEditingNodeId(null);
            }
            setCloseHeaderMenusTrigger((v) => v + 1);
            setShowExportMenu(false);
            setShowShortcutsPopover(false);
          }}
          minZoom={0.25}
          maxZoom={2}
          fitView
          fitViewOptions={INITIAL_FIT_OPTIONS}
          onlyRenderVisibleElements
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={24}
            size={1.25}
            color={gridDotColor}
            bgColor="transparent"
          />
          <Controls showInteractive={false} />
        </ReactFlow>
        <LiveCursorsOverlay remoteUsers={remoteUsers} cursorStore={cursorStore} />
      </div>

      {/* Standardized Floating Top Header */}
      <WorkspaceTopHeader
        boardType="mindmap"
        title={mapMeta.title}
        canEdit={canEdit}
        onBack={() => {
          void flushCloudWrites(true);
          onBack();
        }}
        onRenameTitle={handleTitleCommit}
        syncState={syncState}
        lastSavedDescription={lastSavedDesc}
        onRetrySave={() => void flushCloudWrites(true)}
        themePreset={themePreset}
        currentTheme={canvasTheme}
        onSelectTheme={handleSelectCanvasTheme}
        remoteUsers={remoteUsers}
        wsConnected={wsStatus === 'connected'}
        followingClientId={followingClientId}
        onToggleFollowUser={handleToggleFollowUser}
        canUndo={undoStackLen > 0 && !isCreationLocked}
        canRedo={redoStackLen > 0 && !isCreationLocked}
        undoShortcut="Ctrl+Z"
        redoShortcut="Ctrl+Y"
        onUndo={handleUndo}
        onRedo={handleRedo}
        onShare={() => setShowShareModal(true)}
        notificationProps={notificationProps}
        closeMenusTrigger={closeHeaderMenusTrigger}
        onBackgroundMenuOpenChange={(open) => {
          if (open) setShowExportMenu(false);
        }}
        rightToolsSlot={
          <>
            <Tooltip content="Search topics" shortcut="Ctrl+F" side="bottom" tone={canvasTooltipTone}>
              <button
                type="button"
                onClick={() => (searchOpen ? closeSearchBar() : openSearchBar())}
                aria-label="Search topics"
                className={`cursor-pointer rounded-xl p-2 transition-colors ${
                  searchOpen ? 'bg-blue-500/15 text-blue-500' : themePreset.hoverClass
                }`}
              >
                <Search className="size-4" />
              </button>
            </Tooltip>

            <div className="relative">
              <Tooltip content="Export map" side="bottom" tone={canvasTooltipTone}>
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMenu((v) => !v);
                    setCloseHeaderMenusTrigger((v) => v + 1);
                  }}
                  aria-label="Export map"
                  className={`cursor-pointer rounded-xl p-2 transition-colors ${themePreset.hoverClass}`}
                >
                  <Download className="size-4" />
                </button>
              </Tooltip>
              <AnimatePresence>
                {showExportMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.97 }}
                    transition={{ duration: 0.14 }}
                    className={`absolute right-0 z-40 mt-2.5 w-48 rounded-xl border py-1 backdrop-blur-xl ${popoverClass}`}
                  >
                    <button
                      type="button"
                      onClick={handleExportMarkdown}
                      className={`w-full cursor-pointer px-3.5 py-2 text-left text-xs ${themePreset.hoverClass}`}
                    >
                      Export Markdown (.md)
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className={`w-full cursor-pointer px-3.5 py-2 text-left text-xs ${themePreset.hoverClass}`}
                    >
                      Export JSON (.json)
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        }
      />

      {/* Floating Word Search Bar */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className={`fixed top-20 right-4 z-40 flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-2xl backdrop-blur-xl border shadow-2xl w-[min(340px,calc(100vw-2rem))] ${floatingIslandClass}`}
          >
            <Search className="w-4 h-4 opacity-55 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Escape') {
                  e.preventDefault();
                  closeSearchBar();
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  stepSearchMatch(e.shiftKey ? -1 : 1);
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  stepSearchMatch(1);
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  stepSearchMatch(-1);
                }
              }}
              placeholder="Find word in topics..."
              aria-label="Find word in topics"
              className="flex-1 min-w-0 bg-transparent text-xs focus:outline-none placeholder:opacity-50"
            />
            {normalizedSearchQuery && (
              <span
                className={`text-[11px] font-mono tabular-nums px-1.5 shrink-0 ${
                  matchedNodeIds.length === 0 ? 'text-rose-500' : 'opacity-65'
                }`}
              >
                {matchedNodeIds.length > 0
                  ? `${safeActiveMatchIndex + 1} / ${matchedNodeIds.length}`
                  : '0 / 0'}
              </span>
            )}
            <div className="flex items-center gap-0.5 pl-1 border-l border-current/15 shrink-0">
              <Tooltip
                content="Previous match"
                shortcut="Shift+Enter"
                side="bottom"
                tone={canvasTooltipTone}
              >
                <button
                  type="button"
                  disabled={matchedNodeIds.length === 0}
                  onClick={() => stepSearchMatch(-1)}
                  aria-label="Previous match"
                  className="p-1.5 rounded-lg hover:bg-slate-500/15 transition-colors cursor-pointer disabled:opacity-30"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
              </Tooltip>
              <Tooltip
                content="Next match"
                shortcut="Enter"
                side="bottom"
                tone={canvasTooltipTone}
              >
                <button
                  type="button"
                  disabled={matchedNodeIds.length === 0}
                  onClick={() => stepSearchMatch(1)}
                  aria-label="Next match"
                  className="p-1.5 rounded-lg hover:bg-slate-500/15 transition-colors cursor-pointer disabled:opacity-30"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </Tooltip>
              <Tooltip
                content="Close search"
                shortcut="Esc"
                side="bottom"
                tone={canvasTooltipTone}
              >
                <button
                  type="button"
                  onClick={closeSearchBar}
                  aria-label="Close search"
                  className="p-1.5 rounded-lg hover:bg-slate-500/15 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </Tooltip>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Follow-Collaborator Banner */}
      <AnimatePresence>
        {followedUser && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 pl-2.5 pr-2 py-1.5 rounded-2xl backdrop-blur-xl border shadow-xl ${floatingIslandClass}`}
          >
            <div
              className="relative size-6 overflow-hidden rounded-full border-2 bg-slate-100 dark:bg-slate-900 flex items-center justify-center shrink-0"
              style={{ borderColor: followedUser.color }}
            >
              <PixelAvatar
                avatar={followedUser.avatar ?? defaultPixelAvatar(followedUser.uid)}
                size={24}
                circular
              />
            </div>
            <span className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
              <span
                className="size-2 rounded-full animate-pulse shrink-0"
                style={{ backgroundColor: followedUser.color }}
              />
              <span>Following {followedUser.displayName}</span>
            </span>
            <Tooltip content="Stop following" shortcut="Esc" side="top" tone={canvasTooltipTone}>
              <button
                type="button"
                onClick={() => setFollowingClientId(null)}
                aria-label="Stop following"
                className="ml-1 inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-medium hover:bg-slate-500/15 transition-colors cursor-pointer"
              >
                <span>Stop</span>
                <X className="w-3 h-3" />
              </button>
            </Tooltip>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Purposeful Left Map Toolbar */}
      <motion.div
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.18 }}
        className={`fixed left-4 top-20 z-20 flex flex-col gap-1 p-1.5 rounded-2xl backdrop-blur-xl border shadow-xl ${floatingIslandClass}`}
      >
        {canEdit && (
          <>
            <Tooltip
              content={hasAnyExpandedBranch ? 'Collapse all branches' : 'Expand all branches'}
              side="right"
              tone={canvasTooltipTone}
            >
              <button
                type="button"
                disabled={isCreationLocked}
                onClick={() => handleCollapseOrExpandAll(hasAnyExpandedBranch)}
                aria-label={hasAnyExpandedBranch ? 'Collapse all branches' : 'Expand all branches'}
                className="p-2 rounded-xl hover:bg-blue-500/15 hover:text-blue-500 transition-colors cursor-pointer disabled:opacity-40"
              >
                {hasAnyExpandedBranch ? (
                  <ChevronsDownUp className="w-4 h-4" />
                ) : (
                  <ChevronsUpDown className="w-4 h-4" />
                )}
              </button>
            </Tooltip>

            <Tooltip
              content={
                layoutMode === 'right'
                  ? 'Switch to balanced tree'
                  : 'Switch to right-aligned tree'
              }
              side="right"
              tone={canvasTooltipTone}
            >
              <button
                type="button"
                disabled={isCreationLocked}
                onClick={() =>
                  handleReorganize(layoutMode === 'right' ? 'balanced' : 'right')
                }
                aria-label={
                  layoutMode === 'right'
                    ? 'Switch to balanced tree'
                    : 'Switch to right-aligned tree'
                }
                className="p-2 rounded-xl hover:bg-blue-500/15 hover:text-blue-500 transition-colors cursor-pointer disabled:opacity-40"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </Tooltip>
          </>
        )}

        <Tooltip content="Center map on screen" side="right" tone={canvasTooltipTone}>
          <button
            type="button"
            onClick={() => void fitView({ padding: 0.28, duration: 240 })}
            aria-label="Center map on screen"
            className="p-2 rounded-xl hover:bg-slate-500/15 transition-colors cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </Tooltip>

        <Tooltip content="Keyboard shortcuts" side="right" tone={canvasTooltipTone}>
          <button
            type="button"
            onClick={() => setShowShortcutsPopover((v) => !v)}
            aria-label="Keyboard shortcuts"
            className={`p-2 rounded-xl transition-colors cursor-pointer ${
              showShortcutsPopover
                ? 'text-blue-500 bg-blue-500/15'
                : 'hover:bg-slate-500/15'
            }`}
          >
            <Keyboard className="w-4 h-4" />
          </button>
        </Tooltip>
      </motion.div>

      <AnimatePresence>
        {showShortcutsPopover && (
          <motion.div
            initial={{ opacity: 0, x: -6, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -6, scale: 0.97 }}
            transition={{ duration: 0.14 }}
            className={`fixed left-18 top-20 z-30 w-64 p-4 rounded-2xl backdrop-blur-xl border ${popoverClass}`}
          >
            <h3 className="text-xs font-semibold mb-2.5">Editor Shortcuts</h3>
            <div className="space-y-2 text-[11px] opacity-85">
              <div className="flex justify-between gap-2">
                <span>Search topics</span>
                <kbd
                  className={`font-mono px-1.5 py-0.5 rounded ${
                    canvasIsDark ? 'bg-slate-800' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  Ctrl+F
                </kbd>
              </div>
              <div className="flex justify-between gap-2">
                <span>Toggle topic selection</span>
                <kbd className="font-mono whitespace-nowrap">Ctrl/Cmd + click</kbd>
              </div>
              <div className="flex justify-between gap-2">
                <span>Select topics at the same level</span>
                <kbd className="font-mono whitespace-nowrap">Shift + click</kbd>
              </div>
              <div className="flex justify-between">
                <span>New child / subtopic</span>
                <kbd
                  className={`font-mono px-1.5 py-0.5 rounded ${
                    canvasIsDark ? 'bg-slate-800' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  Tab
                </kbd>
              </div>
              <div className="flex justify-between">
                <span>New sibling topic</span>
                <kbd
                  className={`font-mono px-1.5 py-0.5 rounded ${
                    canvasIsDark ? 'bg-slate-800' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  Enter
                </kbd>
              </div>
              <div className="flex justify-between">
                <span>Edit text</span>
                <kbd
                  className={`font-mono px-1.5 py-0.5 rounded ${
                    canvasIsDark ? 'bg-slate-800' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  F2 / Double click
                </kbd>
              </div>
              <div className="flex justify-between">
                <span>Delete topic</span>
                <kbd
                  className={`font-mono px-1.5 py-0.5 rounded ${
                    canvasIsDark ? 'bg-slate-800' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  Delete
                </kbd>
              </div>
              <div className="flex justify-between">
                <span>Undo / Redo</span>
                <kbd
                  className={`font-mono px-1.5 py-0.5 rounded ${
                    canvasIsDark ? 'bg-slate-800' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  Ctrl+Z / Y
                </kbd>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showShareModal && (
          <ShareModal
            map={mapMeta}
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

export function MindMapWorkspace(props: MindMapWorkspaceProps) {
  return (
    <ReactFlowProvider key={props.mapId}>
      <WorkspaceInner {...props} />
    </ReactFlowProvider>
  );
}
