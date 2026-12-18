export interface Point2D {
  x: number;
  y: number;
}

export interface NormalizedDrawingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  viewBoxWidth: number;
  viewBoxHeight: number;
  svgPath: string;
}

export const PENCIL_COLORS = [
  '#0f172a',
  '#2563eb',
  '#0d9488',
  '#d97706',
  '#e11d48',
  '#7c3aed',
  '#16a34a',
  '#ffffff',
] as const;

export const PENCIL_STROKE_WIDTHS = [3, 5, 8, 12] as const;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Filters out jittery micro-movements from optical mice while preserving curve fidelity.
 */
export function shouldAppendStrokePoint(
  points: Point2D[],
  next: Point2D,
  minDistance = 3.5
): boolean {
  if (points.length === 0) return true;
  const last = points[points.length - 1];
  return Math.hypot(next.x - last.x, next.y - last.y) >= minDistance;
}

/**
 * Chaikin corner-cutting pass softens angular mouse segments into fluid organic arcs.
 */
export function smoothStrokePoints(points: Point2D[], iterations = 1): Point2D[] {
  if (points.length <= 2) return points;
  let current = points;
  for (let iter = 0; iter < iterations; iter += 1) {
    const next: Point2D[] = [current[0]];
    for (let i = 0; i < current.length - 1; i += 1) {
      const p0 = current[i];
      const p1 = current[i + 1];
      next.push({
        x: p0.x * 0.75 + p1.x * 0.25,
        y: p0.y * 0.75 + p1.y * 0.25,
      });
      next.push({
        x: p0.x * 0.25 + p1.x * 0.75,
        y: p0.y * 0.25 + p1.y * 0.75,
      });
    }
    next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

/**
 * Builds a silky-smooth SVG path using quadratic Bézier curves through midpoints,
 * paired with round line caps & joins so mouse freehand sketches look natural.
 */
export function buildSmoothRoundedSvgPath(points: Point2D[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0];
    return `M ${round1(p.x)} ${round1(p.y)} L ${round1(p.x + 0.1)} ${round1(p.y + 0.1)}`;
  }
  if (points.length === 2) {
    const [p0, p1] = points;
    return `M ${round1(p0.x)} ${round1(p0.y)} L ${round1(p1.x)} ${round1(p1.y)}`;
  }

  let d = `M ${round1(points[0].x)} ${round1(points[0].y)}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    d += ` Q ${round1(curr.x)} ${round1(curr.y)} ${round1(midX)} ${round1(midY)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${round1(last.x)} ${round1(last.y)}`;
  return d;
}

/**
 * Normalizes world-space stroke points into a local bounding box item so the drawing
 * can be selected, moved, resized, duplicated, and synced like any other board item.
 */
export function normalizeStrokeToDrawingBox(
  rawPoints: Point2D[],
  strokeWidth: number
): NormalizedDrawingBox | null {
  if (rawPoints.length === 0) return null;

  // Keep payload compact for very long continuous strokes while maintaining roundness
  let sampled = rawPoints;
  if (sampled.length > 260) {
    const stride = Math.ceil(sampled.length / 260);
    const reduced: Point2D[] = [];
    for (let i = 0; i < sampled.length; i += stride) {
      reduced.push(sampled[i]);
    }
    if (reduced[reduced.length - 1] !== sampled[sampled.length - 1]) {
      reduced.push(sampled[sampled.length - 1]);
    }
    sampled = reduced;
  }

  const smoothed = smoothStrokePoints(sampled, 1);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const pt of smoothed) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }

  const pad = Math.max(10, strokeWidth * 1.4);
  const rawW = maxX - minX + pad * 2;
  const rawH = maxY - minY + pad * 2;

  const boxWidth = Math.max(32, Math.min(2200, Math.round(rawW)));
  const boxHeight = Math.max(32, Math.min(1800, Math.round(rawH)));

  const extraX = Math.max(0, (boxWidth - rawW) / 2);
  const extraY = Math.max(0, (boxHeight - rawH) / 2);

  const originX = minX - pad - extraX;
  const originY = minY - pad - extraY;

  const localPoints = smoothed.map((pt) => ({
    x: pt.x - originX,
    y: pt.y - originY,
  }));

  const svgPath = buildSmoothRoundedSvgPath(localPoints);

  return {
    x: round1(originX),
    y: round1(originY),
    width: boxWidth,
    height: boxHeight,
    viewBoxWidth: boxWidth,
    viewBoxHeight: boxHeight,
    svgPath,
  };
}
