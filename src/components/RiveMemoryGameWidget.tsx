import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  Alignment,
  decodeImage,
  Fit,
  Layout,
  Rive,
  RuntimeLoader,
  type ViewModelInstance,
} from '@rive-app/canvas';
import {
  AlertCircle,
  Brain,
  ImagePlus,
  Moon,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { createId } from '../lib/mindmapLayout';
import type {
  MemoryGamePair,
  MemoryGameThemeMode,
  MemoryGameWidgetData,
} from '../types/mindmap';

if (typeof window !== 'undefined') {
  RuntimeLoader.setWasmUrl('/rive/rive.wasm');
}

type DecodedImageAsset = Awaited<ReturnType<typeof decodeImage>>;

export type MemoryValidationReason = 'none' | 'tooFew' | 'tooMany' | 'incomplete';

export interface MemoryValidationResult {
  valid: boolean;
  reason: MemoryValidationReason;
  message: string | null;
  completeCount: number;
}

function hasFaceContent(text: string | undefined, image: string | undefined): boolean {
  return Boolean((text && text.trim().length > 0) || (image && image.trim().length > 0));
}

export function validateMemoryPairs(pairs: MemoryGamePair[]): MemoryValidationResult {
  const safePairs = Array.isArray(pairs) ? pairs : [];
  const completeCount = safePairs.filter(
    (p) => hasFaceContent(p.textA, p.imageA) && hasFaceContent(p.textB, p.imageB)
  ).length;

  if (safePairs.length < 6) {
    return {
      valid: false,
      reason: 'tooFew',
      message: 'Adicione de 6 a 12 pares completos para jogar. Faltam pares.',
      completeCount,
    };
  }
  if (safePairs.length > 12) {
    return {
      valid: false,
      reason: 'tooMany',
      message: 'Adicione de 6 a 12 pares completos para jogar. Há pares demais.',
      completeCount,
    };
  }
  const hasIncomplete = safePairs.some(
    (p) => !hasFaceContent(p.textA, p.imageA) || !hasFaceContent(p.textB, p.imageB)
  );
  if (hasIncomplete) {
    return {
      valid: false,
      reason: 'incomplete',
      message: 'Há um par incompleto. Preencha texto ou imagem nas duas faces.',
      completeCount,
    };
  }

  return {
    valid: true,
    reason: 'none',
    message: null,
    completeCount,
  };
}

export function createEmptyMemoryPairs(count = 6): MemoryGamePair[] {
  return Array.from({ length: count }, () => ({
    id: createId('mpair'),
    textA: '',
    textB: '',
  }));
}

const SAMPLE_MEMORY_PAIRS: Array<[string, string]> = [
  ['Coffee', 'Café'],
  ['Airport', 'Aeroporto'],
  ['Bookstore', 'Livraria'],
  ['Breakfast', 'Café da manhã'],
  ['Weekend', 'Fim de semana'],
  ['Schedule', 'Agenda'],
];

/**
 * Compresses card images cleanly into a small 3:4-friendly WebP/JPEG data URL
 * so even 24 card faces (12 pairs x 2) stay safely inside Firestore document size limits.
 */
async function compressMemoryCardImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível abrir a imagem.'));
      el.src = objectUrl;
    });

    const maxW = 270;
    const maxH = 360;
    const scale = Math.min(1, maxW / (img.naturalWidth || maxW), maxH / (img.naturalHeight || maxH));
    let w = Math.max(48, Math.round((img.naturalWidth || maxW) * scale));
    let h = Math.max(48, Math.round((img.naturalHeight || maxH) * scale));

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas indisponível para processar imagem.');
    }

    const encode = (width: number, height: number, mime: string, quality: number): string => {
      canvas.width = width;
      canvas.height = height;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      return canvas.toDataURL(mime, quality);
    };

    const mimes = ['image/webp', 'image/jpeg'];
    for (const mime of mimes) {
      for (const quality of [0.8, 0.65, 0.5, 0.36]) {
        const candidate = encode(w, h, mime, quality);
        if (candidate.startsWith(`data:${mime}`) && candidate.length <= 28_000) {
          return candidate;
        }
      }
    }

    w = Math.max(48, Math.round(w * 0.72));
    h = Math.max(48, Math.round(h * 0.72));
    const fallback = encode(w, h, 'image/jpeg', 0.45);
    if (fallback.length > 42_000) {
      throw new Error('A imagem é muito grande mesmo após compressão.');
    }
    return fallback;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function loadImageBytes(src: string): Promise<Uint8Array> {
  const clean = src.trim();
  if (clean.startsWith('data:')) {
    const commaIdx = clean.indexOf(',');
    if (commaIdx === -1) {
      throw new Error('Invalid data URL');
    }
    const base64 = clean.slice(commaIdx + 1);
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }
  const res = await fetch(clean);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

function clampPlayerCount(count: unknown): number {
  if (typeof count !== 'number' || !Number.isFinite(count)) return 2;
  return Math.max(1, Math.min(4, Math.round(count)));
}

function clampPreviewSeconds(ms: unknown): number {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return 2;
  const sec = ms / 1000;
  return Math.max(0.5, Math.min(5, Math.round(sec * 2) / 2));
}

function normalizeThemeInstanceName(
  themeMode: MemoryGameThemeMode | undefined,
  isDarkCanvas: boolean
): 'Claro' | 'Escuro' {
  if (themeMode === 'dark') return 'Escuro';
  if (themeMode === 'light') return 'Claro';
  return isDarkCanvas ? 'Escuro' : 'Claro';
}

interface LiveGameHud {
  status: string;
  invalidReason: string;
  moves: number;
  pairsFound: number;
  pairCount: number;
  result: string;
  winnerName: string;
}

interface MemoryGameWidgetBodyProps {
  data: MemoryGameWidgetData;
  canEdit: boolean;
  isDarkCanvas: boolean;
  subSurfaceClass: string;
  subtleBtnClass: string;
  inputClass: string;
  mutedTextClass: string;
  onUpdate: (next: MemoryGameWidgetData) => void;
}

export function MemoryGameWidgetBody({
  data,
  canEdit,
  isDarkCanvas,
  subSurfaceClass,
  subtleBtnClass,
  inputClass,
  mutedTextClass,
  onUpdate,
}: MemoryGameWidgetBodyProps) {
  const safePairs = useMemo(
    () => (Array.isArray(data.pairs) && data.pairs.length > 0 ? data.pairs : createEmptyMemoryPairs(6)),
    [data.pairs]
  );

  const [isEditing, setIsEditing] = useState<boolean>(() => !data.configured);
  const [draftTitle, setDraftTitle] = useState(data.title || 'Memory Game');
  const [draftPairs, setDraftPairs] = useState<MemoryGamePair[]>(safePairs);
  const [draftPlayerCount, setDraftPlayerCount] = useState(() => clampPlayerCount(data.playerCount));
  const [draftPlayers, setDraftPlayers] = useState<string[]>(() =>
    Array.from({ length: 4 }, (_, i) => data.players?.[i] || '')
  );
  const [draftPreviewEnabled, setDraftPreviewEnabled] = useState<boolean>(
    data.previewEnabled !== false && data.previewMs !== 0
  );
  const [draftPreviewSec, setDraftPreviewSec] = useState<number>(() =>
    clampPreviewSeconds(data.previewMs)
  );
  const [draftThemeMode, setDraftThemeMode] = useState<MemoryGameThemeMode>(
    data.themeMode || 'inherit'
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoadingGame, setIsLoadingGame] = useState(false);

  const [hud, setHud] = useState<LiveGameHud>({
    status: 'idle',
    invalidReason: 'none',
    moves: 0,
    pairsFound: 0,
    pairCount: safePairs.length,
    result: 'none',
    winnerName: '',
  });

  // Sync draft form whenever user enters edit mode or remote data changes while unconfigured
  const syncDraftFromData = useCallback(() => {
    setDraftTitle(data.title || 'Memory Game');
    setDraftPairs(
      Array.isArray(data.pairs) && data.pairs.length > 0
        ? data.pairs.map((p) => ({ ...p }))
        : createEmptyMemoryPairs(6)
    );
    setDraftPlayerCount(clampPlayerCount(data.playerCount));
    setDraftPlayers(Array.from({ length: 4 }, (_, i) => data.players?.[i] || ''));
    setDraftPreviewEnabled(data.previewEnabled !== false && data.previewMs !== 0);
    setDraftPreviewSec(clampPreviewSeconds(data.previewMs));
    setDraftThemeMode(data.themeMode || 'inherit');
    setUploadError(null);
  }, [data]);

  useEffect(() => {
    if (!data.configured) {
      setIsEditing(true);
      syncDraftFromData();
    }
  }, [data.configured, syncDraftFromData]);

  const draftValidation = useMemo(() => validateMemoryPairs(draftPairs), [draftPairs]);
  const liveValidation = useMemo(() => validateMemoryPairs(safePairs), [safePairs]);

  // Rive refs
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const riveRef = useRef<Rive | null>(null);
  const gameInstanceRef = useRef<ViewModelInstance | null>(null);
  const lastHandledRestartNonceRef = useRef<number>(data.restartNonce || 0);

  const resolvedRiveTheme = normalizeThemeInstanceName(data.themeMode, isDarkCanvas);
  const resolvedRiveThemeRef = useRef(resolvedRiveTheme);
  resolvedRiveThemeRef.current = resolvedRiveTheme;

  // Structural config signature (excludes themeMode, title, and restartNonce so changing theme or restarting doesn't destroy the active game)
  const gameConfigSignature = useMemo(() => {
    if (!data.configured || isEditing || !liveValidation.valid) return '';
    return JSON.stringify({
      pairs: safePairs.map((p) => ({
        textA: p.textA.trim(),
        imageA: p.imageA || '',
        textB: p.textB.trim(),
        imageB: p.imageB || '',
      })),
      playerCount: clampPlayerCount(data.playerCount),
      players: Array.from(
        { length: clampPlayerCount(data.playerCount) },
        (_, i) => (data.players?.[i] || '').trim()
      ),
      previewMs:
        data.previewEnabled === false
          ? 0
          : Math.max(0, Math.min(5000, Math.round(data.previewMs ?? 2000))),
    });
  }, [
    data.configured,
    data.playerCount,
    data.players,
    data.previewEnabled,
    data.previewMs,
    isEditing,
    liveValidation.valid,
    safePairs,
  ]);

  // Mount & populate Rive Memory Game ONLY after form is configured and valid
  useEffect(() => {
    if (!gameConfigSignature) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let cancelled = false;
    const decodedImages: DecodedImageAsset[] = [];
    let resizeObserver: ResizeObserver | null = null;
    let riveInstance: Rive | null = null;

    setLoadError(null);
    setIsLoadingGame(true);

    const parsedConfig = JSON.parse(gameConfigSignature) as {
      pairs: Array<{ textA: string; imageA: string; textB: string; imageB: string }>;
      playerCount: number;
      players: string[];
      previewMs: number;
    };

    const syncHud = (gameInst: ViewModelInstance) => {
      if (cancelled) return;
      setHud({
        status: gameInst.enum('status')?.value || 'idle',
        invalidReason: gameInst.enum('invalidReason')?.value || 'none',
        moves: gameInst.number('moves')?.value ?? 0,
        pairsFound: gameInst.number('pairsFound')?.value ?? 0,
        pairCount: gameInst.number('pairCount')?.value ?? parsedConfig.pairs.length,
        result: gameInst.enum('result')?.value || 'none',
        winnerName: gameInst.string('winnerName')?.value || '',
      });
    };

    riveInstance = new Rive({
      src: '/rive/memoria.riv',
      canvas,
      artboard: 'Jogo',
      stateMachines: 'JogoSM',
      autoplay: true,
      autoBind: false,
      layout: new Layout({
        fit: Fit.Layout,
        alignment: Alignment.Center,
      }),
      onLoadError: () => {
        if (!cancelled) {
          setIsLoadingGame(false);
          setLoadError('Não foi possível carregar o arquivo Rive (/rive/memoria.riv).');
        }
      },
      onLoad: () => {
        if (cancelled || !riveInstance) return;

        void (async () => {
          try {
            const gameVm = riveInstance.viewModelByName('GameVM');
            const pairVm = riveInstance.viewModelByName('PairVM');
            const playerVm = riveInstance.viewModelByName('PlayerVM');
            const themeVm = riveInstance.viewModelByName('ThemeVM');

            if (!gameVm || !pairVm) {
              throw new Error('ViewModels GameVM ou PairVM não encontrados em memoria.riv.');
            }

            // 1. Create fresh GameVM instance (never use editor's Teste instance)
            const gameInst = gameVm.instance();

            // 2. Populate pairs (including decoding any uploaded images BEFORE binding)
            const pairsList = gameInst.list('pairs');
            if (!pairsList) {
              throw new Error('Propriedade GameVM.pairs não encontrada.');
            }

            for (const pair of parsedConfig.pairs) {
              if (cancelled) return;
              const pairInst = pairVm.instance();
              const textAProp = pairInst.string('textA');
              const textBProp = pairInst.string('textB');
              if (textAProp) textAProp.value = pair.textA;
              if (textBProp) textBProp.value = pair.textB;

              if (pair.imageA) {
                try {
                  const bytes = await loadImageBytes(pair.imageA);
                  const decoded = await decodeImage(bytes);
                  if (cancelled) {
                    decoded.unref();
                    return;
                  }
                  decodedImages.push(decoded);
                  const imgAProp = pairInst.image('imageA');
                  if (imgAProp) {
                    (imgAProp as unknown as { value: unknown }).value = decoded;
                  }
                } catch {
                  // Fallback cleanly to text if image decode fails
                }
              }

              if (pair.imageB) {
                try {
                  const bytes = await loadImageBytes(pair.imageB);
                  const decoded = await decodeImage(bytes);
                  if (cancelled) {
                    decoded.unref();
                    return;
                  }
                  decodedImages.push(decoded);
                  const imgBProp = pairInst.image('imageB');
                  if (imgBProp) {
                    (imgBProp as unknown as { value: unknown }).value = decoded;
                  }
                } catch {
                  // Fallback cleanly to text if image decode fails
                }
              }

              pairsList.addInstance(pairInst);
            }

            // 3. Set playerCount, previewMs, and theme BEFORE binding
            const playerCountProp = gameInst.number('playerCount');
            if (playerCountProp) {
              playerCountProp.value = parsedConfig.playerCount;
            }

            const previewMsProp = gameInst.number('previewMs');
            if (previewMsProp) {
              previewMsProp.value = parsedConfig.previewMs;
            }

            if (themeVm) {
              const themeInst = themeVm.instanceByName(resolvedRiveThemeRef.current);
              if (themeInst) {
                gameInst.replaceViewModel('theme', themeInst);
              }
            }

            // 4. Optional PlayerVM list with custom player names
            const playersList = gameInst.list('players');
            if (playersList && playerVm) {
              for (let i = 0; i < parsedConfig.playerCount; i += 1) {
                const playerInst = playerVm.instance();
                const nameProp = playerInst.string('name');
                if (nameProp) {
                  const customName = parsedConfig.players[i]?.trim();
                  nameProp.value = customName || `Jogador ${i + 1}`;
                }
                playersList.addInstance(playerInst);
              }
            }

            if (cancelled) return;

            // 5. Bind ONLY after populating all fields so Rive validates cleanly on start
            riveInstance.bindViewModelInstance(gameInst);
            riveInstance.resizeDrawingSurfaceToCanvas();
            gameInstanceRef.current = gameInst;

            // 6. Subscribe read-only outputs for subtle status bar
            syncHud(gameInst);
            const watchedProps = [
              gameInst.enum('status'),
              gameInst.enum('invalidReason'),
              gameInst.number('moves'),
              gameInst.number('pairsFound'),
              gameInst.number('pairCount'),
              gameInst.enum('result'),
              gameInst.string('winnerName'),
            ];
            for (const prop of watchedProps) {
              prop?.on(() => syncHud(gameInst));
            }

            setIsLoadingGame(false);
          } catch (err) {
            if (!cancelled) {
              setIsLoadingGame(false);
              setLoadError(
                err instanceof Error ? err.message : 'Erro ao inicializar o Jogo da Memória.'
              );
            }
          }
        })();
      },
    });

    riveRef.current = riveInstance;

    resizeObserver = new ResizeObserver(() => {
      if (!cancelled && riveInstance) {
        riveInstance.resizeDrawingSurfaceToCanvas();
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      gameInstanceRef.current = null;
      riveRef.current = null;
      for (const img of decodedImages) {
        try {
          img.unref();
        } catch {
          // Ignore unref cleanup errors
        }
      }
      try {
        riveInstance?.cleanup();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [gameConfigSignature]);

  // Live theme switch without restarting the active game
  useEffect(() => {
    const rive = riveRef.current;
    const gameInst = gameInstanceRef.current;
    if (!rive || !gameInst) return;
    const themeVm = rive.viewModelByName('ThemeVM');
    const themeInst = themeVm?.instanceByName(resolvedRiveTheme);
    if (themeInst) {
      gameInst.replaceViewModel('theme', themeInst);
    }
  }, [resolvedRiveTheme]);

  // Sync remote collaborator restarts
  useEffect(() => {
    const incoming = data.restartNonce || 0;
    if (incoming === lastHandledRestartNonceRef.current) return;
    lastHandledRestartNonceRef.current = incoming;
    gameInstanceRef.current?.trigger('restart')?.trigger();
  }, [data.restartNonce]);

  const handleRestartGame = useCallback(() => {
    if (!canEdit) return;
    gameInstanceRef.current?.trigger('restart')?.trigger();
    const nextNonce = (data.restartNonce || 0) + 1;
    lastHandledRestartNonceRef.current = nextNonce;
    onUpdate({
      ...data,
      restartNonce: nextNonce,
    });
  }, [canEdit, data, onUpdate]);

  const handleCycleTheme = useCallback(() => {
    if (!canEdit) return;
    const order: MemoryGameThemeMode[] = ['inherit', 'light', 'dark'];
    const currentIdx = order.indexOf(data.themeMode || 'inherit');
    const nextMode = order[(currentIdx + 1) % order.length];
    onUpdate({
      ...data,
      themeMode: nextMode,
    });
  }, [canEdit, data, onUpdate]);

  // Setup Form Handlers
  const handleAddPair = () => {
    if (!canEdit || draftPairs.length >= 12) return;
    setDraftPairs((prev) => [
      ...prev,
      { id: createId('mpair'), textA: '', textB: '' },
    ]);
  };

  const handleRemovePair = (id: string) => {
    if (!canEdit || draftPairs.length <= 1) return;
    setDraftPairs((prev) => prev.filter((p) => p.id !== id));
  };

  const handlePairTextChange = (id: string, face: 'A' | 'B', value: string) => {
    setDraftPairs((prev) =>
      prev.map((p) =>
        p.id === id
          ? face === 'A'
            ? { ...p, textA: value.slice(0, 48) }
            : { ...p, textB: value.slice(0, 48) }
          : p
      )
    );
  };

  const handlePairImageUpload = async (
    id: string,
    face: 'A' | 'B',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEdit) return;
    const key = `${id}-${face}`;
    setUploadingKey(key);
    setUploadError(null);
    try {
      const dataUrl = await compressMemoryCardImage(file);
      setDraftPairs((prev) =>
        prev.map((p) =>
          p.id === id
            ? face === 'A'
              ? { ...p, imageA: dataUrl }
              : { ...p, imageB: dataUrl }
            : p
        )
      );
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Erro ao processar imagem.'
      );
    } finally {
      setUploadingKey(null);
    }
  };

  const handleClearPairImage = (id: string, face: 'A' | 'B') => {
    setDraftPairs((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        if (face === 'A') {
          const next = { ...p };
          delete next.imageA;
          return next;
        }
        const next = { ...p };
        delete next.imageB;
        return next;
      })
    );
  };

  const handleFillSample = () => {
    if (!canEdit) return;
    setDraftPairs(
      SAMPLE_MEMORY_PAIRS.map(([a, b]) => ({
        id: createId('mpair'),
        textA: a,
        textB: b,
      }))
    );
    setUploadError(null);
  };

  const handleSaveAndStart = () => {
    if (!canEdit || !draftValidation.valid) return;
    const sanitizedPairs: MemoryGamePair[] = draftPairs.slice(0, 12).map((p) => {
      const clean: MemoryGamePair = {
        id: p.id,
        textA: p.textA.trim().slice(0, 48),
        textB: p.textB.trim().slice(0, 48),
      };
      if (p.imageA) clean.imageA = p.imageA;
      if (p.imageB) clean.imageB = p.imageB;
      return clean;
    });

    const sanitizedPlayers = Array.from({ length: draftPlayerCount }, (_, i) =>
      (draftPlayers[i] || '').trim().slice(0, 24)
    );
    const previewMs = draftPreviewEnabled
      ? Math.max(500, Math.min(5000, Math.round(draftPreviewSec * 1000)))
      : 0;

    onUpdate({
      title: draftTitle.trim().slice(0, 80) || 'Memory Game',
      configured: true,
      pairs: sanitizedPairs,
      playerCount: draftPlayerCount,
      players: sanitizedPlayers,
      previewEnabled: draftPreviewEnabled,
      previewMs,
      themeMode: draftThemeMode,
      restartNonce: (data.restartNonce || 0) + 1,
    });
    setIsEditing(false);
  };

  // =========================================================================
  // SETUP FORM VIEW (Before initializing Rive or while editing configuration)
  // =========================================================================
  if (isEditing || !data.configured || !liveValidation.valid) {
    return (
      <div className="flex h-full min-h-0 flex-col gap-2.5">
        {/* Form Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Brain className="size-4 shrink-0 text-violet-500" />
            {canEdit ? (
              <input
                type="text"
                value={draftTitle}
                maxLength={80}
                placeholder="Memory Game"
                onChange={(e) => setDraftTitle(e.target.value)}
                aria-label="Título do Memory Game"
                className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1 font-display text-xs font-semibold focus:outline-none select-text ${inputClass}`}
              />
            ) : (
              <p className="truncate font-display text-xs font-semibold">{draftTitle}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {canEdit && (
              <button
                type="button"
                onClick={handleFillSample}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${subtleBtnClass}`}
              >
                <Sparkles className="size-3 text-violet-500" />
                <span>Exemplo (6 pares)</span>
              </button>
            )}
            <span
              className={`rounded-md px-2 py-1 text-[11px] font-bold tabular-nums ${
                draftValidation.valid
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
              }`}
            >
              {draftPairs.length}/6–12 pares
            </span>
          </div>
        </div>

        {/* Scrollable Form Sections */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
          {!canEdit ? (
            <div className={`rounded-xl border p-4 text-center text-xs ${subSurfaceClass} ${mutedTextClass}`}>
              O professor ainda está configurando os pares deste Memory Game.
            </div>
          ) : (
            <>
              {/* Pares de Cartas */}
              <section className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold">Pares de cartas (6 a 12)</p>
                    <p className={`text-[10px] ${mutedTextClass}`}>
                      Preencha texto curto ou envie imagem (proporção 3:4). Imagem substitui o texto.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={draftPairs.length >= 12}
                    onClick={handleAddPair}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="size-3" />
                    <span>Par</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {draftPairs.map((pair, idx) => {
                    const aValid = hasFaceContent(pair.textA, pair.imageA);
                    const bValid = hasFaceContent(pair.textB, pair.imageB);
                    const rowIncomplete = !aValid || !bValid;

                    return (
                      <div
                        key={pair.id}
                        className={`rounded-xl border p-2 transition-colors ${
                          rowIncomplete
                            ? isDarkCanvas
                              ? 'border-amber-500/35 bg-amber-500/5'
                              : 'border-amber-300/80 bg-amber-50/40'
                            : subSurfaceClass
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`grid size-5 shrink-0 place-items-center rounded-md text-[10px] font-bold tabular-nums ${
                              rowIncomplete
                                ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                                : 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                            }`}
                          >
                            {idx + 1}
                          </span>

                          {/* Face A + Face B */}
                          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
                            {(['A', 'B'] as const).map((face) => {
                              const textVal = face === 'A' ? pair.textA : pair.textB;
                              const imgVal = face === 'A' ? pair.imageA : pair.imageB;
                              const isUploading = uploadingKey === `${pair.id}-${face}`;
                              return (
                                <div key={face} className="flex min-w-0 items-center gap-1.5">
                                  {imgVal ? (
                                    <div className="relative size-8 shrink-0 overflow-hidden rounded-md border border-violet-400/50">
                                      <img
                                        src={imgVal}
                                        alt={`Face ${face} par ${idx + 1}`}
                                        className="h-full w-full object-cover"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => handleClearPairImage(pair.id, face)}
                                        title={`Remover imagem da Face ${face}`}
                                        aria-label={`Remover imagem da Face ${face}`}
                                        className="absolute right-0 top-0 grid size-3.5 cursor-pointer place-items-center bg-slate-900/80 text-white hover:bg-rose-600"
                                      >
                                        <X className="size-2.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <label
                                      title={`Enviar imagem para Face ${face}`}
                                      className={`grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-dashed transition-colors ${
                                        isUploading
                                          ? 'animate-pulse border-violet-500 text-violet-500'
                                          : 'border-slate-400/50 hover:border-violet-500 hover:text-violet-500'
                                      }`}
                                    >
                                      <ImagePlus className="size-3.5" />
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => void handlePairImageUpload(pair.id, face, e)}
                                        className="hidden"
                                      />
                                    </label>
                                  )}

                                  <input
                                    type="text"
                                    value={textVal}
                                    maxLength={48}
                                    placeholder={
                                      imgVal ? `Face ${face} (imagem ativa)` : `Face ${face}: texto…`
                                    }
                                    onChange={(e) => handlePairTextChange(pair.id, face, e.target.value)}
                                    className={`min-w-0 flex-1 rounded-lg border px-2 py-1 text-xs focus:outline-none select-text ${inputClass}`}
                                  />
                                </div>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            disabled={draftPairs.length <= 1}
                            onClick={() => handleRemovePair(pair.id)}
                            title="Remover par"
                            aria-label={`Remover par ${idx + 1}`}
                            className={`grid size-6 shrink-0 cursor-pointer place-items-center rounded-md transition-colors disabled:opacity-25 ${mutedTextClass} hover:bg-rose-500/15 hover:text-rose-500`}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Jogadores + Prévia + Tema */}
              <section className={`grid grid-cols-1 gap-2.5 rounded-xl border p-2.5 sm:grid-cols-2 ${subSurfaceClass}`}>
                {/* Jogadores */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <Users className="size-3.5 text-violet-500" />
                      Jogadores
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setDraftPlayerCount(n)}
                          className={`grid size-6 cursor-pointer place-items-center rounded-md text-xs font-bold tabular-nums transition-colors ${
                            draftPlayerCount === n
                              ? 'bg-violet-600 text-white'
                              : `${subtleBtnClass} border`
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {Array.from({ length: draftPlayerCount }, (_, i) => (
                      <input
                        key={i}
                        type="text"
                        value={draftPlayers[i] || ''}
                        maxLength={24}
                        placeholder={`Jogador ${i + 1}`}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftPlayers((prev) => prev.map((name, idx) => (idx === i ? val : name)));
                        }}
                        className={`rounded-lg border px-2 py-1 text-xs focus:outline-none select-text ${inputClass}`}
                      />
                    ))}
                  </div>
                </div>

                {/* Prévia & Tema */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={draftPreviewEnabled}
                        onChange={(e) => setDraftPreviewEnabled(e.target.checked)}
                        className="size-3.5 accent-violet-600"
                      />
                      <span>Mostrar cartas no início</span>
                    </label>
                    {draftPreviewEnabled && (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0.5}
                          max={5}
                          step={0.5}
                          value={draftPreviewSec}
                          onChange={(e) => {
                            const num = Number(e.target.value);
                            if (Number.isFinite(num)) {
                              setDraftPreviewSec(Math.max(0.5, Math.min(5, num)));
                            }
                          }}
                          className={`w-14 rounded-lg border px-1.5 py-0.5 text-center text-xs tabular-nums focus:outline-none ${inputClass}`}
                        />
                        <span className={`text-[11px] ${mutedTextClass}`}>s</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">Tema do jogo</span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'inherit', label: 'Slide' },
                          { id: 'light', label: 'Claro' },
                          { id: 'dark', label: 'Escuro' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDraftThemeMode(opt.id)}
                          className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                            draftThemeMode === opt.id
                              ? 'bg-violet-600 text-white'
                              : `${subtleBtnClass} border`
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>

        {/* Error / Validation Banner + Action Footer */}
        {(uploadError || draftValidation.message) && canEdit && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${
              uploadError
                ? 'border-rose-400/50 bg-rose-500/10 text-rose-500'
                : 'border-amber-400/50 bg-amber-500/10 text-amber-600 dark:text-amber-300'
            }`}
          >
            <AlertCircle className="size-3.5 shrink-0" />
            <span className="min-w-0 flex-1">{uploadError || draftValidation.message}</span>
          </div>
        )}

        {canEdit && (
          <div className="flex shrink-0 items-center justify-end gap-2">
            {data.configured && liveValidation.valid && (
              <button
                type="button"
                onClick={() => {
                  syncDraftFromData();
                  setIsEditing(false);
                }}
                className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${subtleBtnClass}`}
              >
                Cancelar
              </button>
            )}
            <button
              type="button"
              disabled={!draftValidation.valid}
              onClick={handleSaveAndStart}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="size-3.5 fill-current" />
              <span>Salvar e iniciar</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // LIVE RIVE GAME VIEW
  // =========================================================================
  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* Compact Game Toolbar */}
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <p className="truncate font-display text-xs font-semibold">
            {data.title || 'Memory Game'}
          </p>
          <span
            className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold tabular-nums ${
              hud.status === 'won'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
            }`}
          >
            {hud.pairsFound}/{hud.pairCount || safePairs.length} pares · {hud.moves} jogadas
          </span>
          {hud.status === 'won' && hud.winnerName && (
            <span className="hidden truncate rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300 sm:inline-block">
              {hud.result === 'tie' ? 'Empate!' : `Vencedor: ${hud.winnerName}`}
            </span>
          )}
        </div>

        {canEdit && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={handleCycleTheme}
              title={`Tema: ${
                data.themeMode === 'light'
                  ? 'Claro'
                  : data.themeMode === 'dark'
                  ? 'Escuro'
                  : 'Herdar do slide'
              }`}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${subtleBtnClass}`}
            >
              {resolvedRiveTheme === 'Escuro' ? (
                <Moon className="size-3 text-violet-400" />
              ) : (
                <Sun className="size-3 text-amber-500" />
              )}
              <span>
                {data.themeMode === 'light'
                  ? 'Claro'
                  : data.themeMode === 'dark'
                  ? 'Escuro'
                  : 'Slide'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleRestartGame}
              title="Reiniciar partida"
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${subtleBtnClass}`}
            >
              <RotateCcw className="size-3" />
              <span>Reiniciar</span>
            </button>

            <button
              type="button"
              onClick={() => {
                syncDraftFromData();
                setIsEditing(true);
              }}
              title="Editar pares, jogadores e prévia"
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${subtleBtnClass}`}
            >
              <Settings2 className="size-3" />
              <span>Configurar</span>
            </button>
          </div>
        )}
      </div>

      {/* Responsive Fit.Layout Rive Canvas */}
      <div
        ref={containerRef}
        className={`relative min-h-0 flex-1 overflow-hidden rounded-xl border ${subSurfaceClass}`}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full select-none"
          aria-label="Jogo da memória interativo Rive"
        />

        {isLoadingGame && !loadError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/10 backdrop-blur-[1px]">
            <span className="rounded-lg bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-white">
              Carregando jogo…
            </span>
          </div>
        )}

        {loadError && (
          <div className={`absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-xs ${mutedTextClass}`}>
            <Brain className="size-7 text-rose-500 opacity-80" />
            <p className="max-w-xs font-medium text-rose-500">{loadError}</p>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  syncDraftFromData();
                  setIsEditing(true);
                }}
                className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold ${subtleBtnClass}`}
              >
                Voltar à configuração
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
