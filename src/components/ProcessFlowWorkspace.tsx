import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { useStore } from 'zustand';
import {
  ArrowLeft,
  ArrowLeftRight,
  Circle,
  Copy,
  Diamond,
  FileText,
  GitBranch,
  Hand,
  Loader2,
  Magnet,
  Maximize2,
  MessageSquareText,
  Minus,
  MousePointer2,
  Plus,
  Rows3,
  Sparkles,
  Square,
  Trash2,
  Waypoints,
} from 'lucide-react';
import type { AppTheme } from '../hooks/useAppTheme';
import { useCollaboration } from '../hooks/useCollaboration';
import { CANVAS_SAVE_DEBOUNCE_MS, type CanvasSaveState } from '../hooks/useDebouncedCanvasSave';
import { getAvatarDisplacements } from '../lib/avatarCollision';
import { getCanvasThemePreset } from '../lib/canvasThemes';
import { runThemeViewTransition } from '../lib/themeTransition';
import {
  persistProcessFlowBatch,
  subscribeToProcessFlow,
  updateMapMeta,
} from '../lib/firestoreSync';
import { createId } from '../lib/mindmapLayout';
import { defaultPixelAvatar, type PixelAvatarConfig } from '../lib/pixelAvatar';
import {
  buildProcessFlowTemplate,
  chooseBestPorts,
  computeAlignmentGuides,
  computeOrthogonalEdgePath,
  EDGE_KIND_META,
  EVENT_VARIANT_META,
  findClosestSnapPort,
  GATEWAY_VARIANT_META,
  getDefaultNodeColor,
  getDefaultNodeLabel,
  getDefaultNodeSize,
  getNodePortPoint,
  PROCESS_FLOW_ACCENT_COLORS,
  PROCESS_FLOW_LANE_COLORS,
  TASK_VARIANT_META,
  type AlignmentGuide,
  type ProcessFlowPoint,
} from '../lib/processFlow';
import type {
  CollaboratorPresence,
  MindMapMeta,
  MindMapTheme,
  ProcessFlowDeltaPayload,
  ProcessFlowEdgeKind,
  ProcessFlowEdgeRecord,
  ProcessFlowEventVariant,
  ProcessFlowGatewayVariant,
  ProcessFlowLaneRecord,
  ProcessFlowNodeKind,
  ProcessFlowNodeRecord,
  ProcessFlowNodeVariant,
  ProcessFlowPort,
  ProcessFlowTaskVariant,
  UserRole,
  WorkspaceMeta,
} from '../types/mindmap';
import type { NotificationCenterProps } from './NotificationCenter';
import { PixelAvatar } from './PixelAvatar';
import { ProcessFlowNodeCard } from './ProcessFlowNodeCard';
import { ShareModal } from './ShareModal';
import { Tooltip } from './Tooltip';
import { WorkspaceTopHeader } from './WorkspaceTopHeader';

