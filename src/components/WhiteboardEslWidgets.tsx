import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Link2,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  computeFlashcardProgress,
  computeMatchingProgress,
  evaluateClozeAnswers,
  evaluateMatchingAttempt,
  parseClozeTemplate,
} from '../lib/lessonSlides';
import { createId } from '../lib/mindmapLayout';
import type {
  ClozeWidgetData,
  FlashcardsWidgetData,
  MatchingWidgetData,
  RoleplayWidgetData,
} from '../types/mindmap';

export function speakEnglishPhrase(
  text: string,
  accent: 'en-US' | 'en-GB' = 'en-US',
  rate = 0.96
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = accent;
    utterance.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find((v) => v.lang.toLowerCase() === accent.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (match) utterance.voice = match;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Browser speech synthesis may be unavailable in restricted environments
  }
}

/* ============================================================================
 * 1. VOCABULARY FLASHCARDS WITH PRONUNCIATION & MASTERY
 * ========================================================================== */
export function FlashcardsWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  inputClass,
  mutedTextClass,
  onUpdate,
}: {
  data: FlashcardsWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  inputClass: string;
  mutedTextClass: string;
  onUpdate: (next: FlashcardsWidgetData) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [newPhonetic, setNewPhonetic] = useState('');
  const [newDef, setNewDef] = useState('');
  const [newExample, setNewExample] = useState('');

  const cards = data.cards || [];
  const masteredIds = data.masteredIds || [];
  const accent = data.accent === 'en-GB' ? 'en-GB' : 'en-US';
  const progress = useMemo(
    () =>
      computeFlashcardProgress(
        cards.map((c) => c.id),
        data.currentIndex ?? 0,
        masteredIds
      ),
    [cards, data.currentIndex, masteredIds]
  );

  const activeCard = cards[progress.safeIndex] ?? null;
  const isMastered = activeCard ? masteredIds.includes(activeCard.id) : false;

  const setIndex = (nextIdx: number) => {
    onUpdate({
      ...data,
      currentIndex: nextIdx,
      flipped: false,
    });
  };

  const toggleFlip = () => {
    onUpdate({
      ...data,
      flipped: !data.flipped,
    });
  };

  const toggleMastered = () => {
    if (!activeCard) return;
    const nextMastered = isMastered
      ? masteredIds.filter((id) => id !== activeCard.id)
      : [...masteredIds, activeCard.id];
    onUpdate({
      ...data,
      masteredIds: nextMastered,
    });
  };

  const toggleAccent = () => {
    onUpdate({
      ...data,
      accent: accent === 'en-US' ? 'en-GB' : 'en-US',
    });
  };

  const handleAddCard = () => {
    const term = newTerm.trim();
    const definition = newDef.trim();
    if (!term || !definition || !canEdit || cards.length >= 30) return;
    const nextCards = [
      ...cards,
      {
        id: createId('card'),
        term: term.slice(0, 80),
        phonetic: newPhonetic.trim().slice(0, 60) || undefined,
        partOfSpeech: 'vocab',
        definition: definition.slice(0, 240),
        example: newExample.trim().slice(0, 240) || `Example with "${term}".`,
      },
    ];
    onUpdate({
      ...data,
      cards: nextCards,
      currentIndex: nextCards.length - 1,
      flipped: false,
    });
    setNewTerm('');
    setNewPhonetic('');
    setNewDef('');
    setNewExample('');
  };

  const handleDeleteCard = (id: string) => {
    if (!canEdit || cards.length <= 1) return;
    const nextCards = cards.filter((c) => c.id !== id);
    onUpdate({
      ...data,
      cards: nextCards,
      currentIndex: Math.min(progress.safeIndex, Math.max(0, nextCards.length - 1)),
      masteredIds: masteredIds.filter((m) => m !== id),
      flipped: false,
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {canEdit ? (
            <input
              type="text"
              value={data.title}
              maxLength={100}
              onChange={(e) => onUpdate({ ...data, title: e.target.value })}
              aria-label="Flashcards title"
              className="w-full truncate rounded bg-transparent font-display text-sm font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
            />
          ) : (
            <p className="truncate font-display text-sm font-semibold">
              {data.title || 'Vocabulary Flashcards'}
            </p>
          )}
          <p className={`text-[11px] tabular-nums ${mutedTextClass}`}>
            Card {cards.length > 0 ? progress.safeIndex + 1 : 0}/{cards.length} · {progress.masteredCount} mastered
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={toggleAccent}
            title="Switch pronunciation accent (US / UK)"
            className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
          >
            {accent === 'en-GB' ? 'UK' : 'US'}
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
            >
              <Pencil className="size-3" />
              <span>{editing ? 'Practice' : 'Edit'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mastery progress bar */}
      <div className={`h-1.5 w-full overflow-hidden rounded-full ${isDarkCanvas ? 'bg-white/10' : 'bg-black/8'}`}>
        <div
          className="h-full rounded-full bg-indigo-500 transition-all duration-300"
          style={{ width: `${progress.percent}%` }}
        />
      </div>

      {editing && canEdit ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {cards.map((card) => (
              <div
                key={card.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${subSurfaceClass}`}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{card.term}</p>
                  <p className={`truncate text-[11px] ${mutedTextClass}`}>{card.definition}</p>
                </div>
                <button
                  type="button"
                  disabled={cards.length <= 1}
                  onClick={() => handleDeleteCard(card.id)}
                  aria-label={`Delete ${card.term}`}
                  className="cursor-pointer text-slate-400 hover:text-rose-500 disabled:opacity-30"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              placeholder="Word or idiom…"
              className={`rounded-lg border px-2 py-1 text-xs focus:outline-none select-text ${inputClass}`}
            />
            <input
              type="text"
              value={newPhonetic}
              onChange={(e) => setNewPhonetic(e.target.value)}
              placeholder="IPA e.g. /ˈkɒf.i/"
              className={`rounded-lg border px-2 py-1 font-mono text-xs focus:outline-none select-text ${inputClass}`}
            />
            <input
              type="text"
              value={newDef}
              onChange={(e) => setNewDef(e.target.value)}
              placeholder="Clear definition…"
              className={`col-span-2 rounded-lg border px-2 py-1 text-xs focus:outline-none select-text ${inputClass}`}
            />
            <input
              type="text"
              value={newExample}
              onChange={(e) => setNewExample(e.target.value)}
              placeholder="Example sentence…"
              className={`rounded-lg border px-2 py-1 text-xs focus:outline-none select-text ${inputClass}`}
            />
            <button
              type="button"
              onClick={handleAddCard}
              disabled={!newTerm.trim() || !newDef.trim()}
              className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              <Plus className="size-3.5" />
              <span>Add Card</span>
            </button>
          </div>
        </div>
      ) : activeCard ? (
        <>
          {/* Interactive Card Stage */}
          <div
            role="button"
            tabIndex={0}
            onClick={toggleFlip}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleFlip();
              }
            }}
            aria-label={data.flipped ? 'Show vocabulary term' : 'Flip card to reveal meaning and example'}
            className={`relative flex min-h-0 flex-1 cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
              data.flipped
                ? isDarkCanvas
                  ? 'border-indigo-400/40 bg-indigo-950/35'
                  : 'border-indigo-200 bg-indigo-50/70'
                : subSurfaceClass
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[10px] font-semibold uppercase tracking-wider ${mutedTextClass}`}>
                {data.flipped
                  ? 'Meaning & Example'
                  : [activeCard.partOfSpeech, 'Click to flip'].filter(Boolean).join(' · ')}
              </span>
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglishPhrase(
                      data.flipped ? activeCard.example || activeCard.definition : activeCard.term,
                      accent,
                      0.96
                    )
                  }
                  aria-label="Listen at normal speed"
                  title="Listen"
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${subtleBtnClass}`}
                >
                  <Volume2 className="size-3.5 text-indigo-500" />
                  <span>Listen</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglishPhrase(
                      data.flipped ? activeCard.example || activeCard.definition : activeCard.term,
                      accent,
                      0.68
                    )
                  }
                  aria-label="Listen slowly"
                  title="Slow pronunciation (0.7x)"
                  className={`cursor-pointer rounded-lg border px-1.5 py-1 text-[10px] font-semibold tabular-nums transition-colors ${subtleBtnClass}`}
                >
                  0.7×
                </button>
              </div>
            </div>

            {data.flipped ? (
              <div className="my-auto space-y-2 py-1">
                <p className="font-display text-base font-semibold leading-snug">
                  {activeCard.definition}
                </p>
                {activeCard.example && (
                  <p className={`rounded-xl border px-3 py-2 text-xs italic leading-relaxed ${subSurfaceClass}`}>
                    “{activeCard.example}”
                  </p>
                )}
              </div>
            ) : (
              <div className="my-auto py-2 text-center">
                <p className="font-display text-2xl font-bold tracking-tight">
                  {activeCard.term}
                </p>
                {activeCard.phonetic && (
                  <p className={`mt-1 font-mono text-xs ${mutedTextClass}`}>
                    {activeCard.phonetic}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className={`text-[11px] ${mutedTextClass}`}>
                {data.flipped ? 'Tap card to view word' : 'Tap card to reveal definition'}
              </span>
              {isMastered && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500">
                  <CheckCircle2 className="size-3.5" />
                  <span>Mastered</span>
                </span>
              )}
            </div>
          </div>

          {/* Deck Controls */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setIndex(progress.prevIndex)}
              aria-label="Previous flashcard"
              className={`grid size-8 cursor-pointer place-items-center rounded-xl border transition-colors ${subtleBtnClass}`}
            >
              <ChevronLeft className="size-4" />
            </button>

            <button
              type="button"
              onClick={toggleFlip}
              className={`flex-1 cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${subtleBtnClass}`}
            >
              {data.flipped ? 'Show Word' : 'Flip Card'}
            </button>

            <button
              type="button"
              onClick={toggleMastered}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                isMastered
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                  : subtleBtnClass
              }`}
            >
              <Star className={`size-3.5 ${isMastered ? 'fill-current' : ''}`} />
              <span>{isMastered ? 'Mastered' : 'Got it'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIndex(progress.nextIndex)}
              aria-label="Next flashcard"
              className={`grid size-8 cursor-pointer place-items-center rounded-xl border transition-colors ${subtleBtnClass}`}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </>
      ) : (
        <p className={`text-xs ${mutedTextClass}`}>No flashcards yet.</p>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. FILL-IN-THE-BLANKS (CLOZE) GRAMMAR & VOCABULARY EXERCISE
 * ========================================================================== */
export function ClozeWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  inputClass,
  mutedTextClass,
  onUpdate,
}: {
  data: ClozeWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  inputClass: string;
  mutedTextClass: string;
  onUpdate: (next: ClozeWidgetData) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [focusedBlankId, setFocusedBlankId] = useState<string | null>(null);

  const blanks = data.blanks || [];
  const responses = data.responses || {};
  const segments = useMemo(
    () => parseClozeTemplate(data.template || '', blanks),
    [data.template, blanks]
  );
  const evaluation = useMemo(
    () => evaluateClozeAnswers(blanks, responses),
    [blanks, responses]
  );

  const setBlankValue = (blankId: string, value: string) => {
    onUpdate({
      ...data,
      responses: { ...responses, [blankId]: value },
      checked: false,
    });
  };

  const handleWordBankPick = (word: string) => {
    const targetId =
      (focusedBlankId && blanks.some((b) => b.id === focusedBlankId)
        ? focusedBlankId
        : null) ||
      blanks.find((b) => !(responses[b.id] || '').trim())?.id ||
      blanks[0]?.id;
    if (!targetId) return;
    setBlankValue(targetId, word);
    const nextEmpty = blanks.find((b) => b.id !== targetId && !(responses[b.id] || '').trim());
    setFocusedBlankId(nextEmpty?.id ?? null);
  };

  const handleCheck = () => {
    onUpdate({ ...data, checked: true });
  };

  const handleReset = () => {
    onUpdate({
      ...data,
      responses: {},
      checked: false,
      showAnswers: false,
    });
  };

  const toggleAnswers = () => {
    onUpdate({
      ...data,
      showAnswers: !data.showAnswers,
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {canEdit ? (
            <>
              <input
                type="text"
                value={data.title}
                maxLength={100}
                onChange={(e) => onUpdate({ ...data, title: e.target.value })}
                aria-label="Fill in the blanks title"
                className="w-full truncate rounded bg-transparent font-display text-sm font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
              />
              <input
                type="text"
                value={data.instruction || ''}
                maxLength={160}
                placeholder="Add instruction…"
                onChange={(e) => onUpdate({ ...data, instruction: e.target.value })}
                aria-label="Fill in the blanks instruction"
                className={`w-full truncate rounded bg-transparent text-[11px] hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text ${mutedTextClass}`}
              />
            </>
          ) : (
            <>
              <p className="truncate font-display text-sm font-semibold">
                {data.title || 'Fill in the Blanks'}
              </p>
              {data.instruction && (
                <p className={`truncate text-[11px] ${mutedTextClass}`}>{data.instruction}</p>
              )}
            </>
          )}
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
          >
            <Pencil className="size-3" />
            <span>{editing ? 'Done' : 'Edit'}</span>
          </button>
        )}
      </div>

      {editing && canEdit ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
          <label className="space-y-1 text-[11px]">
            <span className={mutedTextClass}>Sentence (use {'{{1}}'}, {'{{2}}'} for blanks)</span>
            <textarea
              value={data.template}
              onChange={(e) => onUpdate({ ...data, template: e.target.value })}
              rows={3}
              className={`w-full resize-none rounded-lg border p-2 text-xs focus:outline-none select-text ${inputClass}`}
            />
          </label>
          <div className="space-y-1.5">
            <span className={`text-[11px] ${mutedTextClass}`}>Answer Key</span>
            {blanks.map((blank, idx) => (
              <div key={blank.id} className="flex items-center gap-1.5">
                <span className={`w-7 shrink-0 font-mono text-[11px] ${mutedTextClass}`}>
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  value={blank.answer}
                  onChange={(e) =>
                    onUpdate({
                      ...data,
                      blanks: blanks.map((b) =>
                        b.id === blank.id ? { ...b, answer: e.target.value } : b
                      ),
                    })
                  }
                  className={`min-w-0 flex-1 rounded-lg border px-2 py-1 text-xs focus:outline-none select-text ${inputClass}`}
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Word Bank */}
          {Array.isArray(data.wordBank) && data.wordBank.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-[10px] font-semibold uppercase tracking-wider ${mutedTextClass}`}>
                Word Bank:
              </span>
              {data.wordBank.map((word, idx) => (
                <button
                  key={`${word}-${idx}`}
                  type="button"
                  onClick={() => handleWordBankPick(word)}
                  className={`cursor-pointer rounded-lg border px-2 py-0.5 text-xs font-medium transition-colors hover:border-indigo-400 ${subtleBtnClass}`}
                >
                  {word}
                </button>
              ))}
            </div>
          )}

          {/* Sentence with Inline Blanks */}
          <div
            className={`min-h-0 flex-1 overflow-y-auto rounded-xl border p-3 text-sm leading-8 ${subSurfaceClass}`}
          >
            {segments.map((seg, idx) => {
              if (seg.kind === 'text') {
                return <span key={`txt-${idx}`}>{seg.value}</span>;
              }
              const blank = blanks[seg.index];
              const value = data.showAnswers ? blank?.answer ?? '' : responses[seg.blankId] ?? '';
              const status = data.checked ? evaluation.results[seg.blankId] : undefined;
              const statusBorder =
                status === 'correct'
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                  : status === 'incorrect'
                  ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                  : isDarkCanvas
                  ? 'border-indigo-400/50 bg-slate-900 text-white'
                  : 'border-indigo-300 bg-white text-slate-900';

              return (
                <span key={seg.blankId} className="mx-1 inline-flex items-center gap-1 align-baseline">
                  <input
                    type="text"
                    value={value}
                    readOnly={Boolean(data.showAnswers)}
                    onFocus={() => setFocusedBlankId(seg.blankId)}
                    onChange={(e) => setBlankValue(seg.blankId, e.target.value)}
                    placeholder={blank?.hint || `(${seg.index + 1})`}
                    aria-label={`Blank ${seg.index + 1}`}
                    style={{
                      width: `${Math.max(
                        9,
                        Math.min(
                          22,
                          Math.max(
                            value.length,
                            blank?.answer.length || 0,
                            blank?.hint?.length || 0
                          ) + 4
                        )
                      )}ch`,
                    }}
                    className={`rounded-lg border px-2 py-0.5 text-center font-mono text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 select-text ${statusBorder}`}
                  />
                  {status === 'correct' && (
                    <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" aria-label="Correct" />
                  )}
                  {status === 'incorrect' && (
                    <AlertCircle className="size-3.5 shrink-0 text-rose-500" aria-label="Incorrect" />
                  )}
                </span>
              );
            })}
          </div>

          {/* Accessible Feedback Banner */}
          {data.checked && (
            <div
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                evaluation.isAllCorrect
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {evaluation.isAllCorrect ? (
                  <CheckCircle2 className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
                )}
                <span>
                  {evaluation.isAllCorrect
                    ? 'Excellent — all answers correct'
                    : `${evaluation.correctCount} of ${evaluation.total} correct — review highlighted blanks`}
                </span>
              </span>
              <span className="tabular-nums">{evaluation.percent}%</span>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCheck}
              className="flex-1 cursor-pointer rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
            >
              Check Answers
            </button>
            <button
              type="button"
              onClick={toggleAnswers}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${subtleBtnClass}`}
            >
              {data.showAnswers ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
              <span>{data.showAnswers ? 'Hide Key' : 'Answer Key'}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset blanks"
              title="Clear answers"
              className={`grid size-8 shrink-0 cursor-pointer place-items-center rounded-xl border transition-colors ${subtleBtnClass}`}
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. VOCABULARY MATCHING PAIRS ACTIVITY
 * ========================================================================== */
export function MatchingWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  inputClass,
  mutedTextClass,
  onUpdate,
}: {
  data: MatchingWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  inputClass: string;
  mutedTextClass: string;
  onUpdate: (next: MatchingWidgetData) => void;
}) {
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [mismatchMessage, setMismatchMessage] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [newLeft, setNewLeft] = useState('');
  const [newRight, setNewRight] = useState('');

  const pairs = data.pairs || [];
  const matchedIds = data.matchedIds || [];
  const progress = useMemo(
    () => computeMatchingProgress(pairs, matchedIds),
    [pairs, matchedIds]
  );

  // Deterministic right-column shuffle so matching isn't trivially row-aligned
  const shuffledRight = useMemo(() => {
    return [...pairs].sort((a, b) => {
      const hashA = a.right.length * 31 + a.id.charCodeAt(a.id.length - 1);
      const hashB = b.right.length * 31 + b.id.charCodeAt(b.id.length - 1);
      return hashA - hashB;
    });
  }, [pairs]);

  const handlePickRight = (rightId: string) => {
    if (!selectedLeftId || matchedIds.includes(rightId)) return;
    if (evaluateMatchingAttempt(pairs, selectedLeftId, rightId)) {
      setMismatchMessage(null);
      setSelectedLeftId(null);
      onUpdate({
        ...data,
        matchedIds: [...new Set([...matchedIds, rightId])],
      });
    } else {
      setMismatchMessage('Not a match — try another meaning.');
    }
  };

  const handleReset = () => {
    setSelectedLeftId(null);
    setMismatchMessage(null);
    onUpdate({
      ...data,
      matchedIds: [],
    });
  };

  const handleAddPair = () => {
    const l = newLeft.trim();
    const r = newRight.trim();
    if (!l || !r || !canEdit || pairs.length >= 10) return;
    onUpdate({
      ...data,
      pairs: [...pairs, { id: createId('pair'), left: l.slice(0, 80), right: r.slice(0, 120) }],
    });
    setNewLeft('');
    setNewRight('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {canEdit ? (
            <input
              type="text"
              value={data.title}
              maxLength={100}
              onChange={(e) => onUpdate({ ...data, title: e.target.value })}
              aria-label="Matching activity title"
              className="w-full truncate rounded bg-transparent font-display text-sm font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
            />
          ) : (
            <p className="truncate font-display text-sm font-semibold">
              {data.title || 'Match the Expressions'}
            </p>
          )}
          <p className={`text-[11px] tabular-nums ${mutedTextClass}`}>
            {progress.matchedCount}/{progress.total} matched · Select a word, then its meaning
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {matchedIds.length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              title="Reset matches"
              className={`grid size-7 cursor-pointer place-items-center rounded-lg border transition-colors ${subtleBtnClass}`}
            >
              <RotateCcw className="size-3.5" />
            </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
            >
              <Pencil className="size-3" />
              <span>{editing ? 'Play' : 'Edit'}</span>
            </button>
          )}
        </div>
      </div>

      {editing && canEdit ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {pairs.map((p) => (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${subSurfaceClass}`}
              >
                <span className="truncate font-semibold">{p.left}</span>
                <span className={`truncate text-[11px] ${mutedTextClass}`}>→ {p.right}</span>
                <button
                  type="button"
                  disabled={pairs.length <= 2}
                  onClick={() =>
                    onUpdate({
                      ...data,
                      pairs: pairs.filter((x) => x.id !== p.id),
                      matchedIds: matchedIds.filter((id) => id !== p.id),
                    })
                  }
                  className="cursor-pointer text-slate-400 hover:text-rose-500 disabled:opacity-30"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={newLeft}
              onChange={(e) => setNewLeft(e.target.value)}
              placeholder="Expression…"
              className={`rounded-lg border px-2 py-1 text-xs focus:outline-none select-text ${inputClass}`}
            />
            <input
              type="text"
              value={newRight}
              onChange={(e) => setNewRight(e.target.value)}
              placeholder="Meaning…"
              className={`rounded-lg border px-2 py-1 text-xs focus:outline-none select-text ${inputClass}`}
            />
            <button
              type="button"
              onClick={handleAddPair}
              disabled={!newLeft.trim() || !newRight.trim()}
              className="col-span-2 inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
            >
              <Plus className="size-3.5" />
              <span>Add Pair</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-2 overflow-y-auto pr-0.5">
            {/* Left Column: Terms */}
            <div className="space-y-1.5">
              {pairs.map((pair) => {
                const isMatched = matchedIds.includes(pair.id);
                const isSelected = selectedLeftId === pair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    disabled={isMatched}
                    onClick={() => {
                      setSelectedLeftId(isSelected ? null : pair.id);
                      setMismatchMessage(null);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-all disabled:cursor-default ${
                      isMatched
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                        : isSelected
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                        : subSurfaceClass
                    }`}
                  >
                    <span className="min-w-0 flex-1 leading-snug">{pair.left}</span>
                    {isMatched ? (
                      <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />
                    ) : isSelected ? (
                      <Link2 className="size-3.5 shrink-0 text-indigo-500" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Right Column: Definitions */}
            <div className="space-y-1.5">
              {shuffledRight.map((pair) => {
                const isMatched = matchedIds.includes(pair.id);
                return (
                  <button
                    key={pair.id}
                    type="button"
                    disabled={isMatched || !selectedLeftId}
                    onClick={() => handlePickRight(pair.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left text-xs leading-snug transition-all disabled:cursor-default ${
                      isMatched
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                        : selectedLeftId
                        ? isDarkCanvas
                          ? 'border-white/20 bg-white/5 hover:border-indigo-400'
                          : 'border-slate-300 bg-white hover:border-indigo-400'
                        : subSurfaceClass
                    }`}
                  >
                    <span className="min-w-0 flex-1">{pair.right}</span>
                    {isMatched && <Check className="size-3.5 shrink-0 text-emerald-500" />}
                  </button>
                );
              })}
            </div>
          </div>

          {progress.isComplete ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-4" />
                <span>All pairs matched!</span>
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="cursor-pointer underline hover:opacity-80"
              >
                Play again
              </button>
            </div>
          ) : mismatchMessage ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-300">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>{mismatchMessage}</span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

/* ============================================================================
 * 4. SPEAKING ROLEPLAY & TARGET PHRASES CARD
 * ========================================================================== */
export function RoleplayWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  inputClass,
  mutedTextClass,
  onUpdate,
}: {
  data: RoleplayWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  inputClass: string;
  mutedTextClass: string;
  onUpdate: (next: RoleplayWidgetData) => void;
}) {
  const [newPhrase, setNewPhrase] = useState('');
  const phrases = data.targetPhrases || [];
  const usedCount = phrases.filter((p) => p.used).length;

  const togglePhrase = (id: string) => {
    onUpdate({
      ...data,
      targetPhrases: phrases.map((p) => (p.id === id ? { ...p, used: !p.used } : p)),
    });
  };

  const addPhrase = () => {
    const clean = newPhrase.trim();
    if (!clean || !canEdit || phrases.length >= 12) return;
    onUpdate({
      ...data,
      targetPhrases: [...phrases, { id: createId('phr'), phrase: clean.slice(0, 120), used: false }],
    });
    setNewPhrase('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {canEdit ? (
            <input
              type="text"
              value={data.title}
              maxLength={100}
              onChange={(e) => onUpdate({ ...data, title: e.target.value })}
              aria-label="Roleplay title"
              className="w-full truncate rounded bg-transparent font-display text-sm font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
            />
          ) : (
            <p className="truncate font-display text-sm font-semibold">
              {data.title || 'Speaking Roleplay'}
            </p>
          )}
          <p className={`text-[11px] ${mutedTextClass}`}>
            {data.cefrLevel || 'B1'} · Pair Speaking · {usedCount}/{phrases.length} target phrases used
          </p>
        </div>
        <button
          type="button"
          onClick={() => speakEnglishPhrase(data.scenario, 'en-US', 0.95)}
          title="Read scenario aloud"
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
        >
          <Volume2 className="size-3 text-teal-500" />
          <span>Read</span>
        </button>
      </div>

      {canEdit ? (
        <textarea
          value={data.scenario}
          rows={2}
          maxLength={400}
          onChange={(e) => onUpdate({ ...data, scenario: e.target.value })}
          aria-label="Roleplay scenario"
          className={`w-full resize-none rounded-xl border px-3 py-2 text-xs leading-relaxed focus:outline-none select-text ${subSurfaceClass}`}
        />
      ) : (
        <p className={`rounded-xl border px-3 py-2 text-xs leading-relaxed ${subSurfaceClass}`}>
          {data.scenario}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div
          className={`rounded-xl border p-2.5 text-xs ${
            isDarkCanvas
              ? 'border-indigo-400/25 bg-indigo-950/30'
              : 'border-indigo-200 bg-indigo-50/70'
          }`}
        >
          {canEdit ? (
            <>
              <input
                type="text"
                value={data.roleALabel}
                onChange={(e) => onUpdate({ ...data, roleALabel: e.target.value })}
                aria-label="Role A name"
                className="w-full rounded bg-transparent font-display text-[11px] font-bold text-indigo-600 focus:outline-none dark:text-indigo-300 select-text"
              />
              <textarea
                value={data.roleAPrompt}
                rows={2}
                onChange={(e) => onUpdate({ ...data, roleAPrompt: e.target.value })}
                aria-label="Role A prompt"
                className="mt-1 w-full resize-none rounded bg-transparent leading-snug opacity-90 focus:outline-none select-text"
              />
            </>
          ) : (
            <>
              <p className="font-display text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
                {data.roleALabel}
              </p>
              <p className="mt-1 leading-snug opacity-90">{data.roleAPrompt}</p>
            </>
          )}
        </div>
        <div
          className={`rounded-xl border p-2.5 text-xs ${
            isDarkCanvas
              ? 'border-teal-400/25 bg-teal-950/30'
              : 'border-teal-200 bg-teal-50/70'
          }`}
        >
          {canEdit ? (
            <>
              <input
                type="text"
                value={data.roleBLabel}
                onChange={(e) => onUpdate({ ...data, roleBLabel: e.target.value })}
                aria-label="Role B name"
                className="w-full rounded bg-transparent font-display text-[11px] font-bold text-teal-600 focus:outline-none dark:text-teal-300 select-text"
              />
              <textarea
                value={data.roleBPrompt}
                rows={2}
                onChange={(e) => onUpdate({ ...data, roleBPrompt: e.target.value })}
                aria-label="Role B prompt"
                className="mt-1 w-full resize-none rounded bg-transparent leading-snug opacity-90 focus:outline-none select-text"
              />
            </>
          ) : (
            <>
              <p className="font-display text-[11px] font-bold text-teal-600 dark:text-teal-300">
                {data.roleBLabel}
              </p>
              <p className="mt-1 leading-snug opacity-90">{data.roleBPrompt}</p>
            </>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        <p className={`text-[10px] font-semibold uppercase tracking-wider ${mutedTextClass}`}>
          Check off target expressions as students speak
        </p>
        {phrases.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => togglePhrase(item.id)}
            className={`flex w-full cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
              item.used
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : subSurfaceClass
            }`}
          >
            <span
              className={`grid size-4 shrink-0 place-items-center rounded border ${
                item.used
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-slate-400/50'
              }`}
            >
              {item.used && <Check className="size-2.5" strokeWidth={3} />}
            </span>
            <span className={`min-w-0 flex-1 ${item.used ? 'line-through opacity-75' : ''}`}>
              “{item.phrase}”
            </span>
          </button>
        ))}
      </div>

      {canEdit && (
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={newPhrase}
            onChange={(e) => setNewPhrase(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addPhrase();
              }
            }}
            placeholder="Add target phrase…"
            className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1 text-xs focus:outline-none select-text ${inputClass}`}
          />
          <button
            type="button"
            onClick={addPhrase}
            disabled={!newPhrase.trim()}
            aria-label="Add target phrase"
            className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg bg-teal-600 text-white hover:bg-teal-500 disabled:opacity-40"
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
