import type { ImportedMindMapPayload, ImportedTopicNode, LayoutMode, MindNodeRecord } from '../types/mindmap';
import { NODE_ICON_CATALOG } from './nodeIcons';

export const BRANCH_PALETTE = [
  { name: 'Cobalt', hex: '#3B82F6' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Crimson', hex: '#F43F5E' },
  { name: 'Violet', hex: '#8B5CF6' },
  { name: 'Emerald', hex: '#22C55E' },
  { name: 'Slate', hex: '#64748B' },
] as const;

export function createId(prefix = 'n'): string {
  const random = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36).slice(-4);
  return `${prefix}_${time}${random}`;
}

export function sanitizeExternalUrl(rawUrl: string | undefined): string | undefined {
  if (!rawUrl) return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function getDescendants(
  nodes: Record<string, MindNodeRecord>,
  rootId: string
): Set<string> {
  const result = new Set<string>();
  const queue: string[] = [rootId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const node of Object.values(nodes)) {
      if (node.parentId === current && !result.has(node.id)) {
        result.add(node.id);
        queue.push(node.id);
      }
    }
  }
  return result;
}

export function getHiddenNodeIds(nodes: Record<string, MindNodeRecord>): Set<string> {
  const children = new Map<string, string[]>();
  const collapsed: string[] = [];
  for (const node of Object.values(nodes)) {
    if (node.collapsed) collapsed.push(node.id);
    if (!node.parentId) continue;
    const siblings = children.get(node.parentId);
    if (siblings) siblings.push(node.id);
    else children.set(node.parentId, [node.id]);
  }

  const hidden = new Set<string>();
  const visited = new Set<string>();
  while (collapsed.length > 0) {
    const id = collapsed.pop()!;
    if (visited.has(id)) continue;
    visited.add(id);
    for (const child of children.get(id) ?? []) {
      hidden.add(child);
      collapsed.push(child);
    }
  }
  return hidden;
}

export function getVisibleLevelRange(
  nodes: Record<string, MindNodeRecord>,
  hiddenIds: ReadonlySet<string>,
  anchorId: string,
  target: string | number,
): string[] {
  const anchor = nodes[anchorId];
  if (!anchor || hiddenIds.has(anchorId)) return [];

  const targetNode = typeof target === 'string' ? nodes[target] : undefined;
  if (targetNode && hiddenIds.has(targetNode.id)) return [];
  if (targetNode?.id === anchorId) return [anchorId];

  const endY = typeof target === 'number' ? target : targetNode?.y;
  if (endY === undefined || !Number.isFinite(endY)) return [];
  const minY = Math.min(anchor.y, endY);
  const maxY = Math.max(anchor.y, endY);
  const direction = endY < anchor.y ? -1 : 1;
  const depths = getDepthMap(nodes);
  const endId = targetNode && depths[targetNode.id] === depths[anchorId] ? targetNode.id : undefined;

  const between = Object.values(nodes)
    .filter((node) =>
      node.id !== anchorId && node.id !== endId && !hiddenIds.has(node.id) &&
      depths[node.id] === depths[anchorId] && node.y >= minY && node.y <= maxY
    )
    .sort((a, b) => direction * (a.y - b.y) || a.x - b.x || a.order - b.order || a.id.localeCompare(b.id))
    .map((node) => node.id);

  return endId ? [anchorId, ...between, endId] : [anchorId, ...between];
}

export function getChildCountMap(nodes: Record<string, MindNodeRecord>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const node of Object.values(nodes)) {
    if (node.parentId) {
      counts[node.parentId] = (counts[node.parentId] || 0) + 1;
    }
  }
  return counts;
}

export function getDepthMap(nodes: Record<string, MindNodeRecord>): Record<string, number> {
  const depths: Record<string, number> = {};
  const compute = (id: string, visited = new Set<string>()): number => {
    if (depths[id] !== undefined) return depths[id];
    const node = nodes[id];
    if (!node || !node.parentId || visited.has(id)) {
      depths[id] = 0;
      return 0;
    }
    visited.add(id);
    const d = compute(node.parentId, visited) + 1;
    depths[id] = d;
    return d;
  };
  for (const id of Object.keys(nodes)) {
    compute(id);
  }
  return depths;
}

