import { useState, type MouseEvent } from 'react';
import { FirebaseError } from 'firebase/app';
import { signInWithPopup, signOut } from 'firebase/auth';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Check,
  EyeOff,
  Globe,
  Layers,
  Moon,
  Play,
  Presentation,
  Radio,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react';
import type { AppTheme } from '../hooks/useAppTheme';
import { useWindowsReleaseMetadata } from '../hooks/useDesktopBridge';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { auth, googleProvider } from '../lib/firebase';
import {
  LESSON_TEMPLATES,
  type LessonTemplateCategory,
  type LessonTemplateId,
} from '../lib/lessonTemplates';
import { FlexgeBrandLockup } from './BrandLogo';
import { LandingLessonPreview } from './landing/LandingLessonPreview';

interface AuthLandingProps {
  hasPendingInvite: boolean;
  appTheme: AppTheme;
  onToggleTheme: () => void;
  hasUnverifiedSession: boolean;
  onStartDemo: (templateId?: LessonTemplateId) => void;
}

const PRIMARY_ACTION =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#00305B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#164B7B] disabled:cursor-wait disabled:opacity-60 dark:bg-[#14B8A6] dark:text-[#001D37] dark:hover:bg-[#2DD4BF]';

const SECONDARY_ACTION =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#E2E8F0] bg-[#FEFEFE] px-5 py-2.5 text-sm font-semibold text-[#00305B] shadow-2xs transition-colors hover:border-[#79AEDE] hover:bg-[#F1F5F9] disabled:cursor-wait disabled:opacity-60 dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-text dark:hover:border-dashboard-border-hover dark:hover:bg-dashboard-raised';

function formatFileSize(bytes: number | null | undefined): string | null {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return null;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function getAuthError(error: unknown): string | null {
  switch (error instanceof FirebaseError ? error.code : null) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null;
    case 'auth/popup-blocked':
      return 'Allow pop-ups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'Google sign-in is unavailable on this domain.';
    case 'auth/network-request-failed':
      return 'Check your internet connection and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already uses this email with a different sign-in method.';
    default:
      return 'Could not sign in with Google. Try again.';
  }
}

