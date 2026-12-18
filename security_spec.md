# MindWeave Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner Immutability & Identity Integrity**: A `Workspace`, `MindMap`, and `MindMapTree` (`maps/{mapId}/state/tree`) can only be created with `ownerId == request.auth.uid` and `email_verified == true`. `ownerId`, `id`, and `createdAt` are immutable after creation.
2. **PII Isolation**: User emails, phones, and private credentials are never stored in `/users/{userId}`, `/workspaces/{workspaceId}`, or `/maps/{mapId}`. Only `uid`, `displayName`, and optional `photoURL` are persisted.
3. **Bounded Collaboration Membership & Workspace Maps**: `memberIds`, `roles`, and `memberNames` on `Workspace` and `MindMap` are strictly bounded to `<= 25` entries. `mapIds` on `Workspace` is bounded to `<= 100` entries. Non-members cannot read `/workspaces/{workspaceId}`, `/maps/{mapId}`, or `/maps/{mapId}/state/tree`.
4. **Workspace-Scoped Isolation & Instant Synchronous Revocation**: Sharing a single workspace grants invited members read/edit access ONLY to maps whose `workspaceId` matches that workspace. Removing a collaborator from a workspace or moving a map out of a workspace immediately revokes access on the next Firestore evaluation.
5. **Invite Code Verification & Role Escalation Prevention**: Joining a map or workspace via invite link requires knowing the exact `inviteCode` (`list` is disabled on both `/maps/{mapId}/invites` and `/workspaces/{workspaceId}/invites`) and strictly binds `lastJoinCode == existing().shareCode + '_' + request.auth.uid` and `roles[uid] == existing().shareRole` (`'viewer'` or `'editor'`, never `'owner'`).
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.
7. **Master Gate & Viewer Read-Only Enforcement**: Only users with `'owner'` or `'editor'` role directly on `maps/{mapId}` or on the map's parent `workspaces/{workspaceId}` can write to `maps/{mapId}/state/tree`. Viewers have read-only access.
8. **Zero-Lookup `allow list` Queries**: Neither `/maps` nor `/workspaces` calls `get()` or `exists()` inside `allow list`, preventing read amplification and cost explosions.
9. **Strict Key Allowlisting & Size Bounds**: Every document write validates `hasAll` + `hasOnly` on create and `affectedKeys().hasOnly(...)` on update, with explicit `.size()` bounds on all strings, maps, and lists.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on User Profile Create**: `{ uid, displayName: "Alice", updatedAt: serverTime, isAdmin: true }` -> Rejected by `hasOnly`.
2. **Unverified Email Write**: Any write with `request.auth.token.email_verified == false` -> Rejected by `isVerifiedUser()`.
3. **Spoofed Owner on Map or Workspace Create**: `{ ..., ownerId: "victim-uid" }` when `auth.uid == "attacker-uid"` -> Rejected by `data.ownerId == request.auth.uid`.
4. **ID Poisoning (Oversized Path Variable)**: Creating/getting `/workspaces/<1500-char-string>` or `/maps/<1500-char-string>` -> Rejected by `isValidId(...)`.
5. **Client Timestamp Forgery**: Creating a workspace or map with `createdAt: new Date("2020-01-01")` instead of `request.time` -> Rejected by `incoming().createdAt == request.time`.
6. **Unauthorized Map or Workspace List Scraping**: Querying `collection(db, 'maps')` or `collection(db, 'workspaces')` without filtering by `ownerId` or `memberIds array-contains uid` -> Rejected by `allow list`.
7. **Invite Enumeration Attack**: Listing `maps/{mapId}/invites` or `workspaces/{workspaceId}/invites` to discover secret share codes -> Rejected by `allow list: if false`.
8. **Role Escalation via Workspace/Map Join**: Non-member joining a `shareRole: 'viewer'` workspace while setting `roles[attackerUid] = 'owner'` -> Rejected by `incoming().roles[request.auth.uid] == existing().shareRole`.
9. **Wrong Share Code Join**: Non-member attempting `joinWorkspaceViaInvite` with `lastJoinCode: "wrongcode_uid"` -> Rejected by `incoming().lastJoinCode == existing().shareCode + '_' + request.auth.uid`.
10. **Workspace Viewer Mutating Map Nodes**: A workspace collaborator with `roles[uid] == 'viewer'` calling `updateDoc` on `maps/{mapId}/state/tree` -> Rejected by Master Gate role check.
11. **Cross-Workspace Hijacking**: Attacker assigning their map's `workspaceId` to a victim's private workspace ID -> Rejected by `isWorkspaceEditor(incoming().workspaceId)`.
12. **Type/Value Poisoning on Workspace Name or Color**: Updating workspace `color` to `"red"` or `name` to a 200-char string -> Rejected by `isValidWorkspace(incoming())`.
