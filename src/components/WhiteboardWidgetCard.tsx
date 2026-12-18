import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  BarChart3,
  BookOpen,
  BookOpenText,
  Brain,
  Check,
  CheckSquare,
  Dices,
  GripHorizontal,
  Headphones,
  HelpCircle,
  Link2,
  MessageSquareQuote,
  Pause,
  Pencil,
  PenLine,
  Play,
  Plus,
  RotateCcw,
  Table2,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CanvasThemePreset } from '../lib/canvasThemes';
import { createId } from '../lib/mindmapLayout';
import type {
  ChecklistWidgetData,
  ClozeWidgetData,
  DiceWidgetData,
  FlashcardsWidgetData,
  GrammarWidgetData,
  ListeningWidgetData,
  MatchingWidgetData,
  MemoryGameWidgetData,
  PollWidgetData,
  QuizWidgetData,
  ReadingWidgetData,
  RoleplayWidgetData,
  SpinnerWidgetData,
  TimerWidgetData,
  WhiteboardItemRecord,
  WhiteboardWidgetData,
  WhiteboardWidgetType,
} from '../types/mindmap';
import { DiceWidgetBody } from './RiveDiceWidget';
import { createEmptyMemoryPairs, MemoryGameWidgetBody } from './RiveMemoryGameWidget';
import {
  ClozeWidgetBody,
  FlashcardsWidgetBody,
  MatchingWidgetBody,
  RoleplayWidgetBody,
} from './WhiteboardEslWidgets';
import {
  GrammarWidgetBody,
  ListeningWidgetBody,
  QuizWidgetBody,
  ReadingWidgetBody,
} from './WhiteboardNewEslWidgets';

export const WIDGET_CATALOG: Array<{
  type: WhiteboardWidgetType;
  category: 'practice' | 'speaking' | 'classroom';
  label: string;
  description: string;
  defaultW: number;
  defaultH: number;
}> = [
  {
    type: 'flashcards',
    category: 'practice',
    label: 'Vocab Flashcards',
    description: 'Flip cards with IPA & US/UK audio',
    defaultW: 520,
    defaultH: 380,
  },
  {
    type: 'quiz',
    category: 'practice',
    label: 'Multiple-Choice Quiz',
    description: 'Auto-graded questions & answer reveal',
    defaultW: 540,
    defaultH: 410,
  },
  {
    type: 'listening',
    category: 'practice',
    label: 'Listening & Script',
    description: 'Audio dialogue with hide/reveal script',
    defaultW: 560,
    defaultH: 420,
  },
  {
    type: 'cloze',
    category: 'practice',
    label: 'Fill in the Blanks',
    description: 'Word bank cloze with instant check',
    defaultW: 560,
    defaultH: 380,
  },
  {
    type: 'matching',
    category: 'practice',
    label: 'Matching Pairs',
    description: 'Pair expressions with meanings',
    defaultW: 560,
    defaultH: 380,
  },
  {
    type: 'roleplay',
    category: 'speaking',
    label: 'Speaking Roleplay',
    description: 'Student A/B cues & phrase checklist',
    defaultW: 580,
    defaultH: 430,
  },
  {
    type: 'grammar',
    category: 'speaking',
    label: 'Grammar Table',
    description: 'Structured rules & examples grid',
    defaultW: 620,
    defaultH: 360,
  },
  {
    type: 'reading',
    category: 'speaking',
    label: 'Reading Passage',
    description: 'Text with clickable vocab & Q&A',
    defaultW: 600,
    defaultH: 440,
  },
  {
    type: 'timer',
    category: 'classroom',
    label: 'Class Timer',
    description: 'Synced countdown for speaking turns',
    defaultW: 320,
    defaultH: 230,
  },
  {
    type: 'poll',
    category: 'classroom',
    label: 'Live Poll',
    description: 'Warm-up vote & class check-in',
    defaultW: 380,
    defaultH: 300,
  },
  {
    type: 'spinner',
    category: 'classroom',
    label: 'Prompt Wheel',
    description: 'Spin to pick topics or students',
    defaultW: 330,
    defaultH: 340,
  },
  {
    type: 'dice',
    category: 'classroom',
    label: 'Dice',
    description: 'Interactive 3D dice for classroom games',
    defaultW: 320,
    defaultH: 464,
  },
  {
    type: 'memory',
    category: 'classroom',
    label: 'Memory Game',
    description: 'Interactive Rive memory match (6–12 pairs, 1–4 players)',
    defaultW: 860,
    defaultH: 520,
  },
  {
    type: 'checklist',
    category: 'classroom',
    label: 'Lesson Checklist',
    description: 'Lesson goals & homework tasks',
    defaultW: 340,
    defaultH: 280,
  },
];

