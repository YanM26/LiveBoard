import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  EyeOff,
  FileText,
  Layers,
  MessageSquareQuote,
  Play,
  Pointer,
  Volume2,
} from 'lucide-react';
import type { LessonTemplateId } from '../../lib/lessonTemplates';

interface LandingLessonPreviewProps {
  onStartDemo: (templateId?: LessonTemplateId) => void;
}

type PreviewSlideId = 'flashcard' | 'cloze' | 'roleplay';

const PREVIEW_SLIDES: Array<{
  id: PreviewSlideId;
  num: number;
  title: string;
  tag: string;
}> = [
  { id: 'flashcard', num: 1, title: 'Vocab Flashcards', tag: 'Audio US/UK' },
  { id: 'cloze', num: 2, title: 'Café Dialogue Cloze', tag: 'Word Bank' },
  { id: 'roleplay', num: 3, title: 'Pair Roleplay', tag: 'Speaking' },
];

export function LandingLessonPreview({ onStartDemo }: LandingLessonPreviewProps) {
  const [activeSlide, setActiveSlide] = useState<PreviewSlideId>('flashcard');
  const [flipped, setFlipped] = useState(false);
  const [clozeChoice, setClozeChoice] = useState<string>('');
  const [curtainOn, setCurtainOn] = useState(false);

  const speakPreview = (text: string, lang: 'en-US' | 'en-GB', rate = 1) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = rate;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on unsupported browsers
    }
  };

  const clozeCorrect = clozeChoice === 'oat milk';

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 dark:border-dashboard-border dark:bg-dashboard-surface dark:shadow-black/40">
      {/* Studio Window Top Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/90 px-4 py-2.5 dark:border-dashboard-border dark:bg-dashboard-bg/70">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="size-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            <span className="size-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          </span>
          <span className="truncate text-xs font-semibold text-slate-800 dark:text-dashboard-text">
            Everyday Conversation: At the Café
          </span>
          <span className="hidden text-xs text-slate-400 sm:inline dark:text-dashboard-muted">
            · A2–B1 · 5 slides
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurtainOn((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              curtainOn
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-muted dark:hover:text-dashboard-text'
            }`}
          >
            <EyeOff className="size-3.5" aria-hidden="true" />
            <span>{curtainOn ? 'Reveal Slide' : 'Curtain'}</span>
          </button>
          <button
            type="button"
            onClick={() => onStartDemo('cafe-conversation')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-teal-500"
          >
            <Play className="size-3 fill-current" aria-hidden="true" />
            <span>Open Full Deck</span>
          </button>
        </div>
      </div>

      {/* Main Split: Miniature Slide Rail + Interactive 16:9 Stage */}
      <div className="grid grid-cols-1 md:grid-cols-[210px_1fr]">
        {/* Mini Filmstrip Rail */}
        <div className="flex gap-2 overflow-x-auto border-b border-slate-200/80 bg-slate-50/50 p-3 md:flex-col md:border-b-0 md:border-r dark:border-dashboard-border dark:bg-dashboard-bg/40">
          <div className="hidden items-center justify-between px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 md:flex dark:text-dashboard-muted">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="size-3.5 text-teal-600 dark:text-teal-400" />
              Slides
            </span>
            <span className="tabular-nums">3 preview</span>
          </div>

          {PREVIEW_SLIDES.map((slide) => {
            const active = activeSlide === slide.id;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => {
                  setActiveSlide(slide.id);
                  setCurtainOn(false);
                }}
                aria-pressed={active}
                className={`min-w-[148px] shrink-0 cursor-pointer rounded-xl border p-2.5 text-left transition-colors md:min-w-0 ${
                  active
                    ? 'border-teal-500 bg-teal-500/10 text-slate-950 dark:border-teal-400 dark:bg-teal-500/15 dark:text-dashboard-text'
                    : 'border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 dark:border-dashboard-border dark:bg-dashboard-surface/70 dark:text-dashboard-muted dark:hover:border-dashboard-border-hover'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums">
                  <span className={active ? 'text-teal-700 dark:text-teal-300' : ''}>
                    Slide {slide.num}
                  </span>
                  <span className="text-[10px] font-normal opacity-75">{slide.tag}</span>
                </div>
                <div className="mt-1 truncate text-xs font-semibold">{slide.title}</div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onStartDemo('cafe-conversation')}
            className="mt-auto hidden cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-teal-500 hover:text-teal-700 md:flex dark:border-dashboard-border dark:text-dashboard-muted dark:hover:border-teal-400 dark:hover:text-teal-300"
          >
            <span>Explore all 5 slides</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Interactive 16:9 Whiteboard Stage Preview */}
        <div className="relative flex min-h-[340px] flex-col justify-between bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] p-5 sm:p-7 dark:bg-[radial-gradient(#263145_1px,transparent_1px)]">
          {/* Slide Header inside Stage */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {activeSlide === 'flashcard'
                  ? 'Slide 1 · Key Vocabulary & Pronunciation'
                  : activeSlide === 'cloze'
                  ? 'Slide 2 · Interactive Dialogue Cloze'
                  : 'Slide 3 · Pair Speaking Roleplay'}
              </p>
              <h3 className="mt-0.5 font-display text-lg font-bold text-slate-950 sm:text-xl dark:text-dashboard-text">
                {activeSlide === 'flashcard'
                  ? 'Tap to flip and listen in US or UK English'
                  : activeSlide === 'cloze'
                  ? 'Pick the right phrase to complete the barista order'
                  : 'Practice ordering naturally with target expressions'}
              </h3>
            </div>
            <span className="hidden items-center gap-1.5 text-xs text-slate-500 sm:inline-flex dark:text-dashboard-muted">
              <Pointer className="size-3.5 text-rose-500" aria-hidden="true" />
              <span>16:9 Live Stage</span>
            </span>
          </div>

          {/* Interactive Activity Widget */}
          <div className="relative my-5 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-5 dark:border-dashboard-border dark:bg-dashboard-surface">
            {activeSlide === 'flashcard' && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-dashboard-muted">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-400">
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    Vocab Flashcard · 1 / 5
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakPreview('Could I have it to go, please?', 'en-US', 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-dashboard-border dark:text-dashboard-text dark:hover:bg-dashboard-raised"
                    >
                      <Volume2 className="size-3 text-teal-600 dark:text-teal-400" />
                      US
                    </button>
                    <button
                      type="button"
                      onClick={() => speakPreview('Could I have it to go, please?', 'en-GB', 1)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-dashboard-border dark:text-dashboard-text dark:hover:bg-dashboard-raised"
                    >
                      <Volume2 className="size-3 text-indigo-600 dark:text-indigo-400" />
                      UK
                    </button>
                    <button
                      type="button"
                      onClick={() => speakPreview('Could I have it to go, please?', 'en-US', 0.72)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-dashboard-border dark:text-dashboard-text dark:hover:bg-dashboard-raised"
                    >
                      0.7×
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  className="block w-full cursor-pointer rounded-xl border border-slate-200/80 bg-slate-50/80 p-5 text-left transition-colors hover:border-teal-400 dark:border-dashboard-border dark:bg-dashboard-bg/70 dark:hover:border-teal-500"
                >
                  {!flipped ? (
                    <div>
                      <div className="font-display text-xl font-bold text-slate-950 dark:text-dashboard-text">
                        to go / takeaway
                      </div>
                      <div className="mt-1 font-mono text-xs text-teal-700 dark:text-teal-400">
                        /tuː ɡoʊ/ · phrase
                      </div>
                      <p className="mt-3 text-xs text-slate-500 dark:text-dashboard-muted">
                        Click card to reveal meaning &amp; natural example sentence
                      </p>
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-dashboard-text">
                        Packed to carry out rather than drink inside the café.
                      </div>
                      <p className="mt-2 text-xs italic text-slate-600 dark:text-dashboard-muted">
                        &ldquo;I&rsquo;ll have a medium iced latte to go, please.&rdquo;
                      </p>
                    </div>
                  )}
                </button>
              </div>
            )}

            {activeSlide === 'cloze' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-400">
                    <FileText className="size-3.5" aria-hidden="true" />
                    Fill in the Blanks · Word Bank
                  </span>
                  {clozeChoice && (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        clozeCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      {clozeCorrect ? 'Correct!' : 'Try another option'}
                    </span>
                  )}
                </div>

                <p className="text-sm leading-relaxed text-slate-800 dark:text-dashboard-text">
                  &ldquo;Hi! Could I get a flat white with{' '}
                  <span className="inline-block min-w-[84px] border-b-2 border-indigo-500 px-1.5 text-center font-semibold text-indigo-700 dark:text-indigo-300">
                    {clozeChoice || '_______'}
                  </span>
                  , please?&rdquo;
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {['oat milk', 'receipt', 'for here'].map((word) => (
                    <button
                      key={word}
                      type="button"
                      onClick={() => setClozeChoice(word)}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        clozeChoice === word
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-800 dark:text-indigo-200'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400 dark:border-dashboard-border dark:bg-dashboard-bg dark:text-dashboard-text'
                      }`}
                    >
                      {word}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeSlide === 'roleplay' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-400">
                    <MessageSquareQuote className="size-3.5" aria-hidden="true" />
                    Speaking Roleplay · A2–B1
                  </span>
                  <span className="text-slate-500 dark:text-dashboard-muted">Pair work · 6 min</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3 dark:border-dashboard-border dark:bg-dashboard-bg/70">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                      Student A · Customer
                    </div>
                    <p className="mt-1 text-xs text-slate-700 dark:text-dashboard-text">
                      Order a hot drink, ask for almond milk, and request a warm croissant to go.
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3 dark:border-dashboard-border dark:bg-dashboard-bg/70">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                      Student B · Barista
                    </div>
                    <p className="mt-1 text-xs text-slate-700 dark:text-dashboard-text">
                      Greet warmly, suggest today&rsquo;s seasonal pastry, and confirm card or cash.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {curtainOn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-slate-900/92 p-4 text-center text-white backdrop-blur-xs">
                <EyeOff className="size-5 text-amber-400" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold">Answer Curtain Active</p>
                <p className="mt-0.5 text-xs text-slate-300">
                  Hide answers while students speak, then reveal with one click.
                </p>
              </div>
            )}
          </div>

          {/* Mini Teacher Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-dashboard-muted">
            <span>Synced student screens · Private teacher notes · Freehand pen &amp; laser</span>
            <button
              type="button"
              onClick={() => onStartDemo('cafe-conversation')}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-dashboard-primary hover:underline dark:text-dashboard-accent"
            >
              <span>Try the full interactive studio</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
