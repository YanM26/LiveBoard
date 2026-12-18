import { useCallback, useId, useState, type PointerEvent } from 'react';
import { motion } from 'motion/react';
import type { AchievementId } from '../types/mindmap';
import type { EmblemTier } from '../lib/gamification';

interface AchievementEmblem3DProps {
  achievementId: AchievementId;
  tier: EmblemTier;
  unlocked: boolean;
  size?: number;
  interactive?: boolean;
  shine?: boolean;
  className?: string;
}

interface TierPalette {
  rimLight: string;
  rimMid: string;
  rimDark: string;
  extrude: string;
  faceLight: string;
  faceMid: string;
  faceDark: string;
  iconLight: string;
  iconMid: string;
  iconShadow: string;
  glow: string;
  accent: string;
}

const TIER_PALETTES: Record<EmblemTier, TierPalette> = {
  bronze: {
    rimLight: '#fde1b4',
    rimMid: '#d98445',
    rimDark: '#7c3a14',
    extrude: '#5c280b',
    faceLight: '#4c5ef0',
    faceMid: '#2f3ab8',
    faceDark: '#171c68',
    iconLight: '#fff7e6',
    iconMid: '#f7c47a',
    iconShadow: '#58250a',
    glow: 'rgba(217, 132, 69, 0.45)',
    accent: '#fbbf24',
  },
  silver: {
    rimLight: '#ffffff',
    rimMid: '#cbd5e1',
    rimDark: '#64748b',
    extrude: '#334155',
    faceLight: '#14b8a6',
    faceMid: '#0f766e',
    faceDark: '#0b3b3c',
    iconLight: '#ffffff',
    iconMid: '#e2e8f0',
    iconShadow: '#1e293b',
    glow: 'rgba(20, 184, 166, 0.42)',
    accent: '#5eead4',
  },
  gold: {
    rimLight: '#fff8d1',
    rimMid: '#f5b82e',
    rimDark: '#9a5b06',
    extrude: '#6b3c02',
    faceLight: '#f97316',
    faceMid: '#c2410c',
    faceDark: '#581c0c',
    iconLight: '#fffbeb',
    iconMid: '#fde047',
    iconShadow: '#78350f',
    glow: 'rgba(245, 184, 46, 0.5)',
    accent: '#fde047',
  },
  ruby: {
    rimLight: '#ffe4e6',
    rimMid: '#fb7185',
    rimDark: '#9f1239',
    extrude: '#6c0d29',
    faceLight: '#f43f5e',
    faceMid: '#be123c',
    faceDark: '#580a22',
    iconLight: '#fff5f7',
    iconMid: '#fecdd3',
    iconShadow: '#6b0f26',
    glow: 'rgba(244, 63, 94, 0.44)',
    accent: '#fda4af',
  },
  emerald: {
    rimLight: '#ecfdf5',
    rimMid: '#34d399',
    rimDark: '#047857',
    extrude: '#064e3b',
    faceLight: '#10b981',
    faceMid: '#059669',
    faceDark: '#063d2d',
    iconLight: '#ffffff',
    iconMid: '#bbf7d0',
    iconShadow: '#064e3b',
    glow: 'rgba(16, 185, 129, 0.46)',
    accent: '#6ee7b7',
  },
  amethyst: {
    rimLight: '#f5f3ff',
    rimMid: '#a78bfa',
    rimDark: '#5b21b6',
    extrude: '#3b1578',
    faceLight: '#8b5cf6',
    faceMid: '#6d28d9',
    faceDark: '#2e1065',
    iconLight: '#ffffff',
    iconMid: '#ddd6fe',
    iconShadow: '#3b0764',
    glow: 'rgba(139, 92, 246, 0.48)',
    accent: '#c4b5fd',
  },
  sapphire: {
    rimLight: '#e0f2fe',
    rimMid: '#38bdf8',
    rimDark: '#0369a1',
    extrude: '#0c4a6e',
    faceLight: '#3b82f6',
    faceMid: '#1d4ed8',
    faceDark: '#172554',
    iconLight: '#ffffff',
    iconMid: '#bae6fd',
    iconShadow: '#1e3a8a',
    glow: 'rgba(56, 189, 248, 0.46)',
    accent: '#7dd3fc',
  },
  prismatic: {
    rimLight: '#ffffff',
    rimMid: '#a5b4fc',
    rimDark: '#4338ca',
    extrude: '#281f75',
    faceLight: '#6366f1',
    faceMid: '#8b5cf6',
    faceDark: '#0ea5e9',
    iconLight: '#ffffff',
    iconMid: '#e0e7ff',
    iconShadow: '#312e81',
    glow: 'rgba(129, 140, 248, 0.55)',
    accent: '#c7d2fe',
  },
};

