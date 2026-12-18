import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpenText,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { evaluateQuizProgress } from '../lib/lessonSlides';
import type {
  GrammarWidgetData,
  ListeningWidgetData,
  QuizWidgetData,
  ReadingWidgetData,
} from '../types/mindmap';
import { speakEnglishPhrase } from './WhiteboardEslWidgets';

/* ============================================================================
 * 5. MULTIPLE-CHOICE QUIZ WIDGET (AUTO-GRADED + SCORE + EXPLANATION)
 * ========================================================================== */
export function QuizWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  mutedTextClass,
  onUpdate,
  onOpenInspector,
}: {
  data: QuizWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  mutedTextClass: string;
  onUpdate: (next: QuizWidgetData) => void;
  onOpenInspector?: () => void;
}) {
  const questions = data.questions || [];
  const selectedIndices = data.selectedIndices || {};
  const revealedIds = data.revealedIds || [];
  const safeIndex =
    questions.length > 0
      ? Math.max(0, Math.min(questions.length - 1, data.currentIndex ?? 0))
      : 0;
  const currentQuestion = questions[safeIndex] ?? null;

  const progress = useMemo(
    () => evaluateQuizProgress(questions, selectedIndices),
    [questions, selectedIndices]
  );

  const pickedIndex = currentQuestion ? selectedIndices[currentQuestion.id] : undefined;
  const isRevealed = currentQuestion
    ? revealedIds.includes(currentQuestion.id) || typeof pickedIndex === 'number'
    : false;
  const isCorrect =
    currentQuestion && typeof pickedIndex === 'number'
      ? pickedIndex === currentQuestion.correctIndex
      : false;

  const handleSelectOption = (optionIndex: number) => {
    if (!currentQuestion) return;
    onUpdate({
      ...data,
      selectedIndices: { ...selectedIndices, [currentQuestion.id]: optionIndex },
    });
  };

  const handleReveal = () => {
    if (!currentQuestion) return;
    if (revealedIds.includes(currentQuestion.id)) return;
    onUpdate({
      ...data,
      revealedIds: [...revealedIds, currentQuestion.id],
    });
  };

  const handleReset = () => {
    onUpdate({
      ...data,
      currentIndex: 0,
      selectedIndices: {},
      revealedIds: [],
    });
  };

  const setQuestionIndex = (nextIdx: number) => {
    if (questions.length === 0) return;
    onUpdate({
      ...data,
      currentIndex: (nextIdx + questions.length) % questions.length,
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
              aria-label="Quiz title"
              className="w-full truncate rounded bg-transparent font-display text-sm font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
            />
          ) : (
            <p className="truncate font-display text-sm font-semibold">
              {data.title || 'Comprehension Quiz'}
            </p>
          )}
          <p className={`text-[11px] tabular-nums ${mutedTextClass}`}>
            Question {questions.length > 0 ? safeIndex + 1 : 0}/{questions.length} · Score{' '}
            {progress.correctCount}/{progress.total} ({progress.percent}%)
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {progress.answered > 0 && (
            <button
              type="button"
              onClick={handleReset}
              title="Reset quiz answers"
              aria-label="Reset quiz answers"
              className={`grid size-7 cursor-pointer place-items-center rounded-lg border transition-colors ${subtleBtnClass}`}
            >
              <RotateCcw className="size-3.5" />
            </button>
          )}
          {canEdit && onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
            >
              Edit Quiz
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className={`h-1.5 w-full overflow-hidden rounded-full ${isDarkCanvas ? 'bg-white/10' : 'bg-black/8'}`}>
        <div
          className="h-full rounded-full bg-indigo-500 transition-all duration-300"
          style={{
            width: `${questions.length > 0 ? Math.round((progress.answered / questions.length) * 100) : 0}%`,
          }}
        />
      </div>

      {currentQuestion ? (
        <>
          <div className={`rounded-xl border px-3 py-2.5 text-sm font-medium leading-snug ${subSurfaceClass}`}>
            {currentQuestion.prompt}
          </div>

          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
            {currentQuestion.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isSelected = pickedIndex === idx;
              const isAnswer = idx === currentQuestion.correctIndex;

              let optionStyle = subSurfaceClass;
              if (isRevealed) {
                if (isAnswer) {
                  optionStyle =
                    'border-emerald-500/60 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300';
                } else if (isSelected && !isAnswer) {
                  optionStyle =
                    'border-rose-500/60 bg-rose-500/12 text-rose-700 dark:text-rose-300';
                }
              } else if (isSelected) {
                optionStyle =
                  'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300';
              }

              return (
                <button
                  key={`${currentQuestion.id}-${idx}`}
                  type="button"
                  onClick={() => handleSelectOption(idx)}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${optionStyle}`}
                >
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded-md font-mono text-[11px] font-bold ${
                      isRevealed && isAnswer
                        ? 'bg-emerald-500 text-white'
                        : isRevealed && isSelected && !isAnswer
                        ? 'bg-rose-500 text-white'
                        : isDarkCanvas
                        ? 'bg-white/10 text-slate-200'
                        : 'bg-slate-200/80 text-slate-700'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">{opt}</span>
                  {isRevealed && isAnswer && (
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-label="Correct option" />
                  )}
                  {isRevealed && isSelected && !isAnswer && (
                    <AlertCircle className="size-4 shrink-0 text-rose-500" aria-label="Incorrect option" />
                  )}
                </button>
              );
            })}
          </div>

          {isRevealed && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
                isCorrect || typeof pickedIndex !== 'number'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
              }`}
            >
              {isCorrect || typeof pickedIndex !== 'number' ? (
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              )}
              <div className="min-w-0 flex-1 leading-snug">
                <span className="font-semibold">
                  {typeof pickedIndex !== 'number'
                    ? `Answer: ${String.fromCharCode(65 + currentQuestion.correctIndex)}.`
                    : isCorrect
                    ? 'Correct!'
                    : `Answer is ${String.fromCharCode(65 + currentQuestion.correctIndex)}.`}
                </span>{' '}
                {currentQuestion.explanation && (
                  <span className="opacity-90">{currentQuestion.explanation}</span>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setQuestionIndex(safeIndex - 1)}
              disabled={questions.length <= 1}
              aria-label="Previous question"
              className={`grid size-8 cursor-pointer place-items-center rounded-xl border transition-colors disabled:opacity-35 ${subtleBtnClass}`}
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={handleReveal}
              disabled={isRevealed}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-45 ${subtleBtnClass}`}
            >
              <Eye className="size-3.5" />
              <span>{isRevealed ? 'Answer Revealed' : 'Reveal Answer'}</span>
            </button>
            <button
              type="button"
              onClick={() => setQuestionIndex(safeIndex + 1)}
              disabled={questions.length <= 1}
              aria-label="Next question"
              className={`grid size-8 cursor-pointer place-items-center rounded-xl border transition-colors disabled:opacity-35 ${subtleBtnClass}`}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </>
      ) : (
        <p className={`text-xs ${mutedTextClass}`}>Add questions in the Inspector panel.</p>
      )}
    </div>
  );
}

/* ============================================================================
 * 6. LISTENING & HIDDEN TRANSCRIPT AUDIO PLAYER WIDGET
 * ========================================================================== */
export function ListeningWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  mutedTextClass,
  onUpdate,
  onOpenInspector,
}: {
  data: ListeningWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  mutedTextClass: string;
  onUpdate: (next: ListeningWidgetData) => void;
  onOpenInspector?: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [activeLineIdx, setActiveLineIdx] = useState<number | null>(null);
  const playSessionRef = useRef(0);

  const lines = data.lines || [];
  const accent = data.accent === 'en-GB' ? 'en-GB' : 'en-US';
  const rate = data.rate && data.rate >= 0.6 && data.rate <= 1.4 ? data.rate : 1;

  const stopPlayback = () => {
    playSessionRef.current += 1;
    setPlaying(false);
    setActiveLineIdx(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    return () => {
      playSessionRef.current += 1;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const playFromIndex = (startIdx: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || lines.length === 0) {
      return;
    }
    const session = ++playSessionRef.current;
    window.speechSynthesis.cancel();
    setPlaying(true);

    const speakNext = (idx: number) => {
      if (playSessionRef.current !== session) return;
      if (idx >= lines.length) {
        setPlaying(false);
        setActiveLineIdx(null);
        return;
      }
      setActiveLineIdx(idx);
      const line = lines[idx];
      const utterance = new SpeechSynthesisUtterance(line.text);
      utterance.lang = accent;
      utterance.rate = rate;
      const voices = window.speechSynthesis.getVoices();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === accent.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (matchedVoice) utterance.voice = matchedVoice;
      utterance.onend = () => speakNext(idx + 1);
      utterance.onerror = () => {
        if (playSessionRef.current === session) {
          setPlaying(false);
          setActiveLineIdx(null);
        }
      };
      window.speechSynthesis.speak(utterance);
    };

    speakNext(startIdx);
  };

  const togglePlay = () => {
    if (playing) {
      stopPlayback();
    } else {
      playFromIndex(0);
    }
  };

  const cycleSpeed = () => {
    const speeds = [0.75, 1, 1.15];
    const nextIdx = (speeds.indexOf(rate) + 1) % speeds.length;
    onUpdate({ ...data, rate: speeds[nextIdx] });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {canEdit ? (
            <input
              type="text"
              value={data.title}
              maxLength={100}
              onChange={(e) => onUpdate({ ...data, title: e.target.value })}
              aria-label="Listening title"
              className="w-full truncate rounded bg-transparent font-display text-sm font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
            />
          ) : (
            <p className="truncate font-display text-sm font-semibold">
              {data.title || 'Listening Dialogue'}
            </p>
          )}
          <p className={`text-[11px] tabular-nums ${mutedTextClass}`}>
            {lines.length} lines · {accent === 'en-GB' ? 'British (UK)' : 'American (US)'} · {rate}×
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onUpdate({ ...data, accent: accent === 'en-US' ? 'en-GB' : 'en-US' })}
            className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
          >
            {accent === 'en-GB' ? 'UK' : 'US'}
          </button>
          <button
            type="button"
            onClick={cycleSpeed}
            title="Change playback speed"
            className={`cursor-pointer rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold tabular-nums transition-colors ${subtleBtnClass}`}
          >
            {rate}×
          </button>
          {canEdit && onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
            >
              Edit Script
            </button>
          )}
        </div>
      </div>

      {/* Audio Player Bar */}
      <div className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${subSurfaceClass}`}>
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Stop listening audio' : 'Play listening dialogue'}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-500"
        >
          {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          <span>{playing ? 'Stop' : 'Play Audio'}</span>
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-[11px] font-medium">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Headphones className="size-3.5 text-sky-500" />
              <span>
                {playing && activeLineIdx !== null
                  ? `Speaking line ${activeLineIdx + 1} of ${lines.length} (${lines[activeLineIdx]?.speaker})`
                  : 'Listen first, then check the transcript'}
              </span>
            </span>
          </div>
          <div className={`mt-1.5 h-1.5 w-full overflow-hidden rounded-full ${isDarkCanvas ? 'bg-white/10' : 'bg-black/10'}`}>
            <div
              className="h-full rounded-full bg-sky-500 transition-all duration-300"
              style={{
                width:
                  playing && activeLineIdx !== null && lines.length > 0
                    ? `${Math.round(((activeLineIdx + 1) / lines.length) * 100)}%`
                    : '0%',
              }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onUpdate({ ...data, showTranscript: !data.showTranscript })}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${subtleBtnClass}`}
        >
          {data.showTranscript ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          <span>{data.showTranscript ? 'Hide Script' : 'Transcript'}</span>
        </button>
      </div>

      {/* Transcript Stage */}
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
        {data.showTranscript ? (
          lines.map((line, idx) => {
            const isActive = activeLineIdx === idx;
            return (
              <button
                key={line.id}
                type="button"
                onClick={() => playFromIndex(idx)}
                className={`flex w-full cursor-pointer items-start gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                  isActive
                    ? 'border-sky-500/60 bg-sky-500/12'
                    : subSurfaceClass
                }`}
              >
                <span className="shrink-0 font-display font-bold text-sky-600 dark:text-sky-400">
                  {line.speaker}:
                </span>
                <span className="min-w-0 flex-1 leading-relaxed">{line.text}</span>
                <Volume2 className="mt-0.5 size-3.5 shrink-0 opacity-50" />
              </button>
            );
          })
        ) : (
          <div className={`flex h-full min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-3 text-center ${subSurfaceClass}`}>
            <Headphones className="size-5 text-sky-500 opacity-80" />
            <p className="text-xs font-semibold">Transcript hidden for listening comprehension</p>
            <p className={`text-[11px] ${mutedTextClass}`}>
              Play audio once or twice, then click Transcript to check wording together.
            </p>
          </div>
        )}
      </div>

      {/* Comprehension Check Footer */}
      {data.comprehensionQuestion && (
        <div className={`rounded-xl border px-3 py-2 text-xs ${subSurfaceClass}`}>
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 flex-1 leading-snug">
              <span className="font-semibold">Check: </span>
              {data.comprehensionQuestion}
            </p>
            {data.comprehensionAnswer && (
              <button
                type="button"
                onClick={() => onUpdate({ ...data, showAnswer: !data.showAnswer })}
                className="shrink-0 cursor-pointer font-semibold text-sky-600 hover:underline dark:text-sky-400"
              >
                {data.showAnswer ? 'Hide' : 'Answer'}
              </button>
            )}
          </div>
          {data.showAnswer && data.comprehensionAnswer && (
            <p className="mt-1.5 border-t border-current/10 pt-1.5 font-medium text-emerald-600 dark:text-emerald-400">
              {data.comprehensionAnswer}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 7. GRAMMAR COMPARISON TABLE WIDGET
 * ========================================================================== */
export function GrammarWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  mutedTextClass,
  onUpdate,
  onOpenInspector,
}: {
  data: GrammarWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  mutedTextClass: string;
  onUpdate: (next: GrammarWidgetData) => void;
  onOpenInspector?: () => void;
}) {
  const headers = data.headers || [];
  const rows = data.rows || [];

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
                aria-label="Grammar table title"
                className="w-full truncate rounded bg-transparent font-display text-sm font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
              />
              <input
                type="text"
                value={data.subtitle || ''}
                maxLength={140}
                placeholder="Add subtitle…"
                onChange={(e) => onUpdate({ ...data, subtitle: e.target.value })}
                aria-label="Grammar table subtitle"
                className={`w-full truncate rounded bg-transparent text-[11px] hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text ${mutedTextClass}`}
              />
            </>
          ) : (
            <>
              <p className="truncate font-display text-sm font-semibold">
                {data.title || 'Grammar Comparison'}
              </p>
              {data.subtitle && (
                <p className={`truncate text-[11px] ${mutedTextClass}`}>{data.subtitle}</p>
              )}
            </>
          )}
        </div>
        {canEdit && onOpenInspector && (
          <button
            type="button"
            onClick={onOpenInspector}
            className={`shrink-0 cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
          >
            Edit Table
          </button>
        )}
      </div>

      <div className={`min-h-0 flex-1 overflow-auto rounded-xl border ${isDarkCanvas ? 'border-white/10' : 'border-slate-200'}`}>
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className={isDarkCanvas ? 'bg-white/6 text-slate-200' : 'bg-slate-100/90 text-slate-700'}>
              {headers.map((header, idx) => (
                <th
                  key={`hdr-${idx}`}
                  className="border-b border-current/10 px-3 py-2 font-display text-[11px] font-bold"
                >
                  {header}
                </th>
              ))}
              <th className="w-8 border-b border-current/10 px-2 py-2" aria-label="Pronounce" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const lastCell = row.cells[row.cells.length - 1] || row.cells[0] || '';
              return (
                <tr
                  key={row.id}
                  className={`border-b border-current/8 last:border-b-0 ${
                    isDarkCanvas ? 'hover:bg-white/4' : 'hover:bg-slate-50'
                  }`}
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={`${row.id}-${cIdx}`}
                      className={`px-3 py-2 align-top leading-snug ${
                        cIdx === 0 ? 'font-semibold text-indigo-600 dark:text-indigo-300' : ''
                      }`}
                    >
                      {row.cells[cIdx] || ''}
                    </td>
                  ))}
                  <td className="px-2 py-2 align-top">
                    {lastCell && (
                      <button
                        type="button"
                        onClick={() => speakEnglishPhrase(lastCell, 'en-US', 0.94)}
                        title="Listen to example"
                        aria-label={`Listen to ${lastCell}`}
                        className="grid size-6 cursor-pointer place-items-center rounded-md text-indigo-500 transition-colors hover:bg-indigo-500/15"
                      >
                        <Volume2 className="size-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {(data.tip || canEdit) && (
        <div className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs leading-snug ${subSurfaceClass}`}>
          <span className="shrink-0 font-semibold text-amber-600 dark:text-amber-400">Grammar Tip:</span>
          {canEdit ? (
            <input
              type="text"
              value={data.tip || ''}
              maxLength={220}
              placeholder="Add a quick grammar tip…"
              onChange={(e) => onUpdate({ ...data, tip: e.target.value })}
              aria-label="Grammar tip"
              className="min-w-0 flex-1 rounded bg-transparent hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
            />
          ) : (
            <span>{data.tip}</span>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 8. READING PASSAGE WITH CLICKABLE VOCABULARY HIGHLIGHTS & QUESTIONS
 * ========================================================================== */
export function ReadingWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  mutedTextClass,
  onUpdate,
  onOpenInspector,
}: {
  data: ReadingWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  mutedTextClass: string;
  onUpdate: (next: ReadingWidgetData) => void;
  onOpenInspector?: () => void;
}) {
  const [activeVocabId, setActiveVocabId] = useState<string | null>(null);
  const paragraphs = data.paragraphs || [];
  const highlights = data.highlights || [];
  const questions = data.questions || [];

  const activeVocab = highlights.find((h) => h.id === activeVocabId) || null;

  const toggleQuestionReveal = (qid: string) => {
    onUpdate({
      ...data,
      questions: questions.map((q) => (q.id === qid ? { ...q, revealed: !q.revealed } : q)),
    });
  };

  // Render paragraph with inline clickable vocabulary highlights
  const renderHighlightedParagraph = (paragraph: string, pIdx: number) => {
    if (highlights.length === 0) return paragraph;
    const escaped = highlights
      .map((h) => h.term.trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length)
      .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (escaped.length === 0) return paragraph;

    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = paragraph.split(regex);
    return parts.map((part, idx) => {
      const matched = highlights.find((h) => h.term.toLowerCase() === part.toLowerCase());
      if (!matched) return <span key={`${pIdx}-${idx}`}>{part}</span>;
      const isSelected = activeVocabId === matched.id;
      return (
        <button
          key={`${pIdx}-${idx}`}
          type="button"
          onClick={() => setActiveVocabId(isSelected ? null : matched.id)}
          className={`mx-0.5 inline cursor-pointer rounded px-1 py-0.5 font-semibold underline decoration-indigo-500/70 decoration-2 underline-offset-2 transition-colors ${
            isSelected
              ? 'bg-indigo-600 text-white no-underline'
              : isDarkCanvas
              ? 'bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/35'
              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
          }`}
        >
          {part}
        </button>
      );
    });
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
              aria-label="Reading passage title"
              className="w-full truncate rounded bg-transparent font-display text-sm font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
            />
          ) : (
            <p className="truncate font-display text-sm font-semibold">
              {data.title || 'Reading Passage'}
            </p>
          )}
          <p className={`text-[11px] ${mutedTextClass}`}>
            {data.cefrLevel || 'B1'} · Click highlighted words for definitions
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => speakEnglishPhrase(paragraphs.join(' '), 'en-US', 0.92)}
            title="Read passage aloud"
            className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
          >
            <Volume2 className="size-3 text-indigo-500" />
            <span>Read</span>
          </button>
          {canEdit && onOpenInspector && (
            <button
              type="button"
              onClick={onOpenInspector}
              className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold transition-colors ${subtleBtnClass}`}
            >
              Edit Text
            </button>
          )}
        </div>
      </div>

      {/* Reading Body */}
      <div className={`min-h-0 flex-1 space-y-2.5 overflow-y-auto rounded-xl border p-3.5 text-sm leading-relaxed ${subSurfaceClass}`}>
        {paragraphs.map((p, idx) => (
          <p key={`p-${idx}`}>{renderHighlightedParagraph(p, idx)}</p>
        ))}
      </div>

      {/* Active Highlighted Vocabulary Callout */}
      {activeVocab && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-xs">
          <div className="min-w-0 flex-1">
            <span className="font-display font-bold text-indigo-600 dark:text-indigo-300">
              {activeVocab.term}:{' '}
            </span>
            <span>{activeVocab.definition}</span>
          </div>
          <button
            type="button"
            onClick={() => speakEnglishPhrase(activeVocab.term, 'en-US', 0.9)}
            aria-label={`Pronounce ${activeVocab.term}`}
            className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-indigo-500 hover:bg-indigo-500/15"
          >
            <Volume2 className="size-3.5" />
          </button>
        </div>
      )}

      {/* Comprehension Questions */}
      {questions.length > 0 && (
        <div className="space-y-1.5">
          {questions.map((q, idx) => (
            <div key={q.id} className={`rounded-xl border px-3 py-1.5 text-xs ${subSurfaceClass}`}>
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0 flex-1 font-medium leading-snug">
                  <BookOpenText className="mr-1 inline size-3.5 text-indigo-500" />
                  {idx + 1}. {q.question}
                </span>
                <button
                  type="button"
                  onClick={() => toggleQuestionReveal(q.id)}
                  className="shrink-0 cursor-pointer text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {q.revealed ? 'Hide' : 'Answer'}
                </button>
              </div>
              {q.revealed && (
                <p className="mt-1 border-t border-current/10 pt-1 font-medium text-emerald-600 dark:text-emerald-400">
                  {q.answer}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