function estimateNodeWidth(node: MindNodeRecord, isRoot: boolean): number {
  const textLen = Math.max(10, node.text.length);
  const base = isRoot ? 168 : 132;
  const max = isRoot ? 268 : 244;
  return Math.min(max, Math.max(base, textLen * 7.6 + 58));
}

function estimateNodeHeight(node: MindNodeRecord, isRoot: boolean): number {
  const width = estimateNodeWidth(node, isRoot);
  const charsPerLine = Math.max(14, Math.floor((width - 48) / 7.5));
  const lines = Math.max(1, Math.ceil(Math.max(1, node.text.length) / charsPerLine));
  return (isRoot ? 56 : 44) + (lines - 1) * 20;
}

const SIBLING_VERTICAL_GAP = 28;
const COLUMN_HORIZONTAL_GAP = 54;

/**
 * Computes a MindMeister-style balanced or right-aligned tree layout.
 * Siblings at the same depth align cleanly one below another in vertical columns.
 * Note: Used with ReactFlow nodeOrigin={[0, 0.5]} so `y` is the exact vertical center.
 */
export function computeAutoLayout(
  sourceNodes: Record<string, MindNodeRecord>,
  mode: LayoutMode,
  measuredWidths?: Record<string, number>
): Record<string, MindNodeRecord> {
  if (mode === 'free') {
    return sourceNodes;
  }

  const next: Record<string, MindNodeRecord> = {};
  for (const [id, node] of Object.entries(sourceNodes)) {
    next[id] = { ...node };
  }

  const root = next['root'] || Object.values(next).find((n) => n.parentId === null);
  if (!root) return next;

  const getW = (n: MindNodeRecord, isRootNode = false) =>
    measuredWidths?.[n.id] || estimateNodeWidth(n, isRootNode);
  const getH = (n: MindNodeRecord, isRootNode = false) =>
    estimateNodeHeight(n, isRootNode);

  const rootWidth = getW(root, true);
  // With nodeOrigin={[0, 0.5]}, centering root horizontally means x = -rootWidth / 2
  root.x = -Math.round(rootWidth / 2);
  root.y = 0;
  root.side = 'center';

  const childrenMap: Record<string, MindNodeRecord[]> = {};
  for (const node of Object.values(next)) {
    if (node.parentId && next[node.parentId]) {
      if (!childrenMap[node.parentId]) childrenMap[node.parentId] = [];
      childrenMap[node.parentId].push(node);
    }
  }
  for (const list of Object.values(childrenMap)) {
    list.sort((a, b) => a.order - b.order);
  }

  const subtreeHeightCache: Record<string, number> = {};
  const getSubtreeHeight = (nodeId: string): number => {
    if (subtreeHeightCache[nodeId] !== undefined) return subtreeHeightCache[nodeId];
    const node = next[nodeId];
    const selfH = (node ? getH(node, node.id === root.id) : 44) + SIBLING_VERTICAL_GAP;
    const children = node && !node.collapsed ? childrenMap[nodeId] || [] : [];
    if (children.length === 0) {
      subtreeHeightCache[nodeId] = selfH;
      return selfH;
    }
    const sum = children.reduce((acc, child) => acc + getSubtreeHeight(child.id), 0);
    const height = Math.max(selfH, sum);
    subtreeHeightCache[nodeId] = height;
    return height;
  };

  const rootChildren = childrenMap[root.id] || [];
  const rightChildren: MindNodeRecord[] = [];
  const leftChildren: MindNodeRecord[] = [];

  const hasBothSides =
    rootChildren.some((c) => c.side === 'left') &&
    rootChildren.some((c) => c.side === 'right');

  rootChildren.forEach((child, idx) => {
    if (mode === 'right') {
      child.side = 'right';
      rightChildren.push(child);
    } else {
      const targetSide = hasBothSides
        ? child.side === 'left'
          ? 'left'
          : 'right'
        : idx % 2 === 0
        ? 'right'
        : 'left';
      child.side = targetSide;
      if (targetSide === 'left') leftChildren.push(child);
      else rightChildren.push(child);
    }
  });

  // Precompute max column widths per (side, depth) so siblings at the same depth align in a crisp column
  const maxDepthWidth: Record<string, number> = {};
  const collectColumnWidths = (
    list: MindNodeRecord[],
    side: 'left' | 'right',
    depth: number
  ) => {
    for (const node of list) {
      const key = `${side}:${depth}`;
      const w = getW(node, false);
      maxDepthWidth[key] = Math.max(maxDepthWidth[key] || 124, w);
      if (!node.collapsed) {
        collectColumnWidths(childrenMap[node.id] || [], side, depth + 1);
      }
    }
  };
  collectColumnWidths(rightChildren, 'right', 1);
  collectColumnWidths(leftChildren, 'left', 1);

  const getColumnAnchorX = (side: 'left' | 'right', depth: number): number => {
    if (side === 'right') {
      let x = root.x + rootWidth + COLUMN_HORIZONTAL_GAP;
      for (let d = 1; d < depth; d++) {
        x += (maxDepthWidth[`right:${d}`] || 148) + COLUMN_HORIZONTAL_GAP;
      }
      return x;
    } else {
      // Returns the right-edge X of column `depth` on the left side
      let rightEdgeX = root.x - COLUMN_HORIZONTAL_GAP;
      for (let d = 1; d < depth; d++) {
        rightEdgeX -= (maxDepthWidth[`left:${d}`] || 148) + COLUMN_HORIZONTAL_GAP;
      }
      return rightEdgeX;
    }
  };

  const layoutBranch = (
    nodesList: MindNodeRecord[],
    centerY: number,
    side: 'left' | 'right',
    depth: number
  ) => {
    if (nodesList.length === 0) return;
    const totalHeight = nodesList.reduce((acc, n) => acc + getSubtreeHeight(n.id), 0);
    let cursorY = centerY - totalHeight / 2;

    const anchorX = getColumnAnchorX(side, depth);

    for (const child of nodesList) {
      const h = getSubtreeHeight(child.id);
      const childCenterY = Math.round(cursorY + h / 2);
      const childW = getW(child, false);

      child.x = side === 'right' ? anchorX : Math.round(anchorX - childW);
      child.y = childCenterY;
      child.side = side;

      if (!child.collapsed) {
        const grandChildren = childrenMap[child.id] || [];
        for (const gc of grandChildren) {
          gc.side = side;
        }
        layoutBranch(grandChildren, childCenterY, side, depth + 1);
      }

      cursorY += h;
    }
  };

  layoutBranch(rightChildren, root.y, 'right', 1);
  layoutBranch(leftChildren, root.y, 'left', 1);

  return next;
}

