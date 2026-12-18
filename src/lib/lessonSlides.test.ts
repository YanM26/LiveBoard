import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySlideLayoutPreset,
  clampRectToSlide,
  computeFlashcardProgress,
  computeMatchingProgress,
  computeSlideFitViewport,
  evaluateClozeAnswers,
  evaluateMatchingAttempt,
  evaluateQuizProgress,
  extractOrderedSlides,
  findNextOpenSlot,
  getAdjacentSlideId,
  parseClozeTemplate,
  reorderLayerZIndices,
  reorderSlideOrder,
  SLIDE_HEIGHT,
  SLIDE_MARGIN,
  SLIDE_WIDTH,
  snapRectWithGuides,
  summarizeLessonDeck,
} from './lessonSlides';
import type { WhiteboardItemRecord } from '../types/mindmap';

test('slide ordering, reordering, navigation, and viewport auto-fit', () => {
  const items: Record<string, WhiteboardItemRecord> = {
    s2: {
      id: 's2',
      kind: 'page',
      title: 'Vocabulary',
      pageOrder: 1,
      text: 'Drill stress patterns',
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      zIndex: 0,
      updatedBy: 't1',
      updatedAtMs: 10,
    },
    s1: {
      id: 's1',
      kind: 'page',
      title: 'Warm-Up',
      pageOrder: 0,
      text: 'Ask icebreaker first',
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      zIndex: 0,
      updatedBy: 't1',
      updatedAtMs: 20,
    },
    w1: {
      id: 'w1',
      kind: 'widget',
      pageId: 's1',
      widgetType: 'poll',
      x: 40,
      y: 120,
      width: 400,
      height: 300,
      zIndex: 1,
      updatedBy: 't1',
      updatedAtMs: 25,
    },
  };

  const slides = extractOrderedSlides(items);
  assert.deepEqual(
    slides.map((s) => s.id),
    ['s1', 's2']
  );
  assert.equal(getAdjacentSlideId(slides, 's1', 'next'), 's2');
  assert.equal(getAdjacentSlideId(slides, 's1', 'prev'), null);

  const reordered = reorderSlideOrder(slides, 0, 1);
  assert.deepEqual(reordered, [
    { id: 's2', pageOrder: 0 },
    { id: 's1', pageOrder: 1 },
  ]);

  const vp = computeSlideFitViewport(1200, 760, 40);
  assert.ok(vp.zoom > 0.5 && vp.zoom <= 1);
  assert.ok(vp.x >= 0 && vp.y >= 0);

  const summary = summarizeLessonDeck(items);
  assert.deepEqual(summary, { slideCount: 2, interactiveCount: 1, totalItems: 1 });
});

test('strict 16:9 slide clamping, magnetic snap guides, open slot, and auto-arrange', () => {
  const clamped = clampRectToSlide({ x: -120, y: 900, width: 400, height: 300 });
  assert.equal(clamped.x, SLIDE_MARGIN);
  assert.equal(clamped.y, SLIDE_HEIGHT - SLIDE_MARGIN - 300);

  // Snap to horizontal & vertical center of 1280x720 stage
  const snapped = snapRectWithGuides(
    { x: SLIDE_WIDTH / 2 - 200 + 4, y: SLIDE_HEIGHT / 2 - 150 - 3, width: 400, height: 300 },
    []
  );
  assert.equal(snapped.rect.x, SLIDE_WIDTH / 2 - 200);
  assert.equal(snapped.rect.y, SLIDE_HEIGHT / 2 - 150);
  assert.equal(snapped.guides.length, 2);

  // Open slot avoids colliding with an existing left widget
  const existing: WhiteboardItemRecord[] = [
    {
      id: 'h1',
      kind: 'text',
      pageId: 's1',
      x: 40,
      y: 32,
      width: 1200,
      height: 64,
      zIndex: 1,
      updatedBy: 't1',
      updatedAtMs: 1,
    },
    {
      id: 'w1',
      kind: 'widget',
      pageId: 's1',
      widgetType: 'quiz',
      x: 40,
      y: 124,
      width: 560,
      height: 440,
      zIndex: 2,
      updatedBy: 't1',
      updatedAtMs: 2,
    },
  ];
  const nextSlot = findNextOpenSlot(existing, 480, 380);
  assert.ok(nextSlot.x >= 600, `Expected right-side slot, got x=${nextSlot.x}`);
  assert.ok(nextSlot.x + nextSlot.width <= SLIDE_WIDTH - SLIDE_MARGIN);

  // Two-col arrange preserves top header and separates two widgets cleanly
  const arranged = applySlideLayoutPreset(
    [
      ...existing,
      {
        id: 'w2',
        kind: 'widget',
        pageId: 's1',
        widgetType: 'listening',
        x: 60,
        y: 140,
        width: 500,
        height: 400,
        zIndex: 3,
        updatedBy: 't1',
        updatedAtMs: 3,
      },
    ],
    'two-col'
  );
  assert.ok(arranged.h1.y < arranged.w1.y);
  assert.ok(arranged.w1.x + arranged.w1.width < arranged.w2.x);
});

