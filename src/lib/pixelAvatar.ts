export const AVATAR_BACKGROUNDS = [
  { name: 'Indigo', swatch: '#c7d2fe', stops: ['#eef2ff', '#c7d2fe', '#818cf8'] },
  { name: 'Sky', swatch: '#bae6fd', stops: ['#f0f9ff', '#bae6fd', '#38bdf8'] },
  { name: 'Mint', swatch: '#a7f3d0', stops: ['#ecfdf5', '#a7f3d0', '#34d399'] },
  { name: 'Peach', swatch: '#fed7aa', stops: ['#fff7ed', '#fed7aa', '#fb923c'] },
  { name: 'Rose', swatch: '#fecdd3', stops: ['#fff1f2', '#fecdd3', '#fb7185'] },
  { name: 'Lavender', swatch: '#ddd6fe', stops: ['#f5f3ff', '#ddd6fe', '#a78bfa'] },
  { name: 'Sunbeam', swatch: '#fef08a', stops: ['#fefce8', '#fef08a', '#eab308'] },
  { name: 'Midnight', swatch: '#334155', stops: ['#475569', '#1e293b', '#0f172a'] },
] as const;

export const AVATAR_OPTIONS = {
  skin: ['#f4c6a0', '#e6a675', '#c78558', '#a96640', '#804b36', '#5d382c'],
  hairColor: ['#33252e', '#68462f', '#b85c38', '#e4b95b', '#b995ef', '#529b9d'],
  hair: ['Short', 'Side part', 'Curls', 'Long', 'Bob', 'Braids', 'Undercut', 'High bun', 'Mohawk', 'Afro'],
  eyes: ['Classic', 'Almond', 'Wide', 'Sleepy', 'Happy', 'Wink'],
  eyeColor: ['#583827', '#9a632d', '#b78331', '#388252', '#3976b5', '#7252ab', '#687687'],
  expression: ['Smile', 'Focused', 'Surprised'],
  accessory: ['None', 'Glasses', 'Headband', 'Earring'],
  background: ['#c7d2fe', '#bae6fd', '#a7f3d0', '#fed7aa', '#fecdd3', '#ddd6fe', '#fef08a', '#334155'],
} as const;

export interface PixelAvatarConfig {
  skin: number;
  hairColor: number;
  hair: number;
  eyes: number;
  eyeColor: number;
  expression: number;
  accessory: number;
  background?: number;
}

export function parsePixelAvatar(value: unknown): PixelAvatarConfig | undefined {
  if (!value || typeof value !== 'object') return;
  const {
    skin,
    hairColor,
    hair,
    eyes = 0,
    eyeColor = 0,
    expression,
    accessory,
    background = 0,
  } = value as Record<string, unknown>;
  const valid = (index: unknown, options: readonly string[]): index is number =>
    typeof index === 'number' && Number.isInteger(index) && index >= 0 && index < options.length;

  if (
    valid(skin, AVATAR_OPTIONS.skin) &&
    valid(hairColor, AVATAR_OPTIONS.hairColor) &&
    valid(hair, AVATAR_OPTIONS.hair) &&
    valid(eyes, AVATAR_OPTIONS.eyes) &&
    valid(eyeColor, AVATAR_OPTIONS.eyeColor) &&
    valid(expression, AVATAR_OPTIONS.expression) &&
    valid(accessory, AVATAR_OPTIONS.accessory) &&
    valid(background, AVATAR_OPTIONS.background)
  ) {
    return { skin, hairColor, hair, eyes, eyeColor, expression, accessory, background };
  }
}

export function defaultPixelAvatar(seed: string): PixelAvatarConfig {
  let hash = 0;
  for (const character of seed) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  return {
    skin: hash % AVATAR_OPTIONS.skin.length,
    hairColor: (hash >>> 4) % AVATAR_OPTIONS.hairColor.length,
    // Preserve the original hairstyle assignment for existing seeds.
    hair: (hash >>> 8) % 4,
    eyes: 0,
    eyeColor: 0,
    expression: 0,
    accessory: 0,
    background: (hash >>> 12) % AVATAR_OPTIONS.background.length,
  };
}

export function randomPixelAvatar(): PixelAvatarConfig {
  const pick = (options: readonly string[]) => Math.floor(Math.random() * options.length);
  return {
    skin: pick(AVATAR_OPTIONS.skin),
    hairColor: pick(AVATAR_OPTIONS.hairColor),
    hair: pick(AVATAR_OPTIONS.hair),
    eyes: pick(AVATAR_OPTIONS.eyes),
    eyeColor: pick(AVATAR_OPTIONS.eyeColor),
    expression: pick(AVATAR_OPTIONS.expression),
    accessory: pick(AVATAR_OPTIONS.accessory),
    background: pick(AVATAR_OPTIONS.background),
  };
}
