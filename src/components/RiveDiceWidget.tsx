import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alignment,
  Fit,
  Layout,
  RuntimeLoader,
  useRive,
  useViewModel,
  useViewModelInstance,
  useViewModelInstanceBoolean,
  useViewModelInstanceNumber,
  useViewModelInstanceTrigger,
} from '@rive-app/react-canvas';
import { Dices, Volume2, VolumeX } from 'lucide-react';
import type { DiceWidgetData } from '../types/mindmap';

if (typeof window !== 'undefined') {
  RuntimeLoader.setWasmUrl('/rive/rive.wasm');
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function unlockDiceAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Ignore audio unlock errors
  }
}

function playDiceTumbleSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const taps = [0, 0.09, 0.19, 0.31];
    taps.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 210 + idx * 35;
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.05);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.08, now + offset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  } catch {
    // Audio playback may be blocked until user interaction
  }
}

// Musical pentatonic frequencies mapped to dice faces 1..6
const FACE_NOTE_FREQS: Record<number, number[]> = {
  1: [392.0, 523.25], // G4 -> C5
  2: [440.0, 587.33], // A4 -> D5
  3: [493.88, 659.25], // B4 -> E5
  4: [523.25, 659.25, 783.99], // C5 -> E5 -> G5
  5: [587.33, 739.99, 880.0], // D5 -> F#5 -> A5
  6: [523.25, 659.25, 783.99, 1046.5], // Bright C major fanfare
};

function playDiceResultSound(face: number): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const notes = FACE_NOTE_FREQS[clampFace(face, 1)] || FACE_NOTE_FREQS[1];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, start);

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.025, start);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + 0.45);
      overtone.stop(start + 0.22);
    });
  } catch {
    // Audio playback may be blocked until user interaction
  }
}

interface DiceWidgetBodyProps {
  data: DiceWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  mutedTextClass: string;
  onUpdate: (next: DiceWidgetData) => void;
}

function clampFace(val: unknown, fallback = 1): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  const rounded = Math.round(val);
  if (rounded < 1) return 1;
  if (rounded > 6) return 6;
  return rounded;
}