export function createDefaultWidgetData(type: WhiteboardWidgetType): WhiteboardWidgetData {
  if (type === 'flashcards') {
    return {
      title: 'Key Vocabulary',
      accent: 'en-US',
      currentIndex: 0,
      flipped: false,
      masteredIds: [],
      cards: [
        {
          id: createId('card'),
          term: 'break the ice',
          phonetic: '/breɪk ðə aɪs/',
          partOfSpeech: 'idiom',
          definition: 'Say or do something friendly to make people feel comfortable.',
          example: 'We played a quick warm-up game to break the ice.',
        },
        {
          id: createId('card'),
          term: 'catch up',
          phonetic: '/kætʃ ʌp/',
          partOfSpeech: 'phrasal verb',
          definition: 'Talk with someone you have not seen recently and share news.',
          example: 'Let’s grab coffee after class and catch up.',
        },
      ],
    } satisfies FlashcardsWidgetData;
  }
  if (type === 'cloze') {
    return {
      title: 'Grammar Fill-in-the-Blanks',
      instruction: 'Click words from the Word Bank or type your answers.',
      template: 'She {{1}} English for three years, and last summer she {{2}} to London.',
      blanks: [
        { id: createId('blk'), answer: 'has studied', acceptedAnswers: ["'s studied"], hint: 'study' },
        { id: createId('blk'), answer: 'traveled', acceptedAnswers: ['travelled'], hint: 'travel' },
      ],
      wordBank: ['has studied', 'traveled', 'studied', 'has traveled'],
      responses: {},
      checked: false,
      showAnswers: false,
    } satisfies ClozeWidgetData;
  }
  if (type === 'matching') {
    return {
      title: 'Expression Matching',
      pairs: [
        { id: createId('pair'), left: 'on the same page', right: 'agreeing about the plan' },
        { id: createId('pair'), left: 'worth a try', right: 'good enough to attempt' },
        { id: createId('pair'), left: 'call it a day', right: 'stop working for now' },
      ],
      matchedIds: [],
    } satisfies MatchingWidgetData;
  }
  if (type === 'roleplay') {
    return {
      title: 'Pair Speaking Roleplay',
      cefrLevel: 'B1',
      scenario: 'Two students plan a weekend day trip and decide how to get there.',
      roleALabel: 'Student A',
      roleAPrompt: 'Suggest two destinations and ask about budget and departure time.',
      roleBLabel: 'Student B',
      roleBPrompt: 'React to the ideas, share a preference, and agree on a meeting spot.',
      targetPhrases: [
        { id: createId('phr'), phrase: 'How about heading to…?', used: false },
        { id: createId('phr'), phrase: 'That sounds great, though I’d rather…', used: false },
        { id: createId('phr'), phrase: 'Let’s meet at the station at nine.', used: false },
      ],
    } satisfies RoleplayWidgetData;
  }
  if (type === 'quiz') {
    return {
      title: 'Quick Comprehension Quiz',
      currentIndex: 0,
      selectedIndices: {},
      revealedIds: [],
      questions: [
        {
          id: createId('q'),
          prompt: 'Which request sounds most polite when ordering at a café?',
          options: [
            'Give me an iced latte now.',
            'Could I have an iced latte with oat milk, please?',
            'I want you make me a latte.',
          ],
          correctIndex: 1,
          explanation: '“Could I have… please?” is the natural, polite form in everyday English.',
        },
        {
          id: createId('q'),
          prompt: 'Choose the best response to “For here or to go?”',
          options: [
            'To go, please — I’m heading to work.',
            'Yes, I go yesterday.',
            'I am here since Monday.',
          ],
          correctIndex: 0,
          explanation: '“To go” (US) or “takeaway” (UK) means you are taking your order with you.',
        },
      ],
    } satisfies QuizWidgetData;
  }
  if (type === 'listening') {
    return {
      title: 'Listening: Ordering at the Counter',
      accent: 'en-US',
      rate: 0.95,
      showTranscript: false,
      lines: [
        {
          id: createId('ln'),
          speaker: 'Barista',
          text: 'Good morning! What can I get started for you today?',
        },
        {
          id: createId('ln'),
          speaker: 'Customer',
          text: 'Hi! Could I have a medium flat white with oat milk, please?',
        },
        {
          id: createId('ln'),
          speaker: 'Barista',
          text: 'Of course. Would you like that for here or to go?',
        },
        {
          id: createId('ln'),
          speaker: 'Customer',
          text: 'To go, please. And could you warm up one almond croissant?',
        },
      ],
      comprehensionQuestion: 'What milk alternative and pastry did the customer order?',
      comprehensionAnswer: 'Oat milk for the flat white, plus one warmed almond croissant.',
      showAnswer: false,
    } satisfies ListeningWidgetData;
  }
  if (type === 'grammar') {
    return {
      title: 'Polite Requests vs. Direct Commands',
      subtitle: 'Compare tone and grammar structure in real conversations',
      headers: ['Structure', 'Tone', 'Natural Example'],
      rows: [
        {
          id: createId('row'),
          cells: ['Could I have + noun?', 'Polite (Everyday)', 'Could I have a glass of water, please?'],
        },
        {
          id: createId('row'),
          cells: ['Would you mind + -ing?', 'Very Polite', 'Would you mind repeating that slowly?'],
        },
        {
          id: createId('row'),
          cells: ['I’d like + to + verb', 'Friendly & Clear', 'I’d like to sit near the window.'],
        },
      ],
      tip: 'Notice that “Would you mind” is always followed by a verb + -ing.',
    } satisfies GrammarWidgetData;
  }
  if (type === 'reading') {
    return {
      title: 'Coffee Culture Around the World',
      cefrLevel: 'B1',
      paragraphs: [
        'In Melbourne and Seattle, neighborhood cafés are more than quick pit stops—they act as social hubs where commuters catch up before work.',
        'Regular customers often customize their drinks with plant-based milk or ask for a seasonal roast crafted by a local barista.',
      ],
      highlights: [
        {
          id: createId('hl'),
          term: 'commuters',
          definition: 'People who regularly travel between home and work.',
        },
        {
          id: createId('hl'),
          term: 'catch up',
          definition: 'Talk with someone to share recent news and updates.',
        },
        {
          id: createId('hl'),
          term: 'seasonal roast',
          definition: 'A limited-time coffee blend available during a specific season.',
        },
      ],
      questions: [
        {
          id: createId('rq'),
          question: 'Why are neighborhood cafés important in Melbourne and Seattle?',
          answer: 'They serve as social hubs where people connect before work.',
          revealed: false,
        },
      ],
    } satisfies ReadingWidgetData;
  }
  if (type === 'timer') {
    return {
      durationSec: 180,
      remainingSec: 180,
      running: false,
      startedAtMs: null,
      soundEnabled: true,
    };
  }
  if (type === 'poll') {
    return {
      question: 'Which skill do you want to focus on today?',
      options: [
        { id: createId('opt'), label: 'Speaking & Pronunciation', votes: 0 },
        { id: createId('opt'), label: 'Vocabulary & Idioms', votes: 0 },
        { id: createId('opt'), label: 'Grammar in Context', votes: 0 },
      ],
    };
  }
  if (type === 'spinner') {
    return {
      title: 'Speaking Prompt Wheel',
      entries: ['Morning routine', 'Dream trip', 'Favorite film', 'Weekend plans', 'Best meal'],
      selectedIndex: null,
      spinNonce: 0,
    };
  }
  if (type === 'dice') {
    return {
      title: 'Dice',
      value: 1,
      rollNonce: 0,
      facePrompts: ['', '', '', '', '', ''],
      soundEnabled: true,
    } satisfies DiceWidgetData;
  }
  if (type === 'memory') {
    return {
      title: 'Memory Game',
      configured: false,
      pairs: createEmptyMemoryPairs(6),
      playerCount: 2,
      players: ['', ''],
      previewEnabled: true,
      previewMs: 2000,
      themeMode: 'inherit',
      restartNonce: 0,
    } satisfies MemoryGameWidgetData;
  }
  return {
    title: 'Lesson Goals',
    items: [
      { id: createId('chk'), text: 'Warm-up discussion', done: true },
      { id: createId('chk'), text: 'Practice key vocabulary aloud', done: false },
      { id: createId('chk'), text: 'Complete speaking roleplay', done: false },
    ],
  };
}

