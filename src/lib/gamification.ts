import type { AchievementId, MindMapMeta, UserProfileDoc, WorkspaceMeta } from '../types/mindmap';

export type AchievementTrack = 'creation' | 'profile' | 'collaboration';
export type EmblemTier = 'bronze' | 'silver' | 'gold' | 'emerald' | 'sapphire' | 'amethyst' | 'ruby' | 'prismatic';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  subtitle: string;
  description: string;
  track: AchievementTrack;
  tier: EmblemTier;
  xp: number;
  target: number;
  unitLabel: string;
}

export interface AchievementProgress {
  definition: AchievementDefinition;
  current: number;
  target: number;
  progressPct: number;
  unlocked: boolean;
  newlyEarned: boolean;
}

export interface ProfileChecklistItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface GamificationTrackSummary {
  id: AchievementTrack;
  label: string;
  detail: string;
  current: number;
  target: number;
  progressPct: number;
}

export interface GamificationSummary {
  achievements: AchievementProgress[];
  newlyUnlocked: AchievementDefinition[];
  unlockedCount: number;
  totalCount: number;
  totalXp: number;
  maxXp: number;
  level: number;
  levelTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelProgressPct: number;
  profileCompletionPct: number;
  profileChecklist: ProfileChecklistItem[];
  tracks: GamificationTrackSummary[];
  stats: {
    mapsCreated: number;
    invitesAndShares: number;
    collaborators: number;
    workspacesCreated: number;
  };
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'first_map',
    title: 'First Spark',
    subtitle: 'Creation Milestone',
    description: 'Create your very first mind map or whiteboard in MindWeave.',
    track: 'creation',
    tier: 'bronze',
    xp: 100,
    target: 1,
    unitLabel: 'board',
  },
  {
    id: 'map_architect',
    title: 'Idea Architect',
    subtitle: 'Creation Milestone',
    description: 'Create 3 boards to organize projects, research, and visual ideas.',
    track: 'creation',
    tier: 'silver',
    xp: 200,
    target: 3,
    unitLabel: 'boards',
  },
  {
    id: 'map_master',
    title: 'Knowledge Master',
    subtitle: 'Creation Milestone',
    description: 'Create 5 boards and build a rich collaborative library.',
    track: 'creation',
    tier: 'gold',
    xp: 350,
    target: 5,
    unitLabel: 'boards',
  },
  {
    id: 'profile_edited',
    title: 'Personal Touch',
    subtitle: 'Profile Milestone',
    description: 'Customize and save your personal profile details.',
    track: 'profile',
    tier: 'ruby',
    xp: 100,
    target: 1,
    unitLabel: 'edit',
  },
  {
    id: 'profile_complete',
    title: 'Complete Identity',
    subtitle: 'Profile Milestone',
    description: 'Reach 100% profile completion with name, role, bio, and company or location.',
    track: 'profile',
    tier: 'emerald',
    xp: 200,
    target: 4,
    unitLabel: 'fields',
  },
  {
    id: 'avatar_stylist',
    title: '3D Stylist',
    subtitle: 'Profile Milestone',
    description: 'Design and save your custom 3D studio avatar.',
    track: 'profile',
    tier: 'amethyst',
    xp: 100,
    target: 1,
    unitLabel: 'avatar',
  },
  {
    id: 'first_invite',
    title: 'Open Table',
    subtitle: 'Collaboration Milestone',
    description: 'Enable or share an invite link for a board or workspace.',
    track: 'collaboration',
    tier: 'sapphire',
    xp: 150,
    target: 1,
    unitLabel: 'invite',
  },
  {
    id: 'team_connector',
    title: 'Team Connector',
    subtitle: 'Collaboration Milestone',
    description: 'Share 3 collaboration invites or team up with collaborators across your boards.',
    track: 'collaboration',
    tier: 'prismatic',
    xp: 300,
    target: 3,
    unitLabel: 'shares',
  },
] as const;

export const ACHIEVEMENT_BY_ID: Record<AchievementId, AchievementDefinition> = ACHIEVEMENTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AchievementId, AchievementDefinition>
);

const LEVEL_THRESHOLDS: readonly { level: number; minXp: number; title: string }[] = [
  { level: 1, minXp: 0, title: 'Explorer' },
  { level: 2, minXp: 200, title: 'Thinker' },
  { level: 3, minXp: 450, title: 'Mapper' },
  { level: 4, minXp: 750, title: 'Architect' },
  { level: 5, minXp: 1100, title: 'Catalyst' },
  { level: 6, minXp: 1450, title: 'Luminary' },
];

export function computeProfileChecklist(profile: UserProfileDoc | null): {
  checklist: ProfileChecklistItem[];
  completedCount: number;
  completionPct: number;
} {
  const hasName = Boolean(profile?.displayName?.trim());
  const hasJobTitle = Boolean(profile?.jobTitle?.trim());
  const hasBio = Boolean(profile?.bio?.trim());
  const hasOrgOrLocation = Boolean(profile?.company?.trim() || profile?.location?.trim());

  const checklist: ProfileChecklistItem[] = [
    { id: 'displayName', label: 'Display name', completed: hasName },
    { id: 'jobTitle', label: 'Role or title', completed: hasJobTitle },
    { id: 'bio', label: 'Short bio', completed: hasBio },
    { id: 'context', label: 'Company or location', completed: hasOrgOrLocation },
  ];

  const completedCount = checklist.filter((item) => item.completed).length;
  const completionPct = Math.round((completedCount / checklist.length) * 100);
  return { checklist, completedCount, completionPct };
}