export type MapTemplateId =
  | 'blank'
  | 'brainstorm'
  | 'roadmap'
  | 'userflow'
  | 'product'
  | 'retrospective';

export function buildTemplateNodes(
  templateId: MapTemplateId,
  title: string,
  uid: string
): Record<string, MindNodeRecord> {
  const now = Date.now();
  const makeNode = (
    id: string,
    parentId: string | null,
    text: string,
    color: string,
    order: number,
    opts?: {
      side?: 'center' | 'left' | 'right';
      icon?: string | null;
      shape?: 'rounded' | 'card' | 'underline';
    }
  ): MindNodeRecord => ({
    id,
    parentId,
    text,
    color,
    side: opts?.side ?? (parentId === null ? 'center' : 'right'),
    order,
    x: 0,
    y: 0,
    collapsed: false,
    icon: opts?.icon ?? null,
    shape: opts?.shape ?? (parentId === null || parentId === 'root' ? 'card' : 'underline'),
    updatedBy: uid,
    updatedAtMs: now,
  });

  if (templateId === 'product') {
    const raw: Record<string, MindNodeRecord> = {
      root: makeNode('root', null, title || 'Product Launch', '#3B82F6', 0),
      b1: makeNode('b1', 'root', 'Research & Audience', '#3B82F6', 0, { icon: 'idea' }),
      b1_1: makeNode('b1_1', 'b1', 'Customer interviews', '#3B82F6', 0),
      b1_2: makeNode('b1_2', 'b1', 'Core pain-point map', '#3B82F6', 1),
      b2: makeNode('b2', 'root', 'MVP Scope', '#14B8A6', 1, { icon: 'star' }),
      b2_1: makeNode('b2_1', 'b2', 'Core onboarding flow', '#14B8A6', 0),
      b2_2: makeNode('b2_2', 'b2', 'Billing & permissions', '#14B8A6', 1),
      b3: makeNode('b3', 'root', 'Go-to-Market', '#F59E0B', 2, { side: 'left', icon: 'flag' }),
      b3_1: makeNode('b3_1', 'b3', 'Launch page & waitlist', '#F59E0B', 0, { side: 'left' }),
      b3_2: makeNode('b3_2', 'b3', 'D7 retention metrics', '#F59E0B', 1, { side: 'left' }),
    };
    return computeAutoLayout(raw, 'right');
  }

  if (templateId === 'brainstorm') {
    const raw: Record<string, MindNodeRecord> = {
      root: makeNode('root', null, title || 'Brainstorming', '#4F46E5', 0, { icon: 'idea' }),
      c1: makeNode('c1', 'root', 'Quick Wins', '#22C55E', 0, { icon: 'check' }),
      c1_1: makeNode('c1_1', 'c1', 'Simplify first-run checklist', '#22C55E', 0),
      c1_2: makeNode('c1_2', 'c1', 'Add keyboard shortcuts', '#22C55E', 1),
      c2: makeNode('c2', 'root', 'Strategic Bets', '#8B5CF6', 1, { icon: 'rocket' }),
      c2_1: makeNode('c2_1', 'c2', 'Shared team templates', '#8B5CF6', 0),
      c2_2: makeNode('c2_2', 'c2', 'Live co-editing presence', '#8B5CF6', 1),
      c3: makeNode('c3', 'root', 'Wild Ideas', '#F59E0B', 2, { icon: 'sparkles' }),
      c3_1: makeNode('c3_1', 'c3', 'Voice-to-branch capture', '#F59E0B', 0),
      c3_2: makeNode('c3_2', 'c3', 'Interactive presentation mode', '#F59E0B', 1),
      c4: makeNode('c4', 'root', 'Risks & Constraints', '#F43F5E', 3, { icon: 'alert' }),
      c4_1: makeNode('c4_1', 'c4', 'Scope creep in Q2', '#F43F5E', 0),
      c4_2: makeNode('c4_2', 'c4', 'Mobile viewport performance', '#F43F5E', 1),
    };
    return computeAutoLayout(raw, 'balanced');
  }

  if (templateId === 'roadmap') {
    const raw: Record<string, MindNodeRecord> = {
      root: makeNode('root', null, title || 'Project Roadmap', '#2563EB', 0, { icon: 'flag' }),
      q1: makeNode('q1', 'root', 'Q1 · Foundation', '#3B82F6', 0, { icon: 'layers' }),
      q1_1: makeNode('q1_1', 'q1', 'Discovery & user specs', '#3B82F6', 0),
      q1_2: makeNode('q1_2', 'q1', 'Core data architecture', '#3B82F6', 1),
      q1_3: makeNode('q1_3', 'q1', 'Design system tokens', '#3B82F6', 2),
      q2: makeNode('q2', 'root', 'Q2 · Beta Release', '#14B8A6', 1, { icon: 'rocket' }),
      q2_1: makeNode('q2_1', 'q2', 'Private beta rollout', '#14B8A6', 0),
      q2_2: makeNode('q2_2', 'q2', 'Performance benchmarks', '#14B8A6', 1),
      q2_3: makeNode('q2_3', 'q2', 'Customer feedback triage', '#14B8A6', 2),
      q3: makeNode('q3', 'root', 'Q3 · General Launch', '#8B5CF6', 2, { icon: 'star' }),
      q3_1: makeNode('q3_1', 'q3', 'Public launch campaign', '#8B5CF6', 0),
      q3_2: makeNode('q3_2', 'q3', 'Team roles & permissions', '#8B5CF6', 1),
      kpi: makeNode('kpi', 'root', 'Success Metrics', '#F59E0B', 3, { icon: 'target' }),
      kpi_1: makeNode('kpi_1', 'kpi', 'Weekly active teams', '#F59E0B', 0),
      kpi_2: makeNode('kpi_2', 'kpi', 'Activation rate > 45%', '#F59E0B', 1),
    };
    return computeAutoLayout(raw, 'right');
  }

  if (templateId === 'userflow') {
    const raw: Record<string, MindNodeRecord> = {
      root: makeNode('root', null, title || 'User Flow', '#0D9488', 0, { icon: 'compass' }),
      s1: makeNode('s1', 'root', '1. Entry & Discovery', '#3B82F6', 0, { icon: 'globe' }),
      s1_1: makeNode('s1_1', 's1', 'Landing value proposition', '#3B82F6', 0),
      s1_2: makeNode('s1_2', 's1', 'Sign-up / SSO trigger', '#3B82F6', 1),
      s2: makeNode('s2', 'root', '2. Onboarding', '#14B8A6', 1, { icon: 'check' }),
      s2_1: makeNode('s2_1', 's2', 'Select workspace goal', '#14B8A6', 0),
      s2_2: makeNode('s2_2', 's2', 'Choose starter template', '#14B8A6', 1),
      s2_3: makeNode('s2_3', 's2', 'Invite first collaborator', '#14B8A6', 2),
      s3: makeNode('s3', 'root', '3. Core Action Loop', '#8B5CF6', 2, { icon: 'zap' }),
      s3_1: makeNode('s3_1', 's3', 'Create & organize board', '#8B5CF6', 0),
      s3_2: makeNode('s3_2', 's3', 'Real-time co-editing', '#8B5CF6', 1),
      s3_3: makeNode('s3_3', 's3', 'Share link or export', '#8B5CF6', 2),
      s4: makeNode('s4', 'root', '4. Edge & Error States', '#F43F5E', 3, { icon: 'alert' }),
      s4_1: makeNode('s4_1', 's4', 'Expired invite recovery', '#F43F5E', 0),
      s4_2: makeNode('s4_2', 's4', 'Viewer read-only banner', '#F43F5E', 1),
    };
    return computeAutoLayout(raw, 'right');
  }

  if (templateId === 'retrospective') {
    const raw: Record<string, MindNodeRecord> = {
      root: makeNode('root', null, title || 'Sprint Retrospective', '#7C3AED', 0, { icon: 'users' }),
      r1: makeNode('r1', 'root', 'Went Well', '#22C55E', 0, { icon: 'thumbs-up' }),
      r1_1: makeNode('r1_1', 'r1', 'Smooth release cadence', '#22C55E', 0),
      r1_2: makeNode('r1_2', 'r1', 'Clear design handoff', '#22C55E', 1),
      r2: makeNode('r2', 'root', 'Needs Improvement', '#F59E0B', 1, { icon: 'wrench' }),
      r2_1: makeNode('r2_1', 'r2', 'Earlier QA involvement', '#F59E0B', 0),
      r2_2: makeNode('r2_2', 'r2', 'Reduce meeting overlap', '#F59E0B', 1),
      r3: makeNode('r3', 'root', 'Action Items', '#3B82F6', 2, { icon: 'target' }),
      r3_1: makeNode('r3_1', 'r3', 'Assign sprint owners', '#3B82F6', 0),
      r3_2: makeNode('r3_2', 'r3', 'Automate smoke checks', '#3B82F6', 1),
    };
    return computeAutoLayout(raw, 'balanced');
  }

  return computeAutoLayout(
    {
      root: {
        id: 'root',
        parentId: null,
        text: title || 'Central Idea',
        color: '#3B82F6',
        side: 'center',
        order: 0,
        x: 0,
        y: 0,
        collapsed: false,
        shape: 'card',
        updatedBy: uid,
        updatedAtMs: now,
      },
    },
    'right'
  );
}