test('cloze template parsing and answer evaluation', () => {
  const blanks = [
    { id: 'b1', answer: 'has lived', acceptedAnswers: ["'s lived"] },
    { id: 'b2', answer: 'moved' },
  ];
  const segments = parseClozeTemplate('She {{1}} here since 2020 after she {{2}} in.', blanks);
  assert.equal(segments.length, 5);
  assert.equal(segments[1].kind, 'blank');

  const eval1 = evaluateClozeAnswers(blanks, { b1: " 'S LIVED ", b2: 'move' });
  assert.equal(eval1.correctCount, 1);
  assert.equal(eval1.percent, 50);
  assert.equal(eval1.results.b1, 'correct');
  assert.equal(eval1.results.b2, 'incorrect');
});

test('matching, flashcards, and quiz evaluation helpers', () => {
  const pairs = [
    { id: 'p1', left: 'to go', right: 'takeaway' },
    { id: 'p2', left: 'for here', right: 'eat in' },
  ];
  assert.equal(evaluateMatchingAttempt(pairs, 'p1', 'p1'), true);
  assert.equal(evaluateMatchingAttempt(pairs, 'p1', 'p2'), false);
  const matchProg = computeMatchingProgress(pairs, ['p1', 'p2']);
  assert.equal(matchProg.isComplete, true);

  const fc = computeFlashcardProgress(['c1', 'c2', 'c3'], 2, ['c1', 'c3']);
  assert.equal(fc.nextIndex, 0);
  assert.equal(fc.percent, 67);

  const quizProg = evaluateQuizProgress(
    [
      { id: 'q1', prompt: 'Pick polite form', options: ['Give me', 'Could I have'], correctIndex: 1 },
      { id: 'q2', prompt: 'Past of go', options: ['went', 'goed'], correctIndex: 0 },
    ],
    { q1: 1, q2: 1 }
  );
  assert.deepEqual(quizProg, {
    total: 2,
    answered: 2,
    correctCount: 1,
    percent: 50,
    isComplete: true,
  });
});

test('layer z-index reordering (up, down, front, back)', () => {
  const layers = [
    { id: 'bg', kind: 'shape' as const, zIndex: 1, updatedAtMs: 1 },
    { id: 'mid', kind: 'text' as const, zIndex: 5, updatedAtMs: 2 },
    { id: 'top', kind: 'widget' as const, zIndex: 9, updatedAtMs: 3 },
  ];

  assert.deepEqual(reorderLayerZIndices(layers, 'bg', 'up'), [
    { id: 'mid', zIndex: 1 },
    { id: 'bg', zIndex: 2 },
    { id: 'top', zIndex: 3 },
  ]);

  assert.deepEqual(reorderLayerZIndices(layers, 'top', 'down'), [
    { id: 'bg', zIndex: 1 },
    { id: 'top', zIndex: 2 },
    { id: 'mid', zIndex: 3 },
  ]);

  assert.deepEqual(reorderLayerZIndices(layers, 'bg', 'front'), [
    { id: 'mid', zIndex: 1 },
    { id: 'top', zIndex: 2 },
    { id: 'bg', zIndex: 3 },
  ]);

  assert.deepEqual(reorderLayerZIndices(layers, 'top', 'back'), [
    { id: 'top', zIndex: 1 },
    { id: 'bg', zIndex: 2 },
    { id: 'mid', zIndex: 3 },
  ]);
});
