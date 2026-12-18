import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, ChevronRight, Sparkles, X } from 'lucide-react';
import type { AchievementDefinition } from '../lib/gamification';
import {
  AchievementEmblem3D,
  getTierAccentColor,
  getTierGlowColor,
} from './AchievementEmblem3D';

interface AchievementUnlockModalProps {
  achievement: AchievementDefinition | null;
  queueIndex?: number;
  queueTotal?: number;
  isReplay?: boolean;
  onNext: () => void;
  onViewProfile?: () => void;
}

const SPARK_MOTES = [
  { angle: -65, dist: 92, size: 5, delay: 0.1 },
  { angle: -25, dist: 102, size: 4, delay: 0.35 },
  { angle: 20, dist: 96, size: 6, delay: 0.2 },
  { angle: 145, dist: 94, size: 5, delay: 0.45 },
  { angle: 200, dist: 100, size: 4, delay: 0.15 },
  { angle: 250, dist: 88, size: 5, delay: 0.55 },
] as const;

export function AchievementUnlockModal({
  achievement,
  queueIndex = 0,
  queueTotal = 1,
  isReplay = false,
  onNext,
  onViewProfile,
}: AchievementUnlockModalProps) {
  useEffect(() => {
    if (!achievement) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [achievement, onNext]);

  const hasMore = queueIndex + 1 < queueTotal;

  return (
    <AnimatePresence>
      {achievement && (
        <motion.div
          key={achievement.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onNext}
          role="dialog"
          aria-modal="true"
          aria-labelledby="achievement-unlock-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border border-dashboard-border bg-dashboard-surface p-7 text-center shadow-2xl"
          >
            {/* Top-right Close Button */}
            <button
              type="button"
              onClick={onNext}
              aria-label="Close achievement modal"
              className="absolute right-4 top-4 z-20 grid size-8 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
            >
              <X className="size-4" />
            </button>

            {/* Ambient Radiant Backlight */}
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: [0.55, 0.9, 0.55], scale: [0.96, 1.06, 0.96] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
              style={{
                background: `radial-gradient(circle, ${getTierGlowColor(achievement.tier)} 0%, transparent 68%)`,
              }}
              className="pointer-events-none absolute left-1/2 top-28 -translate-x-1/2 -translate-y-1/2 size-72 rounded-full blur-2xl"
            />

            {/* Header Eyebrow */}
            <div className="relative z-10 flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-dashboard-accent">
              <Sparkles className="size-3.5" />
              <span>{isReplay ? '3D Achievement Emblem' : 'Achievement Unlocked'}</span>
              {queueTotal > 1 && (
                <span className="ml-1 tabular-nums text-dashboard-muted">
                  · {queueIndex + 1}/{queueTotal}
                </span>
              )}
            </div>

            {/* 3D Sculpted Emblem Stage with Rotating Rays & Shine Sweep */}
            <div className="relative z-10 mx-auto my-6 flex size-48 items-center justify-center">
              {/* Soft Rotating Halo Beams */}
              <motion.div
                aria-hidden="true"
                animate={{ rotate: 360 }}
                transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
                style={{
                  background: `conic-gradient(from 0deg, transparent 0deg, ${getTierGlowColor(
                    achievement.tier
                  )} 32deg, transparent 68deg, transparent 180deg, ${getTierGlowColor(
                    achievement.tier
                  )} 212deg, transparent 248deg)`,
                }}
                className="pointer-events-none absolute inset-1 rounded-full opacity-55 blur-md"
              />

              {/* Subtle Orbiting Light Motes */}
              {SPARK_MOTES.map((mote, idx) => {
                const rad = (mote.angle * Math.PI) / 180;
                const x = Math.cos(rad) * mote.dist;
                const y = Math.sin(rad) * mote.dist;
                return (
                  <motion.span
                    key={idx}
                    aria-hidden="true"
                    initial={{ opacity: 0, scale: 0, x: x * 0.45, y: y * 0.45 }}
                    animate={{
                      opacity: [0, 0.95, 0.25, 0.9, 0],
                      scale: [0.4, 1.15, 0.8, 1.05, 0.4],
                      x: [x * 0.65, x, x * 1.08],
                      y: [y * 0.65, y, y * 1.08],
                    }}
                    transition={{
                      duration: 2.6,
                      delay: mote.delay,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    style={{
                      width: mote.size,
                      height: mote.size,
                      backgroundColor: getTierAccentColor(achievement.tier),
                      boxShadow: `0 0 10px ${getTierGlowColor(achievement.tier)}`,
                    }}
                    className="pointer-events-none absolute rounded-full"
                  />
                );
              })}

              {/* Emblem Pop-in + Gentle Levitation + Sweeping Specular Shine */}
              <motion.div
                initial={{ scale: 0.45, rotateY: -38, opacity: 0 }}
                animate={{
                  scale: 1,
                  rotateY: 0,
                  opacity: 1,
                  y: [0, -5, 0],
                }}
                transition={{
                  scale: { type: 'spring', stiffness: 260, damping: 18 },
                  rotateY: { type: 'spring', stiffness: 210, damping: 20 },
                  opacity: { duration: 0.28 },
                  y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut', delay: 0.35 },
                }}
                className="relative"
              >
                <AchievementEmblem3D
                  achievementId={achievement.id}
                  tier={achievement.tier}
                  unlocked
                  size={164}
                  interactive
                  shine
                />
              </motion.div>
            </div>

            {/* Copy & Reward Summary */}
            <div className="relative z-10 space-y-2">
              <p className="text-xs font-medium text-dashboard-muted">
                {achievement.subtitle}
              </p>
              <h2
                id="achievement-unlock-title"
                className="font-display text-2xl font-bold tracking-tight text-dashboard-text"
              >
                {achievement.title}
              </h2>
              <p className="mx-auto max-w-xs text-sm leading-relaxed text-dashboard-muted">
                {achievement.description}
              </p>

              <div className="pt-2 flex items-center justify-center gap-2 text-xs font-semibold text-dashboard-accent tabular-nums">
                <Award className="size-4" />
                <span>+{achievement.xp} XP earned</span>
              </div>
            </div>

            {/* Actions */}
            <div className="relative z-10 mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
              {onViewProfile && !isReplay && (
                <button
                  type="button"
                  onClick={() => {
                    onNext();
                    onViewProfile();
                  }}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashboard-border bg-dashboard-bg px-4 py-2.5 text-xs font-semibold text-dashboard-text transition-colors hover:border-dashboard-border-hover whitespace-nowrap"
                >
                  <span>View Progress</span>
                </button>
              )}
              <button
                type="button"
                onClick={onNext}
                className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-dashboard-primary px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-dashboard-primary-hover whitespace-nowrap"
              >
                <span>{hasMore ? 'Next Badge' : isReplay ? 'Close' : 'Collect Badge'}</span>
                {hasMore && <ChevronRight className="size-3.5" />}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
