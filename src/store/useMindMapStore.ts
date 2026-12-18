import { create } from 'zustand';
import type { MindNodeRecord } from '../types/mindmap';

function sameNode(previous: MindNodeRecord, next: MindNodeRecord): boolean {
  const fields = Object.keys(next) as (keyof MindNodeRecord)[];
  return fields.length === Object.keys(previous).length &&
    fields.every((field) => previous[field] === next[field]);
}

interface MindMapStoreState {
  nodes: Record<string, MindNodeRecord>;
  selectedNodeId: string | null;
  editingNodeId: string | null;
  undoStack: Record<string, MindNodeRecord>[];
  redoStack: Record<string, MindNodeRecord>[];
  setNodesFromCloud: (nodes: Record<string, MindNodeRecord>) => void;
  applyLocalNodes: (
    nextNodes: Record<string, MindNodeRecord>,
    recordUndo?: boolean
  ) => void;
  applyRemoteUpserts: (incoming: MindNodeRecord[]) => void;
  applyRemoteDeletes: (nodeIds: string[]) => void;
  setSelectedNodeId: (id: string | null) => void;
  setEditingNodeId: (id: string | null) => void;
  undo: () => Record<string, MindNodeRecord> | null;
  redo: () => Record<string, MindNodeRecord> | null;
  reset: () => void;
}

export const useMindMapStore = create<MindMapStoreState>((set, get) => ({
  nodes: {},
  selectedNodeId: 'root',
  editingNodeId: null,
  undoStack: [],
  redoStack: [],

  setNodesFromCloud: (cloudNodes) => {
    const { editingNodeId, nodes: currentNodes } = get();
    const merged: Record<string, MindNodeRecord> = {};
    const incoming = Object.entries(cloudNodes);
    let changed = incoming.length !== Object.keys(currentNodes).length;
    for (const [id, node] of incoming) {
      const previous = currentNodes[id];
      const next = previous && editingNodeId === id
        ? { ...node, text: previous.text }
        : node;
      if (previous && sameNode(previous, next)) {
        merged[id] = previous;
      } else {
        merged[id] = next;
        changed = true;
      }
    }
    if (changed) set({ nodes: merged });
  },

  applyLocalNodes: (nextNodes, recordUndo = true) => {
    const { nodes: prevNodes, undoStack } = get();
    if (recordUndo && Object.keys(prevNodes).length > 0) {
      const nextUndo = [...undoStack.slice(-39), prevNodes];
      set({
        nodes: nextNodes,
        undoStack: nextUndo,
        redoStack: [],
      });
    } else {
      set({ nodes: nextNodes });
    }
  },

  applyRemoteUpserts: (incoming) => {
    const { nodes, editingNodeId } = get();
    let next: Record<string, MindNodeRecord> | undefined;
    for (const item of incoming) {
      const previous = (next ?? nodes)[item.id];
      const updated = previous && editingNodeId === item.id ? { ...item, text: previous.text } : item;
      if (previous && sameNode(previous, updated)) continue;
      next ??= { ...nodes };
      next[item.id] = updated;
    }
    if (next) set({ nodes: next });
  },

  applyRemoteDeletes: (nodeIds) => {
    const { nodes, selectedNodeId, editingNodeId } = get();
    const next = { ...nodes };
    let changed = false;
    for (const id of nodeIds) {
      if (id !== 'root' && next[id]) {
        delete next[id];
        changed = true;
      }
    }
    if (changed) {
      set({
        nodes: next,
        selectedNodeId:
          selectedNodeId && !next[selectedNodeId] ? 'root' : selectedNodeId,
        editingNodeId:
          editingNodeId && !next[editingNodeId] ? null : editingNodeId,
      });
    }
  },

  setSelectedNodeId: (id) => set({ selectedNodeId: id }),
  setEditingNodeId: (id) => set({ editingNodeId: id }),

  undo: () => {
    const { undoStack, redoStack, nodes } = get();
    if (undoStack.length === 0) return null;
    const previous = undoStack[undoStack.length - 1];
    set({
      nodes: previous,
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack.slice(-39), nodes],
    });
    return previous;
  },

  redo: () => {
    const { undoStack, redoStack, nodes } = get();
    if (redoStack.length === 0) return null;
    const next = redoStack[redoStack.length - 1];
    set({
      nodes: next,
      undoStack: [...undoStack.slice(-39), nodes],
      redoStack: redoStack.slice(0, -1),
    });
    return next;
  },

  reset: () =>
    set({
      nodes: {},
      selectedNodeId: 'root',
      editingNodeId: null,
      undoStack: [],
      redoStack: [],
    }),
}));
