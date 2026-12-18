import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createStore } from 'zustand/vanilla';
import type { User } from 'firebase/auth';
import type { CursorPoint } from '../lib/avatarCollision';
import type { PixelAvatarConfig } from '../lib/pixelAvatar';
import type {
  CollaboratorPresence,
  MindMapMeta,
  MindNodeRecord,
  ProcessFlowEdgeRecord,
  ProcessFlowLaneRecord,
  ProcessFlowNodeRecord,
  WhiteboardItemRecord,
  WsClientMessage,
  WsServerMessage,
} from '../types/mindmap';

export type WsConnectionStatus = 'connecting' | 'connected' | 'reconnecting';
export type RemoteCursorPositions = ReadonlyMap<string, CursorPoint>;

interface UseCollaborationOptions {
  mapId: string | null;
  user: User | null;
  avatar: PixelAvatarConfig;
  onRemoteNodesUpsert?: (nodes: MindNodeRecord[]) => void;
  onRemoteNodesDelete?: (nodeIds: string[]) => void;
  onRemoteBoardUpsert?: (items: WhiteboardItemRecord[]) => void;
  onRemoteBoardDelete?: (itemIds: string[]) => void;
  onRemoteFlowUpsert?: (payload: {
    nodes?: ProcessFlowNodeRecord[];
    edges?: ProcessFlowEdgeRecord[];
    lanes?: ProcessFlowLaneRecord[];
  }) => void;
  onRemoteFlowDelete?: (payload: {
    nodeIds?: string[];
    edgeIds?: string[];
    laneIds?: string[];
  }) => void;
  onRemoteMetaUpdate: (patch: Partial<Pick<MindMapMeta, 'title' | 'theme' | 'layoutMode'>>) => void;
  onRemoteSlideSync?: (payload: {
    pageId: string;
    paceLocked: boolean;
    laser?: { x: number; y: number } | null;
    stars?: number;
    fromName: string;
  }) => void;
  onPeerJoined?: (peer: CollaboratorPresence) => void;
}

