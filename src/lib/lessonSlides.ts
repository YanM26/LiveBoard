import type {
  ClozeBlankItem,
  MatchingPairItem,
  QuizQuestionItem,
  WhiteboardItemRecord,
} from '../types/mindmap';

export const SLIDE_WIDTH = 1280;
export const SLIDE_HEIGHT = 720;
export const SLIDE_MARGIN = 24;
export const SLIDE_SNAP_GRID = 16;
export const SLIDE_SNAP_TOLERANCE = 10;
export const DEFAULT_SLIDE_ID = 'page_main';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface SlideRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AlignmentGuide {
  axis: 'vertical' | 'horizontal';
  position: number;
}

export type SlideArrangePreset =
  | 'auto'
  | 'focus'
  | 'two-col'
  | 'main-side'
  | 'grid-2x2';

export interface SlideDescriptor {
  id: string;
  title: string;
  order: number;
  notes: string;
  itemCount: number;
  hasPageRecord: boolean;
}

export interface ViewportTransform {
  x: number;
  y: number;
  zoom: number;
}

export type ClozeBlankStatus = 'correct' | 'incorrect' | 'empty';

export interface ClozeEvaluationResult {
  total: number;
  answered: number;
  correctCount: number;
  percent: number;
  isAllCorrect: boolean;
  results: Record<string, ClozeBlankStatus>;
}

export type ClozeSegment =
  | { kind: 'text'; value: string }
  | { kind: 'blank'; blankId: string; index: number };

export interface QuizProgressSummary {
  total: number;
  answered: number;
  correctCount: number;
  percent: number;
  isComplete: boolean;
}

export function computeSlideFitViewport(
  containerWidth: number,
  containerHeight: number,
  padding = 32,
  stageWidth = SLIDE_WIDTH,
  stageHeight = SLIDE_HEIGHT,
  minZoom = 0.25,
  maxZoom = 1.65
): ViewportTransform {
  const safeW = Math.max(320, containerWidth);
  const safeH = Math.max(240, containerHeight);
  const availW = Math.max(180, safeW - padding * 2);
  const availH = Math.max(140, safeH - padding * 2);
  const rawZoom = Math.min(availW / stageWidth, availH / stageHeight);
  const zoom = Math.max(minZoom, Math.min(maxZoom, Number(rawZoom.toFixed(4))));
  const x = Math.round((safeW - stageWidth * zoom) / 2);
  const y = Math.round((safeH - stageHeight * zoom) / 2);
  return { x, y, zoom };
}

export function clampRectToSlide(
  rect: SlideRect,
  margin = SLIDE_MARGIN,
  minWidth = 80,
  minHeight = 44
): SlideRect {
  const maxW = SLIDE_WIDTH - margin * 2;
  const maxH = SLIDE_HEIGHT - margin * 2;
  const width = Math.max(minWidth, Math.min(maxW, Math.round(rect.width)));
  const height = Math.max(minHeight, Math.min(maxH, Math.round(rect.height)));
  const x = Math.max(margin, Math.min(SLIDE_WIDTH - margin - width, Math.round(rect.x)));
  const y = Math.max(margin, Math.min(SLIDE_HEIGHT - margin - height, Math.round(rect.y)));
  return { x, y, width, height };
}