export function evaluateGamification(params: {
  uid: string;
  profile: UserProfileDoc | null;
  maps: MindMapMeta[];
  workspaces: WorkspaceMeta[];
}): GamificationSummary {
  const { uid, profile, maps, workspaces } = params;

  const ownedMaps = maps.filter((m) => m.ownerId === uid);
  const ownedWorkspaces = workspaces.filter((ws) => ws.ownerId === uid);

  const sharedItemsCount =
    ownedMaps.filter((m) => m.shareRole !== 'none' || (m.memberIds?.length ?? 0) > 1).length +
    ownedWorkspaces.filter((ws) => ws.shareRole !== 'none' || (ws.memberIds?.length ?? 0) > 1)
      .length;

  const uniqueCollaborators = new Set<string>();
  for (const m of maps) {
    for (const memberId of m.memberIds || []) {
      if (memberId !== uid) uniqueCollaborators.add(memberId);
    }
  }
  for (const ws of workspaces) {
    for (const memberId of ws.memberIds || []) {
      if (memberId !== uid) uniqueCollaborators.add(memberId);
    }
  }

  const mapsCreated = Math.max(profile?.mapsCreatedCount ?? 0, ownedMaps.length);
  const workspacesCreated = Math.max(profile?.workspacesCreatedCount ?? 0, ownedWorkspaces.length);
  const invitesSent = Math.max(profile?.invitesSentCount ?? 0, sharedItemsCount);
  const collaborationScore = Math.max(invitesSent, sharedItemsCount) + uniqueCollaborators.size;

  const { checklist, completedCount, completionPct } = computeProfileChecklist(profile);
  const previouslyUnlocked = new Set<AchievementId>(profile?.unlockedAchievements ?? []);

  const currentValues: Record<AchievementId, number> = {
    first_map: Math.min(1, mapsCreated),
    map_architect: Math.min(3, mapsCreated),
    map_master: Math.min(5, mapsCreated),
    profile_edited: profile?.profileEdited ? 1 : 0,
    profile_complete: completedCount,
    avatar_stylist: profile?.avatarCustomized ? 1 : 0,
    first_invite: Math.min(1, invitesSent > 0 || uniqueCollaborators.size > 0 ? 1 : 0),
    team_connector: Math.min(3, collaborationScore),
  };

  const newlyUnlocked: AchievementDefinition[] = [];
  const achievements: AchievementProgress[] = ACHIEVEMENTS.map((definition) => {
    const rawCurrent = currentValues[definition.id];
    const criteriaMet = rawCurrent >= definition.target;
    const alreadyUnlocked = previouslyUnlocked.has(definition.id);
    const unlocked = alreadyUnlocked || criteriaMet;
    const newlyEarned = criteriaMet && !alreadyUnlocked;
    if (newlyEarned) {
      newlyUnlocked.push(definition);
    }
    const effectiveCurrent = unlocked ? definition.target : rawCurrent;
    const progressPct = Math.min(100, Math.round((effectiveCurrent / definition.target) * 100));

    return {
      definition,
      current: effectiveCurrent,
      target: definition.target,
      progressPct,
      unlocked,
      newlyEarned,
    };
  });

  const maxXp = ACHIEVEMENTS.reduce((sum, a) => sum + a.xp, 0);
  const totalXp = achievements.reduce(
    (sum, item) => sum + (item.unlocked ? item.definition.xp : 0),
    0
  );

  let currentLevelIdx = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (totalXp >= LEVEL_THRESHOLDS[i].minXp) {
      currentLevelIdx = i;
    }
  }
  const levelInfo = LEVEL_THRESHOLDS[currentLevelIdx];
  const nextLevelInfo = LEVEL_THRESHOLDS[currentLevelIdx + 1] ?? null;

  const xpIntoLevel = totalXp - levelInfo.minXp;
  const xpForNextLevel = nextLevelInfo ? nextLevelInfo.minXp - levelInfo.minXp : 0;
  const levelProgressPct = nextLevelInfo
    ? Math.min(100, Math.round((xpIntoLevel / Math.max(1, xpForNextLevel)) * 100))
    : 100;

  const tracks: GamificationTrackSummary[] = [
    {
      id: 'creation',
      label: 'Board Creation',
      detail: `${Math.min(mapsCreated, 5)} / 5 boards created`,
      current: Math.min(mapsCreated, 5),
      target: 5,
      progressPct: Math.min(100, Math.round((Math.min(mapsCreated, 5) / 5) * 100)),
    },
    {
      id: 'collaboration',
      label: 'Sharing & Collaboration',
      detail: `${Math.min(collaborationScore, 3)} / 3 invites & connections`,
      current: Math.min(collaborationScore, 3),
      target: 3,
      progressPct: Math.min(100, Math.round((Math.min(collaborationScore, 3) / 3) * 100)),
    },
    {
      id: 'profile',
      label: 'Profile Completion',
      detail: `${completedCount} / 4 profile fields completed`,
      current: completedCount,
      target: 4,
      progressPct: completionPct,
    },
  ];

  return {
    achievements,
    newlyUnlocked,
    unlockedCount: achievements.filter((a) => a.unlocked).length,
    totalCount: achievements.length,
    totalXp,
    maxXp,
    level: levelInfo.level,
    levelTitle: levelInfo.title,
    xpIntoLevel,
    xpForNextLevel,
    levelProgressPct,
    profileCompletionPct: completionPct,
    profileChecklist: checklist,
    tracks,
    stats: {
      mapsCreated,
      invitesAndShares: Math.max(invitesSent, sharedItemsCount),
      collaborators: uniqueCollaborators.size,
      workspacesCreated,
    },
  };
}
