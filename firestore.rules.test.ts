/**
 * Security Rules Specification & Verification Matrix for MindWeave
 * Maps the 12 Dirty Dozen adversarial payloads against DRAFT_firestore.rules / firestore.rules.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedResult: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on User Profile Create',
    targetPath: '/users/userA',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'isValidUserProfile enforces keys().hasOnly([uid, displayName, photoURL, updatedAt])',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    targetPath: '/workspaces/ws1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'isVerifiedUser() requires request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Spoofed Owner on Workspace or Map Create',
    targetPath: '/workspaces/ws1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'incoming().ownerId == request.auth.uid blocks creating resources for another UID',
  },
  {
    id: 4,
    name: 'ID Poisoning (Oversized Path Variable)',
    targetPath: `/workspaces/${'a'.repeat(500)}`,
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'isValidId(workspaceId) enforces size <= 128 and ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 5,
    name: 'Client Timestamp Forgery',
    targetPath: '/workspaces/ws1',
    operation: 'create',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt == request.time && incoming().updatedAt == request.time',
  },
  {
    id: 6,
    name: 'Unauthorized Workspace/Map List Scraping',
    targetPath: '/workspaces',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'allow list checks existing().ownerId == request.auth.uid || uid in existing().memberIds with zero get() calls',
  },
  {
    id: 7,
    name: 'Workspace Invite Enumeration Attack',
    targetPath: '/workspaces/ws1/invites',
    operation: 'list',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'allow list: if false on /workspaces/{workspaceId}/invites and /maps/{mapId}/invites',
  },
  {
    id: 8,
    name: 'Role Escalation via Workspace Join',
    targetPath: '/workspaces/ws1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'incoming().roles[request.auth.uid] == existing().shareRole prevents claiming owner/editor on viewer invite',
  },
  {
    id: 9,
    name: 'Wrong Share Code Join',
    targetPath: '/workspaces/ws1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'incoming().lastJoinCode == existing().shareCode + "_" + request.auth.uid rejects invalid codes',
  },
  {
    id: 10,
    name: 'Workspace Viewer Mutating Mind Map Nodes',
    targetPath: '/maps/map1/state/tree',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Master Gate checks direct map editor role OR workspace editor role in [owner, editor]',
  },
  {
    id: 11,
    name: 'Cross-Workspace Hijacking via Map workspaceId',
    targetPath: '/maps/map1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'Assigning workspaceId requires isWorkspaceEditor(incoming().workspaceId)',
  },
  {
    id: 12,
    name: 'Type/Value Poisoning on Workspace Name or Color',
    targetPath: '/workspaces/ws1',
    operation: 'update',
    expectedResult: 'PERMISSION_DENIED',
    reason: 'isValidWorkspace(incoming()) enforces hex color regex and name length 1..80 on every update',
  },
];
