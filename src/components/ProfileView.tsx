import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  CheckCircle2,
  Circle,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserRoundPen,
  X,
} from 'lucide-react';
import type { AppTheme } from '../hooks/useAppTheme';
import {
  deleteUserAccount,
  sanitizeWebsiteUrl,
  updateUserProfile,
} from '../lib/firestoreSync';
import type {
  AchievementDefinition,
  AchievementTrack,
  GamificationSummary,
} from '../lib/gamification';
import type { PixelAvatarConfig } from '../lib/pixelAvatar';
import type { MindMapMeta, UserProfileDoc, WorkspaceMeta } from '../types/mindmap';
import { AchievementEmblem3D } from './AchievementEmblem3D';
import { PixelAvatar } from './PixelAvatar';

type ProfileTab = 'details' | 'achievements' | 'account';
type TrackFilter = 'all' | AchievementTrack;

interface ProfileViewProps {
  user: User;
  profile: UserProfileDoc | null;
  maps: MindMapMeta[];
  workspaces: WorkspaceMeta[];
  gamification: GamificationSummary;
  avatar: PixelAvatarConfig;
  appTheme: AppTheme;
  initialTab?: ProfileTab;
  onBack: () => void;
  onCustomizeAvatar: () => void;
  onInspectAchievement: (achievement: AchievementDefinition) => void;
  onProfileSaved?: () => void;
}