export function snapRectWithGuides(
  draft: SlideRect,
  peers: SlideRect[],
  grid = SLIDE_SNAP_GRID,
  tolerance = SLIDE_SNAP_TOLERANCE,
  margin = SLIDE_MARGIN
): { rect: SlideRect; guides: AlignmentGuide[] } {
  const clamped = clampRectToSlide(draft, margin);
  let nextX = Math.round(clamped.x / grid) * grid;
  let nextY = Math.round(clamped.y / grid) * grid;
  const width = clamped.width;
  const height = clamped.height;

  const guides: AlignmentGuide[] = [];
  const xTargets: number[] = [margin, SLIDE_WIDTH / 2, SLIDE_WIDTH - margin];
  const yTargets: number[] = [margin, SLIDE_HEIGHT / 2, SLIDE_HEIGHT - margin];

  for (const peer of peers) {
    xTargets.push(peer.x, peer.x + peer.width / 2, peer.x + peer.width);
    yTargets.push(peer.y, peer.y + peer.height / 2, peer.y + peer.height);
  }

  // Horizontal (X) edge & center snapping
  let bestDx = tolerance + 1;
  let snappedGuideX: number | null = null;
  for (const target of xTargets) {
    const candidates = [
      { delta: target - clamped.x, next: target },
      { delta: target - (clamped.x + width / 2), next: target - width / 2 },
      { delta: target - (clamped.x + width), next: target - width },
    ];
    for (const c of candidates) {
      if (Math.abs(c.delta) <= tolerance && Math.abs(c.delta) < bestDx) {
        bestDx = Math.abs(c.delta);
        nextX = Math.round(c.next);
        snappedGuideX = Math.round(target);
      }
    }
  }
  if (snappedGuideX !== null) {
    guides.push({ axis: 'vertical', position: snappedGuideX });
  }

  // Vertical (Y) edge & center snapping
  let bestDy = tolerance + 1;
  let snappedGuideY: number | null = null;
  for (const target of yTargets) {
    const candidates = [
      { delta: target - clamped.y, next: target },
      { delta: target - (clamped.y + height / 2), next: target - height / 2 },
      { delta: target - (clamped.y + height), next: target - height },
    ];
    for (const c of candidates) {
      if (Math.abs(c.delta) <= tolerance && Math.abs(c.delta) < bestDy) {
        bestDy = Math.abs(c.delta);
        nextY = Math.round(c.next);
        snappedGuideY = Math.round(target);
      }
    }
  }
  if (snappedGuideY !== null) {
    guides.push({ axis: 'horizontal', position: snappedGuideY });
  }

  return {
    rect: clampRectToSlide({ x: nextX, y: nextY, width, height }, margin),
    guides,
  };
}

function rectsOverlap(a: SlideRect, b: SlideRect, gap = 12): boolean {
  return !(
    a.x + a.width + gap <= b.x ||
    b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y ||
    b.y + b.height + gap <= a.y
  );
}

export function findNextOpenSlot(
  existingItems: Pick<WhiteboardItemRecord, 'kind' | 'x' | 'y' | 'width' | 'height'>[],
  preferredWidth: number,
  preferredHeight: number,
  margin = SLIDE_MARGIN
): SlideRect {
  const clampedSize = clampRectToSlide(
    { x: margin, y: margin, width: preferredWidth, height: preferredHeight },
    margin
  );
  const w = clampedSize.width;
  const h = clampedSize.height;

  const contentItems = existingItems.filter((it) => it.kind !== 'page' && it.kind !== 'drawing');
  const hasTopHeader = contentItems.some(
    (it) => it.kind === 'text' && it.y < 110 && it.height <= 105
  );
  const startY = hasTopHeader ? 124 : margin + 8;

  const candidatePositions: Array<{ x: number; y: number }> = [
    { x: margin + 16, y: startY },
    { x: Math.round(SLIDE_WIDTH - margin - 16 - w), y: startY },
    { x: Math.round((SLIDE_WIDTH - w) / 2), y: startY },
    { x: margin + 16, y: Math.round(SLIDE_HEIGHT - margin - 16 - h) },
    { x: Math.round(SLIDE_WIDTH - margin - 16 - w), y: Math.round(SLIDE_HEIGHT - margin - 16 - h) },
  ];

  // Add coarse grid scan inside the slide
  for (let y = startY; y <= SLIDE_HEIGHT - margin - h; y += 64) {
    for (let x = margin + 16; x <= SLIDE_WIDTH - margin - w; x += 64) {
      candidatePositions.push({ x, y });
    }
  }

  for (const pos of candidatePositions) {
    const candidate = clampRectToSlide({ x: pos.x, y: pos.y, width: w, height: h }, margin);
    const hasCollision = contentItems.some((item) => rectsOverlap(candidate, item, 12));
    if (!hasCollision) {
      return candidate;
    }
  }

  // Fallback: slight diagonal cascade clamped strictly inside the slide
  const offset = (contentItems.length % 5) * 24;
  return clampRectToSlide(
    {
      x: Math.round((SLIDE_WIDTH - w) / 2) + offset - 40,
      y: Math.max(startY, Math.round((SLIDE_HEIGHT - h) / 2) + offset - 40),
      width: w,
      height: h,
    },
    margin
  );
}

