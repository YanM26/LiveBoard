import type { ReactNode } from 'react';
import type { WhiteboardItemRecord } from '../types/mindmap';
import { createId } from './mindmapLayout';

export type StickerCategory = 'reactions' | 'planning' | 'pointers' | 'moods';

export interface WhiteboardStickerDef {
  id: string;
  label: string;
  category: StickerCategory;
  defaultWidth: number;
  defaultHeight: number;
  render: () => ReactNode;
}

export const STICKY_NOTE_COLORS = [
  { id: 'sunbeam', label: 'Sunbeam', bg: '#fef08a', border: '#eab308', text: '#422006' },
  { id: 'mint', label: 'Mint', bg: '#bbf7d0', border: '#22c55e', text: '#052e16' },
  { id: 'sky', label: 'Sky', bg: '#bae6fd', border: '#0ea5e9', text: '#082f49' },
  { id: 'rose', label: 'Rose', bg: '#fecdd3', border: '#f43f5e', text: '#4c0519' },
  { id: 'lavender', label: 'Lavender', bg: '#ddd6fe', border: '#8b5cf6', text: '#2e1065' },
  { id: 'peach', label: 'Peach', bg: '#fed7aa', border: '#f97316', text: '#431407' },
] as const;

export function getStickyPalette(hex?: string) {
  return (
    STICKY_NOTE_COLORS.find((c) => c.bg.toLowerCase() === (hex || '').toLowerCase()) ||
    STICKY_NOTE_COLORS[0]
  );
}

/**
 * Strictly parses a user-supplied YouTube URL and extracts a valid 11-char video ID.
 */
export function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Direct 11-character ID fallback
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;

      const parts = parsed.pathname.split('/').filter(Boolean);
      if (
        parts.length >= 2 &&
        (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v')
      ) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Normalizes and strictly validates an external HTTP(S) URL for embedded browser cards or images.
 */
export function sanitizeBoardUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString().slice(0, 1000);
  } catch {
    return null;
  }
}

export function getHostnameLabel(rawUrl?: string): string {
  if (!rawUrl) return 'link';
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

export function getFaviconFallbackUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const host = new URL(rawUrl).hostname;
    if (!host) return undefined;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
  } catch {
    return undefined;
  }
}

/**
 * Compresses an uploaded image file to a crisp, Firestore-safe WebP/JPEG data URL (<= ~180 KB).
 */