const LOCKED_PALETTE: TierPalette = {
  rimLight: '#cbd5e1',
  rimMid: '#94a3b8',
  rimDark: '#475569',
  extrude: '#334155',
  faceLight: '#64748b',
  faceMid: '#475569',
  faceDark: '#1e293b',
  iconLight: '#cbd5e1',
  iconMid: '#94a3b8',
  iconShadow: '#0f172a',
  glow: 'rgba(100, 116, 139, 0.16)',
  accent: '#94a3b8',
};

export function getTierGlowColor(tier: EmblemTier): string {
  return TIER_PALETTES[tier].glow;
}

export function getTierAccentColor(tier: EmblemTier): string {
  return TIER_PALETTES[tier].accent;
}

function getBadgePath(achievementId: AchievementId): {
  outer: string;
  inner: string;
  gloss: string;
} {
  switch (achievementId) {
    case 'first_map':
      // Rounded 3D Hexagon Medallion
      return {
        outer:
          'M60 10 L102 33 Q106 35 106 40 L106 82 Q106 87 102 89 L60 112 Q57 113 54 112 L18 89 Q14 87 14 82 L14 40 Q14 35 18 33 L54 10 Q57 9 60 10 Z',
        inner:
          'M60 19 L95 38 Q98 40 98 44 L98 78 Q98 82 95 84 L60 103 Q57 104 54 103 L25 84 Q22 82 22 78 L22 44 Q22 40 25 38 L54 19 Q57 18 60 19 Z',
        gloss: 'M24 41 Q44 22 88 34 Q68 48 24 62 Z',
      };
    case 'map_architect':
      // Architectural Heraldic Shield
      return {
        outer:
          'M60 10 L104 24 Q108 26 108 31 L106 64 Q104 94 60 112 Q16 94 14 64 L12 31 Q12 26 16 24 Z',
        inner:
          'M60 19 L96 30 Q99 31 99 35 L97 63 Q95 87 60 102 Q25 87 23 63 L21 35 Q21 31 24 30 Z',
        gloss: 'M22 33 L92 31 Q74 52 22 60 Z',
      };
    case 'map_master':
      // Crowned Royal Octagram Crest
      return {
        outer:
          'M60 8 L76 19 L96 19 L101 38 L112 54 L103 72 L102 92 L83 99 L68 112 L52 112 L37 99 L18 92 L17 72 L8 54 L19 38 L24 19 L44 19 Z',
        inner:
          'M60 18 L73 27 L89 27 L93 42 L102 55 L95 69 L94 85 L79 91 L66 102 L54 102 L41 91 L26 85 L25 69 L18 55 L27 42 L31 27 L47 27 Z',
        gloss: 'M27 36 Q55 18 91 34 Q72 54 24 62 Z',
      };
    case 'profile_edited':
      // Sculpted Scalloped Wax-Seal Coin
      return {
        outer:
          'M60 10 C70 10 76 16 84 16 C92 16 104 28 104 36 C104 44 110 50 110 60 C110 70 104 76 104 84 C104 92 92 104 84 104 C76 104 70 110 60 110 C50 110 44 104 36 104 C28 104 16 92 16 84 C16 76 10 70 10 60 C10 50 16 44 16 36 C16 28 28 16 36 16 C44 16 50 10 60 10 Z',
        inner:
          'M60 20 A40 40 0 1 1 59.99 20 Z',
        gloss: 'M25 46 A38 38 0 0 1 88 33 Q64 52 24 61 Z',
      };
    case 'profile_complete':
      // Beveled Emerald Octagon Crest
      return {
        outer:
          'M40 12 L80 12 L108 40 L108 80 L80 108 L40 108 L12 80 L12 40 Z',
        inner:
          'M44 21 L76 21 L99 44 L99 76 L76 99 L44 99 L21 76 L21 44 Z',
        gloss: 'M23 43 L44 22 L76 22 L95 41 Q64 54 22 61 Z',
      };
    case 'avatar_stylist':
      // Faceted Amethyst Gem Shield
      return {
        outer:
          'M60 9 L106 38 L94 94 L60 112 L26 94 L14 38 Z',
        inner:
          'M60 19 L96 42 L86 87 L60 102 L34 87 L24 42 Z',
        gloss: 'M25 42 L60 20 L95 42 Q66 56 28 62 Z',
      };
    case 'first_invite':
      // Classic Sculpted Sapphire Medallion Coin
      return {
        outer: 'M60 10 A50 50 0 1 1 59.99 10 Z',
        inner: 'M60 20 A40 40 0 1 1 59.99 20 Z',
        gloss: 'M23 48 A40 40 0 0 1 92 34 Q68 54 22 63 Z',
      };
    case 'team_connector':
    default:
      // Prismatic Diamond Crest
      return {
        outer:
          'M60 8 L111 54 Q114 58 111 63 L64 112 Q60 115 56 112 L9 63 Q6 58 9 54 L56 8 Q60 5 64 8 Z',
        inner:
          'M60 19 L100 57 Q102 59 100 61 L62 101 Q60 103 58 101 L20 61 Q18 59 20 57 L58 19 Q60 17 62 19 Z',
        gloss: 'M22 57 L60 19 L97 55 Q65 62 22 57 Z',
      };
  }
}

