import type {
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
} from '../types/mindmap';
import { createId } from './mindmapLayout';

export type ProcessFlowTemplateId = 'starter' | 'blank';

export interface ProcessFlowPoint {
  x: number;
  y: number;
}

export interface AlignmentGuide {
  orientation: 'v' | 'h';
  pos: number;
  start: number;
  end: number;
}

export interface OrthogonalRouteResult {
  path: string;
  labelPoint: ProcessFlowPoint;
  points: ProcessFlowPoint[];
}

export const PROCESS_FLOW_ACCENT_COLORS = [
  '#4F46E5', // Indigo
  '#0D9488', // Teal
  '#0284C7', // Sky
  '#D97706', // Amber
  '#E11D48', // Rose
  '#7C3AED', // Violet
  '#059669', // Emerald
  '#475569', // Slate
] as const;

export const PROCESS_FLOW_LANE_COLORS = [
  '#4F46E5',
  '#0D9488',
  '#0284C7',
  '#D97706',
  '#7C3AED',
  '#E11D48',
  '#059669',
  '#64748B',
] as const;

export const EVENT_VARIANT_META: Record<
  ProcessFlowEventVariant,
  { label: string; shortLabel: string; description: string; defaultColor: string }
> = {
  start: {
    label: 'Start Event',
    shortLabel: 'Start',
    description: 'Marks where a process begins',
    defaultColor: '#10B981',
  },
  intermediate: {
    label: 'Milestone / Timer',
    shortLabel: 'Milestone',
    description: 'Marks a checkpoint, wait, or signal',
    defaultColor: '#D97706',
  },
  end: {
    label: 'End Event',
    shortLabel: 'End',
    description: 'Marks a completed process outcome',
    defaultColor: '#E11D48',
  },
};

export const TASK_VARIANT_META: Record<
  ProcessFlowTaskVariant,
  { label: string; shortLabel: string; description: string; defaultColor: string }
> = {
  default: {
    label: 'Task',
    shortLabel: 'Task',
    description: 'General work step or activity',
    defaultColor: '#4F46E5',
  },
  user: {
    label: 'User Task',
    shortLabel: 'User',
    description: 'Action performed by a team member',
    defaultColor: '#0284C7',
  },
  service: {
    label: 'Automated Step',
    shortLabel: 'Auto',
    description: 'System, API, or automated job',
    defaultColor: '#0D9488',
  },
  subprocess: {
    label: 'Sub-process',
    shortLabel: 'Sub-flow',
    description: 'Grouped multi-step workflow stage',
    defaultColor: '#7C3AED',
  },
};

export const GATEWAY_VARIANT_META: Record<
  ProcessFlowGatewayVariant,
  { label: string; shortLabel: string; symbol: string; description: string; defaultColor: string }
> = {
  exclusive: {
    label: 'Decision (XOR)',
    shortLabel: 'Decision',
    symbol: '×',
    description: 'Routes flow down one matching path',
    defaultColor: '#D97706',
  },
  parallel: {
    label: 'Parallel (AND)',
    shortLabel: 'Parallel',
    symbol: '+',
    description: 'Splits or joins concurrent paths',
    defaultColor: '#4F46E5',
  },
  inclusive: {
    label: 'Inclusive (OR)',
    shortLabel: 'Multi-path',
    symbol: '○',
    description: 'Allows one or more active paths',
    defaultColor: '#0D9488',
  },
};

export const EDGE_KIND_META: Record<
  ProcessFlowEdgeKind,
  { label: string; description: string }
> = {
  sequence: {
    label: 'Sequence',
    description: 'Standard directional process flow',
  },
  conditional: {
    label: 'Conditional',
    description: 'Branch taken when a condition holds',
  },
  association: {
    label: 'Note Link',
    description: 'Dashed reference to a note or rule',
  },
};

export function getDefaultNodeSize(kind: ProcessFlowNodeKind): { width: number; height: number } {
  switch (kind) {
    case 'event':
      return { width: 64, height: 64 };
    case 'gateway':
      return { width: 76, height: 76 };
    case 'annotation':
      return { width: 224, height: 84 };
    case 'task':
    default:
      return { width: 196, height: 78 };
  }
}