export function exportMindMapToMarkdown(
  title: string,
  nodes: Record<string, MindNodeRecord>
): string {
  const lines: string[] = [`# ${title}`, ''];
  const childrenMap: Record<string, MindNodeRecord[]> = {};
  for (const node of Object.values(nodes)) {
    const key = node.parentId || '__root__';
    if (!childrenMap[key]) childrenMap[key] = [];
    childrenMap[key].push(node);
  }
  for (const list of Object.values(childrenMap)) {
    list.sort((a, b) => a.order - b.order);
  }

  const root = nodes['root'] || (childrenMap['__root__'] && childrenMap['__root__'][0]);
  if (!root) return lines.join('\n');

  const walk = (node: MindNodeRecord, depth: number) => {
    if (depth === 0) {
      lines.push(`## ${node.text}`);
    } else {
      const indent = '  '.repeat(depth - 1);
      lines.push(`${indent}- ${node.text}`);
    }
    if (node.note) {
      const indent = '  '.repeat(Math.max(0, depth));
      lines.push(`${indent}> ${node.note.replace(/\n/g, ' ')}`);
    }
    if (node.link) {
      const indent = '  '.repeat(Math.max(0, depth));
      lines.push(`${indent}Link: ${node.link}`);
    }
    for (const child of childrenMap[node.id] || []) {
      walk(child, depth + 1);
    }
  };

  walk(root, 0);
  return lines.join('\n');
}