export function applySlideLayoutPreset(
  slideItems: WhiteboardItemRecord[],
  preset: SlideArrangePreset,
  margin = SLIDE_MARGIN
): Record<string, SlideRect> {
  const result: Record<string, SlideRect> = {};
  const movable = slideItems.filter((it) => it.kind !== 'page' && it.kind !== 'drawing');
  if (movable.length === 0) return result;

  // Identify a single top title banner if present
  const sortedByTop = [...movable].sort((a, b) => a.y - b.y || a.x - b.x);
  const topCandidate = sortedByTop.find(
    (it) => it.kind === 'text' && it.y < 140 && it.height <= 110
  );

  const innerX = margin + 16;
  const innerW = SLIDE_WIDTH - (margin + 16) * 2;
  const gap = 20;

  let bodyY = margin + 12;
  const bodyItems = movable.filter((it) => it.id !== topCandidate?.id);

  if (topCandidate) {
    const headerH = Math.max(56, Math.min(76, topCandidate.height));
    result[topCandidate.id] = {
      x: innerX,
      y: margin + 8,
      width: innerW,
      height: headerH,
    };
    bodyY = margin + 8 + headerH + 18;
  }

  if (bodyItems.length === 0) return result;

  // Order body items nicely: widgets first, then media, then notes/text
  const priority = (it: WhiteboardItemRecord): number => {
    if (it.kind === 'widget') return 0;
    if (it.kind === 'youtube' || it.kind === 'image' || it.kind === 'browser') return 1;
    return 2;
  };
  const ordered = [...bodyItems].sort((a, b) => {
    const pDiff = priority(a) - priority(b);
    if (pDiff !== 0) return pDiff;
    if (Math.abs(a.x - b.x) > 48) return a.x - b.x;
    return a.y - b.y;
  });

  const bodyH = SLIDE_HEIGHT - bodyY - (margin + 12);
  const effectivePreset: SlideArrangePreset =
    preset === 'auto'
      ? ordered.length === 1
        ? 'focus'
        : ordered.length === 2
        ? 'two-col'
        : ordered.length === 3
        ? 'main-side'
        : 'grid-2x2'
      : preset;

  if (effectivePreset === 'focus') {
    if (ordered.length === 1) {
      result[ordered[0].id] = clampRectToSlide(
        { x: innerX + 60, y: bodyY, width: innerW - 120, height: bodyH },
        margin
      );
      return result;
    }
    const primaryH = Math.round(bodyH * 0.68);
    result[ordered[0].id] = clampRectToSlide(
      { x: innerX, y: bodyY, width: innerW, height: primaryH },
      margin
    );
    const rest = ordered.slice(1);
    const subY = bodyY + primaryH + gap;
    const subH = Math.max(110, bodyH - primaryH - gap);
    const colW = Math.floor((innerW - gap * (rest.length - 1)) / rest.length);
    rest.forEach((item, idx) => {
      result[item.id] = clampRectToSlide(
        { x: innerX + idx * (colW + gap), y: subY, width: colW, height: subH },
        margin
      );
    });
    return result;
  }

  if (effectivePreset === 'main-side' && ordered.length >= 2) {
    const leftW = Math.round((innerW - gap) * 0.62);
    const rightW = innerW - gap - leftW;
    result[ordered[0].id] = clampRectToSlide(
      { x: innerX, y: bodyY, width: leftW, height: bodyH },
      margin
    );
    const sideItems = ordered.slice(1);
    const rowH = Math.floor((bodyH - gap * (sideItems.length - 1)) / sideItems.length);
    sideItems.forEach((item, idx) => {
      result[item.id] = clampRectToSlide(
        {
          x: innerX + leftW + gap,
          y: bodyY + idx * (rowH + gap),
          width: rightW,
          height: rowH,
        },
        margin
      );
    });
    return result;
  }

  if (effectivePreset === 'two-col') {
    const cols = Math.min(2, ordered.length);
    const rows = Math.ceil(ordered.length / cols);
    const colW = Math.floor((innerW - gap * (cols - 1)) / cols);
    const rowH = Math.floor((bodyH - gap * (rows - 1)) / rows);
    ordered.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      result[item.id] = clampRectToSlide(
        {
          x: innerX + col * (colW + gap),
          y: bodyY + row * (rowH + gap),
          width: colW,
          height: rowH,
        },
        margin
      );
    });
    return result;
  }

  // grid-2x2 (supports 1..N items gracefully in 2 or 3 columns)
  const cols = ordered.length <= 4 ? 2 : 3;
  const rows = Math.ceil(ordered.length / cols);
  const colW = Math.floor((innerW - gap * (cols - 1)) / cols);
  const rowH = Math.floor((bodyH - gap * (rows - 1)) / rows);
  ordered.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    result[item.id] = clampRectToSlide(
      {
        x: innerX + col * (colW + gap),
        y: bodyY + row * (rowH + gap),
        width: colW,
        height: rowH,
      },
      margin
    );
  });
  return result;
}