function playGentleChime(): void {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.48);
    });
  } catch {
    // Audio playback may be blocked until user interaction
  }
}

function formatClock(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const WHEEL_SLICE_COLORS = [
  '#4f46e5',
  '#0d9488',
  '#d97706',
  '#e11d48',
  '#7c3aed',
  '#0284c7',
  '#16a34a',
  '#db2777',
];

interface WhiteboardWidgetCardProps {
  item: WhiteboardItemRecord;
  canEdit: boolean;
  themePreset: CanvasThemePreset;
  onUpdateWidgetData: (nextData: WhiteboardWidgetData) => void;
  onDragStartPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
  onOpenInspector?: () => void;
}

export function WhiteboardWidgetCard({
  item,
  canEdit,
  themePreset,
  onUpdateWidgetData,
  onDragStartPointerDown,
  onOpenInspector,
}: WhiteboardWidgetCardProps) {
  const widgetType: WhiteboardWidgetType = item.widgetType || 'timer';
  const isDarkCanvas = themePreset.mode === 'dark';

  const surfaceClass = themePreset.cardSurfaceClass;
  const headerClass = themePreset.cardHeaderClass;
  const mutedTextClass = themePreset.mutedTextClass;
  const inputClass = themePreset.inputClass;
  const subtleBtnClass = `${themePreset.subSurfaceClass} ${themePreset.hoverClass}`;

  const widgetLabel =
    widgetType === 'flashcards'
      ? 'Vocab Flashcards'
      : widgetType === 'quiz'
      ? 'Multiple-Choice Quiz'
      : widgetType === 'listening'
      ? 'Listening & Script'
      : widgetType === 'cloze'
      ? 'Fill in the Blanks'
      : widgetType === 'matching'
      ? 'Matching Pairs'
      : widgetType === 'roleplay'
      ? 'Speaking Roleplay'
      : widgetType === 'grammar'
      ? 'Grammar Table'
      : widgetType === 'reading'
      ? 'Reading Passage'
      : widgetType === 'timer'
      ? 'Class Timer'
      : widgetType === 'poll'
      ? 'Live Poll'
      : widgetType === 'spinner'
      ? 'Prompt Wheel'
      : widgetType === 'dice'
      ? 'Dice'
      : widgetType === 'memory'
      ? 'Memory Game'
      : 'Lesson Checklist';

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border transition-colors ${surfaceClass}`}
    >
      {/* Drag Handle Header */}
      <div
        onPointerDown={onDragStartPointerDown}
        className={`flex h-9 shrink-0 cursor-grab items-center justify-between gap-2 border-b px-3 active:cursor-grabbing ${headerClass}`}
      >
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold">
          {widgetType === 'flashcards' && <BookOpen className="size-3.5 shrink-0 text-indigo-500" />}
          {widgetType === 'quiz' && <HelpCircle className="size-3.5 shrink-0 text-indigo-500" />}
          {widgetType === 'listening' && <Headphones className="size-3.5 shrink-0 text-sky-500" />}
          {widgetType === 'cloze' && <PenLine className="size-3.5 shrink-0 text-emerald-500" />}
          {widgetType === 'matching' && <Link2 className="size-3.5 shrink-0 text-violet-500" />}
          {widgetType === 'roleplay' && <MessageSquareQuote className="size-3.5 shrink-0 text-teal-500" />}
          {widgetType === 'grammar' && <Table2 className="size-3.5 shrink-0 text-amber-500" />}
          {widgetType === 'reading' && <BookOpenText className="size-3.5 shrink-0 text-indigo-500" />}
          {widgetType === 'timer' && <Timer className="size-3.5 shrink-0 text-indigo-500" />}
          {widgetType === 'poll' && <BarChart3 className="size-3.5 shrink-0 text-emerald-500" />}
          {widgetType === 'spinner' && <Dices className="size-3.5 shrink-0 text-amber-500" />}
          {widgetType === 'dice' && <Dices className="size-3.5 shrink-0 text-violet-500" />}
          {widgetType === 'memory' && <Brain className="size-3.5 shrink-0 text-violet-500" />}
          {widgetType === 'checklist' && <CheckSquare className="size-3.5 shrink-0 text-sky-500" />}
          <span className="truncate font-display">{widgetLabel}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {canEdit && onOpenInspector && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenInspector();
              }}
              title="Edit all widget text in Inspector"
              aria-label={`Edit ${widgetLabel} content`}
              className={`grid size-6 cursor-pointer place-items-center rounded-md transition-colors ${themePreset.mutedTextClass} ${themePreset.hoverClass}`}
            >
              <Pencil className="size-3" />
            </button>
          )}
          <GripHorizontal className="size-3.5 shrink-0 opacity-45" />
        </div>
      </div>

      {/* Widget Body */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="flex min-h-0 flex-1 flex-col overflow-hidden p-3.5"
      >
        {widgetType === 'flashcards' && (
          <FlashcardsWidgetBody
            data={
              (item.widgetData as FlashcardsWidgetData) ||
              (createDefaultWidgetData('flashcards') as FlashcardsWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            inputClass={inputClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'quiz' && (
          <QuizWidgetBody
            data={
              (item.widgetData as QuizWidgetData) ||
              (createDefaultWidgetData('quiz') as QuizWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
            onOpenInspector={onOpenInspector}
          />
        )}

        {widgetType === 'listening' && (
          <ListeningWidgetBody
            data={
              (item.widgetData as ListeningWidgetData) ||
              (createDefaultWidgetData('listening') as ListeningWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
            onOpenInspector={onOpenInspector}
          />
        )}

        {widgetType === 'cloze' && (
          <ClozeWidgetBody
            data={
              (item.widgetData as ClozeWidgetData) ||
              (createDefaultWidgetData('cloze') as ClozeWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            inputClass={inputClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'matching' && (
          <MatchingWidgetBody
            data={
              (item.widgetData as MatchingWidgetData) ||
              (createDefaultWidgetData('matching') as MatchingWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            inputClass={inputClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'roleplay' && (
          <RoleplayWidgetBody
            data={
              (item.widgetData as RoleplayWidgetData) ||
              (createDefaultWidgetData('roleplay') as RoleplayWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            inputClass={inputClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'grammar' && (
          <GrammarWidgetBody
            data={
              (item.widgetData as GrammarWidgetData) ||
              (createDefaultWidgetData('grammar') as GrammarWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
            onOpenInspector={onOpenInspector}
          />
        )}

        {widgetType === 'reading' && (
          <ReadingWidgetBody
            data={
              (item.widgetData as ReadingWidgetData) ||
              (createDefaultWidgetData('reading') as ReadingWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
            onOpenInspector={onOpenInspector}
          />
        )}

        {widgetType === 'timer' && (
          <TimerWidgetBody
            data={(item.widgetData as TimerWidgetData) || (createDefaultWidgetData('timer') as TimerWidgetData)}
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subtleBtnClass={subtleBtnClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'poll' && (
          <PollWidgetBody
            data={(item.widgetData as PollWidgetData) || (createDefaultWidgetData('poll') as PollWidgetData)}
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            inputClass={inputClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'spinner' && (
          <SpinnerWidgetBody
            data={(item.widgetData as SpinnerWidgetData) || (createDefaultWidgetData('spinner') as SpinnerWidgetData)}
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            inputClass={inputClass}
            subtleBtnClass={subtleBtnClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'dice' && (
          <DiceWidgetBody
            data={(item.widgetData as DiceWidgetData) || (createDefaultWidgetData('dice') as DiceWidgetData)}
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'memory' && (
          <MemoryGameWidgetBody
            data={
              (item.widgetData as MemoryGameWidgetData) ||
              (createDefaultWidgetData('memory') as MemoryGameWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            subSurfaceClass={themePreset.subSurfaceClass}
            subtleBtnClass={subtleBtnClass}
            inputClass={inputClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}

        {widgetType === 'checklist' && (
          <ChecklistWidgetBody
            data={
              (item.widgetData as ChecklistWidgetData) ||
              (createDefaultWidgetData('checklist') as ChecklistWidgetData)
            }
            canEdit={canEdit}
            isDarkCanvas={isDarkCanvas}
            hoverClass={themePreset.hoverClass}
            inputClass={inputClass}
            mutedTextClass={mutedTextClass}
            onUpdate={onUpdateWidgetData}
          />
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 1. SYNCED COUNTDOWN TIMER WIDGET
 * ========================================================================== */
function TimerWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subtleBtnClass,
  mutedTextClass,
  onUpdate,
}: {
  data: TimerWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subtleBtnClass: string;
  mutedTextClass: string;
  onUpdate: (next: TimerWidgetData) => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const chimedForRunRef = useRef<number | null>(null);

  const liveRemainingSec = useMemo(() => {
    if (!data.running || !data.startedAtMs) return data.remainingSec;
    const elapsedSec = Math.max(0, (nowMs - data.startedAtMs) / 1000);
    return Math.max(0, Math.ceil(data.remainingSec - elapsedSec));
  }, [data.remainingSec, data.running, data.startedAtMs, nowMs]);

  useEffect(() => {
    if (!data.running) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [data.running, data.startedAtMs]);

  useEffect(() => {
    if (data.running && liveRemainingSec <= 0 && data.startedAtMs) {
      if (chimedForRunRef.current !== data.startedAtMs) {
        chimedForRunRef.current = data.startedAtMs;
        if (data.soundEnabled !== false) {
          playGentleChime();
        }
        if (canEdit) {
          onUpdate({
            ...data,
            remainingSec: 0,
            running: false,
            startedAtMs: null,
          });
        }
      }
    }
  }, [canEdit, data, liveRemainingSec, onUpdate]);

  const progressPct =
    data.durationSec > 0 ? Math.max(0, Math.min(100, (liveRemainingSec / data.durationSec) * 100)) : 0;
  const isFinished = liveRemainingSec === 0;
  const isLow = liveRemainingSec > 0 && liveRemainingSec <= 30;

  const togglePlay = () => {
    if (!canEdit) return;
    if (data.running) {
      onUpdate({
        ...data,
        remainingSec: liveRemainingSec,
        running: false,
        startedAtMs: null,
      });
    } else {
      const startFrom = liveRemainingSec <= 0 ? data.durationSec : liveRemainingSec;
      onUpdate({
        ...data,
        remainingSec: startFrom,
        running: true,
        startedAtMs: Date.now(),
      });
    }
  };

  const applyPreset = (seconds: number) => {
    if (!canEdit) return;
    onUpdate({
      ...data,
      durationSec: seconds,
      remainingSec: seconds,
      running: false,
      startedAtMs: null,
    });
  };

  const addMinute = () => {
    if (!canEdit) return;
    const nextDuration = Math.min(7200, data.durationSec + 60);
    const nextRemaining = Math.min(7200, liveRemainingSec + 60);
    onUpdate({
      ...data,
      durationSec: nextDuration,
      remainingSec: nextRemaining,
      startedAtMs: data.running ? Date.now() : null,
    });
  };

  const resetTimer = () => {
    if (!canEdit) return;
    onUpdate({
      ...data,
      remainingSec: data.durationSec,
      running: false,
      startedAtMs: null,
    });
  };

  return (
    <div className="flex h-full flex-col justify-between gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`font-mono text-4xl font-bold tracking-tight tabular-nums ${
            isFinished
              ? 'text-rose-500'
              : isLow
              ? 'text-amber-500'
              : isDarkCanvas
              ? 'text-white'
              : 'text-slate-900'
          }`}
        >
          {formatClock(liveRemainingSec)}
        </span>

        {canEdit && (
          <button
            type="button"
            onClick={() =>
              onUpdate({ ...data, soundEnabled: data.soundEnabled === false })
            }
            aria-label={data.soundEnabled === false ? 'Unmute timer chime' : 'Mute timer chime'}
            title={data.soundEnabled === false ? 'Sound muted' : 'Chime on finish'}
            className={`grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border transition-colors ${subtleBtnClass}`}
          >
            {data.soundEnabled === false ? (
              <VolumeX className="size-3.5 opacity-70" />
            ) : (
              <Volume2 className="size-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Progress Bar */}
      <div
        className={`h-2 w-full overflow-hidden rounded-full ${
          isDarkCanvas ? 'bg-slate-800' : 'bg-slate-100'
        }`}
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ${
            isFinished ? 'bg-rose-500' : isLow ? 'bg-amber-500' : 'bg-indigo-500'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Quick Presets */}
      <div className="flex items-center gap-1">
        {[60, 180, 300, 600].map((sec) => (
          <button
            key={sec}
            type="button"
            disabled={!canEdit}
            onClick={() => applyPreset(sec)}
            className={`flex-1 cursor-pointer rounded-lg border py-1 text-[11px] font-semibold tabular-nums transition-colors disabled:opacity-50 ${
              data.durationSec === sec && !data.running
                ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-500'
                : subtleBtnClass
            }`}
          >
            {sec / 60}m
          </button>
        ))}
        <button
          type="button"
          disabled={!canEdit}
          onClick={addMinute}
          className={`cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-semibold tabular-nums transition-colors disabled:opacity-50 ${subtleBtnClass}`}
        >
          +1m
        </button>
      </div>

      {/* Transport Controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={!canEdit}
          onClick={togglePlay}
          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
        >
          {data.running ? (
            <>
              <Pause className="size-3.5" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="size-3.5 fill-current" />
              <span>{isFinished ? 'Restart' : 'Start'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={!canEdit}
          onClick={resetTimer}
          aria-label="Reset timer"
          className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border transition-colors disabled:opacity-50 ${subtleBtnClass}`}
        >
          <RotateCcw className="size-3.5" />
        </button>
      </div>

      {!canEdit && (
        <p className={`text-[10px] ${mutedTextClass}`}>Synced live with facilitator</p>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. LIVE POLL / GROUP VOTING WIDGET
 * ========================================================================== */
function PollWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  inputClass,
  mutedTextClass,
  onUpdate,
}: {
  data: PollWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  inputClass: string;
  mutedTextClass: string;
  onUpdate: (next: PollWidgetData) => void;
}) {
  const [newOptionLabel, setNewOptionLabel] = useState('');
  const [editingQuestion, setEditingQuestion] = useState(false);

  const totalVotes = useMemo(
    () => data.options.reduce((sum, opt) => sum + (opt.votes || 0), 0),
    [data.options]
  );

  const handleVote = (optionId: string) => {
    if (!canEdit) return;
    onUpdate({
      ...data,
      options: data.options.map((opt) =>
        opt.id === optionId ? { ...opt, votes: (opt.votes || 0) + 1 } : opt
      ),
    });
  };

  const handleAddOption = () => {
    const clean = newOptionLabel.trim();
    if (!clean || !canEdit || data.options.length >= 10) return;
    onUpdate({
      ...data,
      options: [...data.options, { id: createId('opt'), label: clean.slice(0, 80), votes: 0 }],
    });
    setNewOptionLabel('');
  };

  const handleResetVotes = () => {
    if (!canEdit) return;
    onUpdate({
      ...data,
      options: data.options.map((opt) => ({ ...opt, votes: 0 })),
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2">
        {editingQuestion && canEdit ? (
          <input
            type="text"
            autoFocus
            value={data.question}
            maxLength={160}
            onChange={(e) => onUpdate({ ...data, question: e.target.value })}
            onBlur={() => setEditingQuestion(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setEditingQuestion(false);
            }}
            className={`w-full rounded-lg border px-2 py-1 font-display text-xs font-semibold focus:outline-none select-text ${inputClass}`}
          />
        ) : (
          <button
            type="button"
            onClick={() => canEdit && setEditingQuestion(true)}
            className="flex-1 cursor-pointer text-left font-display text-sm font-semibold leading-snug hover:text-indigo-500"
          >
            {data.question || 'Quick Poll'}
          </button>
        )}
        {canEdit && totalVotes > 0 && (
          <button
            type="button"
            onClick={handleResetVotes}
            title="Reset all votes"
            className={`shrink-0 cursor-pointer rounded-md px-1.5 py-0.5 text-[10px] font-medium ${mutedTextClass} hover:text-rose-500`}
          >
            Reset
          </button>
        )}
      </div>

      {/* Options list */}
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
        {data.options.map((opt) => {
          const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={!canEdit}
              onClick={() => handleVote(opt.id)}
              className={`relative flex w-full cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-default hover:border-emerald-400/70 ${subSurfaceClass}`}
            >
              <span
                className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                  isDarkCanvas ? 'bg-emerald-500/20' : 'bg-emerald-500/15'
                }`}
                style={{ width: `${pct}%` }}
              />
              <span className="relative z-10 min-w-0 flex-1 truncate text-xs font-medium">
                {opt.label}
              </span>
              <span className="relative z-10 shrink-0 text-[11px] font-semibold tabular-nums">
                {opt.votes}{' '}
                <span className={`font-normal ${mutedTextClass}`}>({pct}%)</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Add option + Footer */}
      {canEdit && data.options.length < 10 && (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newOptionLabel}
            maxLength={80}
            onChange={(e) => setNewOptionLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddOption();
              }
            }}
            placeholder="Add option…"
            className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none select-text ${inputClass}`}
          />
          <button
            type="button"
            onClick={handleAddOption}
            disabled={!newOptionLabel.trim()}
            aria-label="Add poll option"
            className="grid size-7.5 shrink-0 cursor-pointer place-items-center rounded-lg bg-emerald-600 text-white transition-colors hover:bg-emerald-500 disabled:opacity-40"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      )}

      <div className={`flex items-center justify-between text-[11px] tabular-nums ${mutedTextClass}`}>
        <span>{totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}</span>
        <span>Click an option to vote</span>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. RANDOM PICKER / GROUP ROULETTE WHEEL WIDGET
 * ========================================================================== */
function SpinnerWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  inputClass,
  subtleBtnClass,
  mutedTextClass,
  onUpdate,
}: {
  data: SpinnerWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  inputClass: string;
  subtleBtnClass: string;
  mutedTextClass: string;
  onUpdate: (next: SpinnerWidgetData) => void;
}) {
  const [newEntry, setNewEntry] = useState('');
  const [showManage, setShowManage] = useState(false);

  const entries = data.entries.length > 0 ? data.entries : ['Option 1', 'Option 2'];
  const sliceAngle = 360 / entries.length;
  const nonce = data.spinNonce || 0;
  const selectedIndex =
    typeof data.selectedIndex === 'number' &&
    data.selectedIndex >= 0 &&
    data.selectedIndex < entries.length
      ? data.selectedIndex
      : null;

  // Deterministic rotation angle derived from spinNonce + selectedIndex so every collaborator lands on the exact same slice
  const wheelRotation = useMemo(() => {
    if (selectedIndex === null) return 0;
    const targetSliceMid = selectedIndex * sliceAngle + sliceAngle / 2;
    const baseRotations = Math.max(1, nonce) * 1440;
    return baseRotations + (360 - targetSliceMid);
  }, [nonce, selectedIndex, sliceAngle]);

  const handleSpin = () => {
    if (!canEdit || entries.length === 0) return;
    const nextIdx = Math.floor(Math.random() * entries.length);
    onUpdate({
      ...data,
      entries,
      selectedIndex: nextIdx,
      spinNonce: nonce + 1,
    });
  };

  const handleAddEntry = () => {
    const clean = newEntry.trim();
    if (!clean || !canEdit || entries.length >= 12) return;
    onUpdate({
      ...data,
      entries: [...entries, clean.slice(0, 48)],
    });
    setNewEntry('');
  };

  const handleRemoveEntry = (idx: number) => {
    if (!canEdit || entries.length <= 2) return;
    const next = entries.filter((_, i) => i !== idx);
    onUpdate({
      ...data,
      entries: next,
      selectedIndex: null,
    });
  };

  const winnerLabel = selectedIndex !== null ? entries[selectedIndex] : null;

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        {canEdit ? (
          <input
            type="text"
            value={data.title || ''}
            maxLength={80}
            placeholder="Prompt Wheel"
            onChange={(e) => onUpdate({ ...data, title: e.target.value })}
            aria-label="Spinner title"
            className="min-w-0 flex-1 truncate rounded bg-transparent font-display text-xs font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
          />
        ) : (
          <p className="truncate font-display text-xs font-semibold">
            {data.title || 'Random Picker'}
          </p>
        )}
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowManage((v) => !v)}
            className={`shrink-0 cursor-pointer rounded-lg border px-2 py-0.5 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
          >
            {showManage ? 'Wheel' : `Edit (${entries.length})`}
          </button>
        )}
      </div>

      {showManage && canEdit ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
            {entries.map((entry, idx) => (
              <div
                key={`${entry}-${idx}`}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${subSurfaceClass}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: WHEEL_SLICE_COLORS[idx % WHEEL_SLICE_COLORS.length] }}
                  />
                  <span className="truncate">{entry}</span>
                </span>
                <button
                  type="button"
                  disabled={entries.length <= 2}
                  onClick={() => handleRemoveEntry(idx)}
                  className="cursor-pointer text-slate-400 hover:text-rose-500 disabled:opacity-30"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newEntry}
              maxLength={48}
              onChange={(e) => setNewEntry(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddEntry();
                }
              }}
              placeholder="Add name or topic…"
              className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none select-text ${inputClass}`}
            />
            <button
              type="button"
              onClick={handleAddEntry}
              disabled={!newEntry.trim()}
              className="grid size-7.5 shrink-0 cursor-pointer place-items-center rounded-lg bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-40"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Spinning Wheel */}
          <div className="relative mx-auto flex size-40 shrink-0 items-center justify-center">
            {/* Top Pointer */}
            <div
              className="absolute -top-1 left-1/2 z-20 -translate-x-1/2"
              aria-hidden="true"
            >
              <div className="h-0 w-0 border-x-[7px] border-t-[12px] border-x-transparent border-t-rose-500 drop-shadow-sm" />
            </div>

            <svg
              viewBox="0 0 120 120"
              className="size-full drop-shadow-sm"
              style={{
                transform: `rotate(${wheelRotation}deg)`,
                transition: 'transform 2.2s cubic-bezier(0.18, 0.89, 0.22, 1)',
              }}
            >
              {entries.map((entry, idx) => {
                const startRad = ((idx * sliceAngle - 90) * Math.PI) / 180;
                const endRad = (((idx + 1) * sliceAngle - 90) * Math.PI) / 180;
                const x1 = 60 + 56 * Math.cos(startRad);
                const y1 = 60 + 56 * Math.sin(startRad);
                const x2 = 60 + 56 * Math.cos(endRad);
                const y2 = 60 + 56 * Math.sin(endRad);
                const largeArc = sliceAngle > 180 ? 1 : 0;
                const midAngle = idx * sliceAngle + sliceAngle / 2 - 90;
                const textRad = (midAngle * Math.PI) / 180;
                const tx = 60 + 35 * Math.cos(textRad);
                const ty = 60 + 35 * Math.sin(textRad);
                const fill = WHEEL_SLICE_COLORS[idx % WHEEL_SLICE_COLORS.length];
                return (
                  <g key={`${entry}-${idx}`}>
                    <path
                      d={`M 60 60 L ${x1} ${y1} A 56 56 0 ${largeArc} 1 ${x2} ${y2} Z`}
                      fill={fill}
                      stroke={isDarkCanvas ? '#0f172a' : '#ffffff'}
                      strokeWidth="1.5"
                    />
                    <text
                      x={tx}
                      y={ty}
                      fill="#ffffff"
                      fontSize={entries.length > 7 ? '5.5' : '6.8'}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${midAngle + 90}, ${tx}, ${ty})`}
                    >
                      {entry.length > 9 ? `${entry.slice(0, 8)}…` : entry}
                    </text>
                  </g>
                );
              })}
              <circle
                cx="60"
                cy="60"
                r="9"
                fill={isDarkCanvas ? '#0f172a' : '#ffffff'}
                stroke={isDarkCanvas ? '#334155' : '#cbd5e1'}
                strokeWidth="2"
              />
            </svg>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className={`text-[10px] font-medium uppercase tracking-wider ${mutedTextClass}`}>
                Selected
              </p>
              <p className="truncate font-display text-sm font-bold text-amber-500">
                {winnerLabel || 'Ready to spin'}
              </p>
            </div>
            <button
              type="button"
              disabled={!canEdit}
              onClick={handleSpin}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-600 disabled:opacity-50"
            >
              <Dices className="size-3.5" />
              <span>Spin</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. SHARED GROUP CHECKLIST / AGENDA WIDGET
 * ========================================================================== */
function ChecklistWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  hoverClass,
  inputClass,
  mutedTextClass,
  onUpdate,
}: {
  data: ChecklistWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  hoverClass: string;
  inputClass: string;
  mutedTextClass: string;
  onUpdate: (next: ChecklistWidgetData) => void;
}) {
  const [newTask, setNewTask] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);

  const completedCount = data.items.filter((it) => it.done).length;
  const totalCount = data.items.length;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const toggleItem = (id: string) => {
    if (!canEdit) return;
    onUpdate({
      ...data,
      items: data.items.map((it) => (it.id === id ? { ...it, done: !it.done } : it)),
    });
  };

  const addTask = () => {
    const clean = newTask.trim();
    if (!clean || !canEdit || data.items.length >= 24) return;
    onUpdate({
      ...data,
      items: [...data.items, { id: createId('chk'), text: clean.slice(0, 140), done: false }],
    });
    setNewTask('');
  };

  const removeTask = (id: string) => {
    if (!canEdit) return;
    onUpdate({
      ...data,
      items: data.items.filter((it) => it.id !== id),
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        {editingTitle && canEdit ? (
          <input
            type="text"
            autoFocus
            value={data.title}
            maxLength={100}
            onChange={(e) => onUpdate({ ...data, title: e.target.value })}
            onBlur={() => setEditingTitle(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setEditingTitle(false);
            }}
            className={`w-full rounded-lg border px-2 py-1 font-display text-xs font-semibold focus:outline-none select-text ${inputClass}`}
          />
        ) : (
          <button
            type="button"
            onClick={() => canEdit && setEditingTitle(true)}
            className="truncate text-left font-display text-sm font-semibold hover:text-sky-500"
          >
            {data.title || 'Workshop Agenda'}
          </button>
        )}
        <span className={`shrink-0 text-[11px] font-semibold tabular-nums ${mutedTextClass}`}>
          {completedCount}/{totalCount}
        </span>
      </div>

      <div
        className={`h-1.5 w-full overflow-hidden rounded-full ${
          isDarkCanvas ? 'bg-white/10' : 'bg-black/8'
        }`}
      >
        <div
          className="h-full rounded-full bg-sky-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
        {data.items.map((task) => (
          <div
            key={task.id}
            className={`group/row flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors ${hoverClass}`}
          >
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => toggleItem(task.id)}
              aria-label={task.done ? `Mark "${task.text}" incomplete` : `Mark "${task.text}" complete`}
              className={`grid size-4.5 shrink-0 cursor-pointer place-items-center rounded border transition-colors ${
                task.done
                  ? 'border-sky-500 bg-sky-500 text-white'
                  : isDarkCanvas
                  ? 'border-white/25 bg-slate-900'
                  : 'border-slate-300 bg-white'
              }`}
            >
              {task.done && <Check className="size-3" strokeWidth={3} />}
            </button>
            {canEdit ? (
              <input
                type="text"
                value={task.text}
                maxLength={140}
                onChange={(e) =>
                  onUpdate({
                    ...data,
                    items: data.items.map((it) =>
                      it.id === task.id ? { ...it, text: e.target.value } : it
                    ),
                  })
                }
                aria-label="Checklist step text"
                className={`min-w-0 flex-1 truncate rounded bg-transparent text-xs hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text ${
                  task.done ? 'line-through opacity-50' : ''
                }`}
              />
            ) : (
              <span
                className={`min-w-0 flex-1 truncate text-xs ${
                  task.done ? 'line-through opacity-50' : ''
                }`}
              >
                {task.text}
              </span>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => removeTask(task.id)}
                aria-label={`Remove ${task.text}`}
                className="cursor-pointer opacity-0 transition-opacity hover:text-rose-500 group-hover/row:opacity-100"
              >
                <Trash2 className="size-3" />
              </button>
            )}
          </div>
        ))}
      </div>

      {canEdit && (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newTask}
            maxLength={140}
            onChange={(e) => setNewTask(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTask();
              }
            }}
            placeholder="Add step…"
            className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none select-text ${inputClass}`}
          />
          <button
            type="button"
            onClick={addTask}
            disabled={!newTask.trim()}
            aria-label="Add checklist item"
            className="grid size-7.5 shrink-0 cursor-pointer place-items-center rounded-lg bg-sky-600 text-white transition-colors hover:bg-sky-500 disabled:opacity-40"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
