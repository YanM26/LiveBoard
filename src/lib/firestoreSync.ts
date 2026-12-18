import {
  deleteUser,
  reauthenticateWithPopup,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  increment,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AchievementId,
  AppNotification,
  InvitePreview,
  LayoutMode,
  MindMapMeta,
  MindMapTheme,
  MindMapTreeDoc,
  MindNodeRecord,
  NotificationTargetKind,
  NotificationType,
  ProcessFlowDeltaPayload,
  ProcessFlowStateDoc,
  ShareRole,
  UserProfileDoc,
  UserRole,
  WhiteboardItemRecord,
  WhiteboardStateDoc,
  WorkspaceInvitePreview,
  WorkspaceMeta,
} from '../types/mindmap';
import { db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { buildTemplateNodes, createId, type MapTemplateId } from './mindmapLayout';
import {
  buildProcessFlowTemplate,
  type ProcessFlowTemplateId,
} from './processFlow';
import {
  buildEnglishLessonDeck,
  type LessonTemplateId,
} from './lessonTemplates';
import {
  buildWhiteboardTemplateItems,
  type WhiteboardTemplateId,
} from './whiteboardStickers';

function generateShareCode(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const fallbackName = (user.displayName || user.email?.split('@')[0] || 'User').slice(0, 80);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName: fallbackName,
        profileEdited: false,
        avatarCustomized: false,
        mapsCreatedCount: 0,
        invitesSentCount: 0,
        workspacesCreatedCount: 0,
        unlockedAchievements: [],
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) {
        payload.photoURL = user.photoURL.slice(0, 500);
      }
      await setDoc(ref, payload);
    } else {
      const existingData = snap.data() as Partial<UserProfileDoc>;
      if (!existingData.photoURL && user.photoURL) {
        await updateDoc(ref, {
          photoURL: user.photoURL.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: UserProfileDoc | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfileDoc) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export interface ProfileUpdateInput {
  displayName: string;
  jobTitle: string;
  company: string;
  location: string;
  bio: string;
  website: string;
}

export function sanitizeWebsiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString().slice(0, 200);
  } catch {
    return '';
  }
}

export async function updateUserProfile(
  user: User,
  input: ProfileUpdateInput
): Promise<void> {
  const path = `users/${user.uid}`;
  const cleanName = input.displayName.trim().slice(0, 80);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  const cleanWebsite = sanitizeWebsiteUrl(input.website);
  const payload: Record<string, unknown> = {
    displayName: cleanName,
    jobTitle: input.jobTitle.trim().slice(0, 80),
    company: input.company.trim().slice(0, 80),
    location: input.location.trim().slice(0, 80),
    bio: input.bio.trim().slice(0, 300),
    website: cleanWebsite,
    profileEdited: true,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', user.uid), payload);
    if (user.displayName !== cleanName) {
      await updateProfile(user, { displayName: cleanName });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface GamificationProgressPatch {
  mapsCreatedDelta?: number;
  invitesSentDelta?: number;
  workspacesCreatedDelta?: number;
  avatarCustomized?: boolean;
  unlockIds?: AchievementId[];
}

export async function recordGamificationProgress(
  uid: string,
  patch: GamificationProgressPatch
): Promise<void> {
  const path = `users/${uid}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  let hasField = false;

  if (patch.mapsCreatedDelta && patch.mapsCreatedDelta > 0) {
    updatePayload.mapsCreatedCount = increment(patch.mapsCreatedDelta);
    hasField = true;
  }
  if (patch.invitesSentDelta && patch.invitesSentDelta > 0) {
    updatePayload.invitesSentCount = increment(patch.invitesSentDelta);
    hasField = true;
  }
  if (patch.workspacesCreatedDelta && patch.workspacesCreatedDelta > 0) {
    updatePayload.workspacesCreatedCount = increment(patch.workspacesCreatedDelta);
    hasField = true;
  }
  if (patch.avatarCustomized) {
    updatePayload.avatarCustomized = true;
    hasField = true;
  }
  if (patch.unlockIds && patch.unlockIds.length > 0) {
    updatePayload.unlockedAchievements = arrayUnion(...patch.unlockIds);
    hasField = true;
  }

  if (!hasField) return;

  try {
    await updateDoc(doc(db, 'users', uid), updatePayload);
  } catch (error) {
    // Non-blocking for background progress increments; log via error helper only if critical
    console.warn(`Could not sync gamification progress at ${path}:`, error);
  }
}

export interface CreateNotificationInput {
  actorUid: string;
  actorName: string;
  type: NotificationType;
  title: string;
  message: string;
  targetId?: string;
  targetKind?: NotificationTargetKind;
  achievementId?: AchievementId;
}

function notificationTimestampMs(value: unknown): number {
  if (!value || typeof value !== 'object') return 0;
  const obj = value as { toMillis?: () => number; seconds?: number };
  if (typeof obj.toMillis === 'function') return obj.toMillis();
  if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  return 0;
}

export function subscribeToUserNotifications(
  uid: string,
  onData: (notifications: AppNotification[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  const q = query(collection(db, 'users', uid, 'notifications'), where('recipientUid', '==', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: AppNotification[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as AppNotification);
      });
      list.sort(
        (a, b) => notificationTimestampMs(b.createdAt) - notificationTimestampMs(a.createdAt)
      );
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createUserNotification(
  recipientUid: string,
  input: CreateNotificationInput
): Promise<string | null> {
  if (!recipientUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(recipientUid)) return null;
  const id = createId('ntf');
  const path = `users/${recipientUid}/notifications/${id}`;
  const cleanActorName = (input.actorName.trim() || 'Collaborator').slice(0, 80);
  const cleanTitle = (input.title.trim() || 'Notification').slice(0, 120);
  const cleanMessage = (input.message.trim() || 'New activity').slice(0, 240);

  const payload: Record<string, unknown> = {
    id,
    recipientUid,
    actorUid: input.actorUid,
    actorName: cleanActorName,
    type: input.type,
    title: cleanTitle,
    message: cleanMessage,
    read: false,
    createdAt: serverTimestamp(),
  };

  if (input.targetId && /^[a-zA-Z0-9_-]{1,128}$/.test(input.targetId)) {
    payload.targetId = input.targetId;
  }
  if (input.targetKind) {
    payload.targetKind = input.targetKind;
  }
  if (input.achievementId) {
    payload.achievementId = input.achievementId;
  }

  try {
    await setDoc(doc(db, 'users', recipientUid, 'notifications', id), payload);
    return id;
  } catch (error) {
    console.warn(`Could not write notification at ${path}:`, error);
    return null;
  }
}

export async function markNotificationRead(
  uid: string,
  notificationId: string
): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      read: true,
    });
  } catch (error) {
    console.warn(`Could not mark notification read at ${path}:`, error);
  }
}

export async function markAllNotificationsRead(
  uid: string,
  notificationIds: string[]
): Promise<void> {
  if (notificationIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of notificationIds.slice(0, 400)) {
    batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
  }
  try {
    await batch.commit();
  } catch (error) {
    console.warn(`Could not mark all notifications read for ${uid}:`, error);
  }
}

export async function deleteNotification(
  uid: string,
  notificationId: string
): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
  } catch (error) {
    console.warn(`Could not delete notification at ${path}:`, error);
  }
}

export async function clearAllNotifications(
  uid: string,
  notificationIds: string[]
): Promise<void> {
  if (notificationIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of notificationIds.slice(0, 400)) {
    batch.delete(doc(db, 'users', uid, 'notifications', id));
  }
  try {
    await batch.commit();
  } catch (error) {
    console.warn(`Could not clear notifications for ${uid}:`, error);
  }
}

export async function deleteUserAccount(
  user: User,
  maps: MindMapMeta[],
  workspaces: WorkspaceMeta[]
): Promise<void> {
  // Ensure fresh Firebase Auth credentials BEFORE deleting any Firestore data,
  // so cancelling a Google re-auth prompt never leaves the user with wiped data.
  const lastSignInMs = user.metadata.lastSignInTime
    ? Date.parse(user.metadata.lastSignInTime)
    : 0;
  const needsFreshAuth = !lastSignInMs || Date.now() - lastSignInMs > 4 * 60 * 1000;
  if (needsFreshAuth) {
    await reauthenticateWithPopup(user, googleProvider);
  }

  const ownedMaps = maps.filter((m) => m.ownerId === user.uid);
  const ownedWorkspaces = workspaces.filter((ws) => ws.ownerId === user.uid);
  const sharedWorkspaces = workspaces.filter(
    (ws) => ws.ownerId !== user.uid && ws.memberIds?.includes(user.uid)
  );
  const ownedWorkspaceIds = new Set(ownedWorkspaces.map((ws) => ws.id));

  for (const map of ownedMaps) {
    const unlinkFromSharedWs = Boolean(
      map.workspaceId && !ownedWorkspaceIds.has(map.workspaceId)
    );
    await deleteMindMap(map, unlinkFromSharedWs);
  }

  for (const ws of ownedWorkspaces) {
    await deleteWorkspace(ws, []);
  }

  for (const ws of sharedWorkspaces) {
    try {
      await removeWorkspaceMember(ws.id, user.uid);
    } catch {
      // Best-effort cleanup if workspace access was already revoked
    }
  }

  await deleteDoc(doc(db, 'users', user.uid));

  try {
    window.localStorage.removeItem(`mindweave-avatar:${user.uid}`);
  } catch {
    // Ignore storage cleanup errors
  }

  try {
    await deleteUser(user);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(user, googleProvider);
      await deleteUser(user);
    } else {
      throw err;
    }
  }
}

export function subscribeToUserMaps(
  uid: string,
  onData: (maps: MindMapMeta[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'maps';
  const q = query(collection(db, 'maps'), where('memberIds', 'array-contains', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: MindMapMeta[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as MindMapMeta);
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeToUserWorkspaces(
  uid: string,
  onData: (workspaces: WorkspaceMeta[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'workspaces';
  const q = query(collection(db, 'workspaces'), where('memberIds', 'array-contains', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: WorkspaceMeta[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as WorkspaceMeta);
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

/**
 * Subscribes to individual map documents referenced by shared workspaces so
 * workspace collaborators immediately see maps inside that workspace (and only
 * that workspace) without requiring collection-wide list lookups.
 */
export function subscribeToIndividualMaps(
  mapIds: string[],
  onData: (maps: MindMapMeta[]) => void
): Unsubscribe {
  const uniqueIds = Array.from(new Set(mapIds)).filter((id) => /^[a-zA-Z0-9_-]{1,128}$/.test(id));
  if (uniqueIds.length === 0) {
    onData([]);
    return () => {};
  }

  const byId = new Map<string, MindMapMeta>();
  const emit = () => onData(Array.from(byId.values()));

  const unsubs = uniqueIds.map((mapId) =>
    onSnapshot(
      doc(db, 'maps', mapId),
      (snap) => {
        if (snap.exists()) {
          byId.set(mapId, snap.data() as MindMapMeta);
        } else {
          byId.delete(mapId);
        }
        emit();
      },
      () => {
        // Access revoked or deleted — remove cleanly from local view.
        if (byId.delete(mapId)) {
          emit();
        }
      }
    )
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

export async function createWorkspace(
  user: User,
  name: string,
  color = '#494bd6'
): Promise<string> {
  const workspaceId = createId('ws');
  const shareCode = generateShareCode();
  const cleanName = (name.trim() || 'Untitled Workspace').slice(0, 80);
  const cleanColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#494bd6';
  const ownerName = (user.displayName || user.email?.split('@')[0] || 'Owner').slice(0, 80);

  const batch = writeBatch(db);
  const wsRef = doc(db, 'workspaces', workspaceId);
  const inviteRef = doc(db, 'workspaces', workspaceId, 'invites', shareCode);

  batch.set(wsRef, {
    id: workspaceId,
    name: cleanName,
    color: cleanColor,
    ownerId: user.uid,
    ownerName,
    memberIds: [user.uid],
    roles: { [user.uid]: 'owner' },
    memberNames: { [user.uid]: ownerName },
    mapIds: [],
    shareRole: 'none',
    shareCode,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(inviteRef, {
    workspaceId,
    ownerId: user.uid,
    name: cleanName,
    color: cleanColor,
    role: 'viewer',
    active: false,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    void recordGamificationProgress(user.uid, { workspacesCreatedDelta: 1 });
    return workspaceId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}`);
  }
}

export async function updateWorkspace(
  workspace: WorkspaceMeta,
  patch: Partial<{ name: string; color: string }>
): Promise<void> {
  const path = `workspaces/${workspace.id}`;
  const cleanName =
    patch.name !== undefined
      ? (patch.name.trim() || workspace.name).slice(0, 80)
      : workspace.name;
  const cleanColor =
    patch.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(patch.color)
      ? patch.color
      : workspace.color;

  const batch = writeBatch(db);
  batch.update(doc(db, 'workspaces', workspace.id), {
    name: cleanName,
    color: cleanColor,
    updatedAt: serverTimestamp(),
  });

  if (workspace.shareCode) {
    batch.set(
      doc(db, 'workspaces', workspace.id, 'invites', workspace.shareCode),
      {
        workspaceId: workspace.id,
        ownerId: workspace.ownerId,
        name: cleanName,
        color: cleanColor,
        role: workspace.shareRole === 'none' ? 'viewer' : workspace.shareRole,
        active: workspace.shareRole !== 'none',
        updatedAt: serverTimestamp(),
      }
    );
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorkspace(
  workspace: WorkspaceMeta,
  ownedMapsInWorkspace: MindMapMeta[]
): Promise<void> {
  const path = `workspaces/${workspace.id}`;
  const batch = writeBatch(db);

  for (const map of ownedMapsInWorkspace) {
    if (map.ownerId === workspace.ownerId && map.workspaceId === workspace.id) {
      batch.update(doc(db, 'maps', map.id), {
        workspaceId: null,
        updatedAt: serverTimestamp(),
      });
    }
  }

  if (workspace.shareCode) {
    batch.delete(doc(db, 'workspaces', workspace.id, 'invites', workspace.shareCode));
  }
  batch.delete(doc(db, 'workspaces', workspace.id));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateWorkspaceSharing(
  workspace: WorkspaceMeta,
  newShareRole: ShareRole,
  rotateCode = false
): Promise<string> {
  const path = `workspaces/${workspace.id}`;
  const nextCode = rotateCode ? generateShareCode() : workspace.shareCode;
  const batch = writeBatch(db);

  batch.update(doc(db, 'workspaces', workspace.id), {
    shareRole: newShareRole,
    shareCode: nextCode,
    updatedAt: serverTimestamp(),
  });

  if (rotateCode && workspace.shareCode) {
    batch.delete(doc(db, 'workspaces', workspace.id, 'invites', workspace.shareCode));
  }

  batch.set(doc(db, 'workspaces', workspace.id, 'invites', nextCode), {
    workspaceId: workspace.id,
    ownerId: workspace.ownerId,
    name: workspace.name,
    color: workspace.color,
    role: newShareRole === 'none' ? 'viewer' : newShareRole,
    active: newShareRole !== 'none',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (newShareRole !== 'none' && (workspace.shareRole === 'none' || rotateCode)) {
      void recordGamificationProgress(workspace.ownerId, { invitesSentDelta: 1 });
    }
    return nextCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateWorkspaceMemberRole(
  workspaceId: string,
  targetUid: string,
  role: Extract<UserRole, 'editor' | 'viewer'>,
  notifyContext?: { actorUid: string; actorName: string; workspaceName: string }
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      [`roles.${targetUid}`]: role,
      updatedAt: serverTimestamp(),
    });
    if (notifyContext && targetUid !== notifyContext.actorUid) {
      const roleLabel = role === 'editor' ? 'Editor' : 'Viewer';
      void createUserNotification(targetUid, {
        actorUid: notifyContext.actorUid,
        actorName: notifyContext.actorName,
        type: 'role_changed',
        title: `Permission updated in "${notifyContext.workspaceName}"`,
        message: `${notifyContext.actorName} changed your workspace access to ${roleLabel}.`,
        targetId: workspaceId,
        targetKind: 'workspace',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeWorkspaceMember(
  workspaceId: string,
  targetUid: string,
  notifyContext?: { actorUid: string; actorName: string; workspaceName: string }
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  // Notify member BEFORE removing from memberIds so security rules verify current membership
  if (notifyContext && targetUid !== notifyContext.actorUid) {
    await createUserNotification(targetUid, {
      actorUid: notifyContext.actorUid,
      actorName: notifyContext.actorName,
      type: 'access_revoked',
      title: `Access removed from "${notifyContext.workspaceName}"`,
      message: `${notifyContext.actorName} removed your access to this shared workspace.`,
      targetId: workspaceId,
      targetKind: 'workspace',
    });
  }
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      memberIds: arrayRemove(targetUid),
      [`roles.${targetUid}`]: deleteField(),
      [`memberNames.${targetUid}`]: deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeAllWorkspaceSharing(
  workspace: WorkspaceMeta,
  actorUid: string,
  actorName: string
): Promise<string> {
  const path = `workspaces/${workspace.id}`;
  const cleanActorName = (actorName.trim() || workspace.ownerName || 'Owner').slice(0, 80);
  const membersToNotify = workspace.memberIds.filter((uid) => uid !== workspace.ownerId);

  // Notify every non-owner collaborator BEFORE removing them from memberIds
  if (membersToNotify.length > 0) {
    await Promise.allSettled(
      membersToNotify.map((targetUid) =>
        createUserNotification(targetUid, {
          actorUid,
          actorName: cleanActorName,
          type: 'access_revoked',
          title: `Sharing disabled for "${workspace.name}"`,
          message: `${cleanActorName} disabled sharing and made this workspace private.`,
          targetId: workspace.id,
          targetKind: 'workspace',
        })
      )
    );
  }

  const nextCode = generateShareCode();
  const ownerDisplay = (workspace.memberNames?.[workspace.ownerId] || workspace.ownerName || 'Owner').slice(0, 80);
  const batch = writeBatch(db);

  batch.update(doc(db, 'workspaces', workspace.id), {
    memberIds: [workspace.ownerId],
    roles: { [workspace.ownerId]: 'owner' },
    memberNames: { [workspace.ownerId]: ownerDisplay },
    shareRole: 'none',
    shareCode: nextCode,
    updatedAt: serverTimestamp(),
  });

  if (workspace.shareCode) {
    batch.delete(doc(db, 'workspaces', workspace.id, 'invites', workspace.shareCode));
  }

  batch.set(doc(db, 'workspaces', workspace.id, 'invites', nextCode), {
    workspaceId: workspace.id,
    ownerId: workspace.ownerId,
    name: workspace.name,
    color: workspace.color,
    role: 'viewer',
    active: false,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return nextCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchWorkspaceInvitePreview(
  workspaceId: string,
  code: string
): Promise<WorkspaceInvitePreview | null> {
  const path = `workspaces/${workspaceId}/invites/${code}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'invites', code));
    if (!snap.exists()) return null;
    const data = snap.data() as WorkspaceInvitePreview;
    if (!data.active) return null;
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinWorkspaceViaInvite(
  workspaceId: string,
  code: string,
  user: User,
  role: 'viewer' | 'editor',
  inviteMeta?: { ownerId: string; name: string }
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Collaborator').slice(0, 80);
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      memberIds: arrayUnion(user.uid),
      [`roles.${user.uid}`]: role,
      [`memberNames.${user.uid}`]: displayName,
      lastJoinCode: `${code}_${user.uid}`,
      updatedAt: serverTimestamp(),
    });
    if (inviteMeta && inviteMeta.ownerId !== user.uid) {
      const roleLabel = role === 'editor' ? 'Editor' : 'Viewer';
      void createUserNotification(inviteMeta.ownerId, {
        actorUid: user.uid,
        actorName: displayName,
        type: 'workspace_member_joined',
        title: `${displayName} joined "${inviteMeta.name}"`,
        message: `${displayName} accepted your workspace invite as ${roleLabel}.`,
        targetId: workspaceId,
        targetKind: 'workspace',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moveMapToWorkspace(
  map: MindMapMeta,
  targetWorkspaceId: string | null,
  canEditPreviousWorkspace: boolean
): Promise<void> {
  const previousWorkspaceId = map.workspaceId || null;
  if (previousWorkspaceId === targetWorkspaceId) return;

  const path = `maps/${map.id}`;
  const batch = writeBatch(db);
  batch.update(doc(db, 'maps', map.id), {
    workspaceId: targetWorkspaceId,
    updatedAt: serverTimestamp(),
  });

  if (previousWorkspaceId && canEditPreviousWorkspace) {
    batch.update(doc(db, 'workspaces', previousWorkspaceId), {
      mapIds: arrayRemove(map.id),
      updatedAt: serverTimestamp(),
    });
  }

  if (targetWorkspaceId) {
    batch.update(doc(db, 'workspaces', targetWorkspaceId), {
      mapIds: arrayUnion(map.id),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function commitNewMapBatch(
  user: User,
  title: string,
  nodes: Record<string, MindNodeRecord>,
  initialTheme: MindMapTheme = 'slate',
  workspaceId: string | null = null
): Promise<string> {
  const mapId = createId('map');
  const shareCode = generateShareCode();
  const cleanTitle = (title.trim() || 'New Mind Map').slice(0, 120);
  const ownerName = (user.displayName || user.email?.split('@')[0] || 'Owner').slice(0, 80);
  const nodeCount = Math.max(1, Math.min(500, Object.keys(nodes).length));

  const batch = writeBatch(db);
  const mapRef = doc(db, 'maps', mapId);
  const treeRef = doc(db, 'maps', mapId, 'state', 'tree');
  const inviteRef = doc(db, 'maps', mapId, 'invites', shareCode);

  const mapDoc: Record<string, unknown> = {
    id: mapId,
    title: cleanTitle,
    boardType: 'mindmap',
    ownerId: user.uid,
    ownerName,
    memberIds: [user.uid],
    roles: { [user.uid]: 'owner' },
    memberNames: { [user.uid]: ownerName },
    shareRole: 'none',
    shareCode,
    theme: initialTheme,
    layoutMode: 'right',
    nodeCount,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (workspaceId) {
    mapDoc.workspaceId = workspaceId;
  }

  batch.set(mapRef, mapDoc);

  batch.set(treeRef, {
    mapId,
    ownerId: user.uid,
    nodes,
    lastEditedBy: user.uid,
    updatedAt: serverTimestamp(),
  });

  batch.set(inviteRef, {
    mapId,
    ownerId: user.uid,
    title: cleanTitle,
    role: 'viewer',
    active: false,
    updatedAt: serverTimestamp(),
  });

  if (workspaceId) {
    batch.update(doc(db, 'workspaces', workspaceId), {
      mapIds: arrayUnion(mapId),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    void recordGamificationProgress(user.uid, { mapsCreatedDelta: 1 });
    return mapId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `maps/${mapId}`);
  }
}

export async function createMindMap(
  user: User,
  title: string,
  templateId: MapTemplateId,
  initialTheme: MindMapTheme = 'slate',
  workspaceId: string | null = null
): Promise<string> {
  const cleanTitle = (title.trim() || 'New Mind Map').slice(0, 120);
  const nodes = buildTemplateNodes(templateId, cleanTitle, user.uid);
  return commitNewMapBatch(user, cleanTitle, nodes, initialTheme, workspaceId);
}

export async function createMindMapFromNodes(
  user: User,
  title: string,
  nodes: Record<string, MindNodeRecord>,
  initialTheme: MindMapTheme = 'slate',
  workspaceId: string | null = null
): Promise<string> {
  const cleanTitle = (title.trim() || 'Imported Mind Map').slice(0, 120);
  return commitNewMapBatch(user, cleanTitle, nodes, initialTheme, workspaceId);
}

export async function createWhiteboard(
  user: User,
  title: string,
  templateId: LessonTemplateId | WhiteboardTemplateId = 'cafe-conversation',
  initialTheme: MindMapTheme = 'paper',
  workspaceId: string | null = null
): Promise<string> {
  const mapId = createId('board');
  const shareCode = generateShareCode();
  const cleanTitle = (title.trim() || 'New English Lesson').slice(0, 120);
  const ownerName = (user.displayName || user.email?.split('@')[0] || 'Teacher').slice(0, 80);
  const isLegacyTemplate =
    templateId === 'workshop' ||
    templateId === 'research' ||
    templateId === 'brainstorming' ||
    templateId === 'roadmap' ||
    templateId === 'userflow';
  const items = isLegacyTemplate
    ? buildWhiteboardTemplateItems(templateId, cleanTitle, user.uid)
    : buildEnglishLessonDeck(
        templateId === 'blank' ? 'blank-lesson' : templateId,
        cleanTitle,
        user.uid
      );
  const itemCount = Math.min(300, Object.keys(items).length);

  const batch = writeBatch(db);
  const mapRef = doc(db, 'maps', mapId);
  const boardRef = doc(db, 'maps', mapId, 'state', 'board');
  const inviteRef = doc(db, 'maps', mapId, 'invites', shareCode);

  const mapDoc: Record<string, unknown> = {
    id: mapId,
    title: cleanTitle,
    boardType: 'whiteboard',
    ownerId: user.uid,
    ownerName,
    memberIds: [user.uid],
    roles: { [user.uid]: 'owner' },
    memberNames: { [user.uid]: ownerName },
    shareRole: 'none',
    shareCode,
    theme: initialTheme,
    layoutMode: 'free',
    nodeCount: itemCount,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (workspaceId) {
    mapDoc.workspaceId = workspaceId;
  }

  batch.set(mapRef, mapDoc);
  batch.set(boardRef, {
    mapId,
    ownerId: user.uid,
    items,
    lastEditedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  batch.set(inviteRef, {
    mapId,
    ownerId: user.uid,
    title: cleanTitle,
    role: 'viewer',
    active: false,
    updatedAt: serverTimestamp(),
  });

  if (workspaceId) {
    batch.update(doc(db, 'workspaces', workspaceId), {
      mapIds: arrayUnion(mapId),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    void recordGamificationProgress(user.uid, { mapsCreatedDelta: 1 });
    return mapId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `maps/${mapId}`);
  }
}

export interface SnapshotSyncMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export function subscribeToWhiteboard(
  mapId: string,
  onMeta: (meta: MindMapMeta | null) => void,
  onBoard: (board: WhiteboardStateDoc | null, syncMeta: SnapshotSyncMeta) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const mapRef = doc(db, 'maps', mapId);
  const boardRef = doc(db, 'maps', mapId, 'state', 'board');

  const unsubMeta = onSnapshot(
    mapRef,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) return;
      if (snap.metadata.hasPendingWrites) return;
      onMeta(snap.exists() ? (snap.data() as MindMapMeta) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `maps/${mapId}`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  const unsubBoard = onSnapshot(
    boardRef,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) return;
      onBoard(snap.exists() ? (snap.data() as WhiteboardStateDoc) : null, {
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `maps/${mapId}/state/board`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  return () => {
    unsubMeta();
    unsubBoard();
  };
}

export async function persistWhiteboardBatch(
  mapId: string,
  uid: string,
  upserts: WhiteboardItemRecord[],
  deleteIds: string[],
  totalItemCount: number,
  touchMeta = true
): Promise<void> {
  const boardPath = `maps/${mapId}/state/board`;
  const mapPath = `maps/${mapId}`;
  const boardRef = doc(db, 'maps', mapId, 'state', 'board');
  const mapRef = doc(db, 'maps', mapId);

  const boardUpdate: Record<string, unknown> = {
    lastEditedBy: uid,
    updatedAt: serverTimestamp(),
  };

  for (const item of upserts) {
    const cleanItem: Record<string, unknown> = {
      id: item.id,
      kind: item.kind,
      x: Math.round(item.x * 10) / 10,
      y: Math.round(item.y * 10) / 10,
      width: Math.max(24, Math.min(2400, Math.round(item.width))),
      height: Math.max(24, Math.min(2000, Math.round(item.height))),
      zIndex: Math.max(0, Math.round(item.zIndex)),
      updatedBy: uid,
      updatedAtMs: item.updatedAtMs || Date.now(),
    };
    if (item.pageId) cleanItem.pageId = item.pageId.slice(0, 64);
    if (typeof item.pageOrder === 'number' && Number.isFinite(item.pageOrder)) {
      cleanItem.pageOrder = Math.max(0, Math.min(500, Math.round(item.pageOrder)));
    }
    if (typeof item.rotation === 'number') cleanItem.rotation = Math.max(-45, Math.min(45, Math.round(item.rotation)));
    if (item.color) cleanItem.color = item.color;
    if (item.fillColor) cleanItem.fillColor = item.fillColor.slice(0, 24);
    if (item.strokeColor) cleanItem.strokeColor = item.strokeColor.slice(0, 24);
    if (typeof item.strokeWidth === 'number' && Number.isFinite(item.strokeWidth)) {
      cleanItem.strokeWidth = Math.max(1, Math.min(24, Math.round(item.strokeWidth * 10) / 10));
    }
    if (item.shapeType) cleanItem.shapeType = item.shapeType;
    if (item.svgPath) cleanItem.svgPath = item.svgPath.slice(0, 24_000);
    if (typeof item.viewBoxWidth === 'number' && Number.isFinite(item.viewBoxWidth)) {
      cleanItem.viewBoxWidth = Math.max(1, Math.min(4000, Math.round(item.viewBoxWidth)));
    }
    if (typeof item.viewBoxHeight === 'number' && Number.isFinite(item.viewBoxHeight)) {
      cleanItem.viewBoxHeight = Math.max(1, Math.min(4000, Math.round(item.viewBoxHeight)));
    }
    if (item.widgetType) cleanItem.widgetType = item.widgetType;
    if (item.widgetData && typeof item.widgetData === 'object') {
      cleanItem.widgetData = JSON.parse(JSON.stringify(item.widgetData));
    }
    if (item.text !== undefined) cleanItem.text = item.text.slice(0, 4000);
    if (item.fontSize) cleanItem.fontSize = item.fontSize;
    if (item.fontWeight) cleanItem.fontWeight = item.fontWeight;
    if (item.textAlign) cleanItem.textAlign = item.textAlign;
    if (item.url) cleanItem.url = item.url.slice(0, 250_000);
    if (item.thumbnailUrl) cleanItem.thumbnailUrl = item.thumbnailUrl.slice(0, 1000);
    if (item.faviconUrl) cleanItem.faviconUrl = item.faviconUrl.slice(0, 1000);
    if (item.siteName) cleanItem.siteName = item.siteName.slice(0, 80);
    if (typeof item.compact === 'boolean') cleanItem.compact = item.compact;
    if (item.videoId) cleanItem.videoId = item.videoId.slice(0, 16);
    if (item.title) cleanItem.title = item.title.slice(0, 160);
    if (item.stickerId) cleanItem.stickerId = item.stickerId.slice(0, 40);
    boardUpdate[`items.${item.id}`] = cleanItem;
  }

  for (const delId of deleteIds) {
    boardUpdate[`items.${delId}`] = deleteField();
  }

  try {
    if (touchMeta) {
      const batch = writeBatch(db);
      batch.update(boardRef, boardUpdate);
      batch.update(mapRef, {
        nodeCount: Math.max(0, Math.min(500, totalItemCount)),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await updateDoc(boardRef, boardUpdate);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, touchMeta ? `${boardPath} & ${mapPath}` : boardPath);
  }
}

export async function createProcessFlow(
  user: User,
  title: string,
  templateId: ProcessFlowTemplateId = 'starter',
  initialTheme: MindMapTheme = 'paper',
  workspaceId: string | null = null
): Promise<string> {
  const mapId = createId('flow');
  const shareCode = generateShareCode();
  const cleanTitle = (title.trim() || 'New Process Flow').slice(0, 120);
  const ownerName = (user.displayName || user.email?.split('@')[0] || 'Owner').slice(0, 80);
  const { nodes, edges, lanes } = buildProcessFlowTemplate(templateId, cleanTitle, user.uid);
  const nodeCount = Math.min(300, Object.keys(nodes).length);

  const batch = writeBatch(db);
  const mapRef = doc(db, 'maps', mapId);
  const flowRef = doc(db, 'maps', mapId, 'state', 'flow');
  const inviteRef = doc(db, 'maps', mapId, 'invites', shareCode);

  const mapDoc: Record<string, unknown> = {
    id: mapId,
    title: cleanTitle,
    boardType: 'processflow',
    ownerId: user.uid,
    ownerName,
    memberIds: [user.uid],
    roles: { [user.uid]: 'owner' },
    memberNames: { [user.uid]: ownerName },
    shareRole: 'none',
    shareCode,
    theme: initialTheme,
    layoutMode: 'free',
    nodeCount,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (workspaceId) {
    mapDoc.workspaceId = workspaceId;
  }

  batch.set(mapRef, mapDoc);
  batch.set(flowRef, {
    mapId,
    ownerId: user.uid,
    nodes,
    edges,
    lanes,
    lastEditedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  batch.set(inviteRef, {
    mapId,
    ownerId: user.uid,
    title: cleanTitle,
    role: 'viewer',
    active: false,
    updatedAt: serverTimestamp(),
  });

  if (workspaceId) {
    batch.update(doc(db, 'workspaces', workspaceId), {
      mapIds: arrayUnion(mapId),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    void recordGamificationProgress(user.uid, { mapsCreatedDelta: 1 });
    return mapId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `maps/${mapId}`);
  }
}

export function subscribeToProcessFlow(
  mapId: string,
  onMeta: (meta: MindMapMeta | null) => void,
  onFlow: (flow: ProcessFlowStateDoc | null, syncMeta: SnapshotSyncMeta) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const mapRef = doc(db, 'maps', mapId);
  const flowRef = doc(db, 'maps', mapId, 'state', 'flow');

  const unsubMeta = onSnapshot(
    mapRef,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) return;
      if (snap.metadata.hasPendingWrites) return;
      onMeta(snap.exists() ? (snap.data() as MindMapMeta) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `maps/${mapId}`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  const unsubFlow = onSnapshot(
    flowRef,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) return;
      onFlow(snap.exists() ? (snap.data() as ProcessFlowStateDoc) : null, {
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `maps/${mapId}/state/flow`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  return () => {
    unsubMeta();
    unsubFlow();
  };
}

export async function persistProcessFlowBatch(
  mapId: string,
  uid: string,
  delta: ProcessFlowDeltaPayload,
  totalNodeCount: number,
  touchMeta = true
): Promise<void> {
  const flowPath = `maps/${mapId}/state/flow`;
  const mapPath = `maps/${mapId}`;
  const flowRef = doc(db, 'maps', mapId, 'state', 'flow');
  const mapRef = doc(db, 'maps', mapId);

  const flowUpdate: Record<string, unknown> = {
    lastEditedBy: uid,
    updatedAt: serverTimestamp(),
  };

  for (const node of delta.nodes ?? []) {
    const cleanNode: Record<string, unknown> = {
      id: node.id,
      kind: node.kind,
      variant: node.variant,
      label: (node.label || '').slice(0, 200),
      x: Math.round(node.x * 10) / 10,
      y: Math.round(node.y * 10) / 10,
      width: Math.max(48, Math.min(800, Math.round(node.width))),
      height: Math.max(48, Math.min(600, Math.round(node.height))),
      updatedBy: uid,
      updatedAtMs: node.updatedAtMs || Date.now(),
    };
    if (node.description) cleanNode.description = node.description.slice(0, 1000);
    if (node.color && /^#[0-9a-fA-F]{6}$/.test(node.color)) cleanNode.color = node.color;
    flowUpdate[`nodes.${node.id}`] = cleanNode;
  }

  for (const delId of delta.deleteNodeIds ?? []) {
    flowUpdate[`nodes.${delId}`] = deleteField();
  }

  for (const edge of delta.edges ?? []) {
    const cleanEdge: Record<string, unknown> = {
      id: edge.id,
      sourceId: edge.sourceId,
      sourcePort: edge.sourcePort,
      targetId: edge.targetId,
      targetPort: edge.targetPort,
      kind: edge.kind,
      updatedBy: uid,
      updatedAtMs: edge.updatedAtMs || Date.now(),
    };
    if (edge.label !== undefined && edge.label.trim()) {
      cleanEdge.label = edge.label.trim().slice(0, 80);
    }
    if (edge.color && /^#[0-9a-fA-F]{6}$/.test(edge.color)) cleanEdge.color = edge.color;
    flowUpdate[`edges.${edge.id}`] = cleanEdge;
  }

  for (const delId of delta.deleteEdgeIds ?? []) {
    flowUpdate[`edges.${delId}`] = deleteField();
  }

  for (const lane of delta.lanes ?? []) {
    const cleanLane: Record<string, unknown> = {
      id: lane.id,
      title: (lane.title || 'Lane').slice(0, 80),
      x: Math.round(lane.x * 10) / 10,
      y: Math.round(lane.y * 10) / 10,
      width: Math.max(320, Math.min(4000, Math.round(lane.width))),
      height: Math.max(120, Math.min(2000, Math.round(lane.height))),
      color: /^#[0-9a-fA-F]{6}$/.test(lane.color) ? lane.color : '#4F46E5',
      order: Math.max(0, Math.min(200, Math.round(lane.order))),
      updatedBy: uid,
      updatedAtMs: lane.updatedAtMs || Date.now(),
    };
    flowUpdate[`lanes.${lane.id}`] = cleanLane;
  }

  for (const delId of delta.deleteLaneIds ?? []) {
    flowUpdate[`lanes.${delId}`] = deleteField();
  }

  try {
    if (touchMeta) {
      const batch = writeBatch(db);
      batch.update(flowRef, flowUpdate);
      batch.update(mapRef, {
        nodeCount: Math.max(0, Math.min(500, totalNodeCount)),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await updateDoc(flowRef, flowUpdate);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      touchMeta ? `${flowPath} & ${mapPath}` : flowPath
    );
  }
}

export function subscribeToMapWorkspace(
  mapId: string,
  onMeta: (meta: MindMapMeta | null) => void,
  onTree: (tree: MindMapTreeDoc | null, syncMeta: SnapshotSyncMeta) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const mapRef = doc(db, 'maps', mapId);
  const treeRef = doc(db, 'maps', mapId, 'state', 'tree');

  const unsubMeta = onSnapshot(
    mapRef,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) return;
      if (snap.metadata.hasPendingWrites) return;
      onMeta(snap.exists() ? (snap.data() as MindMapMeta) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `maps/${mapId}`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  const unsubTree = onSnapshot(
    treeRef,
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.exists() && snap.metadata.fromCache) return;
      onTree(snap.exists() ? (snap.data() as MindMapTreeDoc) : null, {
        fromCache: snap.metadata.fromCache,
        hasPendingWrites: snap.metadata.hasPendingWrites,
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `maps/${mapId}/state/tree`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  return () => {
    unsubMeta();
    unsubTree();
  };
}

export async function persistNodesBatch(
  mapId: string,
  uid: string,
  upserts: MindNodeRecord[],
  deleteIds: string[],
  totalNodeCount: number,
  touchMeta = true
): Promise<void> {
  const treePath = `maps/${mapId}/state/tree`;
  const mapPath = `maps/${mapId}`;
  const treeRef = doc(db, 'maps', mapId, 'state', 'tree');
  const mapRef = doc(db, 'maps', mapId);

  const treeUpdate: Record<string, unknown> = {
    lastEditedBy: uid,
    updatedAt: serverTimestamp(),
  };

  for (const node of upserts) {
    const cleanNode: Record<string, unknown> = {
      id: node.id,
      parentId: node.parentId,
      text: node.text.slice(0, 300),
      color: node.color,
      side: node.side,
      order: node.order,
      x: Math.round(node.x * 10) / 10,
      y: Math.round(node.y * 10) / 10,
      collapsed: Boolean(node.collapsed),
      shape: 'rounded',
      updatedBy: uid,
      updatedAtMs: node.updatedAtMs || Date.now(),
    };
    if (node.fillColor !== undefined) cleanNode.fillColor = node.fillColor;
    if (node.note) cleanNode.note = node.note.slice(0, 2000);
    if (node.link) cleanNode.link = node.link.slice(0, 500);
    if (node.icon) cleanNode.icon = node.icon;
    treeUpdate[`nodes.${node.id}`] = cleanNode;
  }

  for (const delId of deleteIds) {
    if (delId !== 'root') {
      treeUpdate[`nodes.${delId}`] = deleteField();
    }
  }

  try {
    if (touchMeta) {
      const batch = writeBatch(db);
      batch.update(treeRef, treeUpdate);
      batch.update(mapRef, {
        nodeCount: Math.max(1, Math.min(500, totalNodeCount)),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await updateDoc(treeRef, treeUpdate);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, touchMeta ? `${treePath} & ${mapPath}` : treePath);
  }
}

export async function updateMapMeta(
  mapId: string,
  patch: Partial<{ title: string; theme: MindMapTheme; layoutMode: LayoutMode }>
): Promise<void> {
  const path = `maps/${mapId}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) clean.title = patch.title.trim().slice(0, 120) || 'Untitled Map';
  if (patch.theme !== undefined) clean.theme = patch.theme;
  if (patch.layoutMode !== undefined) clean.layoutMode = patch.layoutMode;

  try {
    await updateDoc(doc(db, 'maps', mapId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMapSharing(
  map: MindMapMeta,
  newShareRole: ShareRole,
  rotateCode = false
): Promise<string> {
  const path = `maps/${map.id}`;
  const nextCode = rotateCode ? generateShareCode() : map.shareCode;
  const batch = writeBatch(db);

  batch.update(doc(db, 'maps', map.id), {
    shareRole: newShareRole,
    shareCode: nextCode,
    updatedAt: serverTimestamp(),
  });

  if (rotateCode && map.shareCode) {
    batch.delete(doc(db, 'maps', map.id, 'invites', map.shareCode));
  }

  const inviteRef = doc(db, 'maps', map.id, 'invites', nextCode);
  batch.set(inviteRef, {
    mapId: map.id,
    ownerId: map.ownerId,
    title: map.title,
    role: newShareRole === 'none' ? 'viewer' : newShareRole,
    active: newShareRole !== 'none',
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    if (newShareRole !== 'none' && (map.shareRole === 'none' || rotateCode)) {
      void recordGamificationProgress(map.ownerId, { invitesSentDelta: 1 });
    }
    return nextCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberRole(
  mapId: string,
  targetUid: string,
  role: Extract<UserRole, 'editor' | 'viewer'>,
  notifyContext?: { actorUid: string; actorName: string; boardTitle: string }
): Promise<void> {
  const path = `maps/${mapId}`;
  try {
    await updateDoc(doc(db, 'maps', mapId), {
      [`roles.${targetUid}`]: role,
      updatedAt: serverTimestamp(),
    });
    if (notifyContext && targetUid !== notifyContext.actorUid) {
      const roleLabel = role === 'editor' ? 'Editor' : 'Viewer';
      void createUserNotification(targetUid, {
        actorUid: notifyContext.actorUid,
        actorName: notifyContext.actorName,
        type: 'role_changed',
        title: `Permission updated on "${notifyContext.boardTitle}"`,
        message: `${notifyContext.actorName} changed your board access to ${roleLabel}.`,
        targetId: mapId,
        targetKind: 'map',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMapMember(
  mapId: string,
  targetUid: string,
  notifyContext?: { actorUid: string; actorName: string; boardTitle: string }
): Promise<void> {
  const path = `maps/${mapId}`;
  // Notify member BEFORE removing from memberIds so security rules verify current membership
  if (notifyContext && targetUid !== notifyContext.actorUid) {
    await createUserNotification(targetUid, {
      actorUid: notifyContext.actorUid,
      actorName: notifyContext.actorName,
      type: 'access_revoked',
      title: `Access removed from "${notifyContext.boardTitle}"`,
      message: `${notifyContext.actorName} removed your access to this shared board.`,
      targetId: mapId,
      targetKind: 'map',
    });
  }
  try {
    await updateDoc(doc(db, 'maps', mapId), {
      memberIds: arrayRemove(targetUid),
      [`roles.${targetUid}`]: deleteField(),
      [`memberNames.${targetUid}`]: deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function revokeAllMapSharing(
  map: MindMapMeta,
  actorUid: string,
  actorName: string
): Promise<string> {
  const path = `maps/${map.id}`;
  const cleanActorName = (actorName.trim() || map.ownerName || 'Owner').slice(0, 80);
  const membersToNotify = map.memberIds.filter((uid) => uid !== map.ownerId);

  // Notify every non-owner collaborator BEFORE removing them from memberIds
  if (membersToNotify.length > 0) {
    await Promise.allSettled(
      membersToNotify.map((targetUid) =>
        createUserNotification(targetUid, {
          actorUid,
          actorName: cleanActorName,
          type: 'access_revoked',
          title: `Sharing disabled for "${map.title}"`,
          message: `${cleanActorName} disabled sharing and made this board private.`,
          targetId: map.id,
          targetKind: 'map',
        })
      )
    );
  }

  const nextCode = generateShareCode();
  const ownerDisplay = (map.memberNames?.[map.ownerId] || map.ownerName || 'Owner').slice(0, 80);
  const batch = writeBatch(db);

  batch.update(doc(db, 'maps', map.id), {
    memberIds: [map.ownerId],
    roles: { [map.ownerId]: 'owner' },
    memberNames: { [map.ownerId]: ownerDisplay },
    shareRole: 'none',
    shareCode: nextCode,
    updatedAt: serverTimestamp(),
  });

  if (map.shareCode) {
    batch.delete(doc(db, 'maps', map.id, 'invites', map.shareCode));
  }

  batch.set(doc(db, 'maps', map.id, 'invites', nextCode), {
    mapId: map.id,
    ownerId: map.ownerId,
    title: map.title,
    role: 'viewer',
    active: false,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return nextCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchInvitePreview(
  mapId: string,
  code: string
): Promise<InvitePreview | null> {
  const path = `maps/${mapId}/invites/${code}`;
  try {
    const snap = await getDoc(doc(db, 'maps', mapId, 'invites', code));
    if (!snap.exists()) return null;
    const data = snap.data() as InvitePreview;
    if (!data.active) return null;
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinMapViaInvite(
  mapId: string,
  code: string,
  user: User,
  role: 'viewer' | 'editor',
  inviteMeta?: { ownerId: string; title: string }
): Promise<void> {
  const path = `maps/${mapId}`;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Collaborator').slice(0, 80);
  try {
    await updateDoc(doc(db, 'maps', mapId), {
      memberIds: arrayUnion(user.uid),
      [`roles.${user.uid}`]: role,
      [`memberNames.${user.uid}`]: displayName,
      lastJoinCode: `${code}_${user.uid}`,
      updatedAt: serverTimestamp(),
    });
    if (inviteMeta && inviteMeta.ownerId !== user.uid) {
      const roleLabel = role === 'editor' ? 'Editor' : 'Viewer';
      void createUserNotification(inviteMeta.ownerId, {
        actorUid: user.uid,
        actorName: displayName,
        type: 'board_member_joined',
        title: `${displayName} joined "${inviteMeta.title}"`,
        message: `${displayName} entered your shared board via invite as ${roleLabel}.`,
        targetId: mapId,
        targetKind: 'map',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMindMap(
  map: MindMapMeta,
  unlinkFromWorkspace = false
): Promise<void> {
  const path = `maps/${map.id}`;
  const stateDocId =
    map.boardType === 'whiteboard'
      ? 'board'
      : map.boardType === 'processflow'
      ? 'flow'
      : 'tree';
  const batch = writeBatch(db);
  batch.delete(doc(db, 'maps', map.id, 'state', stateDocId));
  if (map.shareCode) {
    batch.delete(doc(db, 'maps', map.id, 'invites', map.shareCode));
  }
  if (unlinkFromWorkspace && map.workspaceId) {
    batch.update(doc(db, 'workspaces', map.workspaceId), {
      mapIds: arrayRemove(map.id),
      updatedAt: serverTimestamp(),
    });
  }
  batch.delete(doc(db, 'maps', map.id));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