export function DiceWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  mutedTextClass,
  onUpdate,
}: DiceWidgetBodyProps) {
  const [loadFailed, setLoadFailed] = useState(false);

  const dataRef = useRef(data);
  dataRef.current = data;
  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  const soundEnabled = data.soundEnabled !== false;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const lastTriggeredAtRef = useRef(0);
  const lastHandledNonceRef = useRef<number>(data.rollNonce || 0);
  const pendingLocalCommitRef = useRef(false);
  const awaitingResultSoundRef = useRef(false);
  const suppressNextCommitRef = useRef(false);
  const prevRollingRef = useRef<boolean | null>(null);
  const initializedFaceRef = useRef(false);

  const { rive, RiveComponent } = useRive({
    src: '/rive/dice.riv?v=3',
    artboard: 'Dice',
    stateMachines: 'State Machine 1',
    autoplay: true,
    autoBind: true,
    layout: new Layout({
      fit: Fit.Contain,
      alignment: Alignment.Center,
    }),
    onLoadError: () => {
      setLoadFailed(true);
    },
  });

  const viewModel = useViewModel(rive, { name: 'Dice' });
  const viewModelInstance = useViewModelInstance(viewModel, {
    useDefault: true,
    rive,
  });

  const { value: riveValue, setValue: setRiveValue } = useViewModelInstanceNumber(
    'value',
    viewModelInstance
  );
  const { value: isRolling } = useViewModelInstanceBoolean('rolling', viewModelInstance);

  const isRollingRef = useRef(false);
  isRollingRef.current = Boolean(isRolling);

  const { trigger: triggerRiveRoll } = useViewModelInstanceTrigger(
    'roll',
    viewModelInstance,
    {
      onTrigger: () => {
        lastTriggeredAtRef.current = Date.now();
        awaitingResultSoundRef.current = true;
        if (soundEnabledRef.current) {
          playDiceTumbleSound();
        }
        if (suppressNextCommitRef.current) {
          suppressNextCommitRef.current = false;
          return;
        }
        if (canEditRef.current) {
          pendingLocalCommitRef.current = true;
        }
      },
    }
  );

  // Sync initial persisted face when ViewModelInstance first binds
  useEffect(() => {
    if (!viewModelInstance || initializedFaceRef.current) return;
    initializedFaceRef.current = true;
    const initialFace = clampFace(dataRef.current.value, 1);
    setRiveValue(initialFace);
  }, [setRiveValue, viewModelInstance]);

  // Play result sound & commit rolled face once Rive finishes rolling
  useEffect(() => {
    const rollingNow = Boolean(isRolling);
    const wasRolling = prevRollingRef.current;
    prevRollingRef.current = rollingNow;

    if (wasRolling === true && !rollingNow) {
      const settledFace = clampFace(riveValue, dataRef.current.value || 1);

      if (awaitingResultSoundRef.current) {
        awaitingResultSoundRef.current = false;
        if (soundEnabledRef.current) {
          playDiceResultSound(settledFace);
        }
      }

      if (pendingLocalCommitRef.current) {
        pendingLocalCommitRef.current = false;
        const nextNonce = (dataRef.current.rollNonce || 0) + 1;
        lastHandledNonceRef.current = nextNonce;
        onUpdateRef.current({
          ...dataRef.current,
          value: settledFace,
          rollNonce: nextNonce,
        });
      }
    }
  }, [isRolling, riveValue]);

  // Fallback settle if Rive updates `value` without toggling `rolling`
  useEffect(() => {
    if ((!pendingLocalCommitRef.current && !awaitingResultSoundRef.current) || isRolling) return;
    if (typeof riveValue !== 'number' || !Number.isFinite(riveValue)) return;
    const timer = window.setTimeout(() => {
      if (isRollingRef.current) return;
      const settledFace = clampFace(riveValue, dataRef.current.value || 1);

      if (awaitingResultSoundRef.current) {
        awaitingResultSoundRef.current = false;
        if (soundEnabledRef.current) {
          playDiceResultSound(settledFace);
        }
      }

      if (pendingLocalCommitRef.current) {
        pendingLocalCommitRef.current = false;
        const nextNonce = (dataRef.current.rollNonce || 0) + 1;
        lastHandledNonceRef.current = nextNonce;
        onUpdateRef.current({
          ...dataRef.current,
          value: settledFace,
          rollNonce: nextNonce,
        });
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [isRolling, riveValue]);

  // Replay remote collaborator rolls on this canvas
  useEffect(() => {
    const incomingNonce = data.rollNonce || 0;
    if (incomingNonce === lastHandledNonceRef.current) return;
    lastHandledNonceRef.current = incomingNonce;
    if (!viewModelInstance) return;

    const targetFace = clampFace(data.value, 1);
    suppressNextCommitRef.current = true;
    pendingLocalCommitRef.current = false;
    awaitingResultSoundRef.current = true;
    setRiveValue(targetFace);
    triggerRiveRoll();
  }, [data.rollNonce, data.value, setRiveValue, triggerRiveRoll, viewModelInstance]);

  const handleRoll = useCallback(() => {
    if (!canEdit || !viewModelInstance) return;
    unlockDiceAudio();
    lastTriggeredAtRef.current = Date.now();
    pendingLocalCommitRef.current = true;
    awaitingResultSoundRef.current = true;
    triggerRiveRoll();
  }, [canEdit, triggerRiveRoll, viewModelInstance]);

  const handleCanvasClick = useCallback(() => {
    if (!canEdit || !viewModelInstance) return;
    unlockDiceAudio();
    window.setTimeout(() => {
      if (Date.now() - lastTriggeredAtRef.current < 120) return;
      if (isRollingRef.current) return;
      handleRoll();
    }, 60);
  }, [canEdit, handleRoll, viewModelInstance]);

  const displayedFace = clampFace(
    typeof riveValue === 'number' && riveValue >= 1 && riveValue <= 6 ? riveValue : data.value,
    1
  );
  const prompts = Array.isArray(data.facePrompts) ? data.facePrompts : [];
  const activePrompt = prompts[displayedFace - 1]?.trim();

  return (
    <div className="flex h-full min-h-0 flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-2">
        {canEdit ? (
          <input
            type="text"
            value={data.title || ''}
            maxLength={80}
            placeholder="Dice"
            onChange={(e) => onUpdate({ ...data, title: e.target.value })}
            aria-label="Dice widget title"
            className="min-w-0 flex-1 truncate rounded bg-transparent font-display text-xs font-semibold hover:bg-black/5 focus:bg-black/5 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/10 select-text"
          />
        ) : (
          <p className="truncate font-display text-xs font-semibold">
            {data.title || 'Dice'}
          </p>
        )}
        <div className="flex shrink-0 items-center gap-1.5">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                unlockDiceAudio();
                onUpdate({ ...data, soundEnabled: !soundEnabled });
              }}
              title={soundEnabled ? 'Mute dice sound' : 'Unmute dice sound'}
              aria-label={soundEnabled ? 'Mute dice sound' : 'Unmute dice sound'}
              className={`grid size-6 cursor-pointer place-items-center rounded-md transition-colors ${mutedTextClass} hover:bg-black/5 dark:hover:bg-white/10`}
            >
              {soundEnabled ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
            </button>
          )}
          <span
            className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              isRolling
                ? 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
            }`}
          >
            {isRolling ? 'Rolling…' : `Face ${displayedFace}`}
          </span>
        </div>
      </div>

      {/* Interactive 3D Rive Canvas */}
      <div
        onClick={handleCanvasClick}
        className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border ${subSurfaceClass} ${
          canEdit ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        {loadFailed ? (
          <div className={`flex flex-col items-center gap-1.5 p-4 text-center text-xs ${mutedTextClass}`}>
            <Dices className="size-7 text-violet-500 opacity-75" />
            <span>Could not load Rive dice asset.</span>
          </div>
        ) : (
          <RiveComponent
            className="h-full w-full select-none"
            aria-label="Interactive 3D Rive dice"
          />
        )}
      </div>

      {/* Optional Face Prompt + Roll CTA */}
      <div className="space-y-1.5">
        {activePrompt && !isRolling && (
          <div
            className={`truncate rounded-lg border px-2.5 py-1 text-center text-[11px] font-medium ${
              isDarkCanvas
                ? 'border-violet-500/30 bg-violet-500/15 text-violet-200'
                : 'border-violet-200 bg-violet-50 text-violet-700'
            }`}
            title={activePrompt}
          >
            {displayedFace}. {activePrompt}
          </div>
        )}
        <button
          type="button"
          disabled={!canEdit || Boolean(isRolling) || loadFailed}
          onClick={handleRoll}
          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-violet-600 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Dices className="size-3.5" />
          {isRolling ? 'Rolling…' : 'Roll Dice'}
        </button>
      </div>
    </div>
  );
}
