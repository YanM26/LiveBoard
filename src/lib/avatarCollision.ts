export interface CursorPoint {
  x: number;
  y: number;
}

interface AvatarPosition extends CursorPoint {
  id: string;
}

const COLLISION_DISTANCE = 30;
const MAX_DISPLACEMENT = 10;

export function getAvatarDisplacements(positions: readonly AvatarPosition[]): Map<string, CursorPoint> {
  const offsets = new Map<string, CursorPoint>();

  for (const [index, first] of positions.entries()) {
    for (let otherIndex = index + 1; otherIndex < positions.length; otherIndex++) {
      const second = positions[otherIndex];
      const dx = first.x - second.x;
      const dy = first.y - second.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= COLLISION_DISTANCE) continue;

      const force = (COLLISION_DISTANCE - distance) / 2;
      const directionX = distance ? dx / distance : first.id < second.id ? -1 : 1;
      const directionY = distance ? dy / distance : 0;
      const x = directionX * force;
      const y = directionY * force;
      const firstOffset = offsets.get(first.id);
      const secondOffset = offsets.get(second.id);
      offsets.set(first.id, { x: (firstOffset?.x ?? 0) + x, y: (firstOffset?.y ?? 0) + y });
      offsets.set(second.id, { x: (secondOffset?.x ?? 0) - x, y: (secondOffset?.y ?? 0) - y });
    }
  }

  for (const [id, { x, y }] of offsets) {
    const distance = Math.hypot(x, y);
    if (distance > MAX_DISPLACEMENT) {
      offsets.set(id, { x: x / distance * MAX_DISPLACEMENT, y: y / distance * MAX_DISPLACEMENT });
    }
  }
  return offsets;
}