const VALID_ICON_IDS = new Set(NODE_ICON_CATALOG.map((item) => item.id));
const MAX_IMPORTED_NODES = 450;

export function buildNodesFromImportedTree(
  payload: ImportedMindMapPayload,
  uid: string
): Record<string, MindNodeRecord> {
  const now = Date.now();
  const rootTitle = (payload.title || 'Imported Mind Map').trim().slice(0, 300) || 'Imported Mind Map';
  const nodes: Record<string, MindNodeRecord> = {
    root: {
      id: 'root',
      parentId: null,
      text: rootTitle,
      color: '#3B82F6',
      fillColor: null,
      side: 'center',
      order: 0,
      x: 0,
      y: 0,
      collapsed: false,
      link: sanitizeExternalUrl(payload.sourceUrl),
      shape: 'rounded',
      updatedBy: uid,
      updatedAtMs: now,
    },
  };

  let count = 1;

  // Breadth-first insertion keeps the highest-level structure intact if capped at MAX_IMPORTED_NODES
  const queue: Array<{
    parentId: string;
    items: ImportedTopicNode[];
    inheritedColor: string | null;
    depth: number;
  }> = [
    {
      parentId: 'root',
      items: Array.isArray(payload.branches) ? payload.branches : [],
      inheritedColor: null,
      depth: 1,
    },
  ];

  while (queue.length > 0 && count < MAX_IMPORTED_NODES) {
    const current = queue.shift()!;
    current.items.forEach((item, index) => {
      if (count >= MAX_IMPORTED_NODES) return;
      const cleanText = (item.text || '').trim().slice(0, 300);
      if (!cleanText) return;

      const paletteColor = BRANCH_PALETTE[index % BRANCH_PALETTE.length].hex;
      const explicitColor =
        typeof item.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(item.color)
          ? item.color
          : null;
      const nodeColor =
        explicitColor ||
        (current.depth === 1 ? paletteColor : current.inheritedColor || '#3B82F6');

      const nodeId = createId('imp');
      const cleanIcon =
        typeof item.icon === 'string' && VALID_ICON_IDS.has(item.icon) ? item.icon : null;
      const cleanNote =
        typeof item.note === 'string' && item.note.trim()
          ? item.note.trim().slice(0, 2000)
          : undefined;
      const cleanLink = sanitizeExternalUrl(item.link);

      nodes[nodeId] = {
        id: nodeId,
        parentId: current.parentId,
        text: cleanText,
        color: nodeColor,
        fillColor: null,
        side: 'right',
        order: index,
        x: 0,
        y: 0,
        collapsed: false,
        ...(cleanNote ? { note: cleanNote } : {}),
        ...(cleanLink ? { link: cleanLink } : {}),
        ...(cleanIcon ? { icon: cleanIcon } : {}),
        shape: 'rounded',
        updatedBy: uid,
        updatedAtMs: now,
      };
      count += 1;

      if (Array.isArray(item.children) && item.children.length > 0) {
        queue.push({
          parentId: nodeId,
          items: item.children,
          inheritedColor: nodeColor,
          depth: current.depth + 1,
        });
      }
    });
  }

  return computeAutoLayout(nodes, 'right');
}