export function extractOrderedSlides(
  items: Record<string, WhiteboardItemRecord>,
  defaultSlideId = DEFAULT_SLIDE_ID
): SlideDescriptor[] {
  const values = Object.values(items);
  const pageRecords = values
    .filter((item) => item.kind === 'page')
    .sort((a, b) => {
      const orderA = typeof a.pageOrder === 'number' ? a.pageOrder : 0;
      const orderB = typeof b.pageOrder === 'number' ? b.pageOrder : 0;
      if (orderA !== orderB) return orderA - orderB;
      return a.updatedAtMs - b.updatedAtMs;
    });

  const itemCounts = new Map<string, number>();
  for (const item of values) {
    if (item.kind === 'page') continue;
    const pid = item.pageId || defaultSlideId;
    itemCounts.set(pid, (itemCounts.get(pid) ?? 0) + 1);
  }

  if (pageRecords.length === 0) {
    return [
      {
        id: defaultSlideId,
        title: 'Slide 1 — Lesson Intro',
        order: 0,
        notes: '',
        itemCount: itemCounts.get(defaultSlideId) ?? 0,
        hasPageRecord: false,
      },
    ];
  }

  return pageRecords.map((page, index) => ({
    id: page.id,
    title: page.title?.trim() || `Slide ${index + 1}`,
    order: typeof page.pageOrder === 'number' ? page.pageOrder : index,
    notes: page.text ?? '',
    itemCount: itemCounts.get(page.id) ?? 0,
    hasPageRecord: true,
  }));
}

export function reorderSlideOrder(
  slides: Pick<SlideDescriptor, 'id' | 'order'>[],
  fromIndex: number,
  toIndex: number
): Array<{ id: string; pageOrder: number }> {
  if (
    slides.length <= 1 ||
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slides.length ||
    toIndex >= slides.length
  ) {
    return slides.map((s, idx) => ({ id: s.id, pageOrder: idx }));
  }

  const next = [...slides];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next.map((s, idx) => ({ id: s.id, pageOrder: idx }));
}

export function reorderLayerZIndices(
  slideItems: Pick<WhiteboardItemRecord, 'id' | 'kind' | 'zIndex' | 'updatedAtMs'>[],
  itemId: string,
  direction: 'up' | 'down' | 'front' | 'back'
): Array<{ id: string; zIndex: number }> {
  const ordered = slideItems
    .filter((item) => item.kind !== 'page')
    .sort((a, b) => a.zIndex - b.zIndex || a.updatedAtMs - b.updatedAtMs);

  const currentIdx = ordered.findIndex((item) => item.id === itemId);
  if (currentIdx === -1 || ordered.length <= 1) {
    return ordered.map((item, idx) => ({ id: item.id, zIndex: idx + 1 }));
  }

  const next = [...ordered];
  let targetIdx = currentIdx;
  if (direction === 'up') {
    targetIdx = Math.min(ordered.length - 1, currentIdx + 1);
  } else if (direction === 'down') {
    targetIdx = Math.max(0, currentIdx - 1);
  } else if (direction === 'front') {
    targetIdx = ordered.length - 1;
  } else if (direction === 'back') {
    targetIdx = 0;
  }

  if (targetIdx !== currentIdx) {
    const [moved] = next.splice(currentIdx, 1);
    next.splice(targetIdx, 0, moved);
  }

  return next.map((item, idx) => ({ id: item.id, zIndex: idx + 1 }));
}

export function getAdjacentSlideId(
  slides: Pick<SlideDescriptor, 'id'>[],
  activeSlideId: string,
  direction: 'prev' | 'next'
): string | null {
  if (slides.length === 0) return null;
  const idx = slides.findIndex((s) => s.id === activeSlideId);
  if (idx === -1) return slides[0]?.id ?? null;
  const nextIdx = direction === 'next' ? idx + 1 : idx - 1;
  if (nextIdx < 0 || nextIdx >= slides.length) return null;
  return slides[nextIdx].id;
}

export function normalizeEnglishAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, ' ');
}

export function parseClozeTemplate(
  template: string,
  blanks: ClozeBlankItem[]
): ClozeSegment[] {
  const segments: ClozeSegment[] = [];
  const regex = /\{\{(\d+)\}\}/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = null;

  while ((match = regex.exec(template)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'text', value: template.slice(lastIndex, match.index) });
    }
    const blankIndex = Number(match[1]) - 1;
    const targetBlank = blanks[blankIndex];
    if (targetBlank) {
      segments.push({ kind: 'blank', blankId: targetBlank.id, index: blankIndex });
    } else {
      segments.push({ kind: 'text', value: match[0] });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < template.length) {
    segments.push({ kind: 'text', value: template.slice(lastIndex) });
  }

  return segments;
}