function EmblemGlyph({
  achievementId,
  gradId,
  shadowColor,
}: {
  achievementId: AchievementId;
  gradId: string;
  shadowColor: string;
}) {
  const fill = `url(#${gradId})`;

  const renderShape = (isShadow: boolean) => {
    const f = isShadow ? shadowColor : fill;
    const s = isShadow ? shadowColor : fill;

    switch (achievementId) {
      case 'first_map':
        // 4-point spark star + orbiting mind nodes
        return (
          <g>
            <path
              d="M60 35 L65.5 52.5 L83 58 L65.5 63.5 L60 81 L54.5 63.5 L37 58 L54.5 52.5 Z"
              fill={f}
            />
            <circle cx="81" cy="40" r="4.2" fill={f} />
            <circle cx="40" cy="76" r="3.4" fill={f} />
          </g>
        );
      case 'map_architect':
        // Sculpted central hub branching into 3 structured idea nodes
        return (
          <g>
            <path
              d="M44 59 H58 M58 59 C64 59 64 43 72 43 H78 M58 59 H78 M58 59 C64 59 64 75 72 75 H78"
              fill="none"
              stroke={s}
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <circle cx="40" cy="59" r="7.5" fill={f} />
            <circle cx="80" cy="43" r="5.2" fill={f} />
            <circle cx="81" cy="59" r="5.2" fill={f} />
            <circle cx="80" cy="75" r="5.2" fill={f} />
          </g>
        );
      case 'map_master':
        // Sculpted 3D crown with central star jewel
        return (
          <g>
            <path
              d="M36 74 L41 47 L53 58 L60 40 L67 58 L79 47 L84 74 Z"
              fill={f}
              strokeLinejoin="round"
            />
            <rect x="37" y="77" width="46" height="6.5" rx="3.2" fill={f} />
            <circle cx="60" cy="36.5" r="3.6" fill={f} />
            <circle cx="39.5" cy="43.5" r="3" fill={f} />
            <circle cx="80.5" cy="43.5" r="3" fill={f} />
          </g>
        );
      case 'profile_edited':
        // Sculpted fountain pen nib + signature arc
        return (
          <g>
            <path
              d="M74 37 L83 46 L52 77 L39 81 L43 68 Z"
              fill={f}
              strokeLinejoin="round"
            />
            <path
              d="M42 84 C52 84 62 79 80 82"
              fill="none"
              stroke={s}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </g>
        );
      case 'profile_complete':
        // Sculpted identity bust + verified badge checkmark
        return (
          <g>
            <circle cx="55" cy="47" r="10.5" fill={f} />
            <path
              d="M37 78 C37 66 45 61 55 61 C62 61 68 64 71 69"
              fill="none"
              stroke={s}
              strokeWidth="6.5"
              strokeLinecap="round"
            />
            <path
              d="M66 74 L72.5 80.5 L85 66"
              fill="none"
              stroke={s}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      case 'avatar_stylist':
        // Sculpted 3D prism diamond + twin studio sparkles
        return (
          <g>
            <path
              d="M60 36 L80 56 L60 82 L40 56 Z"
              fill={f}
            />
            <path
              d="M84 37 L86 42 L91 44 L86 46 L84 51 L82 46 L77 44 L82 42 Z"
              fill={f}
            />
            <circle cx="38" cy="76" r="3.5" fill={f} />
          </g>
        );
      case 'first_invite':
        // Interlocking 3D collaboration link rings
        return (
          <g>
            <rect
              x="36"
              y="50"
              width="28"
              height="18"
              rx="9"
              transform="rotate(-32 50 59)"
              fill="none"
              stroke={s}
              strokeWidth="5.8"
            />
            <rect
              x="56"
              y="52"
              width="28"
              height="18"
              rx="9"
              transform="rotate(-32 70 61)"
              fill="none"
              stroke={s}
              strokeWidth="5.8"
            />
          </g>
        );
      case 'team_connector':
      default:
        // 3 connected constellation nodes forming an illuminated triangle
        return (
          <g>
            <path
              d="M60 40 L42 72 L78 72 Z"
              fill="none"
              stroke={s}
              strokeWidth="4.6"
              strokeLinejoin="round"
            />
            <circle cx="60" cy="40" r="7.5" fill={f} />
            <circle cx="42" cy="72" r="7" fill={f} />
            <circle cx="78" cy="72" r="7" fill={f} />
          </g>
        );
    }
  };

  return (
    <g>
      <g transform="translate(0, 3.2)" opacity="0.45">
        {renderShape(true)}
      </g>
      {renderShape(false)}
    </g>
  );
}

export function AchievementEmblem3D({
  achievementId,
  tier,
  unlocked,
  size = 84,
  interactive = false,
  shine = false,
  className = '',
}: AchievementEmblem3DProps) {
  const uid = useId().replace(/:/g, '');
  const palette = unlocked ? TIER_PALETTES[tier] : LOCKED_PALETTE;
  const shapes = getBadgePath(achievementId);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, sx: 50, sy: 25 });

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (!interactive) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      setTilt({
        rx: -ny * 14,
        ry: nx * 16,
        sx: 50 + nx * 28,
        sy: 30 + ny * 24,
      });
    },
    [interactive]
  );

  const handlePointerLeave = useCallback(() => {
    if (!interactive) return;
    setTilt({ rx: 0, ry: 0, sx: 50, sy: 25 });
  }, [interactive]);

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        width: size,
        height: size,
        perspective: 520,
      }}
      className={`relative inline-flex select-none items-center justify-center ${className}`}
    >
      <motion.div
        animate={{
          rotateX: tilt.rx,
          rotateY: tilt.ry,
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 20, mass: 0.6 }}
        style={{
          width: size,
          height: size,
          transformStyle: 'preserve-3d',
        }}
        className="relative"
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 120 124"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="block overflow-visible"
        >
          <defs>
            <linearGradient id={`${uid}-rim`} x1="12" y1="8" x2="108" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.rimLight} />
              <stop offset="46%" stopColor={palette.rimMid} />
              <stop offset="100%" stopColor={palette.rimDark} />
            </linearGradient>

            <radialGradient
              id={`${uid}-face`}
              cx={`${tilt.sx}%`}
              cy={`${tilt.sy}%`}
              r="76%"
            >
              <stop offset="0%" stopColor={palette.faceLight} />
              <stop offset="56%" stopColor={palette.faceMid} />
              <stop offset="100%" stopColor={palette.faceDark} />
            </radialGradient>

            <linearGradient id={`${uid}-icon`} x1="36" y1="30" x2="86" y2="86" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={palette.iconLight} />
              <stop offset="58%" stopColor={palette.iconMid} />
              <stop offset="100%" stopColor={palette.rimMid} />
            </linearGradient>

            <linearGradient id={`${uid}-gloss`} x1="20" y1="16" x2="84" y2="74" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity={unlocked ? 0.56 : 0.22} />
              <stop offset="55%" stopColor="#ffffff" stopOpacity={unlocked ? 0.14 : 0.05} />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>

            <linearGradient id={`${uid}-bevel-inner`} x1="20" y1="18" x2="100" y2="102" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#000000" stopOpacity="0.4" />
              <stop offset="50%" stopColor="#000000" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.45" />
            </linearGradient>

            <clipPath id={`${uid}-outer-clip`}>
              <path d={shapes.outer} />
            </clipPath>

            <filter id={`${uid}-cast`} x="-20%" y="-15%" width="140%" height="145%">
              <feDropShadow
                dx="0"
                dy="6"
                stdDeviation="5"
                floodColor={unlocked ? palette.extrude : '#0f172a'}
                floodOpacity={unlocked ? '0.35' : '0.24'}
              />
            </filter>
          </defs>

          {/* Ground Contact Studio Shadow */}
          <ellipse
            cx="60"
            cy="117"
            rx="34"
            ry="5"
            fill={unlocked ? palette.extrude : '#0f172a'}
            opacity={unlocked ? 0.24 : 0.14}
          />

          <g filter={`url(#${uid}-cast)`}>
            {/* 3D Physical Extrusion Base */}
            <path d={shapes.outer} fill={palette.extrude} transform="translate(0, 5.5)" />

            {/* Outer Sculpted Metallic Rim */}
            <path d={shapes.outer} fill={`url(#${uid}-rim)`} />

            {/* Outer Rim Specular Hairline */}
            <path
              d={shapes.outer}
              fill="none"
              stroke="#ffffff"
              strokeOpacity={unlocked ? 0.55 : 0.22}
              strokeWidth="1.5"
            />

            {/* Inner Recessed Enamel / Gemstone Face */}
            <path d={shapes.inner} fill={`url(#${uid}-face)`} />

            {/* Inner Recessed Bevel Ring */}
            <path
              d={shapes.inner}
              fill="none"
              stroke={`url(#${uid}-bevel-inner)`}
              strokeWidth="2.4"
            />

            {/* Sculpted 3D Inner Emblem Relief */}
            <g opacity={unlocked ? 1 : 0.42}>
              <EmblemGlyph
                achievementId={achievementId}
                gradId={`${uid}-icon`}
                shadowColor={palette.iconShadow}
              />
            </g>

            {/* Studio Top-Left Softbox Glass Reflection */}
            <path d={shapes.gloss} fill={`url(#${uid}-gloss)`} />

            {/* Diagonal Specular Shine Sweep (when active / celebrating) */}
            {shine && unlocked && (
              <g clipPath={`url(#${uid}-outer-clip)`}>
                <motion.rect
                  x="-70"
                  y="-16"
                  width="42"
                  height="160"
                  fill="#ffffff"
                  opacity="0.52"
                  transform="rotate(24 60 60)"
                  initial={{ x: -85 }}
                  animate={{ x: 185 }}
                  transition={{
                    repeat: Infinity,
                    repeatDelay: 2.1,
                    duration: 1.05,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              </g>
            )}
          </g>

          {/* Subtle Locked Padlock Micro-Badge */}
          {!unlocked && (
            <g transform="translate(82, 82)">
              <circle cx="14" cy="14" r="13" fill="#0f172a" stroke="#64748b" strokeWidth="2" />
              <path
                d="M10 13 V10.5 A4 4 0 0 1 18 10.5 V13"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <rect x="8.5" y="13" width="11" height="8.5" rx="2.2" fill="#cbd5e1" />
            </g>
          )}
        </svg>
      </motion.div>
    </div>
  );
}
