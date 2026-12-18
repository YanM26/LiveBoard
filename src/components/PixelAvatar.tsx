import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import { AVATAR_BACKGROUNDS, AVATAR_OPTIONS, type PixelAvatarConfig } from '../lib/pixelAvatar';

// --- Color math helpers for physically believable 3D studio shading ---
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full.slice(0, 6), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(a: string, b: string, amount: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(
    r1 + (r2 - r1) * amount,
    g1 + (g2 - g1) * amount,
    b1 + (b2 - b1) * amount
  );
}

function build3DPalette(baseHex: string, shadowTarget = '#241122') {
  return {
    highlight: mixHex(baseHex, '#fff8f0', 0.34),
    light: mixHex(baseHex, '#fff3e8', 0.14),
    base: baseHex,
    shadow: mixHex(baseHex, shadowTarget, 0.28),
    deep: mixHex(baseHex, shadowTarget, 0.52),
  };
}

export interface PixelAvatarProps {
  avatar: PixelAvatarConfig;
  size?: number;
  /** Enable mouse-tracking 3D gaze & subtle head parallax on hover (defaults to true). */
  trackPointer?: boolean;
  /** Enable playful jump & smile reaction on click (defaults to trackPointer). */
  interactive?: boolean;
  /** Optional larger container to track pointer motion inside (e.g. preview stage). */
  trackContainerRef?: RefObject<HTMLElement | null>;
  /** Render with subtle circular ambient studio backdrop fill. */
  circular?: boolean;
  className?: string;
}