interface ProcessFlowWorkspaceProps {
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

type ToolMode = 'select' | 'hand' | 'connect';
type DockPopover = 'events' | 'tasks' | 'gateways' | null;
type SelectionTarget =
  | { type: 'node'; id: string }
  | { type: 'edge'; id: string }
  | { type: 'lane'; id: string }
  | null;

interface FlowSnapshot {
  nodes: Record<string, ProcessFlowNodeRecord>;
  edges: Record<string, ProcessFlowEdgeRecord>;
  lanes: Record<string, ProcessFlowLaneRecord>;
}

const GRID_STEP = 16;
const MAX_HISTORY = 50;
const META_TOUCH_INTERVAL_MS = 15_000;

function snapCoord(value: number, enabled: boolean): number {
  if (!enabled) return Math.round(value);
  return Math.round(value / GRID_STEP) * GRID_STEP;
}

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

function cloneSnapshot(state: FlowSnapshot): FlowSnapshot {
  return {
    nodes: { ...state.nodes },
    edges: { ...state.edges },
    lanes: { ...state.lanes },
  };
}

function RemoteCanvasAvatar({ user }: { user: CollaboratorPresence }) {
  const fallback = useMemo(() => defaultPixelAvatar(user.uid), [user.uid]);
  return <PixelAvatar avatar={user.avatar ?? fallback} size={34} circular trackPointer={false} />;
}

export function ProcessFlowWorkspace({
  mapId,
  user,
  workspaces = [],
  appTheme,
  onBack,
  avatar,
  notificationProps,
  onPeerEnteredBoard,
}: ProcessFlowWorkspaceProps) {
  const [meta, setMeta] = useState<MindMapMeta | null>(null);
  const [nodes, setNodes] = useState<Record<string, ProcessFlowNodeRecord>>({});
  const [edges, setEdges] = useState<Record<string, ProcessFlowEdgeRecord>>({});
  const [lanes, setLanes] = useState<Record<string, ProcessFlowLaneRecord>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const lanesRef = useRef(lanes);
  lanesRef.current = lanes;
  const metaRef = useRef(meta);
  metaRef.current = meta;

  // Viewport (infinite pan & zoom)
  const [viewport, setViewport] = useState({ x: 80, y: 110, zoom: 1 });
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const hasAutoFittedRef = useRef(false);

  // Tools, selection, inline editing & popovers
  const [tool, setTool] = useState<ToolMode>('select');
  const [spacePressed, setSpacePressed] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [selection, setSelection] = useState<SelectionTarget>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);
  const [editingLaneId, setEditingLaneId] = useState<string | null>(null);
  const [dockPopover, setDockPopover] = useState<DockPopover>(null);
  const [quickAddAnchor, setQuickAddAnchor] = useState<ProcessFlowNodeRecord | null>(null);
  const [detailsPopoverOpen, setDetailsPopoverOpen] = useState(false);
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);
  const [closeHeaderMenusTrigger, setCloseHeaderMenusTrigger] = useState(0);
  const [canvasTheme, setCanvasTheme] = useState<MindMapTheme>(() =>
    appTheme === 'light' ? 'paper' : 'slate'
  );
  const [shareOpen, setShareOpen] = useState(false);

  // Alignment guides & live connector preview
  const [alignmentGuides, setAlignmentGuides] = useState<AlignmentGuide[]>([]);
  const [draftConnection, setDraftConnection] = useState<{
    sourceId: string;
    sourcePort: ProcessFlowPort;
    pointerWorld: ProcessFlowPoint;
    snapped: { nodeId: string; port: ProcessFlowPort; point: ProcessFlowPoint } | null;
  } | null>(null);

  // History (Undo / Redo)
  const [historyPast, setHistoryPast] = useState<FlowSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<FlowSnapshot[]>([]);

  // Debounced Cloud Save state
  const [saveState, setSaveState] = useState<CanvasSaveState>('saved');
  const [lastSavedAtMs, setLastSavedAtMs] = useState<number | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const [isDraggingElement, setIsDraggingElement] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 1280, height: 800 });
  const selectionToolbarRef = useRef<HTMLDivElement | null>(null);
  const [toolbarWidth, setToolbarWidth] = useState(320);
  const edgeLabelInputRef = useRef<HTMLInputElement | null>(null);
  const laneTitleInputRef = useRef<HTMLInputElement | null>(null);

  // Debounced batch save refs (nodes, edges, lanes)
  const pendingNodesRef = useRef<Map<string, ProcessFlowNodeRecord>>(new Map());
  const pendingEdgesRef = useRef<Map<string, ProcessFlowEdgeRecord>>(new Map());
  const pendingLanesRef = useRef<Map<string, ProcessFlowLaneRecord>>(new Map());
  const pendingDelNodesRef = useRef<Set<string>>(new Set());
  const pendingDelEdgesRef = useRef<Set<string>>(new Set());
  const pendingDelLanesRef = useRef<Set<string>>(new Set());
  const localMutTimesRef = useRef<Map<string, number>>(new Map());
  const saveTimerRef = useRef<number | null>(null);
  const flushingRef = useRef(false);
  const lastMetaTouchRef = useRef(0);
  const lastSyncedCountRef = useRef<number | null>(null);

  const effectiveRole: UserRole = useMemo(() => {
    if (!meta) return 'viewer';
    if (meta.ownerId === user.uid) return 'owner';
    const direct = meta.roles?.[user.uid];
    if (direct === 'editor') return 'editor';
    if (meta.workspaceId) {
      const ws = workspaces.find((w) => w.id === meta.workspaceId);
      if (ws && (ws.ownerId === user.uid || ws.roles?.[user.uid] === 'editor')) {
        return 'editor';
      }
    }
    return direct || 'viewer';
  }, [meta, user.uid, workspaces]);

  const canEdit = effectiveRole === 'owner' || effectiveRole === 'editor';
  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;

  const themePreset = useMemo(() => getCanvasThemePreset(canvasTheme), [canvasTheme]);
  const isDark = themePreset.mode === 'dark';

  useEffect(() => {
    if (meta?.theme) {
      setCanvasTheme(meta.theme);
    }
  }, [meta?.theme]);

  const hasPendingFlowChanges = useCallback(() => {
    return (
      pendingNodesRef.current.size > 0 ||
      pendingEdgesRef.current.size > 0 ||
      pendingLanesRef.current.size > 0 ||
      pendingDelNodesRef.current.size > 0 ||
      pendingDelEdgesRef.current.size > 0 ||
      pendingDelLanesRef.current.size > 0
    );
  }, []);

  const clearSaveTimer = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
  }, []);

  const flushFlowSaves = useCallback(
    async (opts?: { targetMapId?: string; forceTouchMeta?: boolean }) => {
      const targetId = opts?.targetMapId ?? mapId;
      if (!canEditRef.current || flushingRef.current || !hasPendingFlowChanges()) return;

      clearSaveTimer();
      flushingRef.current = true;
      setSaveState('saving');

      const delta: ProcessFlowDeltaPayload = {
        nodes: Array.from(pendingNodesRef.current.values()),
        edges: Array.from(pendingEdgesRef.current.values()),
        lanes: Array.from(pendingLanesRef.current.values()),
        deleteNodeIds: Array.from(pendingDelNodesRef.current.values()),
        deleteEdgeIds: Array.from(pendingDelEdgesRef.current.values()),
        deleteLaneIds: Array.from(pendingDelLanesRef.current.values()),
      };

      pendingNodesRef.current.clear();
      pendingEdgesRef.current.clear();
      pendingLanesRef.current.clear();
      pendingDelNodesRef.current.clear();
      pendingDelEdgesRef.current.clear();
      pendingDelLanesRef.current.clear();

      const totalCount = Object.keys(nodesRef.current).length;
      const touchMeta =
        Boolean(opts?.forceTouchMeta) ||
        lastSyncedCountRef.current !== totalCount ||
        Date.now() - lastMetaTouchRef.current > META_TOUCH_INTERVAL_MS;

      try {
        await persistProcessFlowBatch(targetId, user.uid, delta, totalCount, touchMeta);
        if (touchMeta) {
          lastSyncedCountRef.current = totalCount;
          lastMetaTouchRef.current = Date.now();
        }
        setLastSavedAtMs(Date.now());
        if (hasPendingFlowChanges()) {
          setSaveState('pending');
          saveTimerRef.current = window.setTimeout(() => {
            saveTimerRef.current = null;
            void flushFlowSaves();
          }, CANVAS_SAVE_DEBOUNCE_MS);
        } else {
          setSaveState('saved');
        }
      } catch {
        // Re-queue failed writes
        for (const n of delta.nodes ?? []) {
          if (!pendingNodesRef.current.has(n.id) && !pendingDelNodesRef.current.has(n.id)) {
            pendingNodesRef.current.set(n.id, n);
          }
        }
        for (const e of delta.edges ?? []) {
          if (!pendingEdgesRef.current.has(e.id) && !pendingDelEdgesRef.current.has(e.id)) {
            pendingEdgesRef.current.set(e.id, e);
          }
        }
        for (const l of delta.lanes ?? []) {
          if (!pendingLanesRef.current.has(l.id) && !pendingDelLanesRef.current.has(l.id)) {
            pendingLanesRef.current.set(l.id, l);
          }
        }
        for (const id of delta.deleteNodeIds ?? []) {
          if (!pendingNodesRef.current.has(id)) pendingDelNodesRef.current.add(id);
        }
        for (const id of delta.deleteEdgeIds ?? []) {
          if (!pendingEdgesRef.current.has(id)) pendingDelEdgesRef.current.add(id);
        }
        for (const id of delta.deleteLaneIds ?? []) {
          if (!pendingLanesRef.current.has(id)) pendingDelLanesRef.current.add(id);
        }
        setSaveState('error');
      } finally {
        flushingRef.current = false;
      }
    },
    [clearSaveTimer, hasPendingFlowChanges, mapId, user.uid]
  );

  const scheduleFlowSave = useCallback(
    (delta: ProcessFlowDeltaPayload) => {
      if (!canEditRef.current) return;
      const now = Date.now();

      for (const id of delta.deleteNodeIds ?? []) {
        pendingNodesRef.current.delete(id);
        pendingDelNodesRef.current.add(id);
        localMutTimesRef.current.set(`n:${id}`, now);
      }
      for (const n of delta.nodes ?? []) {
        pendingDelNodesRef.current.delete(n.id);
        pendingNodesRef.current.set(n.id, n);
        localMutTimesRef.current.set(`n:${n.id}`, Math.max(now, n.updatedAtMs || 0));
      }

      for (const id of delta.deleteEdgeIds ?? []) {
        pendingEdgesRef.current.delete(id);
        pendingDelEdgesRef.current.add(id);
        localMutTimesRef.current.set(`e:${id}`, now);
      }
      for (const e of delta.edges ?? []) {
        pendingDelEdgesRef.current.delete(e.id);
        pendingEdgesRef.current.set(e.id, e);
        localMutTimesRef.current.set(`e:${e.id}`, Math.max(now, e.updatedAtMs || 0));
      }

      for (const id of delta.deleteLaneIds ?? []) {
        pendingLanesRef.current.delete(id);
        pendingDelLanesRef.current.add(id);
        localMutTimesRef.current.set(`l:${id}`, now);
      }
      for (const l of delta.lanes ?? []) {
        pendingDelLanesRef.current.delete(l.id);
        pendingLanesRef.current.set(l.id, l);
        localMutTimesRef.current.set(`l:${l.id}`, Math.max(now, l.updatedAtMs || 0));
      }

      if (!flushingRef.current) {
        setSaveState('pending');
      }
      clearSaveTimer();
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        void flushFlowSaves();
      }, CANVAS_SAVE_DEBOUNCE_MS);
    },
    [clearSaveTimer, flushFlowSaves]
  );

  // Flush queued changes on unload, tab hide, or unmount
  useEffect(() => {
    const activeId = mapId;
    const flushExit = () => {
      void flushFlowSaves({ targetMapId: activeId, forceTouchMeta: true });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushExit();
    };
    window.addEventListener('pagehide', flushExit);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushExit);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearSaveTimer();
      flushExit();
    };
  }, [clearSaveTimer, flushFlowSaves, mapId]);

  // Real-time WebSocket collaboration
  const {
    remoteUsers,
    myClientId,
    cursorStore,
    emitCursorMove,
    emitCursorLeave,
    emitNodeFocus,
    emitFlowUpsert,
    emitFlowDelete,
    emitMapMeta,
  } = useCollaboration({
    mapId,
    user,
    avatar,
    onRemoteFlowUpsert: ({ nodes: remoteNodes, edges: remoteEdges, lanes: remoteLanes }) => {
      if (remoteNodes && remoteNodes.length > 0) {
        setNodes((prev) => {
          const next = { ...prev };
          for (const n of remoteNodes) {
            if (draggingIdRef.current === n.id || editingNodeId === n.id) continue;
            next[n.id] = n;
          }
          return next;
        });
      }
      if (remoteEdges && remoteEdges.length > 0) {
        setEdges((prev) => {
          const next = { ...prev };
          for (const e of remoteEdges) {
            if (editingEdgeId === e.id) continue;
            next[e.id] = e;
          }
          return next;
        });
      }
      if (remoteLanes && remoteLanes.length > 0) {
        setLanes((prev) => {
          const next = { ...prev };
          for (const l of remoteLanes) {
            if (draggingIdRef.current === l.id || editingLaneId === l.id) continue;
            next[l.id] = l;
          }
          return next;
        });
      }
    },
    onRemoteFlowDelete: ({ nodeIds, edgeIds, laneIds }) => {
      if (nodeIds && nodeIds.length > 0) {
        setNodes((prev) => {
          const next = { ...prev };
          for (const id of nodeIds) delete next[id];
          return next;
        });
      }
      if (edgeIds && edgeIds.length > 0) {
        setEdges((prev) => {
          const next = { ...prev };
          for (const id of edgeIds) delete next[id];
          return next;
        });
      }
      if (laneIds && laneIds.length > 0) {
        setLanes((prev) => {
          const next = { ...prev };
          for (const id of laneIds) delete next[id];
          return next;
        });
      }
    },
    onRemoteMetaUpdate: (patch) => {
      setMeta((prev) => (prev ? { ...prev, ...patch } : prev));
    },
    onPeerJoined: (peer) => {
      onPeerEnteredBoard(peer, metaRef.current?.title || 'Process Flow', mapId);
    },
  });

  // Subscribe to Firestore board meta + state/flow
  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    hasAutoFittedRef.current = false;

    const unsub = subscribeToProcessFlow(
      mapId,
      (nextMeta) => {
        if (!nextMeta) {
          setLoadError('This process flow could not be found or access was revoked.');
          setLoading(false);
          return;
        }
        setMeta(nextMeta);
      },
      (flowDoc, syncMeta) => {
        if (!flowDoc) {
          setLoading(false);
          return;
        }
        if (syncMeta.hasPendingWrites) return;

        const savedMs = extractTimestampMs(flowDoc.updatedAt);
        if (savedMs) setLastSavedAtMs(savedMs);

        // Reconcile incoming nodes, edges, lanes respecting pending local edits
        setNodes((prev) => {
          const merged: Record<string, ProcessFlowNodeRecord> = {};
          for (const [id, remote] of Object.entries(flowDoc.nodes || {})) {
            if (pendingDelNodesRef.current.has(id)) continue;
            const pending = pendingNodesRef.current.get(id);
            const mutAt = localMutTimesRef.current.get(`n:${id}`) ?? 0;
            if (pending) merged[id] = pending;
            else if ((draggingIdRef.current === id || editingNodeId === id) && prev[id]) merged[id] = prev[id];
            else if (prev[id] && mutAt > (remote.updatedAtMs ?? 0)) merged[id] = prev[id];
            else merged[id] = remote;
          }
          for (const [id, p] of pendingNodesRef.current) {
            if (!pendingDelNodesRef.current.has(id)) merged[id] = p;
          }
          return merged;
        });

        setEdges((prev) => {
          const merged: Record<string, ProcessFlowEdgeRecord> = {};
          for (const [id, remote] of Object.entries(flowDoc.edges || {})) {
            if (pendingDelEdgesRef.current.has(id)) continue;
            const pending = pendingEdgesRef.current.get(id);
            const mutAt = localMutTimesRef.current.get(`e:${id}`) ?? 0;
            if (pending) merged[id] = pending;
            else if (editingEdgeId === id && prev[id]) merged[id] = prev[id];
            else if (prev[id] && mutAt > (remote.updatedAtMs ?? 0)) merged[id] = prev[id];
            else merged[id] = remote;
          }
          for (const [id, p] of pendingEdgesRef.current) {
            if (!pendingDelEdgesRef.current.has(id)) merged[id] = p;
          }
          return merged;
        });

        setLanes((prev) => {
          const merged: Record<string, ProcessFlowLaneRecord> = {};
          for (const [id, remote] of Object.entries(flowDoc.lanes || {})) {
            if (pendingDelLanesRef.current.has(id)) continue;
            const pending = pendingLanesRef.current.get(id);
            const mutAt = localMutTimesRef.current.get(`l:${id}`) ?? 0;
            if (pending) merged[id] = pending;
            else if ((draggingIdRef.current === id || editingLaneId === id) && prev[id]) merged[id] = prev[id];
            else if (prev[id] && mutAt > (remote.updatedAtMs ?? 0)) merged[id] = prev[id];
            else merged[id] = remote;
          }
          for (const [id, p] of pendingLanesRef.current) {
            if (!pendingDelLanesRef.current.has(id)) merged[id] = p;
          }
          return merged;
        });

        if (lastSyncedCountRef.current === null) {
          lastSyncedCountRef.current = Object.keys(flowDoc.nodes || {}).length;
        }
        setLoading(false);
      },
      (err) => {
        setLoadError(err.message || 'Could not load process flow.');
        setLoading(false);
      }
    );

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapId]);

  // Fit content to view cleanly on first load
  const fitToView = useCallback(() => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const allBoxes: { x: number; y: number; width: number; height: number }[] = [
      ...Object.values(lanesRef.current),
      ...Object.values(nodesRef.current),
    ];

    if (allBoxes.length === 0) {
      setViewport({ x: rect.width / 2 - 420, y: rect.height / 2 - 220, zoom: 1 });
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const b of allBoxes) {
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height + 28);
    }

    const contentW = Math.max(200, maxX - minX);
    const contentH = Math.max(160, maxY - minY);
    const padX = 110;
    const padY = 140;
    const scaleX = (rect.width - padX * 2) / contentW;
    const scaleY = (rect.height - padY * 2) / contentH;
    const zoom = Math.max(0.45, Math.min(1.08, Math.min(scaleX, scaleY)));
    const x = (rect.width - contentW * zoom) / 2 - minX * zoom;
    const y = (rect.height - contentH * zoom) / 2 - minY * zoom;

    setViewport({ x: Math.round(x), y: Math.round(y), zoom: Math.round(zoom * 100) / 100 });
  }, []);

  useLayoutEffect(() => {
    if (!loading && !hasAutoFittedRef.current) {
      hasAutoFittedRef.current = true;
      window.requestAnimationFrame(() => fitToView());
    }
  }, [fitToView, loading]);

  // Push snapshot to Undo history before any structural mutation
  const pushUndoSnapshot = useCallback(() => {
    const snap = cloneSnapshot({
      nodes: nodesRef.current,
      edges: edgesRef.current,
      lanes: lanesRef.current,
    });
    setHistoryPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), snap]);
    setHistoryFuture([]);
  }, []);

  const applyDeltaLocalAndSync = useCallback(
    (delta: ProcessFlowDeltaPayload, recordHistory = true) => {
      if (!canEditRef.current) return;
      if (recordHistory) pushUndoSnapshot();

      if ((delta.nodes && delta.nodes.length > 0) || (delta.deleteNodeIds && delta.deleteNodeIds.length > 0)) {
        setNodes((prev) => {
          const next = { ...prev };
          for (const id of delta.deleteNodeIds ?? []) delete next[id];
          for (const n of delta.nodes ?? []) next[n.id] = n;
          return next;
        });
      }
      if ((delta.edges && delta.edges.length > 0) || (delta.deleteEdgeIds && delta.deleteEdgeIds.length > 0)) {
        setEdges((prev) => {
          const next = { ...prev };
          for (const id of delta.deleteEdgeIds ?? []) delete next[id];
          for (const e of delta.edges ?? []) next[e.id] = e;
          return next;
        });
      }
      if ((delta.lanes && delta.lanes.length > 0) || (delta.deleteLaneIds && delta.deleteLaneIds.length > 0)) {
        setLanes((prev) => {
          const next = { ...prev };
          for (const id of delta.deleteLaneIds ?? []) delete next[id];
          for (const l of delta.lanes ?? []) next[l.id] = l;
          return next;
        });
      }

      if (
        (delta.nodes && delta.nodes.length > 0) ||
        (delta.edges && delta.edges.length > 0) ||
        (delta.lanes && delta.lanes.length > 0)
      ) {
        emitFlowUpsert({
          nodes: delta.nodes,
          edges: delta.edges,
          lanes: delta.lanes,
        });
      }
      if (
        (delta.deleteNodeIds && delta.deleteNodeIds.length > 0) ||
        (delta.deleteEdgeIds && delta.deleteEdgeIds.length > 0) ||
        (delta.deleteLaneIds && delta.deleteLaneIds.length > 0)
      ) {
        emitFlowDelete({
          nodeIds: delta.deleteNodeIds,
          edgeIds: delta.deleteEdgeIds,
          laneIds: delta.deleteLaneIds,
        });
      }

      scheduleFlowSave(delta);
    },
    [emitFlowDelete, emitFlowUpsert, pushUndoSnapshot, scheduleFlowSave]
  );

  const restoreSnapshot = useCallback(
    (target: FlowSnapshot) => {
      const currentNodes = nodesRef.current;
      const currentEdges = edgesRef.current;
      const currentLanes = lanesRef.current;
      const now = Date.now();

      const upsertNodes: ProcessFlowNodeRecord[] = [];
      const delNodeIds: string[] = [];
      for (const [id, n] of Object.entries(target.nodes)) {
        if (currentNodes[id] !== n) upsertNodes.push({ ...n, updatedBy: user.uid, updatedAtMs: now });
      }
      for (const id of Object.keys(currentNodes)) {
        if (!target.nodes[id]) delNodeIds.push(id);
      }

      const upsertEdges: ProcessFlowEdgeRecord[] = [];
      const delEdgeIds: string[] = [];
      for (const [id, e] of Object.entries(target.edges)) {
        if (currentEdges[id] !== e) upsertEdges.push({ ...e, updatedBy: user.uid, updatedAtMs: now });
      }
      for (const id of Object.keys(currentEdges)) {
        if (!target.edges[id]) delEdgeIds.push(id);
      }

      const upsertLanes: ProcessFlowLaneRecord[] = [];
      const delLaneIds: string[] = [];
      for (const [id, l] of Object.entries(target.lanes)) {
        if (currentLanes[id] !== l) upsertLanes.push({ ...l, updatedBy: user.uid, updatedAtMs: now });
      }
      for (const id of Object.keys(currentLanes)) {
        if (!target.lanes[id]) delLaneIds.push(id);
      }

      setNodes(target.nodes);
      setEdges(target.edges);
      setLanes(target.lanes);
      setSelection(null);

      const delta: ProcessFlowDeltaPayload = {
        nodes: upsertNodes,
        edges: upsertEdges,
        lanes: upsertLanes,
        deleteNodeIds: delNodeIds,
        deleteEdgeIds: delEdgeIds,
        deleteLaneIds: delLaneIds,
      };
      emitFlowUpsert({ nodes: upsertNodes, edges: upsertEdges, lanes: upsertLanes });
      emitFlowDelete({ nodeIds: delNodeIds, edgeIds: delEdgeIds, laneIds: delLaneIds });
      scheduleFlowSave(delta);
    },
    [emitFlowDelete, emitFlowUpsert, scheduleFlowSave, user.uid]
  );

  const handleUndo = useCallback(() => {
    if (!canEdit || historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    const currentSnap = cloneSnapshot({
      nodes: nodesRef.current,
      edges: edgesRef.current,
      lanes: lanesRef.current,
    });
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [...f.slice(-(MAX_HISTORY - 1)), currentSnap]);
    restoreSnapshot(previous);
  }, [canEdit, historyPast, restoreSnapshot]);

  const handleRedo = useCallback(() => {
    if (!canEdit || historyFuture.length === 0) return;
    const nextSnap = historyFuture[historyFuture.length - 1];
    const currentSnap = cloneSnapshot({
      nodes: nodesRef.current,
      edges: edgesRef.current,
      lanes: lanesRef.current,
    });
    setHistoryFuture((f) => f.slice(0, -1));
    setHistoryPast((p) => [...p.slice(-(MAX_HISTORY - 1)), currentSnap]);
    restoreSnapshot(nextSnap);
  }, [canEdit, historyFuture, restoreSnapshot]);

  // Coordinate helper
  const screenToWorld = useCallback((clientX: number, clientY: number): ProcessFlowPoint => {
    const el = canvasRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const vp = viewportRef.current;
    return {
      x: (clientX - rect.left - vp.x) / vp.zoom,
      y: (clientY - rect.top - vp.y) / vp.zoom,
    };
  }, []);

  const getViewportCenterWorld = useCallback((): ProcessFlowPoint => {
    const el = canvasRef.current;
    if (!el) return { x: 420, y: 260 };
    const rect = el.getBoundingClientRect();
    const vp = viewportRef.current;
    return {
      x: (rect.width / 2 - vp.x) / vp.zoom,
      y: (rect.height / 2 - vp.y) / vp.zoom,
    };
  }, []);

  // Broadcast node focus when selection changes
  useEffect(() => {
    emitNodeFocus(
      selection?.type === 'node' ? selection.id : null,
      editingNodeId
    );
  }, [editingNodeId, emitNodeFocus, selection]);

  // Close secondary popovers when selection changes
  useEffect(() => {
    setDetailsPopoverOpen(false);
    setColorPopoverOpen(false);
    setQuickAddAnchor(null);
  }, [selection]);

  // Focus inline edge or lane inputs automatically
  useEffect(() => {
    if (editingEdgeId) {
      window.requestAnimationFrame(() => {
        edgeLabelInputRef.current?.focus();
        edgeLabelInputRef.current?.select();
      });
    }
  }, [editingEdgeId]);

  useEffect(() => {
    if (editingLaneId) {
      window.requestAnimationFrame(() => {
        laneTitleInputRef.current?.focus();
        laneTitleInputRef.current?.select();
      });
    }
  }, [editingLaneId]);

  // Spawn helpers
  const addNodeAtCenter = useCallback(
    (kind: ProcessFlowNodeKind, variant: ProcessFlowNodeVariant) => {
      if (!canEdit) return;
      if (Object.keys(nodesRef.current).length >= 300) return;

      const size = getDefaultNodeSize(kind);
      const center = getViewportCenterWorld();
      const jitter = (Object.keys(nodesRef.current).length % 5) * 18;
      const x = snapCoord(center.x - size.width / 2 + jitter, snapEnabled);
      const y = snapCoord(center.y - size.height / 2 + jitter, snapEnabled);

      const node: ProcessFlowNodeRecord = {
        id: createId('fn'),
        kind,
        variant,
        label: getDefaultNodeLabel(kind, variant),
        x,
        y,
        width: size.width,
        height: size.height,
        color: getDefaultNodeColor(kind, variant),
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };

      applyDeltaLocalAndSync({ nodes: [node] });
      setSelection({ type: 'node', id: node.id });
      setDockPopover(null);
      setTool('select');
    },
    [applyDeltaLocalAndSync, canEdit, getViewportCenterWorld, snapEnabled, user.uid]
  );

  const addSwimlane = useCallback(() => {
    if (!canEdit) return;
    const existingLanes = Object.values(lanesRef.current).sort((a, b) => a.order - b.order);
    if (existingLanes.length >= 50) return;

    const lastLane = existingLanes[existingLanes.length - 1];
    const center = getViewportCenterWorld();
    const x = lastLane ? lastLane.x : snapCoord(center.x - 480, snapEnabled);
    const y = lastLane ? lastLane.y + lastLane.height : snapCoord(center.y - 110, snapEnabled);
    const width = lastLane ? lastLane.width : 1040;
    const height = 216;
    const color =
      PROCESS_FLOW_LANE_COLORS[existingLanes.length % PROCESS_FLOW_LANE_COLORS.length];

    const lane: ProcessFlowLaneRecord = {
      id: createId('lane'),
      title: `Team / Role ${existingLanes.length + 1}`,
      x,
      y,
      width,
      height,
      color,
      order: existingLanes.length,
      updatedBy: user.uid,
      updatedAtMs: Date.now(),
    };

    applyDeltaLocalAndSync({ lanes: [lane] });
    setSelection({ type: 'lane', id: lane.id });
    setDockPopover(null);
  }, [applyDeltaLocalAndSync, canEdit, getViewportCenterWorld, snapEnabled, user.uid]);

  const handleQuickAddConnectedNode = useCallback(
    (
      sourceNode: ProcessFlowNodeRecord,
      kind: ProcessFlowNodeKind,
      variant: ProcessFlowNodeVariant
    ) => {
      if (!canEdit) return;
      if (Object.keys(nodesRef.current).length >= 300) return;

      const size = getDefaultNodeSize(kind);
      const nextX = snapCoord(sourceNode.x + sourceNode.width + 104, snapEnabled);
      const nextY = snapCoord(
        sourceNode.y + sourceNode.height / 2 - size.height / 2,
        snapEnabled
      );

      const newNode: ProcessFlowNodeRecord = {
        id: createId('fn'),
        kind,
        variant,
        label: getDefaultNodeLabel(kind, variant),
        x: nextX,
        y: nextY,
        width: size.width,
        height: size.height,
        color: getDefaultNodeColor(kind, variant),
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };

      const edgeKind: ProcessFlowEdgeKind =
        sourceNode.kind === 'annotation' || kind === 'annotation'
          ? 'association'
          : sourceNode.kind === 'gateway'
          ? 'conditional'
          : 'sequence';

      const newEdge: ProcessFlowEdgeRecord = {
        id: createId('fe'),
        sourceId: sourceNode.id,
        sourcePort: 'right',
        targetId: newNode.id,
        targetPort: 'left',
        kind: edgeKind,
        ...(edgeKind === 'conditional' ? { label: 'Yes' } : {}),
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };

      applyDeltaLocalAndSync({ nodes: [newNode], edges: [newEdge] });
      setSelection({ type: 'node', id: newNode.id });
      setQuickAddAnchor(null);
    },
    [applyDeltaLocalAndSync, canEdit, snapEnabled, user.uid]
  );

  const handleInsertStarterTemplate = useCallback(() => {
    if (!canEdit) return;
    const starter = buildProcessFlowTemplate('starter', meta?.title || 'Process Flow', user.uid);
    applyDeltaLocalAndSync({
      nodes: Object.values(starter.nodes),
      edges: Object.values(starter.edges),
      lanes: Object.values(starter.lanes),
    });
    window.requestAnimationFrame(() => fitToView());
  }, [applyDeltaLocalAndSync, canEdit, fitToView, meta?.title, user.uid]);

  const handleDeleteSelected = useCallback(() => {
    if (!canEdit || !selection) return;
    if (selection.type === 'node') {
      const attachedEdgeIds = Object.values(edgesRef.current)
        .filter((e) => e.sourceId === selection.id || e.targetId === selection.id)
        .map((e) => e.id);
      applyDeltaLocalAndSync({
        deleteNodeIds: [selection.id],
        deleteEdgeIds: attachedEdgeIds,
      });
      setSelection(null);
    } else if (selection.type === 'edge') {
      applyDeltaLocalAndSync({ deleteEdgeIds: [selection.id] });
      setSelection(null);
    } else if (selection.type === 'lane') {
      applyDeltaLocalAndSync({ deleteLaneIds: [selection.id] });
      setSelection(null);
    }
  }, [applyDeltaLocalAndSync, canEdit, selection]);

  const handleDuplicateSelected = useCallback(() => {
    if (!canEdit || !selection) return;
    const now = Date.now();
    if (selection.type === 'node') {
      const orig = nodesRef.current[selection.id];
      if (!orig || Object.keys(nodesRef.current).length >= 300) return;
      const copy: ProcessFlowNodeRecord = {
        ...orig,
        id: createId('fn'),
        x: orig.x + 36,
        y: orig.y + 36,
        updatedBy: user.uid,
        updatedAtMs: now,
      };
      applyDeltaLocalAndSync({ nodes: [copy] });
      setSelection({ type: 'node', id: copy.id });
    } else if (selection.type === 'lane') {
      const orig = lanesRef.current[selection.id];
      if (!orig || Object.keys(lanesRef.current).length >= 50) return;
      const copy: ProcessFlowLaneRecord = {
        ...orig,
        id: createId('lane'),
        title: `${orig.title} (Copy)`,
        y: orig.y + orig.height,
        order: Object.keys(lanesRef.current).length,
        updatedBy: user.uid,
        updatedAtMs: now,
      };
      applyDeltaLocalAndSync({ lanes: [copy] });
      setSelection({ type: 'lane', id: copy.id });
    }
  }, [applyDeltaLocalAndSync, canEdit, selection, user.uid]);

  // Keyboard shortcuts matching Mind Map & Whiteboard
  useEffect(() => {
    const isInputTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isInputTarget(e.target)) return;

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection) {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }
      if (e.key === 'Escape') {
        setSelection(null);
        setDockPopover(null);
        setQuickAddAnchor(null);
        setCloseHeaderMenusTrigger((v) => v + 1);
        setDraftConnection(null);
        setTool('select');
        return;
      }
      if (!mod && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 'v') setTool('select');
        else if (lower === 'h') setTool('hand');
        else if (lower === 'c' && canEdit) setTool('connect');
        else if (lower === '0') fitToView();
        else if (e.key === '+' || e.key === '=') {
          setViewport((vp) => ({ ...vp, zoom: Math.min(2.2, Math.round((vp.zoom + 0.12) * 100) / 100) }));
        } else if (e.key === '-') {
          setViewport((vp) => ({ ...vp, zoom: Math.max(0.35, Math.round((vp.zoom - 0.12) * 100) / 100) }));
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [canEdit, fitToView, handleDeleteSelected, handleDuplicateSelected, handleRedo, handleUndo, selection]);

  // Wheel pan & Ctrl/Cmd+Wheel (and pinch) zoom on canvas — bound cleanly once canvas mounts
  useEffect(() => {
    const onNativeWheel = (e: WheelEvent) => {
      const el = canvasRef.current;
      if (!el) return;

      const isZoomGesture = e.ctrlKey || e.metaKey;
      const target = e.target as HTMLElement | null;

      // Normalize line/page delta modes (e.g. Windows/Firefox mouse wheel) for consistent speed
      const scaleForMode = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 240 : 1;

      if (isZoomGesture) {
        // Always prevent browser page zoom when Ctrl/Cmd + Wheel or trackpad pinch is used
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const pointerX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
        const pointerY = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
        const clampedDelta = Math.max(-180, Math.min(180, e.deltaY * scaleForMode));
        const factor = Math.exp(-clampedDelta * 0.0024);

        setViewport((vp) => {
          const nextZoom = Math.max(0.25, Math.min(2.4, vp.zoom * factor));
          const worldX = (pointerX - vp.x) / vp.zoom;
          const worldY = (pointerY - vp.y) / vp.zoom;
          return {
            zoom: Math.round(nextZoom * 100) / 100,
            x: pointerX - worldX * nextZoom,
            y: pointerY - worldY * nextZoom,
          };
        });
        return;
      }

      // Only pan when wheeling inside the canvas area
      if (!target || !el.contains(target)) return;

      // Allow natural scrolling inside scrollable popovers or textareas
      let node: HTMLElement | null = target;
      while (node && node !== el) {
        const style = window.getComputedStyle(node);
        const canScrollY =
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          node.scrollHeight > node.clientHeight + 2;
        const canScrollX =
          (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
          node.scrollWidth > node.clientWidth + 2;
        if (canScrollY || canScrollX) {
          return;
        }
        node = node.parentElement;
      }

      e.preventDefault();
      const dx = e.deltaX * scaleForMode;
      const dy = e.deltaY * scaleForMode;
      setViewport((vp) => ({
        ...vp,
        x: vp.x - dx,
        y: vp.y - dy,
      }));
    };

    const onZoomKeyboard = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === '+' || e.key === '=' || e.key === '-' || e.key === '_' || e.key === '0') {
        e.preventDefault();
        const el = canvasRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        if (e.key === '0') {
          setViewport((vp) => ({ ...vp, zoom: 1 }));
          return;
        }
        const factor = e.key === '-' || e.key === '_' ? 0.85 : 1.18;
        setViewport((vp) => {
          const nextZoom = Math.max(0.25, Math.min(2.4, vp.zoom * factor));
          const worldX = (cx - vp.x) / vp.zoom;
          const worldY = (cy - vp.y) / vp.zoom;
          return {
            zoom: Math.round(nextZoom * 100) / 100,
            x: cx - worldX * nextZoom,
            y: cy - worldY * nextZoom,
          };
        });
      }
    };

    window.addEventListener('wheel', onNativeWheel, { passive: false, capture: true });
    window.addEventListener('keydown', onZoomKeyboard);
    return () => {
      window.removeEventListener('wheel', onNativeWheel, { capture: true });
      window.removeEventListener('keydown', onZoomKeyboard);
    };
  }, [loading]);

  // Canvas pointer pan + live cursor emission
  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    setDockPopover(null);
    setCloseHeaderMenusTrigger((v) => v + 1);
    setQuickAddAnchor(null);

    const isPanGesture = tool === 'hand' || spacePressed || e.button === 1;
    if (isPanGesture || e.button === 0) {
      if (!isPanGesture) {
        setSelection(null);
        setEditingNodeId(null);
        setEditingEdgeId(null);
        setEditingLaneId(null);
      }

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const startVpX = viewportRef.current.x;
      const startVpY = viewportRef.current.y;

      const onMove = (ev: PointerEvent) => {
        setViewport((vp) => ({
          ...vp,
          x: startVpX + (ev.clientX - startClientX),
          y: startVpY + (ev.clientY - startClientY),
        }));
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const world = screenToWorld(e.clientX, e.clientY);
    emitCursorMove(world.x, world.y);
  };

  // Port-to-port magnetic connector dragging
  const startPortConnection = useCallback(
    (e: ReactPointerEvent, sourceNode: ProcessFlowNodeRecord, sourcePort: ProcessFlowPort) => {
      if (!canEdit) return;
      e.preventDefault();
      const startWorld = screenToWorld(e.clientX, e.clientY);
      setDraftConnection({
        sourceId: sourceNode.id,
        sourcePort,
        pointerWorld: startWorld,
        snapped: null,
      });

      const onMove = (ev: PointerEvent) => {
        const worldPt = screenToWorld(ev.clientX, ev.clientY);
        const snap = findClosestSnapPort(
          worldPt,
          Object.values(nodesRef.current),
          sourceNode.id,
          42
        );
        setDraftConnection({
          sourceId: sourceNode.id,
          sourcePort,
          pointerWorld: worldPt,
          snapped: snap,
        });
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        const worldPt = screenToWorld(ev.clientX, ev.clientY);
        const snap = findClosestSnapPort(
          worldPt,
          Object.values(nodesRef.current),
          sourceNode.id,
          46
        );
        setDraftConnection(null);

        if (snap && snap.nodeId !== sourceNode.id) {
          const targetNode = nodesRef.current[snap.nodeId];
          if (!targetNode) return;
          if (Object.keys(edgesRef.current).length >= 500) return;

          const duplicate = Object.values(edgesRef.current).some(
            (ed) =>
              ed.sourceId === sourceNode.id &&
              ed.targetId === targetNode.id &&
              ed.sourcePort === sourcePort &&
              ed.targetPort === snap.port
          );
          if (duplicate) return;

          const edgeKind: ProcessFlowEdgeKind =
            sourceNode.kind === 'annotation' || targetNode.kind === 'annotation'
              ? 'association'
              : sourceNode.kind === 'gateway'
              ? 'conditional'
              : 'sequence';

          const newEdge: ProcessFlowEdgeRecord = {
            id: createId('fe'),
            sourceId: sourceNode.id,
            sourcePort,
            targetId: targetNode.id,
            targetPort: snap.port,
            kind: edgeKind,
            updatedBy: user.uid,
            updatedAtMs: Date.now(),
          };
          applyDeltaLocalAndSync({ edges: [newEdge] });
          setSelection({ type: 'edge', id: newEdge.id });
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [applyDeltaLocalAndSync, canEdit, screenToWorld, user.uid]
  );

  // Node drag handler with magnetic alignment guides
  const handlePointerDownNode = useCallback(
    (e: ReactPointerEvent, node: ProcessFlowNodeRecord) => {
      if (tool === 'hand' || spacePressed || e.button === 1) return;
      e.stopPropagation();
      setDockPopover(null);
      setCloseHeaderMenusTrigger((v) => v + 1);
      setEditingEdgeId(null);
      setEditingLaneId(null);

      if (tool === 'connect' && canEdit) {
        startPortConnection(e, node, 'right');
        return;
      }

      setSelection({ type: 'node', id: node.id });
      if (!canEdit || editingNodeId === node.id) return;

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const origX = node.x;
      const origY = node.y;
      let moved = false;
      let latestNode: ProcessFlowNodeRecord = node;
      let pushedHistory = false;

      draggingIdRef.current = node.id;

      const onMove = (ev: PointerEvent) => {
        const dx = (ev.clientX - startClientX) / viewportRef.current.zoom;
        const dy = (ev.clientY - startClientY) / viewportRef.current.zoom;
        if (!moved && Math.hypot(dx, dy) < 3) return;
        if (!pushedHistory) {
          pushedHistory = true;
          pushUndoSnapshot();
        }
        if (!moved) {
          setIsDraggingElement(true);
        }
        moved = true;

        const rawX = origX + dx;
        const rawY = origY + dy;
        const aligned = computeAlignmentGuides(
          node.id,
          rawX,
          rawY,
          node.width,
          node.height,
          Object.values(nodesRef.current),
          7
        );
        const nextX =
          aligned.guides.some((g) => g.orientation === 'v')
            ? Math.round(aligned.x)
            : snapCoord(rawX, snapEnabled);
        const nextY =
          aligned.guides.some((g) => g.orientation === 'h')
            ? Math.round(aligned.y)
            : snapCoord(rawY, snapEnabled);

        setAlignmentGuides(aligned.guides);
        latestNode = {
          ...nodesRef.current[node.id],
          x: nextX,
          y: nextY,
          updatedBy: user.uid,
          updatedAtMs: Date.now(),
        };
        setNodes((prev) => ({ ...prev, [node.id]: latestNode }));
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        draggingIdRef.current = null;
        setIsDraggingElement(false);
        setAlignmentGuides([]);
        if (moved) {
          emitFlowUpsert({ nodes: [latestNode] });
          scheduleFlowSave({ nodes: [latestNode] });
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [
      canEdit,
      editingNodeId,
      emitFlowUpsert,
      pushUndoSnapshot,
      scheduleFlowSave,
      snapEnabled,
      spacePressed,
      startPortConnection,
      tool,
      user.uid,
    ]
  );

  // Node resize handler (for tasks & annotations)
  const handleStartNodeResize = useCallback(
    (e: ReactPointerEvent, node: ProcessFlowNodeRecord) => {
      if (!canEdit) return;
      e.preventDefault();
      e.stopPropagation();

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const origW = node.width;
      const origH = node.height;
      let latestNode = node;
      let pushedHistory = false;
      draggingIdRef.current = node.id;

      const onMove = (ev: PointerEvent) => {
        if (!pushedHistory) {
          pushedHistory = true;
          setIsDraggingElement(true);
          pushUndoSnapshot();
        }
        const dx = (ev.clientX - startClientX) / viewportRef.current.zoom;
        const dy = (ev.clientY - startClientY) / viewportRef.current.zoom;
        const nextW = Math.max(140, Math.min(460, snapCoord(origW + dx, snapEnabled)));
        const nextH = Math.max(64, Math.min(280, snapCoord(origH + dy, snapEnabled)));
        latestNode = {
          ...nodesRef.current[node.id],
          width: nextW,
          height: nextH,
          updatedBy: user.uid,
          updatedAtMs: Date.now(),
        };
        setNodes((prev) => ({ ...prev, [node.id]: latestNode }));
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        draggingIdRef.current = null;
        setIsDraggingElement(false);
        if (pushedHistory) {
          emitFlowUpsert({ nodes: [latestNode] });
          scheduleFlowSave({ nodes: [latestNode] });
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [canEdit, emitFlowUpsert, pushUndoSnapshot, scheduleFlowSave, snapEnabled, user.uid]
  );

  // Swimlane drag & resize handlers
  const handleStartLaneDrag = useCallback(
    (e: ReactPointerEvent, lane: ProcessFlowLaneRecord) => {
      if (tool === 'hand' || spacePressed || e.button === 1) return;
      e.stopPropagation();
      setSelection({ type: 'lane', id: lane.id });
      if (!canEdit || editingLaneId === lane.id) return;

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const origX = lane.x;
      const origY = lane.y;
      let latestLane = lane;
      let moved = false;
      let pushedHistory = false;
      draggingIdRef.current = lane.id;

      const onMove = (ev: PointerEvent) => {
        const dx = (ev.clientX - startClientX) / viewportRef.current.zoom;
        const dy = (ev.clientY - startClientY) / viewportRef.current.zoom;
        if (!moved && Math.hypot(dx, dy) < 3) return;
        if (!pushedHistory) {
          pushedHistory = true;
          pushUndoSnapshot();
        }
        if (!moved) {
          setIsDraggingElement(true);
        }
        moved = true;
        latestLane = {
          ...lanesRef.current[lane.id],
          x: snapCoord(origX + dx, snapEnabled),
          y: snapCoord(origY + dy, snapEnabled),
          updatedBy: user.uid,
          updatedAtMs: Date.now(),
        };
        setLanes((prev) => ({ ...prev, [lane.id]: latestLane }));
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        draggingIdRef.current = null;
        setIsDraggingElement(false);
        if (moved) {
          emitFlowUpsert({ lanes: [latestLane] });
          scheduleFlowSave({ lanes: [latestLane] });
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [canEdit, editingLaneId, emitFlowUpsert, pushUndoSnapshot, scheduleFlowSave, snapEnabled, spacePressed, tool, user.uid]
  );

  const handleStartLaneResize = useCallback(
    (e: ReactPointerEvent, lane: ProcessFlowLaneRecord, axis: 'x' | 'y' | 'both') => {
      if (!canEdit) return;
      e.preventDefault();
      e.stopPropagation();

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const origW = lane.width;
      const origH = lane.height;
      let latestLane = lane;
      let pushedHistory = false;
      draggingIdRef.current = lane.id;

      const onMove = (ev: PointerEvent) => {
        if (!pushedHistory) {
          pushedHistory = true;
          setIsDraggingElement(true);
          pushUndoSnapshot();
        }
        const dx = (ev.clientX - startClientX) / viewportRef.current.zoom;
        const dy = (ev.clientY - startClientY) / viewportRef.current.zoom;
        const nextW =
          axis === 'x' || axis === 'both'
            ? Math.max(420, Math.min(3200, snapCoord(origW + dx, snapEnabled)))
            : origW;
        const nextH =
          axis === 'y' || axis === 'both'
            ? Math.max(140, Math.min(1200, snapCoord(origH + dy, snapEnabled)))
            : origH;
        latestLane = {
          ...lanesRef.current[lane.id],
          width: nextW,
          height: nextH,
          updatedBy: user.uid,
          updatedAtMs: Date.now(),
        };
        setLanes((prev) => ({ ...prev, [lane.id]: latestLane }));
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        draggingIdRef.current = null;
        setIsDraggingElement(false);
        if (pushedHistory) {
          emitFlowUpsert({ lanes: [latestLane] });
          scheduleFlowSave({ lanes: [latestLane] });
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [canEdit, emitFlowUpsert, pushUndoSnapshot, scheduleFlowSave, snapEnabled, user.uid]
  );

  // Mutation helpers for selected items
  const updateNode = useCallback(
    (nodeId: string, patch: Partial<ProcessFlowNodeRecord>) => {
      const existing = nodesRef.current[nodeId];
      if (!existing) return;
      const updated: ProcessFlowNodeRecord = {
        ...existing,
        ...patch,
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };
      applyDeltaLocalAndSync({ nodes: [updated] });
    },
    [applyDeltaLocalAndSync, user.uid]
  );

  const updateEdge = useCallback(
    (edgeId: string, patch: Partial<ProcessFlowEdgeRecord>) => {
      const existing = edgesRef.current[edgeId];
      if (!existing) return;
      const updated: ProcessFlowEdgeRecord = {
        ...existing,
        ...patch,
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };
      applyDeltaLocalAndSync({ edges: [updated] });
    },
    [applyDeltaLocalAndSync, user.uid]
  );

  const updateLane = useCallback(
    (laneId: string, patch: Partial<ProcessFlowLaneRecord>) => {
      const existing = lanesRef.current[laneId];
      if (!existing) return;
      const updated: ProcessFlowLaneRecord = {
        ...existing,
        ...patch,
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };
      applyDeltaLocalAndSync({ lanes: [updated] });
    },
    [applyDeltaLocalAndSync, user.uid]
  );

  const handleCommitNodeLabel = useCallback(
    (nodeId: string, nextLabel: string) => {
      setEditingNodeId(null);
      const existing = nodesRef.current[nodeId];
      if (!existing || existing.label === nextLabel) return;
      updateNode(nodeId, { label: nextLabel.slice(0, 200) });
    },
    [updateNode]
  );

  const handleCommitTitle = (nextTitle: string) => {
    const trimmed = nextTitle.trim().slice(0, 120);
    if (!meta || !canEdit || !trimmed || trimmed === meta.title) return;
    setMeta({ ...meta, title: trimmed });
    emitMapMeta({ title: trimmed });
    void updateMapMeta(mapId, { title: trimmed });
  };

  const handleSelectTheme = (nextTheme: MindMapTheme) => {
    if (nextTheme === canvasTheme) return;
    runThemeViewTransition(() => {
      flushSync(() => {
        setCanvasTheme(nextTheme);
        if (meta && canEdit) {
          setMeta({ ...meta, theme: nextTheme });
        }
      });
    }, true);
    if (!meta || !canEdit) return;
    emitMapMeta({ theme: nextTheme });
    void updateMapMeta(mapId, { theme: nextTheme });
  };

  // Selected entity lookups
  const selectedNode = selection?.type === 'node' ? nodes[selection.id] ?? null : null;
  const selectedEdge = selection?.type === 'edge' ? edges[selection.id] ?? null : null;
  const selectedLane = selection?.type === 'lane' ? lanes[selection.id] ?? null : null;

  // Compute routed edges
  const renderedEdges = useMemo(() => {
    return Object.values(edges)
      .map((edge) => {
        const src = nodes[edge.sourceId];
        const tgt = nodes[edge.targetId];
        if (!src || !tgt) return null;
        const startPt = getNodePortPoint(src, edge.sourcePort);
        const endPt = getNodePortPoint(tgt, edge.targetPort);
        const route = computeOrthogonalEdgePath(startPt, edge.sourcePort, endPt, edge.targetPort);
        return { edge, route, startPt, endPt };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [edges, nodes]);

  // Observe canvas container dimensions so anchored selection toolbar clamps accurately
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setCanvasSize({ width: rect.width, height: rect.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);

  // Measure rendered contextual selection toolbar width for exact horizontal clamping
  useLayoutEffect(() => {
    const el = selectionToolbarRef.current;
    if (!el) return;
    const nextW = Math.ceil(el.getBoundingClientRect().width);
    if (nextW > 0 && nextW !== toolbarWidth) {
      setToolbarWidth(nextW);
    }
  }, [
    selection?.type,
    selection?.id,
    selectedNode?.kind,
    selectedEdge?.label,
    selectedLane?.title,
    isDraggingElement,
    toolbarWidth,
  ]);

  // Anchor the contextual selection toolbar directly above (or below) the selected node, edge, or lane
  const selectionToolbarAnchor = useMemo(() => {
    if (!canEdit || isDraggingElement) return null;
    if (!selectedNode && !selectedEdge && !selectedLane) return null;

    let screenLeft = 0;
    let screenRight = 0;
    let screenTop = 0;
    let screenBottom = 0;
    let screenCenterX = 0;

    if (selectedNode) {
      const extraLabelH =
        selectedNode.kind === 'event' || selectedNode.kind === 'gateway' ? 26 : 0;
      screenLeft = selectedNode.x * viewport.zoom + viewport.x;
      screenRight = (selectedNode.x + selectedNode.width) * viewport.zoom + viewport.x;
      screenTop = selectedNode.y * viewport.zoom + viewport.y;
      screenBottom = (selectedNode.y + selectedNode.height + extraLabelH) * viewport.zoom + viewport.y;
      screenCenterX = (screenLeft + screenRight) / 2;
    } else if (selectedEdge) {
      const matched = renderedEdges.find((r) => r.edge.id === selectedEdge.id);
      if (!matched) return null;
      const cx = matched.route.labelPoint.x * viewport.zoom + viewport.x;
      const cy = matched.route.labelPoint.y * viewport.zoom + viewport.y;
      screenLeft = cx - 48;
      screenRight = cx + 48;
      screenTop = cy - 16;
      screenBottom = cy + 16;
      screenCenterX = cx;
    } else if (selectedLane) {
      screenLeft = selectedLane.x * viewport.zoom + viewport.x;
      screenRight = (selectedLane.x + selectedLane.width) * viewport.zoom + viewport.x;
      screenTop = selectedLane.y * viewport.zoom + viewport.y;
      screenBottom = (selectedLane.y + selectedLane.height) * viewport.zoom + viewport.y;
      // Keep toolbar centered over the visible portion of wide swimlanes
      const visibleLeft = Math.max(screenLeft + 48, 24);
      const visibleRight = Math.min(screenRight - 24, canvasSize.width - 24);
      screenCenterX =
        visibleRight > visibleLeft
          ? (visibleLeft + visibleRight) / 2
          : (screenLeft + screenRight) / 2;
    }

    // Hide toolbar when the selected element has been panned completely out of view
    if (
      screenRight < -24 ||
      screenLeft > canvasSize.width + 24 ||
      screenBottom < -24 ||
      screenTop > canvasSize.height + 24
    ) {
      return null;
    }

    const TOOLBAR_HEIGHT = 44;
    const GAP = 14;
    const TOP_SAFE = 78;
    const BOTTOM_SAFE = Math.max(TOP_SAFE + TOOLBAR_HEIGHT + 8, canvasSize.height - 96);

    const aboveTop = screenTop - TOOLBAR_HEIGHT - GAP;
    const belowTop = screenBottom + GAP;

    let top: number;
    let placement: 'above' | 'below' | 'clamped';

    if (aboveTop >= TOP_SAFE && aboveTop + TOOLBAR_HEIGHT <= BOTTOM_SAFE) {
      top = aboveTop;
      placement = 'above';
    } else if (belowTop >= TOP_SAFE && belowTop + TOOLBAR_HEIGHT <= BOTTOM_SAFE) {
      top = belowTop;
      placement = 'below';
    } else {
      top = Math.max(TOP_SAFE, Math.min(BOTTOM_SAFE - TOOLBAR_HEIGHT, aboveTop));
      placement = 'clamped';
    }

    const halfW = Math.min(toolbarWidth / 2, Math.max(100, (canvasSize.width - 32) / 2));
    const left = Math.max(halfW + 16, Math.min(canvasSize.width - halfW - 16, screenCenterX));
    const caretOffsetX = Math.max(-halfW + 18, Math.min(halfW - 18, screenCenterX - left));

    return {
      left: Math.round(left),
      top: Math.round(top),
      placement,
      caretOffsetX: Math.round(caretOffsetX),
      tooltipSide: (placement === 'below' ? 'bottom' : 'top') as 'top' | 'bottom',
      popoverUp: top > canvasSize.height - 230,
    };
  }, [
    canEdit,
    isDraggingElement,
    selectedNode,
    selectedEdge,
    selectedLane,
    renderedEdges,
    viewport.x,
    viewport.y,
    viewport.zoom,
    canvasSize.width,
    canvasSize.height,
    toolbarWidth,
  ]);

  // Compute live connector preview route
  const previewConnectionRoute = useMemo(() => {
    if (!draftConnection) return null;
    const src = nodes[draftConnection.sourceId];
    if (!src) return null;
    const startPt = getNodePortPoint(src, draftConnection.sourcePort);
    const endPt = draftConnection.snapped
      ? draftConnection.snapped.point
      : draftConnection.pointerWorld;
    const targetPort: ProcessFlowPort = draftConnection.snapped
      ? draftConnection.snapped.port
      : chooseBestPorts(src, {
          ...src,
          x: endPt.x - 10,
          y: endPt.y - 10,
          width: 20,
          height: 20,
        }).targetPort;
    return computeOrthogonalEdgePath(startPt, draftConnection.sourcePort, endPt, targetPort);
  }, [draftConnection, nodes]);

  // Remote collaborator focus lookup by nodeId
  const remoteFocusByNodeId = useMemo(() => {
    const map = new Map<string, CollaboratorPresence>();
    for (const u of remoteUsers) {
      if (u.selectedNodeId) map.set(u.selectedNodeId, u);
    }
    return map;
  }, [remoteUsers]);

  // Live collaborator cursors (viewport space)
  const remoteCursors = useStore(cursorStore);
  const peerCursors = useMemo(() => {
    return remoteUsers.flatMap((u) => {
      const c = remoteCursors.get(u.clientId);
      if (!c) return [];
      return [
        {
          id: u.clientId,
          x: c.x * viewport.zoom + viewport.x,
          y: c.y * viewport.zoom + viewport.y,
          user: u,
        },
      ];
    });
  }, [remoteCursors, remoteUsers, viewport.x, viewport.y, viewport.zoom]);
  const cursorOffsets = useMemo(() => getAvatarDisplacements(peerCursors), [peerCursors]);

  const sortedLanes = useMemo(
    () => Object.values(lanes).sort((a, b) => a.order - b.order || a.y - b.y),
    [lanes]
  );

  const actorName = user.displayName || user.email?.split('@')[0] || 'You';
  const nodeList = useMemo(() => Object.values(nodes), [nodes]);
  const isEmptyCanvas = !loading && nodeList.length === 0 && sortedLanes.length === 0;

  if (loading) {
    return (
      <div
        className="flex h-dvh w-screen items-center justify-center"
        style={{ backgroundColor: themePreset.bgColor }}
      >
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-6 animate-spin text-indigo-500" />
          <p className={`text-xs font-medium ${themePreset.mutedTextClass}`}>
            Loading Process Flow...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !meta) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-dashboard-bg p-6 text-dashboard-text">
        <div className="max-w-sm rounded-2xl border border-dashboard-border bg-dashboard-surface p-6 text-center shadow-xl">
          <h2 className="font-display text-base font-semibold">Unable to open Process Flow</h2>
          <p className="mt-2 text-sm text-dashboard-muted">
            {loadError || 'This board is no longer accessible.'}
          </p>
          <button
            type="button"
            onClick={onBack}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-dashboard-primary px-4 py-2 text-sm font-semibold text-white hover:bg-dashboard-primary-hover"
          >
            <ArrowLeft className="size-4" />
            <span>Back to Dashboard</span>
          </button>
        </div>
      </div>
    );
  }

  const edgeStrokeDefault = isDark ? '#94A3B8' : '#475569';
  const edgeStrokeSelected = isDark ? '#818CF8' : '#4F46E5';

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden select-none font-sans"
      style={{
        backgroundColor: themePreset.bgColor,
        backgroundImage: themePreset.bgImage,
      }}
    >
      {/* Standardized Floating Top Header */}
      <WorkspaceTopHeader
        boardType="processflow"
        title={meta.title}
        canEdit={canEdit}
        onBack={() => {
          void flushFlowSaves({ forceTouchMeta: true });
          onBack();
        }}
        onRenameTitle={handleCommitTitle}
        syncState={saveState}
        lastSavedDescription={formatSavedTime(lastSavedAtMs)}
        onRetrySave={() => void flushFlowSaves({ forceTouchMeta: true })}
        themePreset={themePreset}
        currentTheme={canvasTheme}
        onSelectTheme={handleSelectTheme}
        remoteUsers={remoteUsers}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onShare={() => setShareOpen(true)}
        notificationProps={notificationProps}
        closeMenusTrigger={closeHeaderMenusTrigger}
      />

      {/* Contextual Floating Selection Inspector Bar (anchored directly to selected element) */}
      <AnimatePresence>
        {canEdit && selection && (selectedNode || selectedEdge || selectedLane) && selectionToolbarAnchor && (
          <div
            key={`${selection.type}:${selection.id}`}
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: selectionToolbarAnchor.left,
              top: selectionToolbarAnchor.top,
            }}
            className="pointer-events-none absolute z-30 -translate-x-1/2"
          >
            <motion.div
              ref={selectionToolbarRef}
              initial={{
                opacity: 0,
                y: selectionToolbarAnchor.placement === 'below' ? -6 : 6,
                scale: 0.96,
              }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: selectionToolbarAnchor.placement === 'below' ? -4 : 4,
                scale: 0.96,
              }}
              transition={{ duration: 0.14 }}
              className={`pointer-events-auto relative flex items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 backdrop-blur-xl ${themePreset.islandClass}`}
            >
              {/* Directional pointer caret connecting toolbar to the selected element */}
              {selectionToolbarAnchor.placement !== 'clamped' && (
                <svg
                  aria-hidden="true"
                  width="12"
                  height="6"
                  viewBox="0 0 12 6"
                  style={{
                    left: `calc(50% + ${selectionToolbarAnchor.caretOffsetX}px)`,
                  }}
                  className={`pointer-events-none absolute -translate-x-1/2 ${
                    selectionToolbarAnchor.placement === 'above'
                      ? '-bottom-[6px]'
                      : '-top-[6px] rotate-180'
                  }`}
                >
                  <path
                    d="M0 0L6 6L12 0Z"
                    fill={
                      themePreset.id === 'paper' || themePreset.id === 'ice'
                        ? 'rgba(255, 255, 255, 0.96)'
                        : themePreset.id === 'sand'
                        ? 'rgba(255, 253, 249, 0.96)'
                        : themePreset.id === 'midnight'
                        ? 'rgba(11, 18, 36, 0.94)'
                        : themePreset.id === 'charcoal'
                        ? 'rgba(24, 24, 27, 0.94)'
                        : 'rgba(15, 23, 42, 0.94)'
                    }
                  />
                  <path
                    d="M0.5 0L6 5.5L11.5 0"
                    fill="none"
                    stroke={themePreset.previewBorder}
                    strokeOpacity={isDark ? 0.55 : 0.75}
                    strokeWidth="1"
                  />
                </svg>
              )}

              {/* Node Inspector */}
              {selectedNode && (
                <>
                  {/* Variant Switcher */}
                  {selectedNode.kind === 'event' && (
                    <div className="flex items-center gap-0.5">
                      {(['start', 'intermediate', 'end'] as ProcessFlowEventVariant[]).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            updateNode(selectedNode.id, {
                              variant: v,
                              color: EVENT_VARIANT_META[v].defaultColor,
                            })
                          }
                          className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                            selectedNode.variant === v
                              ? themePreset.activeClass
                              : themePreset.hoverClass
                          }`}
                        >
                          {EVENT_VARIANT_META[v].shortLabel}
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedNode.kind === 'task' && (
                    <div className="flex items-center gap-0.5">
                      {(['default', 'user', 'service', 'subprocess'] as ProcessFlowTaskVariant[]).map(
                        (v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => updateNode(selectedNode.id, { variant: v })}
                            className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                              selectedNode.variant === v
                                ? themePreset.activeClass
                                : themePreset.hoverClass
                            }`}
                          >
                            {TASK_VARIANT_META[v].shortLabel}
                          </button>
                        )
                      )}
                    </div>
                  )}

                  {selectedNode.kind === 'gateway' && (
                    <div className="flex items-center gap-0.5">
                      {(['exclusive', 'parallel', 'inclusive'] as ProcessFlowGatewayVariant[]).map(
                        (v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() =>
                              updateNode(selectedNode.id, {
                                variant: v,
                                color: GATEWAY_VARIANT_META[v].defaultColor,
                              })
                            }
                            className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                              selectedNode.variant === v
                                ? themePreset.activeClass
                                : themePreset.hoverClass
                            }`}
                          >
                            {GATEWAY_VARIANT_META[v].symbol} {GATEWAY_VARIANT_META[v].shortLabel}
                          </button>
                        )
                      )}
                    </div>
                  )}

                  {selectedNode.kind === 'annotation' && (
                    <span className={`px-2 text-xs font-semibold whitespace-nowrap ${themePreset.mutedTextClass}`}>
                      Process Note
                    </span>
                  )}

                  <div className={`h-4 w-px ${themePreset.dividerClass}`} />

                  {/* Color Swatch Popover */}
                  <div className="relative">
                    <Tooltip content="Accent color" side={selectionToolbarAnchor.tooltipSide}>
                      <button
                        type="button"
                        onClick={() => {
                          setColorPopoverOpen((o) => !o);
                          setDetailsPopoverOpen(false);
                        }}
                        className={`flex size-7 cursor-pointer items-center justify-center rounded-lg transition-colors ${themePreset.hoverClass}`}
                      >
                        <span
                          className="size-4 rounded-full border border-black/15"
                          style={{
                            backgroundColor:
                              selectedNode.color ||
                              getDefaultNodeColor(selectedNode.kind, selectedNode.variant),
                          }}
                        />
                      </button>
                    </Tooltip>
                    {colorPopoverOpen && (
                      <div
                        className={`absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border p-2 ${
                          selectionToolbarAnchor.popoverUp ? 'bottom-full mb-2' : 'top-full mt-2'
                        } ${themePreset.popoverClass}`}
                      >
                        {PROCESS_FLOW_ACCENT_COLORS.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => {
                              updateNode(selectedNode.id, { color: hex });
                              setColorPopoverOpen(false);
                            }}
                            className="size-5 cursor-pointer rounded-full border border-black/15 transition-transform hover:scale-110"
                            style={{ backgroundColor: hex }}
                            aria-label={`Color ${hex}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Task Description / SLA Details */}
                  {selectedNode.kind === 'task' && (
                    <div className="relative">
                      <Tooltip content="Step details & SLA" side={selectionToolbarAnchor.tooltipSide}>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailsPopoverOpen((o) => !o);
                            setColorPopoverOpen(false);
                          }}
                          className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                            detailsPopoverOpen ? themePreset.activeClass : themePreset.hoverClass
                          }`}
                        >
                          <FileText className="size-3.5" />
                          <span>Details</span>
                        </button>
                      </Tooltip>
                      {detailsPopoverOpen && (
                        <div
                          className={`absolute left-1/2 w-64 -translate-x-1/2 rounded-xl border p-3 ${
                            selectionToolbarAnchor.popoverUp ? 'bottom-full mb-2' : 'top-full mt-2'
                          } ${themePreset.popoverClass}`}
                        >
                          <label className={`mb-1 block text-[11px] font-semibold ${themePreset.mutedTextClass}`}>
                            Step Subtitle / Notes
                          </label>
                          <textarea
                            rows={3}
                            maxLength={500}
                            defaultValue={selectedNode.description || ''}
                            placeholder="Owner, tool used, SLA, or handoff notes..."
                            onBlur={(e) =>
                              updateNode(selectedNode.id, {
                                description: e.target.value.trim() || undefined,
                              })
                            }
                            className={`w-full resize-none rounded-lg border px-2.5 py-2 text-xs outline-none ${themePreset.inputClass}`}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <Tooltip content="Duplicate (Ctrl+D)" side={selectionToolbarAnchor.tooltipSide}>
                    <button
                      type="button"
                      onClick={handleDuplicateSelected}
                      aria-label="Duplicate node"
                      className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.hoverClass}`}
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </Tooltip>

                  <Tooltip content="Delete (Del)" side={selectionToolbarAnchor.tooltipSide}>
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      aria-label="Delete node"
                      className="grid size-7 cursor-pointer place-items-center rounded-lg text-rose-500 transition-colors hover:bg-rose-500/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </Tooltip>
                </>
              )}

              {/* Edge Inspector */}
              {selectedEdge && (
                <>
                  <div className="flex items-center gap-0.5">
                    {(['sequence', 'conditional', 'association'] as ProcessFlowEdgeKind[]).map(
                      (k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => updateEdge(selectedEdge.id, { kind: k })}
                          className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                            selectedEdge.kind === k
                              ? themePreset.activeClass
                              : themePreset.hoverClass
                          }`}
                        >
                          {EDGE_KIND_META[k].label}
                        </button>
                      )
                    )}
                  </div>

                  <div className={`h-4 w-px ${themePreset.dividerClass}`} />

                  <button
                    type="button"
                    onClick={() => setEditingEdgeId(selectedEdge.id)}
                    className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${themePreset.hoverClass}`}
                  >
                    {selectedEdge.label ? `Label: "${selectedEdge.label}"` : '+ Add label'}
                  </button>

                  <Tooltip content="Reverse arrow direction" side={selectionToolbarAnchor.tooltipSide}>
                    <button
                      type="button"
                      onClick={() =>
                        updateEdge(selectedEdge.id, {
                          sourceId: selectedEdge.targetId,
                          sourcePort: selectedEdge.targetPort,
                          targetId: selectedEdge.sourceId,
                          targetPort: selectedEdge.sourcePort,
                        })
                      }
                      aria-label="Reverse direction"
                      className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.hoverClass}`}
                    >
                      <ArrowLeftRight className="size-3.5" />
                    </button>
                  </Tooltip>

                  <Tooltip content="Delete connector" side={selectionToolbarAnchor.tooltipSide}>
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      aria-label="Delete connector"
                      className="grid size-7 cursor-pointer place-items-center rounded-lg text-rose-500 transition-colors hover:bg-rose-500/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </Tooltip>
                </>
              )}

              {/* Swimlane Inspector */}
              {selectedLane && (
                <>
                  <button
                    type="button"
                    onClick={() => setEditingLaneId(selectedLane.id)}
                    className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${themePreset.hoverClass}`}
                  >
                    Lane: {selectedLane.title}
                  </button>
                  <div className={`h-4 w-px ${themePreset.dividerClass}`} />
                  <div className="flex items-center gap-1 px-1">
                    {PROCESS_FLOW_LANE_COLORS.slice(0, 6).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateLane(selectedLane.id, { color: hex })}
                        className={`size-4 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                          selectedLane.color === hex
                            ? 'scale-110 ring-2 ring-indigo-500 ring-offset-1'
                            : 'border-black/15'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Lane color ${hex}`}
                      />
                    ))}
                  </div>
                  <div className={`h-4 w-px ${themePreset.dividerClass}`} />
                  <Tooltip content="Duplicate lane below" side={selectionToolbarAnchor.tooltipSide}>
                    <button
                      type="button"
                      onClick={handleDuplicateSelected}
                      aria-label="Duplicate lane"
                      className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.hoverClass}`}
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip content="Delete lane (keeps steps)" side={selectionToolbarAnchor.tooltipSide}>
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      aria-label="Delete lane"
                      className="grid size-7 cursor-pointer place-items-center rounded-lg text-rose-500 transition-colors hover:bg-rose-500/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </Tooltip>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Infinite Dotted Canvas */}
      <div
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerLeave={emitCursorLeave}
        className={`relative size-full overflow-hidden ${
          tool === 'hand' || spacePressed
            ? 'cursor-grab active:cursor-grabbing'
            : tool === 'connect'
            ? 'cursor-crosshair'
            : 'cursor-default'
        }`}
        style={{
          backgroundImage: `radial-gradient(${themePreset.dotColor} 1.35px, transparent 1.35px)`,
          backgroundSize: `${24 * viewport.zoom}px ${24 * viewport.zoom}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        }}
      >
        {/* World Transform Layer */}
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
          }}
        >
          {/* LAYER 1: Flexible Swimlanes (non-locking background bands) */}
          {sortedLanes.map((lane) => {
            const isSelected = selection?.type === 'lane' && selection.id === lane.id;
            const isEditingLane = editingLaneId === lane.id;
            return (
              <div
                key={lane.id}
                style={{
                  left: lane.x,
                  top: lane.y,
                  width: lane.width,
                  height: lane.height,
                  borderColor: isSelected
                    ? '#4F46E5'
                    : isDark
                    ? `${lane.color}42`
                    : `${lane.color}35`,
                  backgroundColor: isDark ? `${lane.color}0D` : `${lane.color}07`,
                }}
                className={`absolute rounded-2xl border transition-shadow ${
                  isSelected ? 'ring-2 ring-indigo-500/40' : ''
                }`}
              >
                {/* Left Role Header Strip (drag to move lane, double-click to rename) */}
                <div
                  onPointerDown={(e) => handleStartLaneDrag(e, lane)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (canEdit) setEditingLaneId(lane.id);
                  }}
                  style={{
                    backgroundColor: isDark ? `${lane.color}22` : `${lane.color}16`,
                    borderRightColor: isDark ? `${lane.color}38` : `${lane.color}2C`,
                  }}
                  className="absolute bottom-0 left-0 top-0 flex w-11 cursor-grab items-center justify-center rounded-l-[15px] border-r active:cursor-grabbing"
                >
                  {isEditingLane ? (
                    <input
                      ref={laneTitleInputRef}
                      type="text"
                      defaultValue={lane.title}
                      maxLength={80}
                      onPointerDown={(e) => e.stopPropagation()}
                      onBlur={(e) => {
                        setEditingLaneId(null);
                        const val = e.target.value.trim();
                        if (val && val !== lane.title) updateLane(lane.id, { title: val });
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') {
                          (e.currentTarget as HTMLInputElement).blur();
                        } else if (e.key === 'Escape') {
                          setEditingLaneId(null);
                        }
                      }}
                      className={`w-36 -rotate-90 rounded-md border px-2 py-0.5 text-center font-display text-xs font-semibold outline-none ${themePreset.inputClass}`}
                    />
                  ) : (
                    <span
                      className="max-w-[160px] -rotate-90 truncate font-display text-xs font-semibold tracking-wide whitespace-nowrap"
                      style={{ color: isDark ? '#E2E8F0' : lane.color }}
                    >
                      {lane.title}
                    </span>
                  )}
                </div>

                {/* Resize Handles (Right, Bottom, Corner) */}
                {canEdit && (
                  <>
                    <div
                      onPointerDown={(e) => handleStartLaneResize(e, lane, 'x')}
                      className="absolute bottom-4 right-0 top-4 w-2 cursor-ew-resize"
                      title="Drag to resize width"
                    />
                    <div
                      onPointerDown={(e) => handleStartLaneResize(e, lane, 'y')}
                      className="absolute bottom-0 left-12 right-4 h-2 cursor-ns-resize"
                      title="Drag to resize height"
                    />
                    {isSelected && (
                      <div
                        onPointerDown={(e) => handleStartLaneResize(e, lane, 'both')}
                        className="absolute -bottom-1.5 -right-1.5 size-3.5 cursor-nwse-resize rounded-sm border border-white bg-indigo-500 shadow-xs"
                        title="Drag to resize lane"
                      />
                    )}
                  </>
                )}
              </div>
            );
          })}

          {/* LAYER 2: Orthogonal Connectors SVG Layer */}
          <svg
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            width="1"
            height="1"
          >
            <defs>
              <marker
                id="pf-arrow-default"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0.5 1.2 L 9 5 L 0.5 8.8 z" fill={edgeStrokeDefault} />
              </marker>
              <marker
                id="pf-arrow-selected"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0.5 1.2 L 9 5 L 0.5 8.8 z" fill={edgeStrokeSelected} />
              </marker>
              <marker
                id="pf-diamond-default"
                viewBox="0 0 12 12"
                refX="2"
                refY="6"
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path
                  d="M 1 6 L 6 1.5 L 11 6 L 6 10.5 Z"
                  fill={themePreset.bgColor}
                  stroke={edgeStrokeDefault}
                  strokeWidth="1.5"
                />
              </marker>
              <marker
                id="pf-diamond-selected"
                viewBox="0 0 12 12"
                refX="2"
                refY="6"
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path
                  d="M 1 6 L 6 1.5 L 11 6 L 6 10.5 Z"
                  fill={themePreset.bgColor}
                  stroke={edgeStrokeSelected}
                  strokeWidth="1.5"
                />
              </marker>
            </defs>

            {renderedEdges.map(({ edge, route }) => {
              const isSelected = selection?.type === 'edge' && selection.id === edge.id;
              const isAssociation = edge.kind === 'association';
              const isConditional = edge.kind === 'conditional';
              const stroke = isSelected ? edgeStrokeSelected : edge.color || edgeStrokeDefault;

              return (
                <g key={edge.id}>
                  {/* Generous invisible hit area for effortless clicking */}
                  <path
                    d={route.path}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={16}
                    className="pointer-events-auto cursor-pointer"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelection({ type: 'edge', id: edge.id });
                      setEditingNodeId(null);
                      setEditingLaneId(null);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (canEdit) {
                        setSelection({ type: 'edge', id: edge.id });
                        setEditingEdgeId(edge.id);
                      }
                    }}
                  />
                  {/* Visible crisp orthogonal connector */}
                  <path
                    d={route.path}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isSelected ? 2.6 : 1.9}
                    strokeDasharray={isAssociation ? '5 5' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    markerEnd={
                      isAssociation
                        ? undefined
                        : isSelected
                        ? 'url(#pf-arrow-selected)'
                        : 'url(#pf-arrow-default)'
                    }
                    markerStart={
                      isConditional
                        ? isSelected
                          ? 'url(#pf-diamond-selected)'
                          : 'url(#pf-diamond-default)'
                        : undefined
                    }
                  />
                </g>
              );
            })}

            {/* Live Connector Drag Preview */}
            {previewConnectionRoute && (
              <path
                d={previewConnectionRoute.path}
                fill="none"
                stroke="#4F46E5"
                strokeWidth={2.2}
                strokeDasharray="6 4"
                strokeLinecap="round"
                markerEnd="url(#pf-arrow-selected)"
              />
            )}

            {/* Magnetic Alignment Guides while dragging */}
            {alignmentGuides.map((guide, i) =>
              guide.orientation === 'v' ? (
                <line
                  key={`v-${i}`}
                  x1={guide.pos}
                  y1={guide.start}
                  x2={guide.pos}
                  y2={guide.end}
                  stroke="#6366F1"
                  strokeWidth={1.25}
                  strokeDasharray="4 4"
                />
              ) : (
                <line
                  key={`h-${i}`}
                  x1={guide.start}
                  y1={guide.pos}
                  x2={guide.end}
                  y2={guide.pos}
                  stroke="#6366F1"
                  strokeWidth={1.25}
                  strokeDasharray="4 4"
                />
              )
            )}
          </svg>

          {/* Edge Inline Labels (rendered cleanly in world HTML layer so editing feels native) */}
          {renderedEdges.map(({ edge, route }) => {
            const isEditingThis = editingEdgeId === edge.id;
            const isSelected = selection?.type === 'edge' && selection.id === edge.id;
            if (!edge.label && !isEditingThis) return null;

            return (
              <div
                key={`lbl-${edge.id}`}
                style={{
                  left: route.labelPoint.x,
                  top: route.labelPoint.y,
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelection({ type: 'edge', id: edge.id });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (canEdit) setEditingEdgeId(edge.id);
                }}
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
              >
                {isEditingThis ? (
                  <input
                    ref={edgeLabelInputRef}
                    type="text"
                    defaultValue={edge.label || ''}
                    maxLength={80}
                    placeholder="Yes / No / Condition"
                    onPointerDown={(e) => e.stopPropagation()}
                    onBlur={(e) => {
                      setEditingEdgeId(null);
                      const nextVal = e.target.value.trim();
                      if (nextVal !== (edge.label || '')) {
                        updateEdge(edge.id, { label: nextVal || undefined });
                      }
                    }}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                      else if (e.key === 'Escape') setEditingEdgeId(null);
                    }}
                    className={`w-32 rounded-lg border px-2 py-0.5 text-center text-[11px] font-semibold outline-none shadow-sm ${
                      isDark
                        ? 'border-indigo-400 bg-slate-900 text-slate-100'
                        : 'border-indigo-500 bg-white text-slate-900'
                    }`}
                  />
                ) : (
                  <span
                    className={`inline-block max-w-[140px] cursor-pointer truncate rounded-md border px-2 py-0.5 text-[11px] font-semibold shadow-2xs transition-colors ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200'
                        : isDark
                        ? 'border-slate-700 bg-slate-900/95 text-slate-200'
                        : 'border-slate-200 bg-white/95 text-slate-700'
                    }`}
                  >
                    {edge.label}
                  </span>
                )}
              </div>
            );
          })}

          {/* LAYER 3: Process Flow Nodes */}
          {nodeList.map((node) => {
            const isSelected = selection?.type === 'node' && selection.id === node.id;
            const snappedPort =
              draftConnection?.snapped?.nodeId === node.id
                ? draftConnection.snapped.port
                : null;
            return (
              <ProcessFlowNodeCard
                key={node.id}
                node={node}
                themePreset={themePreset}
                isSelected={isSelected}
                isEditing={editingNodeId === node.id}
                isConnectMode={tool === 'connect'}
                isConnectingAny={draftConnection !== null}
                snappedPort={snappedPort}
                canEdit={canEdit}
                remoteFocusUser={remoteFocusByNodeId.get(node.id) ?? null}
                onPointerDownNode={handlePointerDownNode}
                onDoubleClickNode={(n) => setEditingNodeId(n.id)}
                onPortPointerDown={startPortConnection}
                onCommitLabel={handleCommitNodeLabel}
                onCancelEdit={() => setEditingNodeId(null)}
                onQuickAddNext={(_e, n) => setQuickAddAnchor((prev) => (prev?.id === n.id ? null : n))}
                onStartResize={
                  node.kind === 'task' || node.kind === 'annotation'
                    ? handleStartNodeResize
                    : undefined
                }
              />
            );
          })}

          {/* Quick-Add Next Step Popover anchored right beside the selected node */}
          {quickAddAnchor && canEdit && (
            <div
              style={{
                left: quickAddAnchor.x + quickAddAnchor.width + 44,
                top: quickAddAnchor.y + quickAddAnchor.height / 2,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className={`absolute z-30 -translate-y-1/2 rounded-2xl border p-2 backdrop-blur-md ${themePreset.popoverClass}`}
            >
              <p className={`mb-1.5 px-2 text-[10px] font-semibold ${themePreset.mutedTextClass}`}>
                Add next step
              </p>
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => handleQuickAddConnectedNode(quickAddAnchor, 'task', 'user')}
                  className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-left text-xs font-medium ${themePreset.hoverClass}`}
                >
                  <Square className="size-3.5 text-indigo-500" />
                  <span>Task Step</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAddConnectedNode(quickAddAnchor, 'gateway', 'exclusive')}
                  className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-left text-xs font-medium ${themePreset.hoverClass}`}
                >
                  <Diamond className="size-3.5 text-amber-500" />
                  <span>Decision (XOR)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAddConnectedNode(quickAddAnchor, 'event', 'intermediate')}
                  className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-left text-xs font-medium ${themePreset.hoverClass}`}
                >
                  <Circle className="size-3.5 text-amber-500" />
                  <span>Milestone</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAddConnectedNode(quickAddAnchor, 'event', 'end')}
                  className={`flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-left text-xs font-medium ${themePreset.hoverClass}`}
                >
                  <Circle className="size-3.5 stroke-[3] text-rose-500" />
                  <span>End Event</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Empty Canvas State (for Blank Process Flows or cleared canvases) */}
        {isEmptyCanvas && canEdit && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className={`pointer-events-auto max-w-sm rounded-2xl border p-6 text-center backdrop-blur-md ${themePreset.popoverClass}`}
            >
              <div className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <Waypoints className="size-5" />
              </div>
              <h2 className="font-display text-base font-semibold">Start mapping your process</h2>
              <p className={`mt-1.5 text-xs leading-relaxed ${themePreset.mutedTextClass}`}>
                Drop a Start Event from the dock below, or insert our editable approval workflow to customize in seconds.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => addNodeAtCenter('event', 'start')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${themePreset.borderClass} ${themePreset.hoverClass}`}
                >
                  <Plus className="size-3.5" />
                  <span>Add Start Event</span>
                </button>
                <button
                  type="button"
                  onClick={handleInsertStarterTemplate}
                  className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500"
                >
                  <Sparkles className="size-3.5" />
                  <span>Insert Starter Flow</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Live Collaborator Cursors Overlay */}
        {peerCursors.length > 0 && (
          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
            {peerCursors.map(({ id, x, y, user: peer }) => {
              const offset = cursorOffsets.get(id);
              return (
                <div
                  key={id}
                  className="absolute left-0 top-0 transition-transform duration-75 ease-out motion-reduce:transition-none"
                  style={{ transform: `translate3d(${x}px, ${y}px, 0)` }}
                >
                  <svg
                    width="17"
                    height="20"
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
                    className="absolute left-3 top-3 transition-transform duration-150 ease-out motion-reduce:transition-none"
                    style={{ transform: `translate3d(${offset?.x ?? 0}px, ${offset?.y ?? 0}px, 0)` }}
                  >
                    <div
                      className="flex w-fit items-center justify-center overflow-hidden rounded-full border-2 bg-slate-100/95 shadow-md dark:bg-slate-900/95"
                      style={{ borderColor: peer.color }}
                    >
                      <RemoteCanvasAvatar user={peer} />
                    </div>
                    <span className="block w-max max-w-40 truncate rounded-md bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold leading-tight text-white shadow-sm">
                      {peer.displayName}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Floating Creation Dock (matching Whiteboard UX) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex items-center justify-center px-3"
      >
        <div
          className={`pointer-events-auto relative flex items-center gap-1 rounded-2xl border px-2 py-1.5 backdrop-blur-md ${themePreset.islandClass}`}
        >
          {/* Navigation & Connect Tools */}
          <Tooltip content="Select & move (V)" side="top">
            <button
              type="button"
              onClick={() => {
                setTool('select');
                setDockPopover(null);
              }}
              aria-label="Select tool"
              className={`grid size-9 cursor-pointer place-items-center rounded-xl transition-colors ${
                tool === 'select' ? themePreset.activeClass : themePreset.hoverClass
              }`}
            >
              <MousePointer2 className="size-4" />
            </button>
          </Tooltip>

          <Tooltip content="Pan canvas (H or Space)" side="top">
            <button
              type="button"
              onClick={() => {
                setTool('hand');
                setDockPopover(null);
              }}
              aria-label="Hand pan tool"
              className={`grid size-9 cursor-pointer place-items-center rounded-xl transition-colors ${
                tool === 'hand' ? themePreset.activeClass : themePreset.hoverClass
              }`}
            >
              <Hand className="size-4" />
            </button>
          </Tooltip>

          {canEdit && (
            <>
              <Tooltip content="Connect steps (C)" side="top">
                <button
                  type="button"
                  onClick={() => {
                    setTool((prev) => (prev === 'connect' ? 'select' : 'connect'));
                    setDockPopover(null);
                  }}
                  aria-label="Connect tool"
                  className={`grid size-9 cursor-pointer place-items-center rounded-xl transition-colors ${
                    tool === 'connect' ? themePreset.activeClass : themePreset.hoverClass
                  }`}
                >
                  <GitBranch className="size-4" />
                </button>
              </Tooltip>

              <div className={`mx-1 h-5 w-px ${themePreset.dividerClass}`} />

              {/* Events Popover Button */}
              <div className="relative">
                <Tooltip content="Events (Start, Milestone, End)" side="top">
                  <button
                    type="button"
                    onClick={() =>
                      setDockPopover((p) => (p === 'events' ? null : 'events'))
                    }
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                      dockPopover === 'events' ? themePreset.activeClass : themePreset.hoverClass
                    }`}
                  >
                    <Circle className="size-4 text-emerald-500" />
                    <span className="hidden sm:inline">Event</span>
                  </button>
                </Tooltip>
                <AnimatePresence>
                  {dockPopover === 'events' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      transition={{ duration: 0.13 }}
                      className={`absolute bottom-full left-1/2 mb-2.5 w-56 -translate-x-1/2 rounded-2xl border p-2 backdrop-blur-md ${themePreset.popoverClass}`}
                    >
                      {(['start', 'intermediate', 'end'] as ProcessFlowEventVariant[]).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => addNodeAtCenter('event', v)}
                          className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${themePreset.hoverClass}`}
                        >
                          <span
                            className="size-5 shrink-0 rounded-full"
                            style={{
                              border:
                                v === 'end'
                                  ? `3.5px solid ${EVENT_VARIANT_META[v].defaultColor}`
                                  : v === 'intermediate'
                                  ? `2px double ${EVENT_VARIANT_META[v].defaultColor}`
                                  : `2px solid ${EVENT_VARIANT_META[v].defaultColor}`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold">
                              {EVENT_VARIANT_META[v].label}
                            </div>
                            <div className={`truncate text-[10.5px] ${themePreset.mutedTextClass}`}>
                              {EVENT_VARIANT_META[v].description}
                            </div>
                          </div>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Tasks Popover Button */}
              <div className="relative">
                <Tooltip content="Tasks & Activities" side="top">
                  <button
                    type="button"
                    onClick={() =>
                      setDockPopover((p) => (p === 'tasks' ? null : 'tasks'))
                    }
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                      dockPopover === 'tasks' ? themePreset.activeClass : themePreset.hoverClass
                    }`}
                  >
                    <Square className="size-4 text-indigo-500" />
                    <span className="hidden sm:inline">Task</span>
                  </button>
                </Tooltip>
                <AnimatePresence>
                  {dockPopover === 'tasks' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      transition={{ duration: 0.13 }}
                      className={`absolute bottom-full left-1/2 mb-2.5 w-60 -translate-x-1/2 rounded-2xl border p-2 backdrop-blur-md ${themePreset.popoverClass}`}
                    >
                      {(['default', 'user', 'service', 'subprocess'] as ProcessFlowTaskVariant[]).map(
                        (v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => addNodeAtCenter('task', v)}
                            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${themePreset.hoverClass}`}
                          >
                            <span
                              className="h-4 w-6 shrink-0 rounded-md border-2"
                              style={{ borderColor: TASK_VARIANT_META[v].defaultColor }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold">
                                {TASK_VARIANT_META[v].label}
                              </div>
                              <div className={`truncate text-[10.5px] ${themePreset.mutedTextClass}`}>
                                {TASK_VARIANT_META[v].description}
                              </div>
                            </div>
                          </button>
                        )
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Gateways / Decisions Popover Button */}
              <div className="relative">
                <Tooltip content="Decision Gateways (XOR, AND, OR)" side="top">
                  <button
                    type="button"
                    onClick={() =>
                      setDockPopover((p) => (p === 'gateways' ? null : 'gateways'))
                    }
                    className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                      dockPopover === 'gateways' ? themePreset.activeClass : themePreset.hoverClass
                    }`}
                  >
                    <Diamond className="size-4 text-amber-500" />
                    <span className="hidden sm:inline">Decision</span>
                  </button>
                </Tooltip>
                <AnimatePresence>
                  {dockPopover === 'gateways' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.96 }}
                      transition={{ duration: 0.13 }}
                      className={`absolute bottom-full left-1/2 mb-2.5 w-60 -translate-x-1/2 rounded-2xl border p-2 backdrop-blur-md ${themePreset.popoverClass}`}
                    >
                      {(['exclusive', 'parallel', 'inclusive'] as ProcessFlowGatewayVariant[]).map(
                        (v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => addNodeAtCenter('gateway', v)}
                            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${themePreset.hoverClass}`}
                          >
                            <span
                              className="grid size-6 shrink-0 place-items-center rounded-md border text-sm font-bold"
                              style={{
                                borderColor: GATEWAY_VARIANT_META[v].defaultColor,
                                color: GATEWAY_VARIANT_META[v].defaultColor,
                              }}
                            >
                              {GATEWAY_VARIANT_META[v].symbol}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold">
                                {GATEWAY_VARIANT_META[v].label}
                              </div>
                              <div className={`truncate text-[10.5px] ${themePreset.mutedTextClass}`}>
                                {GATEWAY_VARIANT_META[v].description}
                              </div>
                            </div>
                          </button>
                        )
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Add Swimlane */}
              <Tooltip content="Add flexible Swimlane" side="top">
                <button
                  type="button"
                  onClick={addSwimlane}
                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors ${themePreset.hoverClass}`}
                >
                  <Rows3 className="size-4 text-sky-500" />
                  <span className="hidden sm:inline">Lane</span>
                </button>
              </Tooltip>

              {/* Add Note / Annotation */}
              <Tooltip content="Add Process Note" side="top">
                <button
                  type="button"
                  onClick={() => addNodeAtCenter('annotation', 'note')}
                  className={`inline-flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors ${themePreset.hoverClass}`}
                >
                  <MessageSquareText className="size-4 text-slate-500 dark:text-slate-400" />
                  <span className="hidden sm:inline">Note</span>
                </button>
              </Tooltip>

              <div className={`mx-1 h-5 w-px ${themePreset.dividerClass}`} />

              {/* Snap Toggle */}
              <Tooltip
                content={snapEnabled ? 'Magnetic grid snap: On' : 'Magnetic grid snap: Off'}
                side="top"
              >
                <button
                  type="button"
                  onClick={() => setSnapEnabled((s) => !s)}
                  aria-label="Toggle magnetic snap"
                  className={`grid size-9 cursor-pointer place-items-center rounded-xl transition-colors ${
                    snapEnabled ? themePreset.activeClass : themePreset.hoverClass
                  }`}
                >
                  <Magnet className="size-4" />
                </button>
              </Tooltip>
            </>
          )}
        </div>
      </div>

      {/* Bottom-Right Zoom & Fit Controls */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`fixed bottom-4 right-4 z-30 hidden items-center gap-0.5 rounded-2xl border px-1.5 py-1.5 backdrop-blur-md md:flex ${themePreset.islandClass}`}
      >
        <Tooltip content="Zoom out (-)" side="top">
          <button
            type="button"
            onClick={() =>
              setViewport((vp) => ({
                ...vp,
                zoom: Math.max(0.35, Math.round((vp.zoom - 0.12) * 100) / 100),
              }))
            }
            aria-label="Zoom out"
            className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.hoverClass}`}
          >
            <Minus className="size-3.5" />
          </button>
        </Tooltip>

        <button
          type="button"
          onClick={fitToView}
          title="Fit process to screen (0)"
          className={`min-w-[46px] cursor-pointer rounded-lg px-1.5 py-1 text-center font-mono text-[11px] font-semibold tabular-nums transition-colors ${themePreset.hoverClass}`}
        >
          {Math.round(viewport.zoom * 100)}%
        </button>

        <Tooltip content="Zoom in (+)" side="top">
          <button
            type="button"
            onClick={() =>
              setViewport((vp) => ({
                ...vp,
                zoom: Math.min(2.2, Math.round((vp.zoom + 0.12) * 100) / 100),
              }))
            }
            aria-label="Zoom in"
            className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.hoverClass}`}
          >
            <Plus className="size-3.5" />
          </button>
        </Tooltip>

        <div className={`mx-0.5 h-4 w-px ${themePreset.dividerClass}`} />

        <Tooltip content="Fit to view (0)" side="top">
          <button
            type="button"
            onClick={fitToView}
            aria-label="Fit to view"
            className={`grid size-7 cursor-pointer place-items-center rounded-lg transition-colors ${themePreset.hoverClass}`}
          >
            <Maximize2 className="size-3.5" />
          </button>
        </Tooltip>
      </div>

      {/* Share Modal */}
      <AnimatePresence>
        {shareOpen && (
          <ShareModal
            map={meta}
            currentUid={user.uid}
            actorName={actorName}
            onClose={() => setShareOpen(false)}
            onLeftBoard={() => {
              setShareOpen(false);
              onBack();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