export function compressImageFileToDataUrl(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    if (!/^image\/(png|jpeg|webp|gif)$/i.test(file.type)) {
      reject(new Error('Please choose a PNG, JPG, WebP, or GIF image.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        let w = img.naturalWidth || 480;
        let h = img.naturalHeight || 360;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        let quality = 0.84;
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        while (dataUrl.length > 220_000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 245_000) {
          reject(new Error('Image is still too large after compression. Try a smaller image.'));
          return;
        }
        resolve({ dataUrl, width: w, height: h });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export const WHITEBOARD_STICKERS: readonly WhiteboardStickerDef[] = [
  // Reactions & Callouts
  {
    id: 'approved',
    label: 'Approved',
    category: 'reactions',
    defaultWidth: 164,
    defaultHeight: 84,
    render: () => (
      <svg viewBox="0 0 180 92" className="h-full w-full drop-shadow-md">
        <rect
          x="6"
          y="10"
          width="168"
          height="72"
          rx="18"
          fill="#ffffff"
        />
        <rect
          x="12"
          y="16"
          width="156"
          height="60"
          rx="13"
          fill="#10b981"
        />
        <rect
          x="17"
          y="21"
          width="146"
          height="50"
          rx="9"
          fill="none"
          stroke="#ecfdf5"
          strokeWidth="2.5"
          strokeDasharray="6 4"
        />
        <path
          d="M34 46 L42 54 L56 38"
          fill="none"
          stroke="#ffffff"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="66"
          y="53"
          fill="#ffffff"
          fontSize="19"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="0.06em"
        >
          APPROVED
        </text>
      </svg>
    ),
  },
  {
    id: 'idea-bulb',
    label: 'Big Idea',
    category: 'reactions',
    defaultWidth: 116,
    defaultHeight: 116,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="47" fill="#fef3c7" />
        <path
          d="M60 22 C43 22 33 34 33 49 C33 59 39 66 44 73 C46 76 47 79 47 82 H73 C73 79 74 76 76 73 C81 66 87 59 87 49 C87 34 77 22 60 22 Z"
          fill="#fbbf24"
          stroke="#d97706"
          strokeWidth="3.5"
        />
        <path
          d="M48 45 C49 38 54 34 61 34"
          fill="none"
          stroke="#ffffff"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <rect x="47" y="84" width="26" height="8" rx="4" fill="#64748b" />
        <rect x="51" y="94" width="18" height="6" rx="3" fill="#475569" />
      </svg>
    ),
  },
  {
    id: 'fire-spark',
    label: 'Hot Topic',
    category: 'reactions',
    defaultWidth: 112,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="47" fill="#fff1f2" />
        <path
          d="M63 19 C67 34 86 43 86 64 C86 81 74 95 58 95 C42 95 32 82 32 66 C32 54 38 45 45 39 C45 48 49 52 53 53 C50 40 54 27 63 19 Z"
          fill="#f97316"
          stroke="#ea580c"
          strokeWidth="3"
        />
        <path
          d="M60 52 C65 60 72 65 72 74 C72 83 66 89 58 89 C50 89 45 83 45 75 C45 68 49 62 54 58 C54 63 56 65 58 66 C57 60 58 56 60 52 Z"
          fill="#fde047"
        />
      </svg>
    ),
  },
  {
    id: 'wow-star',
    label: 'Wow!',
    category: 'reactions',
    defaultWidth: 132,
    defaultHeight: 120,
    render: () => (
      <svg viewBox="0 0 140 128" className="h-full w-full drop-shadow-md">
        <path
          d="M70 6 L85 26 L112 18 L112 44 L135 58 L118 78 L126 104 L98 102 L84 122 L66 105 L40 116 L40 90 L14 82 L28 58 L14 34 L42 34 L50 10 Z"
          fill="#ffffff"
        />
        <path
          d="M70 15 L83 32 L106 25 L106 47 L125 59 L110 76 L117 97 L94 95 L82 112 L67 98 L46 107 L46 85 L25 78 L36 58 L25 39 L47 39 L54 19 Z"
          fill="#6366f1"
        />
        <text
          x="70"
          y="71"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="24"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, sans-serif"
          transform="rotate(-7 70 64)"
        >
          WOW!
        </text>
      </svg>
    ),
  },
  {
    id: 'heart-love',
    label: 'Love It',
    category: 'reactions',
    defaultWidth: 112,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <path
          d="M60 106 C56 106 14 78 14 45 C14 25 29 13 46 13 C53 13 58 16 60 20 C62 16 67 13 74 13 C91 13 106 25 106 45 C106 78 64 106 60 106 Z"
          fill="#ffffff"
        />
        <path
          d="M60 97 C57 97 22 72 22 45 C22 30 33 21 46 21 C54 21 58 26 60 31 C62 26 66 21 74 21 C87 21 98 30 98 45 C98 72 63 97 60 97 Z"
          fill="#f43f5e"
        />
        <path
          d="M36 42 C36 34 42 30 48 31"
          fill="none"
          stroke="#fecdd3"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: 'hundred',
    label: '100% Ready',
    category: 'reactions',
    defaultWidth: 120,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 130 120" className="h-full w-full drop-shadow-md">
        <rect x="8" y="10" width="114" height="100" rx="26" fill="#ffffff" />
        <rect x="15" y="17" width="100" height="86" rx="20" fill="#ef4444" />
        <text
          x="65"
          y="67"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="36"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          100
        </text>
        <path d="M32 79 H98" stroke="#fecaca" strokeWidth="5" strokeLinecap="round" />
        <path d="M38 89 H92" stroke="#fecaca" strokeWidth="5" strokeLinecap="round" />
      </svg>
    ),
  },

  // Planning & Flow
  {
    id: 'priority-high',
    label: 'Top Priority',
    category: 'planning',
    defaultWidth: 164,
    defaultHeight: 74,
    render: () => (
      <svg viewBox="0 0 180 80" className="h-full w-full drop-shadow-md">
        <rect x="4" y="6" width="172" height="68" rx="18" fill="#ffffff" />
        <rect x="10" y="12" width="160" height="56" rx="13" fill="#e11d48" />
        <circle cx="34" cy="40" r="13" fill="#fff1f2" />
        <path d="M34 32 V42" stroke="#e11d48" strokeWidth="4" strokeLinecap="round" />
        <circle cx="34" cy="48" r="2.5" fill="#e11d48" />
        <text
          x="56"
          y="46"
          fill="#ffffff"
          fontSize="17"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="0.05em"
        >
          PRIORITY
        </text>
      </svg>
    ),
  },
  {
    id: 'in-progress',
    label: 'In Progress',
    category: 'planning',
    defaultWidth: 172,
    defaultHeight: 74,
    render: () => (
      <svg viewBox="0 0 190 80" className="h-full w-full drop-shadow-md">
        <rect x="4" y="6" width="182" height="68" rx="18" fill="#ffffff" />
        <rect x="10" y="12" width="170" height="56" rx="13" fill="#f59e0b" />
        <circle cx="34" cy="40" r="13" fill="#fffbeb" />
        <path d="M34 32 V40 L40 44" fill="none" stroke="#d97706" strokeWidth="3.5" strokeLinecap="round" />
        <text
          x="55"
          y="46"
          fill="#ffffff"
          fontSize="16"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="0.04em"
        >
          IN PROGRESS
        </text>
      </svg>
    ),
  },
  {
    id: 'done-check',
    label: 'Done',
    category: 'planning',
    defaultWidth: 112,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="46" fill="#059669" />
        <path
          d="M37 61 L53 77 L84 44"
          fill="none"
          stroke="#ffffff"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'rocket-launch',
    label: 'Launch',
    category: 'planning',
    defaultWidth: 116,
    defaultHeight: 116,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="47" fill="#e0e7ff" />
        <g transform="rotate(35 60 60)">
          <path
            d="M60 22 C73 35 76 54 74 74 H46 C44 54 47 35 60 22 Z"
            fill="#4f46e5"
          />
          <path d="M46 62 L32 76 L46 74 Z" fill="#f43f5e" />
          <path d="M74 62 L88 76 L74 74 Z" fill="#f43f5e" />
          <circle cx="60" cy="48" r="8" fill="#e0f2fe" stroke="#ffffff" strokeWidth="3" />
          <path d="M51 77 L60 96 L69 77 Z" fill="#f59e0b" />
        </g>
      </svg>
    ),
  },
  {
    id: 'target-goal',
    label: 'Goal',
    category: 'planning',
    defaultWidth: 112,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="45" fill="#ef4444" />
        <circle cx="60" cy="60" r="32" fill="#ffffff" />
        <circle cx="60" cy="60" r="20" fill="#ef4444" />
        <circle cx="60" cy="60" r="8" fill="#ffffff" />
        <path d="M96 24 L62 58" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" />
        <path d="M84 22 L98 22 L98 36" fill="none" stroke="#0ea5e9" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'question-callout',
    label: 'Question',
    category: 'planning',
    defaultWidth: 112,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="46" fill="#0284c7" />
        <path
          d="M45 46 C45 36 52 30 61 30 C71 30 77 36 77 45 C77 53 71 57 65 60 C61 62 60 65 60 70"
          fill="none"
          stroke="#ffffff"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <circle cx="60" cy="84" r="5.5" fill="#ffffff" />
      </svg>
    ),
  },

  // Pointers & Accents
  {
    id: 'arrow-right',
    label: 'Curved Arrow',
    category: 'pointers',
    defaultWidth: 152,
    defaultHeight: 84,
    render: () => (
      <svg viewBox="0 0 160 90" className="h-full w-full drop-shadow-md">
        <path
          d="M16 62 C46 20 96 18 134 48"
          fill="none"
          stroke="#ffffff"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M116 24 L142 50 L108 58"
          fill="none"
          stroke="#ffffff"
          strokeWidth="18"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 62 C46 20 96 18 134 48"
          fill="none"
          stroke="#4f46e5"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d="M116 24 L142 50 L108 58"
          fill="none"
          stroke="#4f46e5"
          strokeWidth="9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'pin-marker',
    label: 'Push Pin',
    category: 'pointers',
    defaultWidth: 94,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 100 120" className="h-full w-full drop-shadow-md">
        <path
          d="M50 110 L42 66 H20 C16 54 24 44 34 42 L38 22 H28 C24 14 32 8 50 8 C68 8 76 14 72 22 H62 L66 42 C76 44 84 54 80 66 H58 Z"
          fill="#ffffff"
        />
        <path d="M50 100 L45 64 H55 Z" fill="#94a3b8" />
        <path
          d="M36 18 H64 L61 44 C70 46 74 52 73 60 H27 C26 52 30 46 39 44 Z"
          fill="#e11d48"
        />
        <ellipse cx="50" cy="18" rx="18" ry="6" fill="#fb7185" />
      </svg>
    ),
  },
  {
    id: 'ribbon-highlight',
    label: 'Key Note',
    category: 'pointers',
    defaultWidth: 168,
    defaultHeight: 74,
    render: () => (
      <svg viewBox="0 0 184 80" className="h-full w-full drop-shadow-md">
        <path d="M8 14 H176 L162 40 L176 66 H8 L22 40 Z" fill="#ffffff" />
        <path d="M16 20 H166 L154 40 L166 60 H16 L28 40 Z" fill="#0d9488" />
        <text
          x="91"
          y="46"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="17"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="0.06em"
        >
          KEY NOTE
        </text>
      </svg>
    ),
  },
  {
    id: 'hand-pointer',
    label: 'Look Here',
    category: 'pointers',
    defaultWidth: 148,
    defaultHeight: 76,
    render: () => (
      <svg viewBox="0 0 160 84" className="h-full w-full drop-shadow-md">
        <rect x="6" y="8" width="148" height="68" rx="34" fill="#ffffff" />
        <rect x="12" y="14" width="136" height="56" rx="28" fill="#1e293b" />
        <text
          x="64"
          y="48"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="16"
          fontWeight="800"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          CHECK
        </text>
        <path
          d="M104 42 H130 M120 32 L131 42 L120 52"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },

  // Moods & Celebrations
  {
    id: 'trophy-win',
    label: 'Milestone',
    category: 'moods',
    defaultWidth: 112,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="46" fill="#fef9c3" />
        <path d="M37 32 H83 V52 C83 66 73 76 60 76 C47 76 37 66 37 52 Z" fill="#f59e0b" />
        <path d="M37 38 H25 C25 52 31 58 39 58" fill="none" stroke="#d97706" strokeWidth="5" strokeLinecap="round" />
        <path d="M83 38 H95 C95 52 89 58 81 58" fill="none" stroke="#d97706" strokeWidth="5" strokeLinecap="round" />
        <rect x="55" y="75" width="10" height="12" fill="#d97706" />
        <rect x="42" y="86" width="36" height="8" rx="4" fill="#b45309" />
      </svg>
    ),
  },
  {
    id: 'crown-top',
    label: 'Top Pick',
    category: 'moods',
    defaultWidth: 120,
    defaultHeight: 104,
    render: () => (
      <svg viewBox="0 0 130 112" className="h-full w-full drop-shadow-md">
        <path
          d="M16 86 L24 30 L50 52 L65 20 L80 52 L106 30 L114 86 Q114 96 102 96 H28 Q16 96 16 86 Z"
          fill="#ffffff"
        />
        <path
          d="M24 82 L31 38 L52 58 L65 30 L78 58 L99 38 L106 82 Z"
          fill="#eab308"
        />
        <rect x="24" y="82" width="82" height="9" rx="4.5" fill="#ca8a04" />
        <circle cx="65" cy="24" r="5" fill="#fde047" />
        <circle cx="29" cy="33" r="4.5" fill="#fde047" />
        <circle cx="101" cy="33" r="4.5" fill="#fde047" />
      </svg>
    ),
  },
  {
    id: 'sparkles-magic',
    label: 'Magic',
    category: 'moods',
    defaultWidth: 112,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="46" fill="#f3e8ff" />
        <path
          d="M58 24 L65 48 L89 55 L65 62 L58 86 L51 62 L27 55 L51 48 Z"
          fill="#8b5cf6"
        />
        <path
          d="M84 26 L87 34 L95 37 L87 40 L84 48 L81 40 L73 37 L81 34 Z"
          fill="#ec4899"
        />
        <circle cx="38" cy="81" r="5" fill="#38bdf8" />
      </svg>
    ),
  },
  {
    id: 'coffee-break',
    label: 'Workshop',
    category: 'moods',
    defaultWidth: 112,
    defaultHeight: 112,
    render: () => (
      <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-md">
        <circle cx="60" cy="60" r="54" fill="#ffffff" />
        <circle cx="60" cy="60" r="46" fill="#ffedd5" />
        <path d="M34 50 H78 V74 C78 84 70 91 56 91 C42 91 34 84 34 74 Z" fill="#9a3412" />
        <path d="M78 56 H86 C92 56 95 60 95 66 C95 72 91 76 85 76 H78" fill="none" stroke="#9a3412" strokeWidth="6" strokeLinecap="round" />
        <path d="M46 40 C46 34 51 32 51 27" fill="none" stroke="#ea580c" strokeWidth="4" strokeLinecap="round" />
        <path d="M62 40 C62 34 67 32 67 27" fill="none" stroke="#ea580c" strokeWidth="4" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function getStickerById(stickerId?: string): WhiteboardStickerDef | undefined {
  if (!stickerId) return undefined;
  return WHITEBOARD_STICKERS.find((s) => s.id === stickerId);
}

export type WhiteboardTemplateId =
  | 'blank'
  | 'brainstorming'
  | 'roadmap'
  | 'userflow'
  | 'workshop'
  | 'research';

export function buildWhiteboardTemplateItems(
  templateId: WhiteboardTemplateId,
  title: string,
  uid: string
): Record<string, WhiteboardItemRecord> {
  const now = Date.now();
  const items: Record<string, WhiteboardItemRecord> = {};
  let z = 1;
  const push = (partial: Omit<WhiteboardItemRecord, 'id' | 'zIndex' | 'updatedBy' | 'updatedAtMs'>) => {
    const id = createId('item');
    items[id] = {
      ...partial,
      id,
      zIndex: z++,
      updatedBy: uid,
      updatedAtMs: now,
    };
    return id;
  };

  if (templateId === 'blank') {
    push({
      kind: 'sticky',
      x: 120,
      y: 120,
      width: 240,
      height: 190,
      color: STICKY_NOTE_COLORS[0].bg,
      text: `${title}\n\nDrop text, images, link cards, YouTube videos, or stickers anywhere on this board.`,
    });
    return items;
  }

  if (templateId === 'brainstorming') {
    push({
      kind: 'text',
      x: 60,
      y: 44,
      width: 560,
      height: 70,
      text: title || 'Brainstorming Canvas',
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'sticky',
      x: 60,
      y: 148,
      width: 240,
      height: 200,
      color: STICKY_NOTE_COLORS[0].bg,
      text: 'How Might We...\n\n• Reduce first-time setup to under 60 seconds\n• Make sharing feel effortless',
      rotation: -1,
    });
    push({
      kind: 'sticky',
      x: 332,
      y: 148,
      width: 240,
      height: 200,
      color: STICKY_NOTE_COLORS[4].bg,
      text: 'Bold Concepts\n\n• Interactive template previews\n• Live guided walkthroughs',
      rotation: 1,
    });
    push({
      kind: 'sticky',
      x: 604,
      y: 148,
      width: 240,
      height: 200,
      color: STICKY_NOTE_COLORS[1].bg,
      text: 'Quick Experiments\n\n• Prototype with 5 users\n• Measure completion rate',
      rotation: -1,
    });
    push({
      kind: 'sticky',
      x: 876,
      y: 148,
      width: 240,
      height: 200,
      color: STICKY_NOTE_COLORS[3].bg,
      text: 'Parking Lot & Questions\n\n• Offline sync edge cases\n• Enterprise export needs',
      rotation: 1,
    });
    push({
      kind: 'sticker',
      x: 644,
      y: 28,
      width: 104,
      height: 104,
      stickerId: 'idea-bulb',
      rotation: 6,
    });
    push({
      kind: 'sticker',
      x: 990,
      y: 368,
      width: 104,
      height: 104,
      stickerId: 'fire-spark',
      rotation: -5,
    });
    return items;
  }

  if (templateId === 'roadmap') {
    push({
      kind: 'text',
      x: 60,
      y: 44,
      width: 540,
      height: 68,
      text: title || 'Project Roadmap',
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    // Phase headers
    push({
      kind: 'text',
      x: 60,
      y: 136,
      width: 250,
      height: 48,
      text: 'Now · Q1 Foundation',
      fontSize: 'lg',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'text',
      x: 360,
      y: 136,
      width: 250,
      height: 48,
      text: 'Next · Q2 Beta',
      fontSize: 'lg',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'text',
      x: 660,
      y: 136,
      width: 250,
      height: 48,
      text: 'Later · Q3 Launch',
      fontSize: 'lg',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    // Phase cards
    push({
      kind: 'sticky',
      x: 60,
      y: 196,
      width: 250,
      height: 154,
      color: STICKY_NOTE_COLORS[2].bg,
      text: 'Core Architecture\n\nFinalize schema, auth rules, and baseline telemetry.',
    });
    push({
      kind: 'sticky',
      x: 60,
      y: 370,
      width: 250,
      height: 154,
      color: STICKY_NOTE_COLORS[0].bg,
      text: 'Design System\n\nFinalize responsive components and light/dark contrast.',
    });
    push({
      kind: 'sticky',
      x: 360,
      y: 196,
      width: 250,
      height: 154,
      color: STICKY_NOTE_COLORS[1].bg,
      text: 'Private Beta Cohort\n\nOnboard 20 design partners and collect weekly feedback.',
    });
    push({
      kind: 'sticky',
      x: 360,
      y: 370,
      width: 250,
      height: 154,
      color: STICKY_NOTE_COLORS[4].bg,
      text: 'Collaboration Polish\n\nLive cursors, permissions, and workspace sharing.',
    });
    push({
      kind: 'sticky',
      x: 660,
      y: 196,
      width: 250,
      height: 154,
      color: STICKY_NOTE_COLORS[5].bg,
      text: 'Public Release\n\nLaunch site, template gallery, and onboarding tour.',
    });
    push({
      kind: 'sticker',
      x: 800,
      y: 374,
      width: 112,
      height: 112,
      stickerId: 'rocket-launch',
      rotation: 6,
    });
    return items;
  }

  if (templateId === 'userflow') {
    push({
      kind: 'text',
      x: 60,
      y: 44,
      width: 520,
      height: 68,
      text: title || 'User Flow Storyboard',
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
    });
    push({
      kind: 'sticky',
      x: 60,
      y: 164,
      width: 220,
      height: 190,
      color: STICKY_NOTE_COLORS[2].bg,
      text: '01 · Entry Point\n\nUser lands on homepage or opens a shared invite link.',
    });
    push({
      kind: 'sticker',
      x: 292,
      y: 220,
      width: 84,
      height: 68,
      stickerId: 'arrow-right',
    });
    push({
      kind: 'sticky',
      x: 388,
      y: 164,
      width: 220,
      height: 190,
      color: STICKY_NOTE_COLORS[0].bg,
      text: '02 · Quick Setup\n\nSign in with Google and pick a starter template.',
    });
    push({
      kind: 'sticker',
      x: 620,
      y: 220,
      width: 84,
      height: 68,
      stickerId: 'arrow-right',
    });
    push({
      kind: 'sticky',
      x: 716,
      y: 164,
      width: 220,
      height: 190,
      color: STICKY_NOTE_COLORS[1].bg,
      text: '03 · Core Action\n\nCo-edit board, drop notes & links, and share with team.',
    });
    push({
      kind: 'sticky',
      x: 388,
      y: 392,
      width: 220,
      height: 150,
      color: STICKY_NOTE_COLORS[3].bg,
      text: 'Friction Check\n\nWhat happens if an invite link expires or is view-only?',
    });
    push({
      kind: 'sticker',
      x: 760,
      y: 390,
      width: 164,
      height: 84,
      stickerId: 'approved',
      rotation: -4,
    });
    return items;
  }

  if (templateId === 'workshop') {
    const headerId = createId('item');
    const s1 = createId('item');
    const s2 = createId('item');
    const s3 = createId('item');
    const st = createId('item');

    items[headerId] = {
      id: headerId,
      kind: 'text',
      x: 80,
      y: 60,
      width: 460,
      height: 76,
      zIndex: 1,
      text: title || 'Team Workshop',
      fontSize: 'xl',
      fontWeight: 'bold',
      textAlign: 'left',
      updatedBy: uid,
      updatedAtMs: now,
    };
    items[s1] = {
      id: s1,
      kind: 'sticky',
      x: 80,
      y: 170,
      width: 230,
      height: 190,
      zIndex: 2,
      color: STICKY_NOTE_COLORS[0].bg,
      text: 'What is working well?\n\n• Fast iteration\n• Clear alignment',
      updatedBy: uid,
      updatedAtMs: now,
    };
    items[s2] = {
      id: s2,
      kind: 'sticky',
      x: 340,
      y: 170,
      width: 230,
      height: 190,
      zIndex: 3,
      color: STICKY_NOTE_COLORS[2].bg,
      text: 'Ideas to explore\n\n• Prototype v2\n• User feedback session',
      updatedBy: uid,
      updatedAtMs: now,
    };
    items[s3] = {
      id: s3,
      kind: 'sticky',
      x: 600,
      y: 170,
      width: 230,
      height: 190,
      zIndex: 4,
      color: STICKY_NOTE_COLORS[1].bg,
      text: 'Next actions\n\n• Assign owners\n• Set weekly check-in',
      updatedBy: uid,
      updatedAtMs: now,
    };
    items[st] = {
      id: st,
      kind: 'sticker',
      x: 560,
      y: 44,
      width: 112,
      height: 112,
      zIndex: 5,
      stickerId: 'rocket-launch',
      rotation: -6,
      updatedBy: uid,
      updatedAtMs: now,
    };
    return items;
  }

  // research template
  const headingId = createId('item');
  const noteId = createId('item');
  const browserId = createId('item');
  const stickerId = createId('item');

  items[headingId] = {
    id: headingId,
    kind: 'text',
    x: 80,
    y: 50,
    width: 480,
    height: 76,
    zIndex: 1,
    text: title || 'Research & References Board',
    fontSize: 'xl',
    fontWeight: 'bold',
    textAlign: 'left',
    updatedBy: uid,
    updatedAtMs: now,
  };
  items[noteId] = {
    id: noteId,
    kind: 'sticky',
    x: 80,
    y: 160,
    width: 250,
    height: 220,
    zIndex: 2,
    color: STICKY_NOTE_COLORS[4].bg,
    text: 'Key Research Notes\n\nPin live docs, reference articles, YouTube talks, and visual screenshots side by side.',
    updatedBy: uid,
    updatedAtMs: now,
  };
  items[browserId] = {
    id: browserId,
    kind: 'browser',
    x: 365,
    y: 160,
    width: 340,
    height: 248,
    zIndex: 3,
    url: 'https://en.wikipedia.org/wiki/Mind_map',
    title: 'Mind map — Wikipedia',
    siteName: 'Wikipedia',
    text: 'A diagram used to visually organize information into a hierarchy, showing relationships among pieces of the whole.',
    faviconUrl: 'https://www.google.com/s2/favicons?domain=en.wikipedia.org&sz=128',
    updatedBy: uid,
    updatedAtMs: now,
  };
  items[stickerId] = {
    id: stickerId,
    kind: 'sticker',
    x: 780,
    y: 48,
    width: 116,
    height: 116,
    zIndex: 4,
    stickerId: 'idea-bulb',
    rotation: 8,
    updatedBy: uid,
    updatedAtMs: now,
  };

  return items;
}