export const PixelAvatar = memo(function PixelAvatar({
  avatar,
  size = 28,
  trackPointer = true,
  interactive,
  trackContainerRef,
  circular = false,
  className = '',
}: PixelAvatarProps) {
  const isInteractive = interactive ?? trackPointer;
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const hopRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const backHairRef = useRef<SVGGElement>(null);
  const earsRef = useRef<SVGGElement>(null);
  const faceFeaturesRef = useRef<SVGGElement>(null);
  const leftIrisRef = useRef<SVGGElement>(null);
  const rightIrisRef = useRef<SVGGElement>(null);
  const frontHairRef = useRef<SVGGElement>(null);
  const accessoryRef = useRef<SVGGElement>(null);
  const joyTimerRef = useRef<number | null>(null);
  const [isJoyful, setIsJoyful] = useState(false);

  const triggerJoy = useCallback(() => {
    if (!isInteractive) return;
    if (joyTimerRef.current !== null) {
      window.clearTimeout(joyTimerRef.current);
    }
    const hopEl = hopRef.current;
    if (hopEl) {
      hopEl.classList.remove('animate-avatar-hop');
      void hopEl.offsetWidth;
      hopEl.classList.add('animate-avatar-hop');
    }
    setIsJoyful(true);
    joyTimerRef.current = window.setTimeout(() => {
      joyTimerRef.current = null;
      setIsJoyful(false);
    }, 780);
  }, [isInteractive]);

  useEffect(() => {
    return () => {
      if (joyTimerRef.current !== null) {
        window.clearTimeout(joyTimerRef.current);
      }
    };
  }, []);

  const skinHex = AVATAR_OPTIONS.skin[avatar.skin] ?? AVATAR_OPTIONS.skin[0];
  const hairHex = AVATAR_OPTIONS.hairColor[avatar.hairColor] ?? AVATAR_OPTIONS.hairColor[0];
  const eyeHex = AVATAR_OPTIONS.eyeColor[avatar.eyeColor] ?? AVATAR_OPTIONS.eyeColor[0];
  const bgPreset = AVATAR_BACKGROUNDS[avatar.background ?? 0] ?? AVATAR_BACKGROUNDS[0];
  const hair = avatar.hair ?? 0;
  const eyes = avatar.eyes ?? 0;
  const expression = avatar.expression ?? 0;
  const accessory = avatar.accessory ?? 0;

  const palette = useMemo(
    () => ({
      skin: build3DPalette(skinHex, '#3b1520'),
      hair: build3DPalette(hairHex, '#140c1a'),
      eye: build3DPalette(eyeHex, '#0c0814'),
      blush: mixHex(skinHex, '#ef5a78', 0.44),
      lip: mixHex(skinHex, '#7e2a3c', 0.58),
      lipHighlight: mixHex(skinHex, '#f5989d', 0.42),
      brow: mixHex(hairHex, '#181020', 0.32),
    }),
    [skinHex, hairHex, eyeHex]
  );

  // Smooth 60fps spring-lerp gaze & 3D parallax tracking without React re-renders
  useEffect(() => {
    if (!trackPointer) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const listenEl = trackContainerRef?.current ?? rootRef.current;
    if (!listenEl) return;

    const target = { x: 0, y: 0 };
    const current = { x: 0, y: 0 };
    let rafId: number | null = null;

    const applyTransforms = (gx: number, gy: number) => {
      if (tiltRef.current) {
        tiltRef.current.style.transform = `perspective(240px) rotateY(${(gx * 12).toFixed(2)}deg) rotateX(${(-gy * 10).toFixed(2)}deg)`;
      }
      if (backHairRef.current) {
        backHairRef.current.setAttribute(
          'transform',
          `translate(${(-gx * 2.4).toFixed(2)}, ${(-gy * 1.6).toFixed(2)})`
        );
      }
      if (earsRef.current) {
        earsRef.current.setAttribute(
          'transform',
          `translate(${(-gx * 1.5).toFixed(2)}, ${(-gy * 1.0).toFixed(2)})`
        );
      }
      if (faceFeaturesRef.current) {
        faceFeaturesRef.current.setAttribute(
          'transform',
          `translate(${(gx * 3.8).toFixed(2)}, ${(gy * 2.8).toFixed(2)})`
        );
      }
      const irisTx = (gx * 3.4).toFixed(2);
      const irisTy = (gy * 2.6).toFixed(2);
      if (leftIrisRef.current) {
        leftIrisRef.current.setAttribute('transform', `translate(${irisTx}, ${irisTy})`);
      }
      if (rightIrisRef.current) {
        rightIrisRef.current.setAttribute('transform', `translate(${irisTx}, ${irisTy})`);
      }
      if (frontHairRef.current) {
        frontHairRef.current.setAttribute(
          'transform',
          `translate(${(gx * 2.2).toFixed(2)}, ${(gy * 1.5).toFixed(2)})`
        );
      }
      if (accessoryRef.current) {
        accessoryRef.current.setAttribute(
          'transform',
          `translate(${(gx * 4.4).toFixed(2)}, ${(gy * 3.0).toFixed(2)})`
        );
      }
    };

    const tick = () => {
      current.x += (target.x - current.x) * 0.22;
      current.y += (target.y - current.y) * 0.22;

      const settled =
        Math.abs(target.x - current.x) < 0.002 &&
        Math.abs(target.y - current.y) < 0.002;

      if (settled) {
        current.x = target.x;
        current.y = target.y;
        applyTransforms(current.x, current.y);
        rafId = null;
        return;
      }

      applyTransforms(current.x, current.y);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleMove = (event: PointerEvent) => {
      const anchorEl = rootRef.current ?? listenEl;
      const rect = anchorEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radiusX = Math.max(rect.width * 0.45, 14);
      const radiusY = Math.max(rect.height * 0.45, 14);

      const nx = Math.max(-1, Math.min(1, (event.clientX - cx) / radiusX));
      const ny = Math.max(-1, Math.min(1, (event.clientY - cy) / radiusY));

      target.x = nx;
      target.y = ny;
      startLoop();
    };

    const handleLeave = () => {
      target.x = 0;
      target.y = 0;
      startLoop();
    };

    listenEl.addEventListener('pointermove', handleMove, { passive: true });
    listenEl.addEventListener('pointerleave', handleLeave);
    listenEl.addEventListener('pointercancel', handleLeave);

    return () => {
      listenEl.removeEventListener('pointermove', handleMove);
      listenEl.removeEventListener('pointerleave', handleLeave);
      listenEl.removeEventListener('pointercancel', handleLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      applyTransforms(0, 0);
    };
  }, [trackPointer, trackContainerRef]);

  // Gradient & clip IDs scoped per instance
  const ids = {
    bg: `${uid}-bg`,
    skin: `${uid}-skin`,
    skinEar: `${uid}-ear`,
    neck: `${uid}-neck`,
    shirt: `${uid}-shirt`,
    hair: `${uid}-hair`,
    hairBack: `${uid}-hair-back`,
    hairSphere: `${uid}-hair-sph`,
    iris: `${uid}-iris`,
    sclera: `${uid}-sclera`,
    blush: `${uid}-blush`,
    gold: `${uid}-gold`,
    headband: `${uid}-hb`,
    glassesFrame: `${uid}-gf`,
    glassesLens: `${uid}-gl`,
    clipEyeL: `${uid}-ce-l`,
    clipEyeR: `${uid}-ce-r`,
    softShadow: `${uid}-sh`,
  };

  const renderBackHair = () => {
    switch (hair) {
      case 2: // Curls back volume
        return (
          <g>
            <circle cx="26" cy="54" r="14" fill={`url(#${ids.hairBack})`} />
            <circle cx="94" cy="54" r="14" fill={`url(#${ids.hairBack})`} />
            <circle cx="32" cy="36" r="14" fill={`url(#${ids.hairBack})`} />
            <circle cx="88" cy="36" r="14" fill={`url(#${ids.hairBack})`} />
          </g>
        );
      case 3: // Long flowing back hair
        return (
          <g>
            <path
              d="M22 50 C18 76 18 104 28 118 L92 118 C102 104 102 76 98 50 C96 24 80 14 60 14 C40 14 24 24 22 50 Z"
              fill={`url(#${ids.hairBack})`}
            />
            <path
              d="M28 84 C30 98 34 110 38 118 L82 118 C86 110 90 98 92 84 Z"
              fill={palette.hair.deep}
              opacity="0.45"
            />
          </g>
        );
      case 4: // Bob sleek curved back
        return (
          <path
            d="M20 56 C18 78 24 96 36 100 L84 100 C96 96 102 78 100 56 C98 28 82 15 60 15 C38 15 22 28 20 56 Z"
            fill={`url(#${ids.hairBack})`}
          />
        );
      case 5: // Braids back crown
        return (
          <g>
            <ellipse cx="60" cy="48" rx="38" ry="32" fill={`url(#${ids.hairBack})`} />
            {/* Left hanging 3D braid segments */}
            <circle cx="29" cy="84" r="8.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="27" cy="95" r="7.8" fill={`url(#${ids.hairSphere})`} />
            <circle cx="26" cy="105" r="7" fill={`url(#${ids.hairSphere})`} />
            <rect x="21" y="109" width="10" height="3.2" rx="1.6" fill="#818cf8" />
            <ellipse cx="26" cy="115" rx="5.5" ry="4.5" fill={`url(#${ids.hairSphere})`} />
            {/* Right hanging 3D braid segments */}
            <circle cx="91" cy="84" r="8.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="93" cy="95" r="7.8" fill={`url(#${ids.hairSphere})`} />
            <circle cx="94" cy="105" r="7" fill={`url(#${ids.hairSphere})`} />
            <rect x="89" y="109" width="10" height="3.2" rx="1.6" fill="#818cf8" />
            <ellipse cx="94" cy="115" rx="5.5" ry="4.5" fill={`url(#${ids.hairSphere})`} />
          </g>
        );
      case 7: // High bun
        return (
          <g>
            <circle cx="60" cy="16" r="14.5" fill={`url(#${ids.hairSphere})`} />
            <path
              d="M49 12 C54 7 65 7 70 12"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.28"
            />
            <rect x="49" y="24" width="22" height="4.5" rx="2.25" fill="#6366f1" />
          </g>
        );
      case 9: // Afro lush 3D cloud
        return (
          <g>
            <circle cx="60" cy="46" r="42" fill={`url(#${ids.hairBack})`} />
            <circle cx="26" cy="46" r="19" fill={`url(#${ids.hairSphere})`} />
            <circle cx="94" cy="46" r="19" fill={`url(#${ids.hairSphere})`} />
            <circle cx="34" cy="24" r="18" fill={`url(#${ids.hairSphere})`} />
            <circle cx="86" cy="24" r="18" fill={`url(#${ids.hairSphere})`} />
            <circle cx="60" cy="18" r="19" fill={`url(#${ids.hairSphere})`} />
            <circle cx="23" cy="66" r="14" fill={`url(#${ids.hairSphere})`} />
            <circle cx="97" cy="66" r="14" fill={`url(#${ids.hairSphere})`} />
          </g>
        );
      default:
        return null;
    }
  };

  const renderFrontHair = () => {
    switch (hair) {
      case 0: // Short sculpted crop
        return (
          <g>
            <path
              d="M27 56 C25 32 39 18 60 18 C81 18 95 32 93 56 C91 45 86 38 78 36 C71 39 59 42 46 39 C37 40 31 46 27 56 Z"
              fill={`url(#${ids.hair})`}
            />
            <path
              d="M41 26 C52 21 68 21 78 27"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.24"
            />
          </g>
        );
      case 1: // Side part swooping wave
        return (
          <g>
            <path
              d="M27 58 C24 31 38 17 61 17 C82 17 95 30 93 56 C90 45 85 38 79 36 C79 30 76 26 71 25 C64 38 47 46 32 45 C29 48 28 53 27 58 Z"
              fill={`url(#${ids.hair})`}
            />
            <path
              d="M36 30 C48 23 64 23 73 29"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
              opacity="0.26"
            />
          </g>
        );
      case 2: // Curls sculpted 3D spheres
        return (
          <g>
            <circle cx="34" cy="36" r="12.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="49" cy="28" r="13.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="67" cy="27" r="13.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="83" cy="35" r="12.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="28" cy="49" r="9.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="92" cy="49" r="9.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="44" cy="37" r="8.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="60" cy="35" r="9" fill={`url(#${ids.hairSphere})`} />
            <circle cx="75" cy="37" r="8.5" fill={`url(#${ids.hairSphere})`} />
          </g>
        );
      case 3: // Long parted bangs
        return (
          <g>
            <path
              d="M25 60 C23 31 37 16 60 16 C83 16 97 31 95 60 C91 48 84 39 74 35 C67 34 62 30 60 26 C58 32 51 39 40 42 C32 45 28 52 25 60 Z"
              fill={`url(#${ids.hair})`}
            />
            <path
              d="M35 28 C44 21 53 20 58 22 M64 22 C72 21 81 24 86 30"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.24"
            />
          </g>
        );
      case 4: // Bob sleek fringe
        return (
          <g>
            <path
              d="M22 64 C20 33 36 16 60 16 C84 16 100 33 98 64 C95 50 90 42 84 40 L36 40 C30 42 25 50 22 64 Z"
              fill={`url(#${ids.hair})`}
            />
            <path
              d="M36 27 C48 21 72 21 84 27"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.2"
              strokeLinecap="round"
              opacity="0.26"
            />
          </g>
        );
      case 5: // Braids parted top
        return (
          <g>
            <path
              d="M26 57 C25 30 39 17 60 17 C81 17 95 30 94 57 C90 45 83 38 72 35 C65 33 61 29 60 25 C59 29 55 33 48 35 C37 38 30 45 26 57 Z"
              fill={`url(#${ids.hair})`}
            />
            <path
              d="M36 27 C45 22 52 21 57 22 M63 22 C69 21 77 23 84 28"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.24"
            />
          </g>
        );
      case 6: // Undercut swept quiff
        return (
          <g>
            <path
              d="M29 54 C28 45 29 37 33 32 C38 20 53 13 71 15 C84 17 92 26 91 40 C90 45 90 50 91 54 C88 44 84 37 78 35 C66 36 52 38 38 35 C33 39 30 46 29 54 Z"
              fill={`url(#${ids.hair})`}
            />
            <path
              d="M42 23 C55 18 72 19 82 26"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.4"
              strokeLinecap="round"
              opacity="0.28"
            />
          </g>
        );
      case 7: // High bun sleek crown
        return (
          <g>
            <path
              d="M27 55 C26 32 40 20 60 20 C80 20 94 32 93 55 C89 43 81 36 60 35 C39 36 31 43 27 55 Z"
              fill={`url(#${ids.hair})`}
            />
            <path
              d="M40 27 C50 23 70 23 80 27"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.25"
            />
          </g>
        );
      case 8: // Mohawk bold 3D crest
        return (
          <g>
            <path
              d="M44 37 C42 20 50 9 60 8 C70 9 78 20 76 37 C71 34 65 33 60 33 C55 33 49 34 44 37 Z"
              fill={`url(#${ids.hair})`}
            />
            <path
              d="M52 15 C56 12 64 12 68 15"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.6"
              strokeLinecap="round"
              opacity="0.3"
            />
            {/* Subtle faded side tufts */}
            <path
              d="M28 53 C28 46 30 41 33 39 C32 45 31 50 30 55 Z"
              fill={palette.hair.shadow}
              opacity="0.55"
            />
            <path
              d="M92 53 C92 46 90 41 87 39 C88 45 89 50 90 55 Z"
              fill={palette.hair.shadow}
              opacity="0.55"
            />
          </g>
        );
      case 9: // Afro front hairline puffs
        return (
          <g>
            <circle cx="38" cy="31" r="10.5" fill={`url(#${ids.hairSphere})`} />
            <circle cx="53" cy="27" r="11" fill={`url(#${ids.hairSphere})`} />
            <circle cx="68" cy="27" r="11" fill={`url(#${ids.hairSphere})`} />
            <circle cx="82" cy="31" r="10.5" fill={`url(#${ids.hairSphere})`} />
          </g>
        );
      default:
        return null;
    }
  };

  // Eye geometry per eye style
  const renderEyeClipPath = (cx: number) => {
    switch (eyes) {
      case 1: // Almond
        return (
          <path
            d={`M${cx - 9} 60 Q${cx} 52.5 ${cx + 9} 60 Q${cx} 67 ${cx - 9} 60 Z`}
          />
        );
      case 2: // Wide
        return <ellipse cx={cx} cy="59.5" rx="9.2" ry="9.8" />;
      case 3: // Sleepy
        return (
          <path
            d={`M${cx - 8.5} 60.5 L${cx + 8.5} 60.5 C${cx + 8.5} 66.5 ${cx + 4.5} 68.5 ${cx} 68.5 C${cx - 4.5} 68.5 ${cx - 8.5} 66.5 ${cx - 8.5} 60.5 Z`}
          />
        );
      default: // Classic / Wink left eye
        return <ellipse cx={cx} cy="60" rx="8.4" ry="8.4" />;
    }
  };

  const renderSingleEye = (
    cx: number,
    clipId: string,
    irisRef: RefObject<SVGGElement | null>,
    isWinkArc: boolean
  ) => {
    if (isWinkArc) {
      return (
        <g>
          <path
            d={`M${cx - 7.5} 61.5 Q${cx} 54.5 ${cx + 7.5} 61.5`}
            fill="none"
            stroke="#24182b"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d={`M${cx - 5.5} 60 Q${cx} 56 ${cx + 5.5} 60`}
            fill="none"
            stroke="#ffffff"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.35"
          />
        </g>
      );
    }

    const irisR = eyes === 2 ? 6.1 : eyes === 1 ? 5.1 : 5.4;
    const pupilR = eyes === 2 ? 3.1 : 2.8;

    return (
      <g>
        {/* Subtle recessed 3D eye socket shadow */}
        <ellipse
          cx={cx}
          cy="60.6"
          rx={eyes === 2 ? 10 : 9.2}
          ry={eyes === 2 ? 10.2 : 8.8}
          fill={palette.skin.shadow}
          opacity="0.32"
        />

        {/* Clipped glossy 3D eyeball */}
        <g clipPath={`url(#${clipId})`}>
          <rect
            x={cx - 12}
            y="48"
            width="24"
            height="24"
            fill={`url(#${ids.sclera})`}
          />
          {/* Tracking Iris + Pupil + Dual Studio Catchlights */}
          <g ref={irisRef}>
            {/* Limbal ring */}
            <circle cx={cx} cy="60.4" r={irisR + 0.6} fill={palette.eye.deep} />
            {/* 3D Jewel iris */}
            <circle cx={cx} cy="60.4" r={irisR} fill={`url(#${ids.iris})`} />
            {/* Lower luminous caustic crescent */}
            <path
              d={`M${cx - irisR * 0.55} ${61.8} Q${cx} ${60.4 + irisR * 0.9} ${cx + irisR * 0.55} ${61.8}`}
              fill="none"
              stroke={palette.eye.highlight}
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.72"
            />
            {/* Pupil */}
            <circle cx={cx} cy="60.4" r={pupilR} fill="#140f1d" />
            {/* Primary softbox specular catchlight */}
            <ellipse
              cx={cx - 2.1}
              cy="58.1"
              rx="1.9"
              ry="1.5"
              transform={`rotate(-22 ${cx - 2.1} 58.1)`}
              fill="#ffffff"
              opacity="0.96"
            />
            {/* Secondary sparkle */}
            <circle cx={cx + 2.1} cy="62.4" r="0.85" fill="#ffffff" opacity="0.72" />
          </g>
          {/* Soft upper eyelid shadow cast over sclera */}
          <ellipse
            cx={cx}
            cy={eyes === 3 ? 59.5 : 53.5}
            rx="10.5"
            ry="3.6"
            fill="#1f1229"
            opacity="0.22"
          />
        </g>

        {/* Sleepy heavy 3D upper lid */}
        {eyes === 3 && (
          <path
            d={`M${cx - 9} 60.5 C${cx - 9} 52.5 ${cx + 9} 52.5 ${cx + 9} 60.5 Z`}
            fill={palette.skin.light}
            stroke={palette.skin.shadow}
            strokeWidth="0.8"
          />
        )}

        {/* Sculpted upper lash line */}
        <path
          d={
            eyes === 1
              ? `M${cx - 9} 60 Q${cx} 52.5 ${cx + 9} 60`
              : eyes === 2
              ? `M${cx - 9.2} 59.2 C${cx - 8} 49.5 ${cx + 8} 49.5 ${cx + 9.2} 59.2`
              : eyes === 3
              ? `M${cx - 9} 60.5 L${cx + 9} 60.5`
              : `M${cx - 8.5} 59.6 C${cx - 7} 51.2 ${cx + 7} 51.2 ${cx + 8.5} 59.6`
          }
          fill="none"
          stroke="#24182b"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>
    );
  };

  const renderEyebrows = () => {
    if (isJoyful) {
      // Joyful reaction — cheerful lifted warm arches
      return (
        <g>
          <path
            d="M36 46.5 Q44 42.5 52 45.8"
            fill="none"
            stroke={palette.brow}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M68 45.8 Q76 42.5 84 46.5"
            fill="none"
            stroke={palette.brow}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </g>
      );
    }
    if (expression === 1) {
      // Focused — slightly lowered & determined angle
      return (
        <g>
          <path
            d="M36 48.5 Q44 47.5 52 50"
            fill="none"
            stroke={palette.brow}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <path
            d="M84 48.5 Q76 47.5 68 50"
            fill="none"
            stroke={palette.brow}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
        </g>
      );
    }
    if (expression === 2) {
      // Surprised — raised high arches
      return (
        <g>
          <path
            d="M36 46 Q44 40.5 52 45"
            fill="none"
            stroke={palette.brow}
            strokeWidth="3.1"
            strokeLinecap="round"
          />
          <path
            d="M68 45 Q76 40.5 84 46"
            fill="none"
            stroke={palette.brow}
            strokeWidth="3.1"
            strokeLinecap="round"
          />
        </g>
      );
    }
    // Smile — relaxed warm arch
    return (
      <g>
        <path
          d="M36 48.5 Q44 45 52 47.5"
          fill="none"
          stroke={palette.brow}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M68 47.5 Q76 45 84 48.5"
          fill="none"
          stroke={palette.brow}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </g>
    );
  };

  const renderMouth = () => {
    if (isJoyful) {
      // Joyful beaming open smile on click
      return (
        <g>
          <path
            d="M47.5 76.2 Q60 79.4 72.5 76.2 C71.6 85.8 66.6 89.2 60 89.2 C53.4 89.2 48.4 85.8 47.5 76.2 Z"
            fill="#5a1d2d"
          />
          <path
            d="M49.6 77.1 Q60 79.7 70.4 77.1 C69.9 79.9 66.4 81.1 60 81.1 C53.6 81.1 50.1 79.9 49.6 77.1 Z"
            fill="#ffffff"
          />
          <path
            d="M53.4 85.5 Q60 82.6 66.6 85.5 Q60 89.1 53.4 85.5 Z"
            fill="#f07c8e"
          />
          <path
            d="M47.5 76.2 Q60 79.4 72.5 76.2 C71.6 85.8 66.6 89.2 60 89.2 C53.4 89.2 48.4 85.8 47.5 76.2 Z"
            fill="none"
            stroke={palette.lip}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>
      );
    }
    if (expression === 1) {
      // Focused calm line
      return (
        <g>
          <path
            d="M52 79.5 Q60 79 68 78.2"
            fill="none"
            stroke={palette.lip}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M55 82.8 Q60 84 65 82.8"
            fill="none"
            stroke={palette.skin.shadow}
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.4"
          />
        </g>
      );
    }
    if (expression === 2) {
      // Surprised cute 3D "o"
      return (
        <g>
          <ellipse cx="60" cy="80.5" rx="5.2" ry="6.2" fill="#4f1c29" />
          <ellipse cx="60" cy="83.6" rx="3.4" ry="2.2" fill="#e57a84" />
          <ellipse
            cx="60"
            cy="80.5"
            rx="5.2"
            ry="6.2"
            fill="none"
            stroke={palette.lip}
            strokeWidth="1.3"
          />
        </g>
      );
    }
    // Smile warm friendly 3D curve
    return (
      <g>
        <path
          d="M50 77.5 Q60 85.8 70 77.5"
          fill="none"
          stroke={palette.lip}
          strokeWidth="3.1"
          strokeLinecap="round"
        />
        <path
          d="M54 83.2 Q60 85.4 66 83.2"
          fill="none"
          stroke={palette.lipHighlight}
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>
    );
  };

  const renderAccessory = () => {
    if (accessory === 1) {
      // Modern 3D glossy glasses
      return (
        <g>
          {/* Soft drop shadow on cheeks */}
          <rect x="30.5" y="51.8" width="25.5" height="19.5" rx="7.5" fill="#180d22" opacity="0.14" />
          <rect x="64" y="51.8" width="25.5" height="19.5" rx="7.5" fill="#180d22" opacity="0.14" />
          {/* Translucent glass lenses */}
          <rect x="30.5" y="50" width="25.5" height="19.5" rx="7.5" fill={`url(#${ids.glassesLens})`} />
          <rect x="64" y="50" width="25.5" height="19.5" rx="7.5" fill={`url(#${ids.glassesLens})`} />
          {/* Glossy diagonal reflections */}
          <path
            d="M35 53 L41 66 M41 53 L45 62"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.45"
          />
          <path
            d="M68.5 53 L74.5 66 M74.5 53 L78.5 62"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.45"
          />
          {/* Sculpted 3D frames & bridge */}
          <rect
            x="30.5"
            y="50"
            width="25.5"
            height="19.5"
            rx="7.5"
            fill="none"
            stroke={`url(#${ids.glassesFrame})`}
            strokeWidth="2.8"
          />
          <rect
            x="64"
            y="50"
            width="25.5"
            height="19.5"
            rx="7.5"
            fill="none"
            stroke={`url(#${ids.glassesFrame})`}
            strokeWidth="2.8"
          />
          <path
            d="M56 58.5 Q60 56 64 58.5"
            fill="none"
            stroke={`url(#${ids.glassesFrame})`}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path d="M26 57 L30.5 57.5 M89.5 57.5 L94 57" stroke="#2c2240" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );
    }
    if (accessory === 2) {
      // Sculpted 3D athletic/stylish headband
      return (
        <g>
          <path
            d="M27 44 Q60 31 93 44 C93 38 89 34 86 33 Q60 22 34 33 C31 34 27 38 27 44 Z"
            fill={`url(#${ids.headband})`}
          />
          <path
            d="M37 35 Q60 27 83 35"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.34"
          />
          <circle cx="91" cy="40.5" r="3.4" fill="#818cf8" />
        </g>
      );
    }
    if (accessory === 3) {
      // Glossy 3D metallic gold hoop earrings
      return (
        <g>
          <circle
            cx="26"
            cy="72.5"
            r="4.3"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="2.6"
          />
          <circle cx="24.2" cy="70.8" r="1.1" fill="#fffbeb" opacity="0.95" />
          <circle
            cx="94"
            cy="72.5"
            r="4.3"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="2.6"
          />
          <circle cx="92.2" cy="70.8" r="1.1" fill="#fffbeb" opacity="0.95" />
        </g>
      );
    }
    return null;
  };

  const circularBackground = circular
    ? `radial-gradient(circle at 35% 25%, ${bgPreset.stops[0]} 0%, ${bgPreset.stops[1]} 55%, ${bgPreset.stops[2]} 100%)`
    : undefined;

  return (
    <div
      ref={rootRef}
      onClick={isInteractive ? triggerJoy : undefined}
      style={{ width: size, height: size, background: circularBackground }}
      className={`relative flex shrink-0 items-center justify-center leading-none select-none ${
        circular ? 'rounded-full overflow-hidden' : ''
      } ${isInteractive ? 'cursor-pointer' : ''} ${className}`}
      aria-hidden="true"
    >
      <div ref={hopRef} className="h-full w-full">
        <div
          ref={tiltRef}
          className="h-full w-full will-change-transform"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <svg
            viewBox="0 0 120 120"
            width={size}
            height={size}
            className="block h-full w-full overflow-visible"
          >
          <defs>
            {/* 3D sculpted skin radial shader */}
            <radialGradient id={ids.skin} cx="36%" cy="28%" r="72%" fx="32%" fy="24%">
              <stop offset="0%" stopColor={palette.skin.highlight} />
              <stop offset="28%" stopColor={palette.skin.light} />
              <stop offset="68%" stopColor={palette.skin.base} />
              <stop offset="92%" stopColor={palette.skin.shadow} />
              <stop offset="100%" stopColor={palette.skin.deep} />
            </radialGradient>

            <radialGradient id={ids.skinEar} cx="40%" cy="32%" r="70%">
              <stop offset="0%" stopColor={palette.skin.light} />
              <stop offset="65%" stopColor={palette.skin.base} />
              <stop offset="100%" stopColor={palette.skin.shadow} />
            </radialGradient>

            <linearGradient id={ids.neck} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.skin.deep} />
              <stop offset="45%" stopColor={palette.skin.shadow} />
              <stop offset="100%" stopColor={palette.skin.base} />
            </linearGradient>

            <radialGradient id={ids.shirt} cx="38%" cy="20%" r="85%">
              <stop offset="0%" stopColor="#818cf8" />
              <stop offset="52%" stopColor="#4f46e5" />
              <stop offset="100%" stopColor="#2e2a7c" />
            </radialGradient>

            {/* 3D sculpted hair shaders */}
            <radialGradient id={ids.hair} cx="35%" cy="22%" r="78%">
              <stop offset="0%" stopColor={palette.hair.highlight} />
              <stop offset="30%" stopColor={palette.hair.light} />
              <stop offset="70%" stopColor={palette.hair.base} />
              <stop offset="100%" stopColor={palette.hair.deep} />
            </radialGradient>

            <radialGradient id={ids.hairBack} cx="50%" cy="30%" r="75%">
              <stop offset="0%" stopColor={palette.hair.base} />
              <stop offset="60%" stopColor={palette.hair.shadow} />
              <stop offset="100%" stopColor={palette.hair.deep} />
            </radialGradient>

            <radialGradient id={ids.hairSphere} cx="34%" cy="28%" r="70%">
              <stop offset="0%" stopColor={palette.hair.highlight} />
              <stop offset="38%" stopColor={palette.hair.base} />
              <stop offset="82%" stopColor={palette.hair.shadow} />
              <stop offset="100%" stopColor={palette.hair.deep} />
            </radialGradient>

            {/* Glossy 3D sclera & jewel iris */}
            <linearGradient id={ids.sclera} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#e5e7f2" />
              <stop offset="30%" stopColor="#ffffff" />
              <stop offset="85%" stopColor="#fdfbff" />
              <stop offset="100%" stopColor="#e8e2ee" />
            </linearGradient>

            <radialGradient id={ids.iris} cx="42%" cy="35%" r="65%">
              <stop offset="0%" stopColor={palette.eye.light} />
              <stop offset="55%" stopColor={palette.eye.base} />
              <stop offset="100%" stopColor={palette.eye.deep} />
            </radialGradient>

            {/* Soft subsurface cheek blush */}
            <radialGradient id={ids.blush} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={palette.blush} stopOpacity="0.58" />
              <stop offset="100%" stopColor={palette.blush} stopOpacity="0" />
            </radialGradient>

            {/* 3D Accessories shaders */}
            <linearGradient id={ids.glassesFrame} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#524670" />
              <stop offset="50%" stopColor="#271e3a" />
              <stop offset="100%" stopColor="#140f21" />
            </linearGradient>

            <linearGradient id={ids.glassesLens} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
              <stop offset="55%" stopColor="#c7d2fe" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0.22" />
            </linearGradient>

            <linearGradient id={ids.headband} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#818cf8" />
              <stop offset="50%" stopColor="#5b4bd5" />
              <stop offset="100%" stopColor="#372b8f" />
            </linearGradient>

            <linearGradient id={ids.gold} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>

            <filter id={ids.softShadow} x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="3.5" stdDeviation="2.8" floodColor="#150d24" floodOpacity="0.24" />
            </filter>

            <clipPath id={ids.clipEyeL}>{renderEyeClipPath(45)}</clipPath>
            <clipPath id={ids.clipEyeR}>{renderEyeClipPath(75)}</clipPath>
          </defs>

          {/* Layer 1: Back Hair (counter-parallax) */}
          <g ref={backHairRef}>{renderBackHair()}</g>

          {/* Layer 1.5: 3D Shoulders & Neck Bust */}
          <g>
            <path
              d="M18 136 C20 104 38 95 60 95 C82 95 100 104 102 136 Z"
              fill={`url(#${ids.shirt})`}
            />
            <path
              d="M44 96 Q60 105 76 96"
              fill="none"
              stroke="#c7d2fe"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.45"
            />
            <rect x="49" y="83" width="22" height="19" rx="9" fill={`url(#${ids.neck})`} />
          </g>

          {/* Layer 2: 3D Sculpted Ears (slight counter-parallax) */}
          <g ref={earsRef}>
            <ellipse cx="26.5" cy="63" rx="6.5" ry="9" fill={`url(#${ids.skinEar})`} />
            <ellipse cx="27.2" cy="63.5" rx="3.2" ry="4.8" fill={palette.skin.shadow} opacity="0.45" />
            <ellipse cx="93.5" cy="63" rx="6.5" ry="9" fill={`url(#${ids.skinEar})`} />
            <ellipse cx="92.8" cy="63.5" rx="3.2" ry="4.8" fill={palette.skin.shadow} opacity="0.45" />
          </g>

          {/* Layer 3: Sculpted 3D Head */}
          <g filter={`url(#${ids.softShadow})`}>
            <path
              d="M27.5 57 C27.5 34 40 23 60 23 C80 23 92.5 34 92.5 57 C92.5 76 80 94 60 94 C40 94 27.5 76 27.5 57 Z"
              fill={`url(#${ids.skin})`}
            />
            {/* Top-left studio softbox specular sheen */}
            <ellipse
              cx="45"
              cy="37"
              rx="13"
              ry="7.5"
              transform="rotate(-18 45 37)"
              fill="#ffffff"
              opacity="0.18"
            />
            {/* Cool subtle studio rim-light on bottom-right jawline */}
            <path
              d="M72 88 C83 82 90 71 91 59"
              fill="none"
              stroke="#c7d2fe"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.28"
            />
          </g>

          {/* Layer 4: Facial Features (3D forward parallax + live eye gaze tracking) */}
          <g ref={faceFeaturesRef}>
            {/* Subsurface rosy cheek blush */}
            <ellipse
              cx="38.5"
              cy="70.5"
              rx={isJoyful ? 9.4 : 8.5}
              ry={isJoyful ? 6.1 : 5.5}
              fill={`url(#${ids.blush})`}
              opacity={isJoyful ? 1 : 0.85}
            />
            <ellipse
              cx="81.5"
              cy="70.5"
              rx={isJoyful ? 9.4 : 8.5}
              ry={isJoyful ? 6.1 : 5.5}
              fill={`url(#${ids.blush})`}
              opacity={isJoyful ? 1 : 0.85}
            />

            {/* Eyebrows */}
            {renderEyebrows()}

            {/* Eyes */}
            {renderSingleEye(45, ids.clipEyeL, leftIrisRef, isJoyful || eyes === 4)}
            {renderSingleEye(75, ids.clipEyeR, rightIrisRef, isJoyful || eyes === 4 || eyes === 5)}

            {/* Sculpted cute 3D button nose */}
            <g>
              <ellipse cx="60" cy="69.8" rx="4.2" ry="2.7" fill={palette.skin.shadow} opacity="0.38" />
              <ellipse cx="60" cy="68.3" rx="3.8" ry="2.6" fill={palette.skin.light} />
              <ellipse cx="59" cy="67.5" rx="1.4" ry="0.9" fill="#ffffff" opacity="0.52" />
            </g>

            {/* Mouth / Expression */}
            {renderMouth()}
          </g>

          {/* Layer 5: Front Sculpted 3D Hair */}
          <g ref={frontHairRef}>{renderFrontHair()}</g>

          {/* Layer 6: 3D Accessories (deepest forward parallax) */}
          <g ref={accessoryRef}>{renderAccessory()}</g>
          </svg>
        </div>
      </div>
    </div>
  );
});