export function getDefaultNodeLabel(kind: ProcessFlowNodeKind, variant: ProcessFlowNodeVariant): string {
  if (kind === 'event') {
    if (variant === 'start') return 'Start';
    if (variant === 'intermediate') return 'Checkpoint';
    return 'End';
  }
  if (kind === 'gateway') {
    if (variant === 'parallel') return 'Run in Parallel';
    if (variant === 'inclusive') return 'Check Options';
    return 'Approved?';
  }
  if (kind === 'annotation') {
    return 'Add business rule, owner, or SLA note...';
  }
  if (variant === 'user') return 'Review Step';
  if (variant === 'service') return 'Automated Action';
  if (variant === 'subprocess') return 'Sub-process';
  return 'New Task';
}

export function getDefaultNodeColor(kind: ProcessFlowNodeKind, variant: ProcessFlowNodeVariant): string {
  if (kind === 'event') {
    return EVENT_VARIANT_META[(variant as ProcessFlowEventVariant) || 'start']?.defaultColor ?? '#10B981';
  }
  if (kind === 'gateway') {
    return (
      GATEWAY_VARIANT_META[(variant as ProcessFlowGatewayVariant) || 'exclusive']?.defaultColor ??
      '#D97706'
    );
  }
  if (kind === 'annotation') {
    return '#64748B';
  }
  return TASK_VARIANT_META[(variant as ProcessFlowTaskVariant) || 'default']?.defaultColor ?? '#4F46E5';
}

export const ALL_PORTS: readonly ProcessFlowPort[] = ['top', 'right', 'bottom', 'left'] as const;

export function getPortNormal(port: ProcessFlowPort): ProcessFlowPoint {
  switch (port) {
    case 'top':
      return { x: 0, y: -1 };
    case 'right':
      return { x: 1, y: 0 };
    case 'bottom':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
  }
}

export function getNodePortPoint(node: ProcessFlowNodeRecord, port: ProcessFlowPort): ProcessFlowPoint {
  switch (port) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
  }
}

export function chooseBestPorts(
  source: ProcessFlowNodeRecord,
  target: ProcessFlowNodeRecord
): { sourcePort: ProcessFlowPort; targetPort: ProcessFlowPort } {
  const sCx = source.x + source.width / 2;
  const sCy = source.y + source.height / 2;
  const tCx = target.x + target.width / 2;
  const tCy = target.y + target.height / 2;
  const dx = tCx - sCx;
  const dy = tCy - sCy;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourcePort: 'right', targetPort: 'left' }
      : { sourcePort: 'left', targetPort: 'right' };
  }
  return dy >= 0
    ? { sourcePort: 'bottom', targetPort: 'top' }
    : { sourcePort: 'top', targetPort: 'bottom' };
}

export function findClosestSnapPort(
  point: ProcessFlowPoint,
  nodes: ProcessFlowNodeRecord[],
  excludeNodeId?: string,
  snapRadius = 38
): { nodeId: string; port: ProcessFlowPort; point: ProcessFlowPoint } | null {
  let best: { nodeId: string; port: ProcessFlowPort; point: ProcessFlowPoint; dist: number } | null =
    null;

  for (const node of nodes) {
    if (excludeNodeId && node.id === excludeNodeId) continue;

    // Also allow generous magnetic snap when hovering anywhere inside the target node
    const insideNode =
      point.x >= node.x - 14 &&
      point.x <= node.x + node.width + 14 &&
      point.y >= node.y - 14 &&
      point.y <= node.y + node.height + 14;

    for (const port of ALL_PORTS) {
      const pt = getNodePortPoint(node, port);
      const dist = Math.hypot(point.x - pt.x, point.y - pt.y);
      const effectiveThreshold = insideNode ? Math.max(snapRadius, Math.max(node.width, node.height)) : snapRadius;
      if (dist <= effectiveThreshold && (!best || dist < best.dist)) {
        best = { nodeId: node.id, port, point: pt, dist };
      }
    }
  }

  return best ? { nodeId: best.nodeId, port: best.port, point: best.point } : null;
}

function simplifyOrthogonalPoints(raw: ProcessFlowPoint[]): ProcessFlowPoint[] {
  const deduped: ProcessFlowPoint[] = [];
  for (const pt of raw) {
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.5) {
      deduped.push({ x: Math.round(pt.x * 10) / 10, y: Math.round(pt.y * 10) / 10 });
    }
  }
  if (deduped.length <= 2) return deduped;

  const cleaned: ProcessFlowPoint[] = [deduped[0]];
  for (let i = 1; i < deduped.length - 1; i++) {
    const a = cleaned[cleaned.length - 1];
    const b = deduped[i];
    const c = deduped[i + 1];
    const sameX = Math.abs(a.x - b.x) < 0.8 && Math.abs(b.x - c.x) < 0.8;
    const sameY = Math.abs(a.y - b.y) < 0.8 && Math.abs(b.y - c.y) < 0.8;
    if (!sameX && !sameY) {
      cleaned.push(b);
    }
  }
  cleaned.push(deduped[deduped.length - 1]);
  return cleaned;
}

