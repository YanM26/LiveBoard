export type UserRole = 'owner' | 'editor' | 'viewer';
export type ShareRole = 'none' | 'viewer' | 'editor';
export type BoardType = 'mindmap' | 'whiteboard' | 'processflow';
export type MindMapTheme = 'paper' | 'sand' | 'ice' | 'slate' | 'midnight' | 'charcoal';
export type LayoutMode = 'balanced' | 'right' | 'free';
export type NodeShape = 'rounded' | 'card' | 'underline';
export type NodeMarker = string | null;

export type ProcessFlowPort = 'top' | 'right' | 'bottom' | 'left';
export type ProcessFlowNodeKind = 'event' | 'task' | 'gateway' | 'annotation';
export type ProcessFlowEventVariant = 'start' | 'intermediate' | 'end';
export type ProcessFlowTaskVariant = 'default' | 'user' | 'service' | 'subprocess';
export type ProcessFlowGatewayVariant = 'exclusive' | 'parallel' | 'inclusive';
export type ProcessFlowNodeVariant =
  | ProcessFlowEventVariant
  | ProcessFlowTaskVariant
  | ProcessFlowGatewayVariant
  | 'note';
export type ProcessFlowEdgeKind = 'sequence' | 'conditional' | 'association';

export interface ProcessFlowNodeRecord {
  id: string;
  kind: ProcessFlowNodeKind;
  variant: ProcessFlowNodeVariant;
  label: string;
  description?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  updatedBy: string;
  updatedAtMs: number;
}

export interface ProcessFlowEdgeRecord {
  id: string;
  sourceId: string;
  sourcePort: ProcessFlowPort;
  targetId: string;
  targetPort: ProcessFlowPort;
  kind: ProcessFlowEdgeKind;
  label?: string;
  color?: string;
  updatedBy: string;
  updatedAtMs: number;
}

export interface ProcessFlowLaneRecord {
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  order: number;
  updatedBy: string;
  updatedAtMs: number;
}

export interface ProcessFlowStateDoc {
  mapId: string;
  ownerId: string;
  nodes: Record<string, ProcessFlowNodeRecord>;
  edges: Record<string, ProcessFlowEdgeRecord>;
  lanes: Record<string, ProcessFlowLaneRecord>;
  lastEditedBy: string;
  updatedAt?: unknown;
}

export interface ProcessFlowDeltaPayload {
  nodes?: ProcessFlowNodeRecord[];
  edges?: ProcessFlowEdgeRecord[];
  lanes?: ProcessFlowLaneRecord[];
  deleteNodeIds?: string[];
  deleteEdgeIds?: string[];
  deleteLaneIds?: string[];
}

export type WhiteboardItemKind =
  | 'text'
  | 'sticky'
  | 'image'
  | 'browser'
  | 'youtube'
  | 'sticker'
  | 'shape'
  | 'drawing'
  | 'widget'
  | 'page';

export type WhiteboardShapeType =
  | 'rectangle'
  | 'rounded'
  | 'circle'
  | 'diamond'
  | 'triangle'
  | 'arrow-right';

export type WhiteboardWidgetType =
  | 'timer'
  | 'poll'
  | 'spinner'
  | 'dice'
  | 'memory'
  | 'checklist'
  | 'flashcards'
  | 'cloze'
  | 'matching'
  | 'roleplay'
  | 'quiz'
  | 'listening'
  | 'grammar'
  | 'reading';

