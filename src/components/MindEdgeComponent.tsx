import { memo } from 'react';
import { BaseEdge, getBezierPath, type Edge, type EdgeProps } from '@xyflow/react';

export interface MindFlowEdgeData extends Record<string, unknown> {
  color: string;
  depth: number;
}

export type MindFlowEdge = Edge<MindFlowEdgeData, 'mindEdge'>;

function MindEdgeComponentInner({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<MindFlowEdge>) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.34,
  });

  const color = data?.color || '#2563EB';
  const depth = data?.depth ?? 1;
  const strokeWidth = depth <= 1 ? 3 : depth === 2 ? 2.25 : 1.75;

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      style={{
        stroke: color,
        strokeWidth,
        strokeLinecap: 'round',
        opacity: 0.88,
      }}
    />
  );
}

export const MindEdgeComponent = memo(MindEdgeComponentInner);