export function AuthLanding({
  hasPendingInvite,
  appTheme,
  onToggleTheme,
  hasUnverifiedSession,
  onStartDemo,
}: AuthLandingProps) {
  const prefersReducedMotion = useReducedMotion();
  const { isNativeDesktop } = usePWAInstall();
  const release = useWindowsReleaseMetadata();
  const [request, setRequest] = useState<'google' | 'signout' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloadedWindows, setDownloadedWindows] = useState<'started' | 'pending-release' | null>(
    null
  );
  const [templateFilter, setTemplateFilter] = useState<'all' | LessonTemplateCategory>('all');

  const releaseVersion = release?.version || '1.1.0';
  const downloadFilename = release?.filename || `FlexgeLiveBoard-Setup-${releaseVersion}.exe`;
  const installerSize = formatFileSize(release?.sizeBytes);
  const isExeReady =
    release?.installerMode === 'exe-direct' || release?.installerMode === 'exe-remote';

  const handleWindowsDownloadClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (release && !isExeReady) {
      event.preventDefault();
      setDownloadedWindows('pending-release');
      return;
    }
    setDownloadedWindows('started');
  };

  const continueWithGoogle = async () => {
    if (request) return;
    setError(null);
    setRequest('google');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (reason) {
      setError(getAuthError(reason));
    } finally {
      setRequest(null);
    }
  };

  const endUnverifiedSession = async () => {
    if (request) return;
    setError(null);
    setRequest('signout');
    try {
      await signOut(auth);
    } catch {
      setError('Could not sign out. Try again.');
    } finally {
      setRequest(null);
    }
  };

  const visibleTemplates = LESSON_TEMPLATES.filter((t) =>
    templateFilter === 'all' ? true : t.category === templateFilter
  );

  return (
    <div className="min-h-dvh bg-[#F1F5F9] font-sans text-[#00305B] dark:bg-dashboard-bg dark:text-dashboard-text [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-4 [&_a:focus-visible]:outline-dashboard-focus [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-4 [&_button:focus-visible]:outline-dashboard-focus">
      <div className="relative overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_75%_60%_at_50%_-10%,rgba(20,184,166,0.16),transparent_70%),radial-gradient(ellipse_45%_40%_at_18%_15%,rgba(117,63,229,0.10),transparent_70%)] dark:bg-[radial-gradient(ellipse_75%_55%_at_50%_-10%,rgba(20,184,166,0.18),transparent_70%),radial-gradient(ellipse_45%_40%_at_80%_10%,rgba(117,63,229,0.14),transparent_70%)]"
        />

        {/* Strict 3-Zone Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FEFEFE]/90 backdrop-blur-md dark:border-dashboard-border dark:bg-dashboard-bg/90">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-4 py-3 sm:px-6">
            <a
              href="#top"
              aria-label="Flexge Live Board home"
              className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md"
            >
              <FlexgeBrandLockup size="md" />
            </a>

            <nav
              aria-label="Product"
              className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex dark:text-dashboard-muted"
            >
              <a
                className="shrink-0 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline hover:underline-offset-4 dark:hover:text-dashboard-text"
                href="#studio"
              >
                Interactive Slides
              </a>
              <a
                className="shrink-0 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline hover:underline-offset-4 dark:hover:text-dashboard-text"
                href="#templates"
              >
                Lesson Templates
              </a>
              <a
                className="shrink-0 whitespace-nowrap transition-colors hover:text-slate-950 hover:underline hover:underline-offset-4 dark:hover:text-dashboard-text"
                href="#teach-mode"
              >
                Live Teach Mode
              </a>
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={appTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:text-slate-950 dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-muted dark:hover:text-dashboard-text"
              >
                {appTheme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
              {!hasUnverifiedSession && (
                <>
                  <button
                    type="button"
                    onClick={() => onStartDemo('global-street-food')}
                    className="hidden min-h-10 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-[#FEFEFE] px-3.5 text-sm font-semibold text-[#00305B] transition-colors hover:bg-[#F1F5F9] sm:inline-flex dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-text dark:hover:bg-dashboard-raised"
                  >
                    Try Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => void continueWithGoogle()}
                    disabled={request !== null}
                    className="inline-flex min-h-10 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-lg bg-[#00305B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#164B7B] disabled:opacity-60 dark:bg-[#14B8A6] dark:text-[#001D37] dark:hover:bg-[#2DD4BF]"
                  >
                    {request === 'google' ? 'Signing in…' : 'Sign In'}
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <main id="top" className="relative mx-auto max-w-6xl px-4 sm:px-6">
          {/* Hero */}
          <section className="pb-12 pt-10 sm:pt-14 lg:pt-16">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto max-w-3xl text-center"
            >
              {hasPendingInvite && (
                <p className="mb-3 text-sm font-semibold text-teal-600 dark:text-teal-400">
                  You&rsquo;ve been invited to join an interactive English lesson whiteboard.
                </p>
              )}

              <h1 className="font-display text-[clamp(2.25rem,4.5vw,3.65rem)] font-bold leading-[1.07] tracking-tight text-[#00305B] [text-wrap:balance] dark:text-dashboard-text">
                Interactive slide whiteboards built for live English classes.
              </h1>

              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-lg dark:text-dashboard-muted">
                Build 16:9 interactive English lesson decks with cultural and general templates,
                audio flashcards, listening quizzes, roleplay cards, slide layers, and a live Teach
                Mode synced to your students&rsquo; screens.
              </p>

              {hasUnverifiedSession ? (
                <div className="mx-auto mt-6 max-w-md rounded-xl border border-slate-200 bg-white p-4 text-left dark:border-dashboard-border dark:bg-dashboard-surface">
                  <p className="text-sm text-slate-600 dark:text-dashboard-muted">
                    This session has an unverified email address. Sign out to continue with Google.
                  </p>
                  <button
                    type="button"
                    disabled={request !== null}
                    onClick={() => void endUnverifiedSession()}
                    className="mt-3 cursor-pointer rounded-sm text-sm font-semibold text-dashboard-accent hover:underline disabled:opacity-60"
                  >
                    {request === 'signout' ? 'Signing out…' : 'Sign out'}
                  </button>
                </div>
              ) : (
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onStartDemo('global-street-food')}
                    className={`${PRIMARY_ACTION} btn-orbit-stroke`}
                  >
                    <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
                    <span>Try Live Lesson Demo</span>
                    <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void continueWithGoogle()}
                    disabled={request !== null}
                    className={SECONDARY_ACTION}
                  >
                    <Globe className="size-4 shrink-0 text-[#14B8A6]" aria-hidden="true" />
                    <span>
                      {request === 'google' ? 'Opening Google…' : 'Sign in Free with Google'}
                    </span>
                  </button>
                </div>
              )}

              <p className="mt-3.5 text-xs text-slate-500 dark:text-dashboard-muted">
                Instant interactive demo · Cloud sync with Google ·{' '}
                {!isNativeDesktop ? (
                  <a
                    href="/api/desktop/download/windows"
                    download={downloadFilename}
                    onClick={handleWindowsDownloadClick}
                    className="font-medium underline decoration-slate-300 underline-offset-2 hover:text-slate-800 dark:decoration-slate-600 dark:hover:text-dashboard-text"
                  >
                    Windows Desktop v{releaseVersion}
                    {installerSize ? ` (${installerSize})` : ''}
                  </a>
                ) : (
                  <span>Desktop Edition v{releaseVersion}</span>
                )}
              </p>

              {downloadedWindows && !isNativeDesktop && (
                <div
                  role="status"
                  className="mx-auto mt-4 flex max-w-lg items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs leading-relaxed text-slate-600 dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-muted"
                >
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-[#14B8A6]"
                    aria-hidden="true"
                  />
                  <span>
                    {downloadedWindows === 'started'
                      ? `Downloading ${downloadFilename}. Run the installer when finished to install Flexge Live Board on Windows.`
                      : 'The Windows installer (.exe) will be served once the GitHub Release URL is configured. Meanwhile, launch the browser studio right away.'}
                  </span>
                </div>
              )}
            </motion.div>

            {/* Interactive 16:9 English Lesson Preview */}
            <div id="studio" className="mt-9 sm:mt-11">
              <LandingLessonPreview onStartDemo={onStartDemo} />
            </div>
          </section>

          {/* Ready-to-Teach ESL Lesson Templates (Cultural, General & Blank) */}
          <section id="templates" className="border-t border-[#E2E8F0] py-14 dark:border-dashboard-border">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] dark:text-[#2DD4BF]">
                  Curriculum Templates
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#00305B] sm:text-3xl dark:text-dashboard-text">
                  Cultural &amp; general English slide decks — or start completely blank.
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#475569] sm:text-base dark:text-dashboard-muted">
                  Pick a cultural or everyday English deck to launch immediately in Flexge Live Board,
                  or open a clean blank slide to build your own lesson from scratch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartDemo('blank-lesson')}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-xl border border-[#14B8A6]/40 bg-[#14B8A6]/10 px-4 py-2 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#14B8A6]/20 sm:self-auto dark:text-[#5EEAD4]"
              >
                <span>Start Blank Slide Deck</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Category Filter Tabs */}
            <div className="mt-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Lesson template categories">
              {(
                [
                  { id: 'all', label: 'All Templates' },
                  { id: 'cultural', label: 'Cultural Themes' },
                  { id: 'general', label: 'General English' },
                  { id: 'blank', label: 'Blank Canvas' },
                ] as const
              ).map((tab) => {
                const active = templateFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTemplateFilter(tab.id)}
                    className={`cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#00305B] text-white dark:bg-[#14B8A6] dark:text-[#001D37]'
                        : 'border border-[#E2E8F0] bg-[#FEFEFE] text-[#475569] hover:border-[#79AEDE] hover:text-[#00305B] dark:border-dashboard-border dark:bg-dashboard-surface dark:text-dashboard-muted dark:hover:text-dashboard-text'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleTemplates.map((tpl) => {
                const catLabel =
                  tpl.category === 'cultural'
                    ? 'Cultural'
                    : tpl.category === 'general'
                    ? 'General'
                    : 'Blank';
                return (
                  <div
                    key={tpl.id}
                    className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#FEFEFE] p-5 transition-colors hover:border-[#14B8A6] dark:border-dashboard-border dark:bg-dashboard-surface dark:hover:border-[#14B8A6]"
                  >
                    <div>
                      <div className="text-xs font-semibold tabular-nums text-[#0F766E] dark:text-[#2DD4BF]">
                        {catLabel} · {tpl.cefr} · {tpl.slideCount}{' '}
                        {tpl.slideCount === 1 ? 'slide' : 'slides'}
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-bold text-[#00305B] dark:text-dashboard-text">
                        {tpl.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#475569] dark:text-dashboard-muted">
                        {tpl.description}
                      </p>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-[#F1F5F9] pt-3.5 dark:border-dashboard-border/70">
                      <span className="truncate text-xs text-[#64748B] dark:text-dashboard-muted">
                        {tpl.skillFocus}
                      </span>
                      <button
                        type="button"
                        onClick={() => onStartDemo(tpl.id)}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#753FE5] transition-colors group-hover:text-[#0F766E] dark:text-[#2DD4BF] dark:group-hover:text-[#5EEAD4]"
                      >
                        <span>{tpl.category === 'blank' ? 'Start Blank' : 'Launch Deck'}</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Benchmarked Live Teaching Innovations */}
          <section id="teach-mode" className="border-t border-slate-200/80 py-14 dark:border-dashboard-border">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Built for Real ESL Classrooms
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-dashboard-text">
                Everything a teacher needs during live instruction — on one canvas.
              </h2>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-dashboard-border dark:bg-dashboard-surface">
                <Layers className="size-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-bold text-slate-950 dark:text-dashboard-text">
                  16:9 Slides + Infinite Scratchpad
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-dashboard-muted">
                  Structure your lesson cleanly slide-by-slide in the left filmstrip rail, while keeping
                  extra whiteboard space outside the frame for spontaneous grammar notes and drawings.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-dashboard-border dark:bg-dashboard-surface">
                <Volume2 className="size-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-bold text-slate-950 dark:text-dashboard-text">
                  Interactive ESL Widgets
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-dashboard-muted">
                  Drop in US/UK pronunciation flashcards with 0.7× slow mode, clickable word-bank
                  cloze sentences, matching pairs, speaking roleplay cards, live polls, and timers.
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-dashboard-border dark:bg-dashboard-surface">
                <Radio className="size-5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-bold text-slate-950 dark:text-dashboard-text">
                  Live Teach Mode (F5)
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-dashboard-muted">
                  Present full-screen with a synced laser pointer, an answer reveal curtain, teacher-paced
                  student slide lock, private teacher notes, and class participation stars.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-5 sm:grid-cols-3 dark:border-dashboard-border dark:bg-dashboard-surface/60">
              <div className="flex items-start gap-3">
                <EyeOff className="mt-0.5 size-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-dashboard-text">
                    Answer Reveal Curtain
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-dashboard-muted">
                    Cover answers while eliciting responses, then lift the curtain smoothly.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BookOpen className="mt-0.5 size-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-dashboard-text">
                    Private Teacher Notes
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-dashboard-muted">
                    Keep timing cues, CCQs, and answer keys in a collapsible slide drawer.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-dashboard-text">
                    Participation Stars &amp; Live Cursors
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-dashboard-muted">
                    Celebrate student breakthroughs and collaborate live in shared lessons.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Closing Conversion Banner */}
          {!hasUnverifiedSession && (
            <section className="my-12 flex flex-col items-start justify-between gap-5 rounded-2xl border border-teal-500/25 bg-teal-500/8 p-6 sm:my-14 sm:flex-row sm:items-center sm:p-8 dark:border-teal-400/20 dark:bg-dashboard-active">
              <div className="max-w-xl">
                <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 [text-wrap:balance] sm:text-3xl dark:text-dashboard-text">
                  Bring your next English class onto an interactive whiteboard deck.
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-dashboard-muted">
                  Test-drive a full 5-slide lesson right now or sign in with Google to save your
                  curriculum decks and invite students.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onStartDemo('cafe-conversation')}
                  className={`${PRIMARY_ACTION} btn-orbit-stroke`}
                >
                  <Presentation className="size-4 shrink-0" aria-hidden="true" />
                  <span>Try Live Lesson</span>
                </button>
                <button
                  type="button"
                  onClick={() => void continueWithGoogle()}
                  disabled={request !== null}
                  className={SECONDARY_ACTION}
                >
                  <span>{request === 'google' ? 'Opening Google…' : 'Sign in with Google'}</span>
                </button>
              </div>
            </section>
          )}
        </main>

        {/* Minimal Footer */}
        <footer className="border-t border-[#E2E8F0] bg-[#FEFEFE]/85 dark:border-dashboard-border dark:bg-dashboard-surface/40">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#64748B] sm:flex-row sm:items-center sm:px-6 dark:text-dashboard-muted">
            <FlexgeBrandLockup size="sm" />
            <div className="flex flex-wrap items-center gap-5">
              <a href="#studio" className="transition-colors hover:text-slate-900 dark:hover:text-dashboard-text">
                Interactive Slides
              </a>
              <a href="#templates" className="transition-colors hover:text-slate-900 dark:hover:text-dashboard-text">
                Lesson Templates
              </a>
              <a href="#teach-mode" className="transition-colors hover:text-slate-900 dark:hover:text-dashboard-text">
                Live Teach Mode
              </a>
            </div>
          </div>
        </footer>
      </div>

      {error && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-dashboard-danger-text shadow-xl dark:border-dashboard-border dark:bg-dashboard-surface"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            className="shrink-0 cursor-pointer rounded-sm font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