export function useCollaboration({
  mapId,
  user,
  avatar,
  onRemoteNodesUpsert,
  onRemoteNodesDelete,
  onRemoteBoardUpsert,
  onRemoteBoardDelete,
  onRemoteFlowUpsert,
  onRemoteFlowDelete,
  onRemoteMetaUpdate,
  onRemoteSlideSync,
  onPeerJoined,
}: UseCollaborationOptions) {
  const [status, setStatus] = useState<WsConnectionStatus>('connecting');
  const [myClientId, setMyClientId] = useState<string | null>(null);
  const [users, setUsers] = useState<CollaboratorPresence[]>([]);
  const [cursorStore] = useState(() => createStore<RemoteCursorPositions>(() => new Map()));

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const lastCursorSentRef = useRef(Number.NEGATIVE_INFINITY);
  const cursorRef = useRef<CursorPoint | null>(null);
  const cursorTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;

  const callbacksRef = useRef({
    onRemoteNodesUpsert,
    onRemoteNodesDelete,
    onRemoteBoardUpsert,
    onRemoteBoardDelete,
    onRemoteFlowUpsert,
    onRemoteFlowDelete,
    onRemoteMetaUpdate,
    onRemoteSlideSync,
    onPeerJoined,
  });
  callbacksRef.current = {
    onRemoteNodesUpsert,
    onRemoteNodesDelete,
    onRemoteBoardUpsert,
    onRemoteBoardDelete,
    onRemoteFlowUpsert,
    onRemoteFlowDelete,
    onRemoteMetaUpdate,
    onRemoteSlideSync,
    onPeerJoined,
  };

  const sendRaw = useCallback((msg: WsClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let cursorFrame: number | null = null;
    const cursorChanges = new Map<string, CursorPoint | null>();
    const resetCursors = () => {
      if (cursorFrame !== null) window.cancelAnimationFrame(cursorFrame);
      cursorFrame = null;
      cursorChanges.clear();
      cursorStore.setState(new Map(), true);
    };
    const updateCursor = (id: string, position: CursorPoint | null) => {
      cursorChanges.set(id, position);
      if (cursorFrame !== null) return;
      cursorFrame = window.requestAnimationFrame(() => {
        cursorFrame = null;
        const previous = cursorStore.getState();
        let next: Map<string, CursorPoint> | undefined;
        for (const [clientId, point] of cursorChanges) {
          const prior = previous.get(clientId);
          if (point ? prior?.x === point.x && prior?.y === point.y : !prior) continue;
          next ??= new Map(previous);
          if (point) next.set(clientId, point);
          else next.delete(clientId);
        }
        cursorChanges.clear();
        if (next) cursorStore.setState(next, true);
      });
    };

    setUsers([]);
    setMyClientId(null);
    if (!mapId || !user) return;

    const connect = async () => {
      if (cancelled) return;
      setStatus(reconnectAttemptRef.current > 0 ? 'reconnecting' : 'connecting');

      let token = '';
      try {
        token = await user.getIdToken();
      } catch {
        return;
      }
      if (cancelled) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        const displayName = user.displayName || user.email?.split('@')[0] || 'Collaborator';
        sendRaw({
          type: 'room:join',
          mapId,
          token,
          displayName,
          photoURL: user.photoURL || undefined,
          avatar: avatarRef.current,
        });

        if (heartbeatTimerRef.current) window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = window.setInterval(() => {
          sendRaw({ type: 'ping' });
        }, 25000);
      };

      ws.onmessage = (event) => {
        if (cancelled) return;
        let msg: WsServerMessage;
        try {
          msg = JSON.parse(event.data as string) as WsServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'room:joined':
            setStatus('connected');
            setMyClientId(msg.clientId);
            setUsers(msg.users);
            for (const peer of msg.users) {
              if (peer.clientId !== msg.clientId && peer.cursor) updateCursor(peer.clientId, peer.cursor);
            }
            if (cursorRef.current) sendRaw({ type: 'cursor:move', ...cursorRef.current });
            break;
          case 'user:joined':
            if (msg.user.cursor) updateCursor(msg.user.clientId, msg.user.cursor);
            setUsers((prev) => {
              if (prev.some((u) => u.clientId === msg.user.clientId)) return prev;
              return [...prev, msg.user];
            });
            if (msg.user.uid !== user.uid) {
              callbacksRef.current.onPeerJoined?.(msg.user);
            }
            break;
          case 'user:left':
            updateCursor(msg.clientId, null);
            setUsers((prev) => prev.filter((u) => u.clientId !== msg.clientId));
            break;
          case 'presence:updated':
            if (msg.cursor !== undefined) updateCursor(msg.clientId, msg.cursor);
            if (msg.avatar === undefined && msg.selectedNodeId === undefined && msg.editingNodeId === undefined) break;
            setUsers((prev) =>
              prev.map((u) =>
                u.clientId === msg.clientId
                  ? {
                      ...u,
                      ...(msg.avatar !== undefined ? { avatar: msg.avatar } : {}),
                      ...(msg.selectedNodeId !== undefined
                        ? { selectedNodeId: msg.selectedNodeId }
                        : {}),
                      ...(msg.editingNodeId !== undefined
                        ? { editingNodeId: msg.editingNodeId }
                        : {}),
                    }
                  : u
              )
            );
            break;
          case 'node:upserted':
            callbacksRef.current.onRemoteNodesUpsert?.(msg.nodes);
            break;
          case 'node:deleted':
            callbacksRef.current.onRemoteNodesDelete?.(msg.nodeIds);
            break;
          case 'board:upserted':
            callbacksRef.current.onRemoteBoardUpsert?.(msg.items);
            break;
          case 'board:deleted':
            callbacksRef.current.onRemoteBoardDelete?.(msg.itemIds);
            break;
          case 'flow:upserted':
            callbacksRef.current.onRemoteFlowUpsert?.({
              nodes: msg.nodes,
              edges: msg.edges,
              lanes: msg.lanes,
            });
            break;
          case 'flow:deleted':
            callbacksRef.current.onRemoteFlowDelete?.({
              nodeIds: msg.nodeIds,
              edgeIds: msg.edgeIds,
              laneIds: msg.laneIds,
            });
            break;
          case 'map:meta_updated':
            callbacksRef.current.onRemoteMetaUpdate(msg.patch);
            break;
          case 'lesson:slide_synced':
            callbacksRef.current.onRemoteSlideSync?.({
              pageId: msg.pageId,
              paceLocked: msg.paceLocked,
              laser: msg.laser,
              stars: msg.stars,
              fromName: msg.fromName,
            });
            break;
          default:
            break;
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        if (heartbeatTimerRef.current) {
          window.clearInterval(heartbeatTimerRef.current);
          heartbeatTimerRef.current = null;
        }
        setUsers([]);
        setMyClientId(null);
        resetCursors();
        setStatus('reconnecting');
        const delay = Math.min(8000, 1000 * Math.pow(1.6, reconnectAttemptRef.current));
        reconnectAttemptRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(() => {
          void connect();
        }, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    void connect();

    return () => {
      cancelled = true;
      resetCursors();
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (heartbeatTimerRef.current) window.clearInterval(heartbeatTimerRef.current);
      if (cursorTimerRef.current !== null) window.clearTimeout(cursorTimerRef.current);
      cursorTimerRef.current = null;
      cursorRef.current = null;
      lastCursorSentRef.current = Number.NEGATIVE_INFINITY;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [mapId, user, cursorStore, sendRaw]);

  useEffect(() => {
    if (status === 'connected' && myClientId) sendRaw({ type: 'avatar:update', avatar });
  }, [avatar, myClientId, sendRaw, status]);

  const emitCursorMove = useCallback(
    (x: number, y: number) => {
      cursorRef.current = { x, y };
      if (cursorTimerRef.current !== null) return;
      const flush = () => {
        cursorTimerRef.current = null;
        if (!cursorRef.current) return;
        lastCursorSentRef.current = performance.now();
        sendRaw({ type: 'cursor:move', ...cursorRef.current });
      };
      const remaining = 40 - (performance.now() - lastCursorSentRef.current);
      if (remaining > 0) cursorTimerRef.current = window.setTimeout(flush, remaining);
      else flush();
    },
    [sendRaw]
  );

  const emitCursorLeave = useCallback(() => {
    if (cursorTimerRef.current !== null) window.clearTimeout(cursorTimerRef.current);
    cursorTimerRef.current = null;
    cursorRef.current = null;
    lastCursorSentRef.current = Number.NEGATIVE_INFINITY;
    sendRaw({ type: 'cursor:leave' });
  }, [sendRaw]);

  const emitNodeFocus = useCallback(
    (selectedNodeId: string | null, editingNodeId: string | null) => {
      sendRaw({ type: 'node:focus', selectedNodeId, editingNodeId });
    },
    [sendRaw]
  );

  const emitNodesUpsert = useCallback(
    (nodes: MindNodeRecord[]) => {
      if (nodes.length === 0) return;
      sendRaw({ type: 'node:upsert', nodes });
    },
    [sendRaw]
  );

  const emitNodesDelete = useCallback(
    (nodeIds: string[]) => {
      if (nodeIds.length === 0) return;
      sendRaw({ type: 'node:delete', nodeIds });
    },
    [sendRaw]
  );

  const emitBoardUpsert = useCallback(
    (items: WhiteboardItemRecord[]) => {
      if (items.length === 0) return;
      sendRaw({ type: 'board:upsert', items });
    },
    [sendRaw]
  );

  const emitBoardDelete = useCallback(
    (itemIds: string[]) => {
      if (itemIds.length === 0) return;
      sendRaw({ type: 'board:delete', itemIds });
    },
    [sendRaw]
  );

  const emitFlowUpsert = useCallback(
    (payload: {
      nodes?: ProcessFlowNodeRecord[];
      edges?: ProcessFlowEdgeRecord[];
      lanes?: ProcessFlowLaneRecord[];
    }) => {
      if (
        (!payload.nodes || payload.nodes.length === 0) &&
        (!payload.edges || payload.edges.length === 0) &&
        (!payload.lanes || payload.lanes.length === 0)
      ) {
        return;
      }
      sendRaw({ type: 'flow:upsert', ...payload });
    },
    [sendRaw]
  );

  const emitFlowDelete = useCallback(
    (payload: { nodeIds?: string[]; edgeIds?: string[]; laneIds?: string[] }) => {
      if (
        (!payload.nodeIds || payload.nodeIds.length === 0) &&
        (!payload.edgeIds || payload.edgeIds.length === 0) &&
        (!payload.laneIds || payload.laneIds.length === 0)
      ) {
        return;
      }
      sendRaw({ type: 'flow:delete', ...payload });
    },
    [sendRaw]
  );

  const emitMapMeta = useCallback(
    (patch: Partial<Pick<MindMapMeta, 'title' | 'theme' | 'layoutMode'>>) => {
      sendRaw({ type: 'map:meta', patch });
    },
    [sendRaw]
  );

  const emitSlideSync = useCallback(
    (payload: {
      pageId: string;
      paceLocked: boolean;
      laser?: { x: number; y: number } | null;
      stars?: number;
    }) => {
      sendRaw({ type: 'lesson:slide_sync', ...payload });
    },
    [sendRaw]
  );

  const remoteUsers = useMemo(() => users.filter((u) => u.clientId !== myClientId), [users, myClientId]);

  return {
    status,
    myClientId,
    users,
    remoteUsers,
    cursorStore,
    emitCursorMove,
    emitCursorLeave,
    emitNodeFocus,
    emitNodesUpsert,
    emitNodesDelete,
    emitBoardUpsert,
    emitBoardDelete,
    emitFlowUpsert,
    emitFlowDelete,
    emitMapMeta,
    emitSlideSync,
  };
}
