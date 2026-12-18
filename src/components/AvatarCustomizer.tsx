import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Shuffle, X } from 'lucide-react';
import {
  AVATAR_BACKGROUNDS,
  AVATAR_OPTIONS,
  randomPixelAvatar,
  type PixelAvatarConfig,
} from '../lib/pixelAvatar';
import { FlexgeBrandLockup } from './BrandLogo';
import { PixelAvatar } from './PixelAvatar';
import { Tooltip } from './Tooltip';

interface AvatarCustomizerProps {
  avatar: PixelAvatarConfig;
  onClose: () => void;
  onSave: (avatar: PixelAvatarConfig) => void;
}

type AvatarFormProps = Pick<AvatarCustomizerProps, 'onSave'> & (
  | { mode: 'onboarding' }
  | { mode: 'edit'; avatar: PixelAvatarConfig; onClose: () => void }
);

const COLOR_FIELDS = [
  { key: 'background', label: 'Background' },
  { key: 'skin', label: 'Skin tone' },
  { key: 'hairColor', label: 'Hair color' },
  { key: 'eyeColor', label: 'Eye color' },
] as const;

const EYE_COLOR_NAMES = ['Dark brown', 'Hazel', 'Amber', 'Green', 'Blue', 'Violet', 'Gray'];

const STYLE_FIELDS = [
  { key: 'hair', label: 'Hair style' },
  { key: 'eyes', label: 'Eye shape' },
  { key: 'expression', label: 'Expression' },
  { key: 'accessory', label: 'Accessory' },
] as const;

type StyleField = (typeof STYLE_FIELDS)[number];