function buildRoundedPolylineSvgPath(points: ProcessFlowPoint[], cornerRadius = 11): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(cornerRadius, d1 / 2, d2 / 2);

    if (r < 1) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const p1x = curr.x - ((curr.x - prev.x) / d1) * r;
    const p1y = curr.y - ((curr.y - prev.y) / d1) * r;
    const p2x = curr.x + ((next.x - curr.x) / d2) * r;
    const p2y = curr.y + ((next.y - curr.y) / d2) * r;
    d += ` L ${p1x.toFixed(1)} ${p1y.toFixed(1)} Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function findLabelMidpoint(points: ProcessFlowPoint[]): ProcessFlowPoint {
  if (points.length === 0) return { x: 0, y: 0 };
  if (points.length === 1) return points[0];

  // Prefer the midpoint of the longest interior segment (or longest overall if only 2 segments)
  let bestIdx = 0;
  let bestScore = -1;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    const isInterior = points.length >= 4 && i > 0 && i < points.length - 2;
    const score = len * (isInterior ? 1.35 : 1);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  const a = points[bestIdx];
  const b = points[bestIdx + 1];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Computes a clean, rounded-corner orthogonal (Manhattan) connector path between
 * two anchored ports, automatically handling forward, perpendicular, and backward loops.
 */
export function computeOrthogonalEdgePath(
  start: ProcessFlowPoint,
  sourcePort: ProcessFlowPort,
  end: ProcessFlowPoint,
  targetPort: ProcessFlowPort
): OrthogonalRouteResult {
  const stub = 28;
  const sNorm = getPortNormal(sourcePort);
  const tNorm = getPortNormal(targetPort);

  const p1: ProcessFlowPoint = {
    x: start.x + sNorm.x * stub,
    y: start.y + sNorm.y * stub,
  };
  const p2: ProcessFlowPoint = {
    x: end.x + tNorm.x * stub,
    y: end.y + tNorm.y * stub,
  };

  const sHoriz = sourcePort === 'left' || sourcePort === 'right';
  const tHoriz = targetPort === 'left' || targetPort === 'right';

  const raw: ProcessFlowPoint[] = [start, p1];

  if (sHoriz && tHoriz) {
    // Same-axis horizontal ports (right->left, left->right, right->right, left->left)
    const forwardRight = sourcePort === 'right' && targetPort === 'left' && p1.x <= p2.x;
    const forwardLeft = sourcePort === 'left' && targetPort === 'right' && p1.x >= p2.x;

    if (forwardRight || forwardLeft) {
      const midX = (p1.x + p2.x) / 2;
      raw.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    } else if (sourcePort === targetPort) {
      const outerX = sourcePort === 'right' ? Math.max(p1.x, p2.x) : Math.min(p1.x, p2.x);
      raw.push({ x: outerX, y: p1.y }, { x: outerX, y: p2.y });
    } else {
      // Backward loop: step vertically to clear the nodes cleanly
      const deltaY = end.y - start.y;
      const midY =
        Math.abs(deltaY) > 72
          ? (start.y + end.y) / 2
          : Math.max(start.y, end.y) + 74;
      raw.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    }
  } else if (!sHoriz && !tHoriz) {
    // Same-axis vertical ports (bottom->top, top->bottom, etc.)
    const forwardDown = sourcePort === 'bottom' && targetPort === 'top' && p1.y <= p2.y;
    const forwardUp = sourcePort === 'top' && targetPort === 'bottom' && p1.y >= p2.y;

    if (forwardDown || forwardUp) {
      const midY = (p1.y + p2.y) / 2;
      raw.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    } else if (sourcePort === targetPort) {
      const outerY = sourcePort === 'bottom' ? Math.max(p1.y, p2.y) : Math.min(p1.y, p2.y);
      raw.push({ x: p1.x, y: outerY }, { x: p2.x, y: outerY });
    } else {
      const deltaX = end.x - start.x;
      const midX =
        Math.abs(deltaX) > 96
          ? (start.x + end.x) / 2
          : Math.min(start.x, end.x) - 84;
      raw.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    }
  } else if (sHoriz && !tHoriz) {
    // Horizontal start -> Vertical end
    const goingTowardTargetX =
      (sourcePort === 'right' && p2.x >= p1.x) || (sourcePort === 'left' && p2.x <= p1.x);
    const approachingFromClearSideY =
      (targetPort === 'top' && p1.y <= p2.y) || (targetPort === 'bottom' && p1.y >= p2.y);

    if (goingTowardTargetX && approachingFromClearSideY) {
      raw.push({ x: p2.x, y: p1.y });
    } else {
      const midY = (p1.y + p2.y) / 2;
      raw.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    }
  } else {
    // Vertical start -> Horizontal end
    const goingTowardTargetY =
      (sourcePort === 'bottom' && p2.y >= p1.y) || (sourcePort === 'top' && p2.y <= p1.y);
    const approachingFromClearSideX =
      (targetPort === 'left' && p1.x <= p2.x) || (targetPort === 'right' && p1.x >= p2.x);

    if (goingTowardTargetY && approachingFromClearSideX) {
      raw.push({ x: p1.x, y: p2.y });
    } else {
      const midX = (p1.x + p2.x) / 2;
      raw.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    }
  }

  raw.push(p2, end);
  const points = simplifyOrthogonalPoints(raw);
  const path = buildRoundedPolylineSvgPath(points, 11);
  const labelPoint = findLabelMidpoint(points);
  return { path, labelPoint, points };
}

/**
 * Detects horizontal/vertical magnetic alignment with nearby nodes while dragging.
 */
export function computeAlignmentGuides(
  draggingId: string,
  draftX: number,
  draftY: number,
  width: number,
  height: number,
  otherNodes: ProcessFlowNodeRecord[],
  threshold = 7
): { x: number; y: number; guides: AlignmentGuide[] } {
  let snappedX = draftX;
  let snappedY = draftY;
  let bestDx = threshold + 1;
  let bestDy = threshold + 1;
  let bestVGuide: AlignmentGuide | null = null;
  let bestHGuide: AlignmentGuide | null = null;

  const dCx = draftX + width / 2;
  const dCy = draftY + height / 2;

  for (const node of otherNodes) {
    if (node.id === draggingId) continue;
    const nCx = node.x + node.width / 2;
    const nCy = node.y + node.height / 2;

    // Vertical alignment (center-to-center or left-to-left)
    const vPairs = [
      { diff: nCx - dCx, pos: nCx },
      { diff: node.x - draftX, pos: node.x },
    ];
    for (const pair of vPairs) {
      const abs = Math.abs(pair.diff);
      if (abs <= threshold && abs < bestDx) {
        bestDx = abs;
        snappedX = draftX + pair.diff;
        bestVGuide = {
          orientation: 'v',
          pos: pair.pos,
          start: Math.min(draftY, node.y) - 24,
          end: Math.max(draftY + height, node.y + node.height) + 24,
        };
      }
    }

    // Horizontal alignment (center-to-center or top-to-top)
    const hPairs = [
      { diff: nCy - dCy, pos: nCy },
      { diff: node.y - draftY, pos: node.y },
    ];
    for (const pair of hPairs) {
      const abs = Math.abs(pair.diff);
      if (abs <= threshold && abs < bestDy) {
        bestDy = abs;
        snappedY = draftY + pair.diff;
        bestHGuide = {
          orientation: 'h',
          pos: pair.pos,
          start: Math.min(draftX, node.x) - 24,
          end: Math.max(draftX + width, node.x + node.width) + 24,
        };
      }
    }
  }

  const guides: AlignmentGuide[] = [];
  if (bestVGuide) guides.push(bestVGuide);
  if (bestHGuide) guides.push(bestHGuide);

  return { x: snappedX, y: snappedY, guides };
}

export function buildProcessFlowTemplate(
  templateId: ProcessFlowTemplateId,
  _title: string,
  uid: string
): {
  nodes: Record<string, ProcessFlowNodeRecord>;
  edges: Record<string, ProcessFlowEdgeRecord>;
  lanes: Record<string, ProcessFlowLaneRecord>;
} {
  if (templateId === 'blank') {
    return { nodes: {}, edges: {}, lanes: {} };
  }

  const now = Date.now();
  const laneReqId = createId('lane');
  const laneOpsId = createId('lane');

  const startId = createId('fn');
  const reviewId = createId('fn');
  const decisionId = createId('fn');
  const fulfillId = createId('fn');
  const reviseId = createId('fn');
  const endId = createId('fn');
  const noteId = createId('fn');

  const lanes: Record<string, ProcessFlowLaneRecord> = {
    [laneReqId]: {
      id: laneReqId,
      title: 'Requester',
      x: 40,
      y: 48,
      width: 1120,
      height: 204,
      color: '#0284C7',
      order: 0,
      updatedBy: uid,
      updatedAtMs: now,
    },
    [laneOpsId]: {
      id: laneOpsId,
      title: 'Operations Team',
      x: 40,
      y: 252,
      width: 1120,
      height: 224,
      color: '#4F46E5',
      order: 1,
      updatedBy: uid,
      updatedAtMs: now,
    },
  };

  const nodes: Record<string, ProcessFlowNodeRecord> = {
    [startId]: {
      id: startId,
      kind: 'event',
      variant: 'start',
      label: 'Request Submitted',
      x: 132,
      y: 118,
      width: 64,
      height: 64,
      color: '#10B981',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [reviewId]: {
      id: reviewId,
      kind: 'task',
      variant: 'user',
      label: 'Review Request',
      description: 'Verify scope, budget, and required inputs',
      x: 288,
      y: 318,
      width: 196,
      height: 78,
      color: '#4F46E5',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [decisionId]: {
      id: decisionId,
      kind: 'gateway',
      variant: 'exclusive',
      label: 'Approved?',
      x: 564,
      y: 319,
      width: 76,
      height: 76,
      color: '#D97706',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [fulfillId]: {
      id: fulfillId,
      kind: 'task',
      variant: 'service',
      label: 'Process & Notify',
      description: 'Execute delivery and send confirmation',
      x: 742,
      y: 318,
      width: 196,
      height: 78,
      color: '#0D9488',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [reviseId]: {
      id: reviseId,
      kind: 'task',
      variant: 'user',
      label: 'Update Details',
      description: 'Address feedback and resubmit',
      x: 504,
      y: 111,
      width: 196,
      height: 78,
      color: '#0284C7',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [endId]: {
      id: endId,
      kind: 'event',
      variant: 'end',
      label: 'Completed',
      x: 1030,
      y: 325,
      width: 64,
      height: 64,
      color: '#E11D48',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [noteId]: {
      id: noteId,
      kind: 'annotation',
      variant: 'note',
      label: 'Target SLA: review incoming requests within 24 hours.',
      x: 806,
      y: 104,
      width: 234,
      height: 82,
      color: '#64748B',
      updatedBy: uid,
      updatedAtMs: now,
    },
  };

  const e1 = createId('fe');
  const e2 = createId('fe');
  const e3 = createId('fe');
  const e4 = createId('fe');
  const e5 = createId('fe');
  const e6 = createId('fe');
  const e7 = createId('fe');

  const edges: Record<string, ProcessFlowEdgeRecord> = {
    [e1]: {
      id: e1,
      sourceId: startId,
      sourcePort: 'bottom',
      targetId: reviewId,
      targetPort: 'left',
      kind: 'sequence',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [e2]: {
      id: e2,
      sourceId: reviewId,
      sourcePort: 'right',
      targetId: decisionId,
      targetPort: 'left',
      kind: 'sequence',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [e3]: {
      id: e3,
      sourceId: decisionId,
      sourcePort: 'right',
      targetId: fulfillId,
      targetPort: 'left',
      kind: 'conditional',
      label: 'Yes',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [e4]: {
      id: e4,
      sourceId: decisionId,
      sourcePort: 'top',
      targetId: reviseId,
      targetPort: 'bottom',
      kind: 'conditional',
      label: 'Needs edits',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [e5]: {
      id: e5,
      sourceId: reviseId,
      sourcePort: 'left',
      targetId: reviewId,
      targetPort: 'top',
      kind: 'sequence',
      label: 'Resubmit',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [e6]: {
      id: e6,
      sourceId: fulfillId,
      sourcePort: 'right',
      targetId: endId,
      targetPort: 'left',
      kind: 'sequence',
      updatedBy: uid,
      updatedAtMs: now,
    },
    [e7]: {
      id: e7,
      sourceId: noteId,
      sourcePort: 'bottom',
      targetId: fulfillId,
      targetPort: 'top',
      kind: 'association',
      updatedBy: uid,
      updatedAtMs: now,
    },
  };

  return { nodes, edges, lanes };
}