export function evaluateClozeAnswers(
  blanks: ClozeBlankItem[],
  responses: Record<string, string>
): ClozeEvaluationResult {
  const results: Record<string, ClozeBlankStatus> = {};
  let answered = 0;
  let correctCount = 0;

  for (const blank of blanks) {
    const raw = responses[blank.id] ?? '';
    const normalized = normalizeEnglishAnswer(raw);
    if (!normalized) {
      results[blank.id] = 'empty';
      continue;
    }
    answered += 1;
    const accepted = [
      blank.answer,
      ...(Array.isArray(blank.acceptedAnswers) ? blank.acceptedAnswers : []),
    ].map(normalizeEnglishAnswer);

    if (accepted.includes(normalized)) {
      results[blank.id] = 'correct';
      correctCount += 1;
    } else {
      results[blank.id] = 'incorrect';
    }
  }

  const total = blanks.length;
  const percent = total === 0 ? 0 : Math.round((correctCount / total) * 100);
  return {
    total,
    answered,
    correctCount,
    percent,
    isAllCorrect: total > 0 && correctCount === total,
    results,
  };
}

export function evaluateMatchingAttempt(
  pairs: MatchingPairItem[],
  leftId: string,
  rightId: string
): boolean {
  if (!leftId || !rightId) return false;
  const target = pairs.find((pair) => pair.id === leftId);
  return Boolean(target && target.id === rightId);
}

export function computeMatchingProgress(
  pairs: MatchingPairItem[],
  matchedIds: string[]
): {
  matchedCount: number;
  total: number;
  percent: number;
  isComplete: boolean;
} {
  const validIds = new Set(pairs.map((p) => p.id));
  const uniqueMatched = new Set(matchedIds.filter((id) => validIds.has(id)));
  const total = pairs.length;
  const matchedCount = uniqueMatched.size;
  return {
    matchedCount,
    total,
    percent: total === 0 ? 0 : Math.round((matchedCount / total) * 100),
    isComplete: total > 0 && matchedCount === total,
  };
}

export function computeFlashcardProgress(
  cardIds: string[],
  currentIndex: number,
  masteredIds: string[]
): {
  safeIndex: number;
  total: number;
  masteredCount: number;
  percent: number;
  prevIndex: number;
  nextIndex: number;
} {
  const total = cardIds.length;
  if (total === 0) {
    return {
      safeIndex: 0,
      total: 0,
      masteredCount: 0,
      percent: 0,
      prevIndex: 0,
      nextIndex: 0,
    };
  }
  const safeIndex = ((currentIndex % total) + total) % total;
  const validIds = new Set(cardIds);
  const masteredCount = new Set(masteredIds.filter((id) => validIds.has(id))).size;
  return {
    safeIndex,
    total,
    masteredCount,
    percent: Math.round((masteredCount / total) * 100),
    prevIndex: (safeIndex - 1 + total) % total,
    nextIndex: (safeIndex + 1) % total,
  };
}

export function evaluateQuizProgress(
  questions: QuizQuestionItem[],
  selectedIndices: Record<string, number>
): QuizProgressSummary {
  const total = questions.length;
  let answered = 0;
  let correctCount = 0;

  for (const q of questions) {
    const picked = selectedIndices[q.id];
    if (typeof picked === 'number' && picked >= 0 && picked < q.options.length) {
      answered += 1;
      if (picked === q.correctIndex) {
        correctCount += 1;
      }
    }
  }

  const percent = total === 0 ? 0 : Math.round((correctCount / total) * 100);
  return {
    total,
    answered,
    correctCount,
    percent,
    isComplete: total > 0 && answered === total,
  };
}

export function summarizeLessonDeck(
  items: Record<string, WhiteboardItemRecord>
): {
  slideCount: number;
  interactiveCount: number;
  totalItems: number;
} {
  const slides = extractOrderedSlides(items);
  let interactiveCount = 0;
  let totalItems = 0;
  for (const item of Object.values(items)) {
    if (item.kind === 'page') continue;
    totalItems += 1;
    if (item.kind === 'widget') {
      interactiveCount += 1;
    }
  }
  return {
    slideCount: slides.length,
    interactiveCount,
    totalItems,
  };
}