function AvatarStylePicker({ field, avatar, onSelect }: {
  field: StyleField;
  avatar: PixelAvatarConfig;
  onSelect: (index: number) => void;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = avatar[field.key];
  const options = AVATAR_OPTIONS[field.key];

  const placePanel = useCallback(() => {
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    if (!panel || !trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(320, window.innerWidth - 24);
    const below = window.innerHeight - rect.bottom - 18;
    const above = rect.top - 18;
    const placeAbove = below < 272 && above > below;

    panel.style.width = `${width}px`;
    panel.style.left = `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`;
    panel.style.top = placeAbove ? 'auto' : `${rect.bottom + 6}px`;
    panel.style.bottom = placeAbove ? `${window.innerHeight - rect.top + 6}px` : 'auto';
    panel.style.maxHeight = `${Math.min(320, Math.max(0, placeAbove ? above : below))}px`;
  }, []);

  useEffect(() => {
    if (!open) return;
    const scroll = (event: Event) => {
      if (event.target instanceof Node && panelRef.current?.contains(event.target)) return;
      placePanel();
    };
    window.addEventListener('resize', placePanel);
    window.addEventListener('scroll', scroll, true);
    return () => {
      window.removeEventListener('resize', placePanel);
      window.removeEventListener('scroll', scroll, true);
    };
  }, [open, placePanel]);

  return (
    <div className="min-w-0">
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={id}
        aria-expanded={open}
        aria-controls={id}
        onClick={placePanel}
        className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashboard-border bg-dashboard-bg px-3 py-2 text-left hover:border-dashboard-border-hover focus-visible:outline-2 focus-visible:outline-dashboard-focus aria-expanded:border-dashboard-focus"
      >
        <span className="min-w-0">
          <span id={`${id}-label`} className="block text-xs font-medium text-dashboard-muted">{field.label}</span>
          <span className="block text-sm font-semibold">{options[selected]}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-dashboard-muted" aria-hidden="true" />
      </button>

      <div
        ref={panelRef}
        id={id}
        popover="auto"
        role="group"
        aria-labelledby={`${id}-label`}
        onToggle={(event) => setOpen(event.newState === 'open')}
        className="fixed inset-auto m-0 overflow-y-auto overscroll-contain rounded-2xl border border-dashboard-border bg-dashboard-surface p-2 font-dashboard text-dashboard-text shadow-2xl"
      >
        {open && (
          <div className="grid grid-cols-2 gap-1.5">
            {options.map((option, index) => (
              <button
                key={option}
                type="button"
                aria-pressed={selected === index}
                onClick={() => {
                  onSelect(index);
                  panelRef.current?.hidePopover();
                  triggerRef.current?.focus();
                }}
                className="relative flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-transparent px-2 py-2 text-xs font-medium hover:bg-dashboard-raised focus-visible:outline-2 focus-visible:outline-dashboard-focus aria-pressed:border-dashboard-focus aria-pressed:bg-dashboard-active"
              >
                {selected === index && <Check className="absolute right-2 top-2 size-3.5 text-dashboard-accent" aria-hidden="true" />}
                <PixelAvatar
                  avatar={{ ...avatar, [field.key]: index }}
                  size={52}
                  circular
                  trackPointer={false}
                />
                <span>{option}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AvatarCustomizer({ avatar, onClose, onSave }: AvatarCustomizerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="avatar-editor-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => event.stopPropagation()}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-dashboard-border bg-dashboard-surface p-0 font-dashboard text-dashboard-text shadow-2xl backdrop:bg-dashboard-overlay dark:[color-scheme:dark]"
    >
      <AvatarForm mode="edit" avatar={avatar} onClose={onClose} onSave={onSave} />
    </dialog>
  );
}

export function AvatarOnboarding({ onSave }: Pick<AvatarCustomizerProps, 'onSave'>) {
  return (
    <main className="grid min-h-dvh place-items-center bg-dashboard-bg px-4 py-8 font-dashboard text-dashboard-text dark:[color-scheme:dark]">
      <div className="w-full max-w-2xl">
        <div className="mb-4">
          <FlexgeBrandLockup size="md" />
        </div>
        <div className="rounded-2xl border border-dashboard-border bg-dashboard-surface shadow-xl">
          <AvatarForm mode="onboarding" onSave={onSave} />
        </div>
      </div>
    </main>
  );
}

function AvatarForm(props: AvatarFormProps) {
  const [draft, setDraft] = useState(() => props.mode === 'onboarding' ? randomPixelAvatar() : props.avatar);
  const previewStageRef = useRef<HTMLDivElement>(null);
  const isOnboarding = props.mode === 'onboarding';

  return (
    <form onSubmit={(event) => { event.preventDefault(); props.onSave(draft); }}>
      <header className="flex items-start justify-between gap-4 border-b border-dashboard-border px-5 py-4">
        <div>
          {isOnboarding ? (
            <h1 className="font-display text-2xl font-bold">Choose your avatar</h1>
          ) : (
            <h2 id="avatar-editor-title" className="font-display text-xl font-bold">Customize your avatar</h2>
          )}
          <p className="mt-1 text-sm text-dashboard-muted">Your 3D avatar appears on shared maps.</p>
        </div>
        {!isOnboarding && (
          <button type="button" onClick={props.onClose} aria-label="Close avatar editor" className="cursor-pointer rounded-lg p-2 text-dashboard-muted hover:bg-dashboard-raised hover:text-dashboard-text">
            <X className="size-4" />
          </button>
        )}
      </header>

      <div className="grid gap-5 px-5 py-5 sm:grid-cols-[12.5rem_minmax(0,1fr)]">
        <div
          ref={previewStageRef}
          className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashboard-border bg-dashboard-bg p-4"
        >
          <div
            className="flex items-center justify-center rounded-full bg-dashboard-active p-1.5 ring-1 ring-dashboard-border shadow-inner"
            role="img"
            aria-label="Live 3D avatar preview"
          >
            <PixelAvatar
              avatar={draft}
              size={136}
              circular
              trackContainerRef={previewStageRef}
            />
          </div>
          <button type="button" onClick={() => setDraft(randomPixelAvatar())} className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-dashboard-accent hover:bg-dashboard-raised">
            <Shuffle className="size-4" />
            Randomize
          </button>
        </div>

        <div className="space-y-3">
          {COLOR_FIELDS.map(({ key, label }) => (
            <fieldset key={key}>
              <legend className="mb-1.5 text-sm font-medium">{label}</legend>
              <div className="flex flex-wrap gap-2">
                {AVATAR_OPTIONS[key].map((color, index) => {
                  const bgPreset = key === 'background' ? AVATAR_BACKGROUNDS[index] : null;
                  const tooltipLabel =
                    key === 'eyeColor'
                      ? EYE_COLOR_NAMES[index]
                      : bgPreset
                      ? bgPreset.name
                      : null;
                  const currentSelected = key === 'background' ? (draft.background ?? 0) : draft[key];
                  const swatch = (
                    <label key={color} className="cursor-pointer">
                      <input
                        type="radio"
                        name={key}
                        aria-label={tooltipLabel ?? `${label} ${index + 1}`}
                        className="peer sr-only"
                        checked={currentSelected === index}
                        onChange={() => setDraft((current) => ({ ...current, [key]: index }))}
                      />
                      <span
                        className="block size-7 rounded-full border border-black/15 peer-checked:ring-2 peer-checked:ring-dashboard-focus peer-checked:ring-offset-2 peer-checked:ring-offset-dashboard-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-dashboard-focus"
                        style={
                          bgPreset
                            ? {
                                background: `radial-gradient(circle at 35% 28%, ${bgPreset.stops[0]} 0%, ${bgPreset.stops[1]} 55%, ${bgPreset.stops[2]} 100%)`,
                              }
                            : { backgroundColor: color }
                        }
                      />
                    </label>
                  );
                  return tooltipLabel ? (
                    <Tooltip key={color} content={tooltipLabel} side="top">
                      {swatch}
                    </Tooltip>
                  ) : (
                    swatch
                  );
                })}
              </div>
            </fieldset>
          ))}

          <div className="grid gap-2 min-[420px]:grid-cols-2">
            {STYLE_FIELDS.map((field) => (
              <AvatarStylePicker
                key={field.key}
                field={field}
                avatar={draft}
                onSelect={(index) => setDraft((current) => ({ ...current, [field.key]: index }))}
              />
            ))}
          </div>
        </div>
      </div>

      <footer className="flex flex-wrap justify-end gap-2 border-t border-dashboard-border px-5 py-4">
        <button
          type="button"
          onClick={isOnboarding ? () => props.onSave(randomPixelAvatar()) : props.onClose}
          className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-dashboard-muted hover:bg-dashboard-raised hover:text-dashboard-text"
        >
          {isOnboarding ? 'Skip and use a random avatar' : 'Cancel'}
        </button>
        <button type="submit" className="cursor-pointer rounded-lg bg-dashboard-primary px-4 py-2 text-sm font-semibold text-white hover:bg-dashboard-primary-hover">
          {isOnboarding ? 'Use this avatar' : 'Save avatar'}
        </button>
      </footer>
    </form>
  );
}