export interface TimerWidgetData {
  durationSec: number;
  remainingSec: number;
  running: boolean;
  startedAtMs?: number | null;
  soundEnabled?: boolean;
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PollWidgetData {
  question: string;
  options: PollOption[];
}

export interface SpinnerWidgetData {
  title: string;
  entries: string[];
  selectedIndex?: number | null;
  spinNonce?: number;
}

export interface DiceWidgetData {
  title: string;
  value: number;
  rollNonce: number;
  facePrompts?: string[];
  soundEnabled?: boolean;
}

export interface MemoryGamePair {
  id: string;
  textA: string;
  imageA?: string;
  textB: string;
  imageB?: string;
}

export type MemoryGameThemeMode = 'inherit' | 'light' | 'dark';

export interface MemoryGameWidgetData {
  title: string;
  configured: boolean;
  pairs: MemoryGamePair[];
  playerCount: number;
  players: string[];
  previewEnabled: boolean;
  previewMs: number;
  themeMode: MemoryGameThemeMode;
  restartNonce?: number;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface ChecklistWidgetData {
  title: string;
  items: ChecklistItem[];
}

export interface FlashcardItem {
  id: string;
  term: string;
  phonetic?: string;
  partOfSpeech?: string;
  definition: string;
  example: string;
}

export interface FlashcardsWidgetData {
  title: string;
  cards: FlashcardItem[];
  currentIndex?: number;
  flipped?: boolean;
  masteredIds?: string[];
  accent?: 'en-US' | 'en-GB';
}

export interface ClozeBlankItem {
  id: string;
  answer: string;
  acceptedAnswers?: string[];
  hint?: string;
}

export interface ClozeWidgetData {
  title: string;
  instruction?: string;
  template: string;
  blanks: ClozeBlankItem[];
  wordBank?: string[];
  responses?: Record<string, string>;
  checked?: boolean;
  showAnswers?: boolean;
}

export interface MatchingPairItem {
  id: string;
  left: string;
  right: string;
}

export interface MatchingWidgetData {
  title: string;
  instruction?: string;
  pairs: MatchingPairItem[];
  matchedIds?: string[];
}

export interface RoleplayPhraseItem {
  id: string;
  phrase: string;
  used: boolean;
}

export interface RoleplayWidgetData {
  title: string;
  cefrLevel?: string;
  scenario: string;
  roleALabel: string;
  roleAPrompt: string;
  roleBLabel: string;
  roleBPrompt: string;
  targetPhrases: RoleplayPhraseItem[];
}

export interface QuizQuestionItem {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuizWidgetData {
  title: string;
  questions: QuizQuestionItem[];
  currentIndex?: number;
  selectedIndices?: Record<string, number>;
  revealedIds?: string[];
}

export interface ListeningLineItem {
  id: string;
  speaker: string;
  text: string;
}

export interface ListeningWidgetData {
  title: string;
  accent?: 'en-US' | 'en-GB';
  rate?: number;
  lines: ListeningLineItem[];
  showTranscript?: boolean;
  comprehensionQuestion?: string;
  comprehensionAnswer?: string;
  showAnswer?: boolean;
}

export interface GrammarRowItem {
  id: string;
  cells: string[];
}

export interface GrammarWidgetData {
  title: string;
  subtitle?: string;
  headers: string[];
  rows: GrammarRowItem[];
  tip?: string;
}

export interface ReadingVocabItem {
  id: string;
  term: string;
  definition: string;
}

export interface ReadingQuestionItem {
  id: string;
  question: string;
  answer: string;
  revealed?: boolean;
}

export interface ReadingWidgetData {
  title: string;
  cefrLevel?: string;
  paragraphs: string[];
  highlights: ReadingVocabItem[];
  questions: ReadingQuestionItem[];
}

export type WhiteboardWidgetData =
  | TimerWidgetData
  | PollWidgetData
  | SpinnerWidgetData
  | DiceWidgetData
  | MemoryGameWidgetData
  | ChecklistWidgetData
  | FlashcardsWidgetData
  | ClozeWidgetData
  | MatchingWidgetData
  | RoleplayWidgetData
  | QuizWidgetData
  | ListeningWidgetData
  | GrammarWidgetData
  | ReadingWidgetData;

export type WhiteboardFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type WhiteboardTextAlign = 'left' | 'center' | 'right';

export interface WhiteboardItemRecord {
  id: string;
  kind: WhiteboardItemKind;
  pageId?: string;
  pageOrder?: number;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  hidden?: boolean;
  rotation?: number;
  color?: string;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  shapeType?: WhiteboardShapeType;
  svgPath?: string;
  viewBoxWidth?: number;
  viewBoxHeight?: number;
  widgetType?: WhiteboardWidgetType;
  widgetData?: WhiteboardWidgetData;
  text?: string;
  fontSize?: WhiteboardFontSize;
  fontWeight?: 'normal' | 'semibold' | 'bold';
  textAlign?: WhiteboardTextAlign;
  url?: string;
  thumbnailUrl?: string;
  faviconUrl?: string;
  siteName?: string;
  compact?: boolean;
  videoId?: string;
  title?: string;
  stickerId?: string;
  updatedBy: string;
  updatedAtMs: number;
}

export interface WhiteboardStateDoc {
  mapId: string;
  ownerId: string;
  items: Record<string, WhiteboardItemRecord>;
  lastEditedBy: string;
  updatedAt?: unknown;
}

export type AchievementId =
  | 'first_map'
  | 'map_architect'
  | 'map_master'
  | 'profile_edited'
  | 'profile_complete'
  | 'avatar_stylist'
  | 'first_invite'
  | 'team_connector';

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  photoURL?: string;
  jobTitle?: string;
  company?: string;
  location?: string;
  bio?: string;
  website?: string;
  profileEdited?: boolean;
  avatarCustomized?: boolean;
  mapsCreatedCount?: number;
  invitesSentCount?: number;
  workspacesCreatedCount?: number;
  unlockedAchievements?: AchievementId[];
  updatedAt?: unknown;
}

export type NotificationType =
  | 'board_member_joined'
  | 'workspace_member_joined'
  | 'board_live_join'
  | 'achievement_unlocked'
  | 'role_changed'
  | 'access_revoked';

export type NotificationTargetKind = 'map' | 'workspace' | 'achievement';

export interface AppNotification {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorName: string;
  type: NotificationType;
  title: string;
  message: string;
  targetId?: string;
  targetKind?: NotificationTargetKind;
  achievementId?: AchievementId;
  read: boolean;
  createdAt?: unknown;
}

export interface MindNodeRecord {
  id: string;
  parentId: string | null;
  text: string;
  color: string;
  fillColor?: string | null;
  side: 'center' | 'left' | 'right';
  order: number;
  x: number;
  y: number;
  collapsed: boolean;
  note?: string;
  link?: string;
  icon?: NodeMarker;
  shape?: NodeShape;
  updatedBy: string;
  updatedAtMs: number;
}

export const WORKSPACE_COLORS = [
  '#494bd6',
  '#0d9488',
  '#d97706',
  '#e11d48',
  '#7c3aed',
  '#0284c7',
  '#059669',
  '#475569',
] as const;

export type WorkspaceColor = (typeof WORKSPACE_COLORS)[number];

export interface WorkspaceMeta {
  id: string;
  name: string;
  color: string;
  ownerId: string;
  ownerName: string;
  memberIds: string[];
  roles: Record<string, UserRole>;
  memberNames: Record<string, string>;
  mapIds: string[];
  shareRole: ShareRole;
  shareCode: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceInvitePreview {
  workspaceId: string;
  ownerId: string;
  name: string;
  color: string;
  role: 'viewer' | 'editor';
  active: boolean;
}

export interface MindMapMeta {
  id: string;
  title: string;
  boardType?: BoardType;
  ownerId: string;
  ownerName: string;
  workspaceId?: string | null;
  memberIds: string[];
  roles: Record<string, UserRole>;
  memberNames: Record<string, string>;
  shareRole: ShareRole;
  shareCode: string;
  theme: MindMapTheme;
  layoutMode: LayoutMode;
  nodeCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MindMapTreeDoc {
  mapId: string;
  ownerId: string;
  nodes: Record<string, MindNodeRecord>;
  lastEditedBy: string;
  updatedAt?: unknown;
}

export interface InvitePreview {
  mapId: string;
  ownerId: string;
  title: string;
  role: 'viewer' | 'editor';
  active: boolean;
}

export interface CollaboratorPresence {
  clientId: string;
  uid: string;
  displayName: string;
  photoURL?: string;
  avatar?: PixelAvatarConfig;
  color: string;
  cursor: { x: number; y: number } | null;
  selectedNodeId: string | null;
  editingNodeId: string | null;
}

export type WsClientMessage =
  | {
      type: 'room:join';
      mapId: string;
      token: string;
      displayName: string;
      photoURL?: string;
      avatar?: PixelAvatarConfig;
    }
  | {
      type: 'cursor:move';
      x: number;
      y: number;
    }
  | { type: 'cursor:leave' }
  | { type: 'avatar:update'; avatar: PixelAvatarConfig }
  | {
      type: 'node:focus';
      selectedNodeId: string | null;
      editingNodeId: string | null;
    }
  | {
      type: 'node:upsert';
      nodes: MindNodeRecord[];
    }
  | {
      type: 'node:delete';
      nodeIds: string[];
    }
  | {
      type: 'board:upsert';
      items: WhiteboardItemRecord[];
    }
  | {
      type: 'board:delete';
      itemIds: string[];
    }
  | {
      type: 'flow:upsert';
      nodes?: ProcessFlowNodeRecord[];
      edges?: ProcessFlowEdgeRecord[];
      lanes?: ProcessFlowLaneRecord[];
    }
  | {
      type: 'flow:delete';
      nodeIds?: string[];
      edgeIds?: string[];
      laneIds?: string[];
    }
  | {
      type: 'map:meta';
      patch: Partial<Pick<MindMapMeta, 'title' | 'theme' | 'layoutMode'>>;
    }
  | {
      type: 'lesson:slide_sync';
      pageId: string;
      paceLocked: boolean;
      laser?: { x: number; y: number } | null;
      stars?: number;
    }
  | {
      type: 'ping';
    };

export type WsServerMessage =
  | {
      type: 'room:joined';
      clientId: string;
      users: CollaboratorPresence[];
    }
  | {
      type: 'user:joined';
      user: CollaboratorPresence;
    }
  | {
      type: 'user:left';
      clientId: string;
    }
  | {
      type: 'presence:updated';
      clientId: string;
      cursor?: { x: number; y: number } | null;
      avatar?: PixelAvatarConfig;
      selectedNodeId?: string | null;
      editingNodeId?: string | null;
    }
  | {
      type: 'node:upserted';
      nodes: MindNodeRecord[];
      fromClientId: string;
      fromUid: string;
    }
  | {
      type: 'node:deleted';
      nodeIds: string[];
      fromClientId: string;
      fromUid: string;
    }
  | {
      type: 'board:upserted';
      items: WhiteboardItemRecord[];
      fromClientId: string;
      fromUid: string;
    }
  | {
      type: 'board:deleted';
      itemIds: string[];
      fromClientId: string;
      fromUid: string;
    }
  | {
      type: 'flow:upserted';
      nodes?: ProcessFlowNodeRecord[];
      edges?: ProcessFlowEdgeRecord[];
      lanes?: ProcessFlowLaneRecord[];
      fromClientId: string;
      fromUid: string;
    }
  | {
      type: 'flow:deleted';
      nodeIds?: string[];
      edgeIds?: string[];
      laneIds?: string[];
      fromClientId: string;
      fromUid: string;
    }
  | {
      type: 'map:meta_updated';
      patch: Partial<Pick<MindMapMeta, 'title' | 'theme' | 'layoutMode'>>;
      fromClientId: string;
    }
  | {
      type: 'lesson:slide_synced';
      pageId: string;
      paceLocked: boolean;
      laser?: { x: number; y: number } | null;
      stars?: number;
      fromClientId: string;
      fromName: string;
    }
  | {
      type: 'pong';
    }
  | {
      type: 'error';
      message: string;
    };

export type ImportSourceType = 'mindmeister' | 'pdf' | 'webpage' | 'markdown' | 'opml' | 'json';

export interface ImportedTopicNode {
  text: string;
  note?: string;
  link?: string;
  icon?: string | null;
  color?: string | null;
  children?: ImportedTopicNode[];
}

export interface ImportedMindMapPayload {
  title: string;
  sourceType: ImportSourceType;
  sourceUrl?: string;
  branches: ImportedTopicNode[];
}

import type { PixelAvatarConfig } from '../lib/pixelAvatar';