export function ProfileView({
  user,
  profile,
  maps,
  workspaces,
  gamification,
  avatar,
  initialTab = 'details',
  onBack,
  onCustomizeAvatar,
  onInspectAchievement,
  onProfileSaved,
}: ProfileViewProps) {
  const [activeTab, setActiveTab] = useState<ProfileTab>(initialTab);
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('all');

  // Profile form drafts
  const resolvedName =
    profile?.displayName || user.displayName || user.email?.split('@')[0] || '';
  const [displayName, setDisplayName] = useState(resolvedName);
  const [jobTitle, setJobTitle] = useState(profile?.jobTitle || '');
  const [company, setCompany] = useState(profile?.company || '');
  const [location, setLocation] = useState(profile?.location || '');
  const [website, setWebsite] = useState(profile?.website || '');
  const [bio, setBio] = useState(profile?.bio || '');

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Account deletion modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Sync local form fields when Firestore profile first loads or updates externally
  useEffect(() => {
    setDisplayName(
      profile?.displayName || user.displayName || user.email?.split('@')[0] || ''
    );
    setJobTitle(profile?.jobTitle || '');
    setCompany(profile?.company || '');
    setLocation(profile?.location || '');
    setWebsite(profile?.website || '');
    setBio(profile?.bio || '');
  }, [
    profile?.displayName,
    profile?.jobTitle,
    profile?.company,
    profile?.location,
    profile?.website,
    profile?.bio,
    user.displayName,
    user.email,
  ]);

  const isDirty =
    displayName.trim() !== resolvedName.trim() ||
    jobTitle.trim() !== (profile?.jobTitle || '').trim() ||
    company.trim() !== (profile?.company || '').trim() ||
    location.trim() !== (profile?.location || '').trim() ||
    website.trim() !== (profile?.website || '').trim() ||
    bio.trim() !== (profile?.bio || '').trim();

  const handleResetForm = () => {
    setDisplayName(resolvedName);
    setJobTitle(profile?.jobTitle || '');
    setCompany(profile?.company || '');
    setLocation(profile?.location || '');
    setWebsite(profile?.website || '');
    setBio(profile?.bio || '');
    setSaveError(null);
    setSaveMessage(null);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setSaveError('Please enter your display name.');
      return;
    }

    if (website.trim() && !sanitizeWebsiteUrl(website)) {
      setSaveError('Please enter a valid website URL (for example, https://example.com).');
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    try {
      await updateUserProfile(user, {
        displayName: trimmedName,
        jobTitle,
        company,
        location,
        bio,
        website,
      });
      setSaveMessage('Profile updated successfully.');
      onProfileSaved?.();
      window.setTimeout(() => setSaveMessage(null), 3500);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Could not save your profile. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      await deleteUserAccount(user, maps, workspaces);
      // Auth state listener in App.tsx automatically redirects back to AuthLanding
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setDeleteError(
          'Google verification was cancelled. Confirm the sign-in popup to permanently delete your account.'
        );
      } else if (code === 'auth/popup-blocked') {
        setDeleteError(
          'Your browser blocked the Google verification popup. Please allow popups and try again.'
        );
      } else {
        setDeleteError('Could not delete account right now. Please try again.');
      }
      setDeletingAccount(false);
    }
  };

  const ownedMapsCount = maps.filter((m) => m.ownerId === user.uid).length;
  const ownedWorkspacesCount = workspaces.filter((ws) => ws.ownerId === user.uid).length;

  const filteredAchievements = gamification.achievements.filter(
    (item) => trackFilter === 'all' || item.definition.track === trackFilter
  );

  const memberSince = user.metadata.creationTime
    ? new Date(user.metadata.creationTime).toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    : null;

  return (
    <div className="min-h-dvh bg-dashboard-bg font-dashboard text-dashboard-text [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-dashboard-focus">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-dashboard-border bg-dashboard-surface/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashboard-border bg-dashboard-bg px-3 py-1.5 text-xs font-semibold text-dashboard-text transition-colors hover:border-dashboard-border-hover whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="size-3.5" />
            <span>Dashboard</span>
          </button>
          <div className="hidden items-center gap-2 text-xs text-dashboard-muted sm:flex">
            <span>/</span>
            <span className="font-medium text-dashboard-text">Profile & Achievements</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums text-dashboard-muted">
          <span className="font-semibold text-dashboard-text">
            Level {gamification.level} · {gamification.levelTitle}
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">
            {gamification.totalXp} / {gamification.maxXp} XP
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Identity Hero & Level Banner */}
        <section className="rounded-2xl border border-dashboard-border bg-dashboard-surface p-6 sm:p-7">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5 min-w-0">
              <div className="relative shrink-0">
                <div className="flex size-[84px] items-center justify-center overflow-hidden rounded-full ring-2 ring-dashboard-border">
                  <PixelAvatar avatar={avatar} size={84} circular />
                </div>
                <button
                  type="button"
                  onClick={onCustomizeAvatar}
                  aria-label="Customize 3D avatar"
                  className="absolute -bottom-1 -right-1 grid size-8 cursor-pointer place-items-center rounded-full border border-dashboard-border bg-dashboard-surface text-dashboard-accent shadow-md transition-colors hover:border-dashboard-focus hover:bg-dashboard-active"
                >
                  <UserRoundPen className="size-3.5" />
                </button>
              </div>

              <div className="min-w-0">
                <h1 className="truncate font-display text-2xl font-bold tracking-tight text-dashboard-text">
                  {resolvedName || 'Flexge Teacher'}
                </h1>
                <p className="mt-1 truncate text-sm text-dashboard-muted">
                  {[profile?.jobTitle, profile?.company].filter(Boolean).join(' · ') ||
                    user.email ||
                    'Signed-in collaborator'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-dashboard-muted">
                  {profile?.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" />
                      {profile.location}
                    </span>
                  )}
                  {profile?.website && (
                    <a
                      href={profile.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-dashboard-accent hover:underline"
                    >
                      <Globe className="size-3.5" />
                      <span className="max-w-[200px] truncate">
                        {profile.website.replace(/^https?:\/\//, '')}
                      </span>
                      <ExternalLink className="size-3" />
                    </a>
                  )}
                  {memberSince && <span>Member since {memberSince}</span>}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onCustomizeAvatar}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2 text-xs font-semibold text-dashboard-text transition-colors hover:border-dashboard-border-hover whitespace-nowrap"
              >
                <UserRoundPen className="size-3.5 text-dashboard-accent" />
                <span>Customize 3D Avatar</span>
              </button>
            </div>
          </div>

          {/* Level & XP Bar + Key Real Stats */}
          <div className="mt-6 border-t border-dashboard-border pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Award className="size-4 text-dashboard-accent" />
                <span className="font-semibold text-dashboard-text">
                  Level {gamification.level} · {gamification.levelTitle}
                </span>
              </div>
              <span className="tabular-nums text-dashboard-muted">
                {gamification.xpForNextLevel > 0
                  ? `${gamification.xpIntoLevel} / ${gamification.xpForNextLevel} XP to Level ${gamification.level + 1}`
                  : `Max Level Reached · ${gamification.totalXp} XP`}
              </span>
            </div>

            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-dashboard-raised">
              <motion.div
                initial={false}
                animate={{ width: `${gamification.levelProgressPct}%` }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-dashboard-primary"
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-dashboard-muted">
                  Maps Created
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-dashboard-text">
                  {gamification.stats.mapsCreated}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-dashboard-muted">
                  Invites Shared
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-dashboard-text">
                  {gamification.stats.invitesAndShares}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-dashboard-muted">
                  Profile Complete
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-dashboard-text">
                  {gamification.profileCompletionPct}%
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-dashboard-muted">
                  3D Badges
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-dashboard-text">
                  {gamification.unlockedCount}
                  <span className="text-sm font-medium text-dashboard-muted">
                    /{gamification.totalCount}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Profile sections"
          className="mt-7 flex items-center gap-1 overflow-x-auto border-b border-dashboard-border"
        >
          {(
            [
              { id: 'details', label: 'Profile Details' },
              {
                id: 'achievements',
                label: `Achievements (${gamification.unlockedCount}/${gamification.totalCount})`,
              },
              { id: 'account', label: 'Account & Security' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative cursor-pointer whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors ${
                  active
                    ? 'text-dashboard-accent'
                    : 'text-dashboard-muted hover:text-dashboard-text'
                }`}
              >
                {tab.label}
                {active && (
                  <motion.span
                    layoutId="profile-active-tab"
                    className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-dashboard-primary"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: Profile Details */}
        {activeTab === 'details' && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="rounded-2xl border border-dashboard-border bg-dashboard-surface p-6 lg:col-span-8"
            >
              <div className="mb-5">
                <h2 className="font-display text-lg font-semibold text-dashboard-text">
                  Personal Information
                </h2>
                <p className="mt-0.5 text-xs text-dashboard-muted">
                  Your display name is shown across mind maps, workspaces, and live collaboration cursors.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="profile-display-name"
                    className="mb-1.5 block text-xs font-semibold text-dashboard-text"
                  >
                    Display Name <span className="text-dashboard-danger-text">*</span>
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    required
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text placeholder:text-dashboard-muted focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-job-title"
                    className="mb-1.5 block text-xs font-semibold text-dashboard-text"
                  >
                    Role / Title
                  </label>
                  <input
                    id="profile-job-title"
                    type="text"
                    maxLength={80}
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Product Manager"
                    className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text placeholder:text-dashboard-muted focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-company"
                    className="mb-1.5 block text-xs font-semibold text-dashboard-text"
                  >
                    Company / Team
                  </label>
                  <input
                    id="profile-company"
                    type="text"
                    maxLength={80}
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. Design Systems"
                    className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text placeholder:text-dashboard-muted focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-location"
                    className="mb-1.5 block text-xs font-semibold text-dashboard-text"
                  >
                    Location
                  </label>
                  <input
                    id="profile-location"
                    type="text"
                    maxLength={80}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. São Paulo, BR"
                    className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text placeholder:text-dashboard-muted focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-website"
                    className="mb-1.5 block text-xs font-semibold text-dashboard-text"
                  >
                    Website
                  </label>
                  <input
                    id="profile-website"
                    type="text"
                    maxLength={200}
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://yoursite.com"
                    className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text placeholder:text-dashboard-muted focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="profile-bio"
                      className="block text-xs font-semibold text-dashboard-text"
                    >
                      Bio
                    </label>
                    <span className="text-[11px] tabular-nums text-dashboard-muted">
                      {bio.length}/300
                    </span>
                  </div>
                  <textarea
                    id="profile-bio"
                    rows={3}
                    maxLength={300}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell your collaborators what you are working on..."
                    className="w-full resize-none rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2.5 text-sm text-dashboard-text placeholder:text-dashboard-muted focus:border-dashboard-focus focus:outline-none focus:ring-2 focus:ring-dashboard-focus/25"
                  />
                </div>
              </div>

              {saveError && (
                <p role="alert" className="mt-4 text-xs font-medium text-dashboard-danger-text">
                  {saveError}
                </p>
              )}

              {saveMessage && (
                <p
                  role="status"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                >
                  <Check className="size-3.5" />
                  {saveMessage}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-dashboard-border pt-4">
                {isDirty && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleResetForm}
                    className="cursor-pointer rounded-xl border border-dashboard-border bg-dashboard-bg px-4 py-2 text-xs font-semibold text-dashboard-muted transition-colors hover:border-dashboard-border-hover hover:text-dashboard-text disabled:opacity-50"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving || (!isDirty && Boolean(profile?.profileEdited))}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-dashboard-primary px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-dashboard-primary-hover disabled:opacity-50"
                >
                  {saving && <Loader2 className="size-3.5 animate-spin" />}
                  <span>{saving ? 'Saving…' : 'Save Changes'}</span>
                </button>
              </div>
            </form>

            {/* Right Rail: Profile Completion Checklist + Recent Earned Emblems */}
            <aside className="space-y-6 lg:col-span-4">
              <div className="rounded-2xl border border-dashboard-border bg-dashboard-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-dashboard-text">
                    Profile Completeness
                  </h3>
                  <span className="text-xs font-semibold tabular-nums text-dashboard-accent">
                    {gamification.profileCompletionPct}%
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-dashboard-raised">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${gamification.profileCompletionPct}%` }}
                  />
                </div>
                <ul className="mt-4 space-y-2.5">
                  {gamification.profileChecklist.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2.5 text-xs text-dashboard-text"
                    >
                      {item.completed ? (
                        <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                      ) : (
                        <Circle className="size-4 shrink-0 text-dashboard-muted/60" />
                      )}
                      <span
                        className={
                          item.completed
                            ? 'text-dashboard-muted line-through'
                            : 'text-dashboard-text'
                        }
                      >
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-dashboard-border pt-3 text-[11px] leading-relaxed text-dashboard-muted">
                  Complete all 4 fields to earn the <strong className="text-dashboard-text">Complete Identity</strong> 3D emblem (+200 XP).
                </p>
              </div>

              <div className="rounded-2xl border border-dashboard-border bg-dashboard-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-dashboard-text">
                    Earned 3D Emblems
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('achievements')}
                    className="cursor-pointer text-xs font-medium text-dashboard-accent hover:underline"
                  >
                    See all
                  </button>
                </div>

                {gamification.unlockedCount === 0 ? (
                  <p className="mt-3 text-xs leading-relaxed text-dashboard-muted">
                    Save your profile, create a mind map, or share an invite link to unlock your first 3D emblem.
                  </p>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {gamification.achievements
                      .filter((a) => a.unlocked)
                      .slice(0, 6)
                      .map((item) => (
                        <button
                          key={item.definition.id}
                          type="button"
                          onClick={() => onInspectAchievement(item.definition)}
                          title={`${item.definition.title} (+${item.definition.xp} XP)`}
                          className="cursor-pointer rounded-xl p-1 transition-transform hover:scale-105"
                        >
                          <AchievementEmblem3D
                            achievementId={item.definition.id}
                            tier={item.definition.tier}
                            unlocked
                            size={54}
                          />
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}

        {/* TAB 2: Achievements & Gamification Progress */}
        {activeTab === 'achievements' && (
          <div className="mt-6 space-y-6">
            {/* Progression Tracks */}
            <section className="rounded-2xl border border-dashboard-border bg-dashboard-surface p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-dashboard-text">
                    Progression Tracks
                  </h2>
                  <p className="mt-0.5 text-xs text-dashboard-muted">
                    Earn XP and unlock sculpted 3D emblems as you build mind maps, refine your profile, and invite collaborators.
                  </p>
                </div>
                <span className="text-xs font-semibold tabular-nums text-dashboard-accent">
                  {gamification.totalXp} / {gamification.maxXp} Total XP
                </span>
              </div>

              <div className="divide-y divide-dashboard-border">
                {gamification.tracks.map((track) => (
                  <div
                    key={track.id}
                    className="py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-dashboard-text">{track.label}</span>
                      <span className="tabular-nums text-dashboard-muted">
                        {track.detail} · <strong className="text-dashboard-text">{track.progressPct}%</strong>
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-dashboard-raised">
                      <motion.div
                        initial={false}
                        animate={{ width: `${track.progressPct}%` }}
                        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full bg-dashboard-primary"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 3D Emblems Gallery */}
            <section>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-semibold text-dashboard-text">
                  3D Achievement Emblems
                </h2>

                <div className="flex items-center gap-1 rounded-xl border border-dashboard-border bg-dashboard-surface p-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'creation', label: 'Maps' },
                      { id: 'collaboration', label: 'Sharing' },
                      { id: 'profile', label: 'Profile' },
                    ] as const
                  ).map((item) => {
                    const active = trackFilter === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTrackFilter(item.id)}
                        className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-dashboard-active text-dashboard-accent'
                            : 'text-dashboard-muted hover:text-dashboard-text'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {filteredAchievements.map(({ definition, current, target, progressPct, unlocked }) => (
                  <div
                    key={definition.id}
                    onClick={() => {
                      if (unlocked) onInspectAchievement(definition);
                    }}
                    role={unlocked ? 'button' : undefined}
                    tabIndex={unlocked ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (unlocked && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onInspectAchievement(definition);
                      }
                    }}
                    className={`group flex flex-col items-center rounded-2xl border p-5 text-center transition-colors ${
                      unlocked
                        ? 'cursor-pointer border-dashboard-border bg-dashboard-surface hover:border-dashboard-focus'
                        : 'border-dashboard-border/75 bg-dashboard-surface/65'
                    }`}
                  >
                    <AchievementEmblem3D
                      achievementId={definition.id}
                      tier={definition.tier}
                      unlocked={unlocked}
                      size={92}
                      interactive={unlocked}
                    />

                    <h3 className="mt-3 font-display text-sm font-semibold text-dashboard-text">
                      {definition.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-dashboard-muted">
                      {definition.description}
                    </p>

                    <div className="mt-auto w-full pt-4">
                      {unlocked ? (
                        <div className="flex items-center justify-between border-t border-dashboard-border pt-3 text-[11px] font-semibold">
                          <span className="inline-flex items-center gap-1 text-dashboard-accent">
                            <Sparkles className="size-3" />
                            Unlocked
                          </span>
                          <span className="tabular-nums text-dashboard-muted">
                            +{definition.xp} XP
                          </span>
                        </div>
                      ) : (
                        <div className="space-y-1.5 border-t border-dashboard-border pt-3">
                          <div className="flex items-center justify-between text-[11px] tabular-nums text-dashboard-muted">
                            <span>
                              {current}/{target} {definition.unitLabel}
                            </span>
                            <span>+{definition.xp} XP</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-dashboard-raised">
                            <div
                              className="h-full rounded-full bg-dashboard-primary/70 transition-all duration-300"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: Account & Security (Danger Zone) */}
        {activeTab === 'account' && (
          <div className="mt-6 space-y-6">
            <section className="rounded-2xl border border-dashboard-border bg-dashboard-surface p-6">
              <h2 className="font-display text-lg font-semibold text-dashboard-text">
                Connected Account
              </h2>
              <p className="mt-0.5 text-xs text-dashboard-muted">
                Your authentication and identity settings are managed through Google Sign-In.
              </p>

              <dl className="mt-5 divide-y divide-dashboard-border text-sm">
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                  <dt className="text-xs font-medium text-dashboard-muted">Email address</dt>
                  <dd className="font-medium text-dashboard-text">{user.email || '—'}</dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                  <dt className="text-xs font-medium text-dashboard-muted">Sign-in provider</dt>
                  <dd className="font-medium text-dashboard-text">Google</dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                  <dt className="text-xs font-medium text-dashboard-muted">Owned content</dt>
                  <dd className="tabular-nums text-dashboard-text">
                    {ownedMapsCount} {ownedMapsCount === 1 ? 'mind map' : 'mind maps'} ·{' '}
                    {ownedWorkspacesCount}{' '}
                    {ownedWorkspacesCount === 1 ? 'workspace' : 'workspaces'}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Danger Zone */}
            <section className="rounded-2xl border border-dashboard-danger/35 bg-dashboard-surface p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="max-w-xl">
                  <div className="flex items-center gap-2 text-dashboard-danger-text">
                    <ShieldAlert className="size-4.5 shrink-0" />
                    <h2 className="font-display text-base font-semibold">Delete Account</h2>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-dashboard-muted">
                    Permanently remove your Flexge Live Board account, your profile details, all earned
                    achievements, and every lesson deck ({ownedMapsCount}) and class folder (
                    {ownedWorkspacesCount}) you own. This action cannot be undone.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmText('');
                    setDeleteError(null);
                    setShowDeleteModal(true);
                  }}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-dashboard-danger px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-dashboard-danger-hover whitespace-nowrap"
                >
                  <Trash2 className="size-3.5" />
                  <span>Delete Account</span>
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Safe Typed-Confirmation Delete Account Modal */}
      <AnimatePresence>
        {showDeleteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => {
              if (!deletingAccount) setShowDeleteModal(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-dashboard-overlay p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-dashboard-border bg-dashboard-surface p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 text-dashboard-danger-text">
                  <AlertTriangle className="size-5 shrink-0" />
                  <h2
                    id="delete-account-title"
                    className="font-display text-lg font-semibold text-dashboard-text"
                  >
                    Permanently delete account?
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setShowDeleteModal(false)}
                  aria-label="Close modal"
                  className="cursor-pointer rounded-lg p-1 text-dashboard-muted hover:text-dashboard-text disabled:opacity-50"
                >
                  <X className="size-4" />
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-dashboard-muted">
                This will immediately delete{' '}
                <strong className="text-dashboard-text">
                  {ownedMapsCount} {ownedMapsCount === 1 ? 'mind map' : 'mind maps'}
                </strong>
                ,{' '}
                <strong className="text-dashboard-text">
                  {ownedWorkspacesCount}{' '}
                  {ownedWorkspacesCount === 1 ? 'workspace' : 'workspaces'}
                </strong>
                , your profile, your 3D badges, and your sign-in credentials. You may be asked to
                confirm your Google sign-in before deletion completes.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="confirm-delete-input"
                  className="mb-1.5 block text-xs font-semibold text-dashboard-text"
                >
                  Type <span className="font-mono text-dashboard-danger-text">DELETE</span> to
                  confirm
                </label>
                <input
                  id="confirm-delete-input"
                  type="text"
                  autoComplete="off"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full rounded-xl border border-dashboard-border bg-dashboard-bg px-3.5 py-2 text-sm font-mono text-dashboard-text placeholder:text-dashboard-muted/60 focus:border-dashboard-danger focus:outline-none focus:ring-2 focus:ring-dashboard-danger/25"
                />
              </div>

              {deleteError && (
                <p role="alert" className="mt-3 text-xs font-medium text-dashboard-danger-text">
                  {deleteError}
                </p>
              )}

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setShowDeleteModal(false)}
                  className="cursor-pointer rounded-xl border border-dashboard-border bg-dashboard-bg px-4 py-2 text-xs font-semibold text-dashboard-text transition-colors hover:border-dashboard-border-hover disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'
                  }
                  onClick={() => void handleDeleteAccount()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-dashboard-danger px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-dashboard-danger-hover disabled:opacity-50"
                >
                  {deletingAccount && <Loader2 className="size-3.5 animate-spin" />}
                  <span>{deletingAccount ? 'Deleting…' : 'Delete Permanently'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
