import { useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Copy,
  LogOut,
  RefreshCw,
  Shield,
  ShieldOff,
  Trash2,
  X,
} from 'lucide-react';
import {
  removeMapMember,
  revokeAllMapSharing,
  updateMapSharing,
  updateMemberRole,
} from '../lib/firestoreSync';
import type { MindMapMeta, ShareRole, UserRole } from '../types/mindmap';

interface ShareModalProps {
  map: MindMapMeta;
  currentUid: string;
  actorName?: string;
  onClose: () => void;
  onLeftBoard?: () => void;
}

export function ShareModal({
  map,
  currentUid,
  actorName,
  onClose,
  onLeftBoard,
}: ShareModalProps) {
  const isOwner = map.ownerId === currentUid;
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);

  const resolvedActorName =
    actorName || map.memberNames?.[currentUid] || map.ownerName || 'Owner';
  const hasActiveSharing = map.shareRole !== 'none' || map.memberIds.length > 1;
  const nonOwnerCount = map.memberIds.filter((uid) => uid !== map.ownerId).length;

  const shareUrl = `${window.location.origin}/?map=${encodeURIComponent(
    map.id
  )}&code=${encodeURIComponent(map.shareCode)}`;

  const handleShareRoleChange = async (nextRole: ShareRole) => {
    if (!isOwner || saving) return;
    setSaving(true);
    try {
      await updateMapSharing(map, nextRole, false);
    } finally {
      setSaving(false);
    }
  };

  const handleRotateCode = async () => {
    if (!isOwner || saving) return;
    setSaving(true);
    try {
      await updateMapSharing(map, map.shareRole, true);
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleRoleUpdate = async (
    uid: string,
    role: Extract<UserRole, 'editor' | 'viewer'>
  ) => {
    if (!isOwner || saving) return;
    setSaving(true);
    try {
      await updateMemberRole(map.id, uid, role, {
        actorUid: currentUid,
        actorName: resolvedActorName,
        boardTitle: map.title,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (uid: string) => {
    if (saving || uid === map.ownerId) return;
    if (!isOwner && uid !== currentUid) return;
    setSaving(true);
    try {
      await removeMapMember(
        map.id,
        uid,
        isOwner && uid !== currentUid
          ? {
              actorUid: currentUid,
              actorName: resolvedActorName,
              boardTitle: map.title,
            }
          : undefined
      );
      if (uid === currentUid) {
        onLeftBoard?.();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeAllSharing = async () => {
    if (!isOwner || saving) return;
    setSaving(true);
    try {
      await revokeAllMapSharing(map, currentUid, resolvedActorName);
      setConfirmRevokeAll(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-dashboard-overlay backdrop-blur-xs flex items-center justify-center p-4 font-dashboard"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.16 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-dashboard-surface border border-dashboard-border rounded-2xl max-w-lg w-full p-6 shadow-2xl text-dashboard-text"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-dashboard-text">
              {map.boardType === 'whiteboard'
                ? 'Share Whiteboard'
                : map.boardType === 'processflow'
                ? 'Share Process Flow'
                : 'Share Mind Map'}
            </h2>
            <p className="text-xs text-dashboard-muted mt-0.5 truncate max-w-sm">
              {map.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-dashboard-muted hover:text-dashboard-text rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold text-dashboard-muted">
              Invite Link Access
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'none', label: 'Private' },
                  { id: 'viewer', label: 'View Only' },
                  { id: 'editor', label: 'Can Edit' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!isOwner || saving}
                  onClick={() => void handleShareRoleChange(opt.id)}
                  className={`px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                    map.shareRole === opt.id
                      ? 'border-dashboard-focus bg-dashboard-active text-dashboard-accent'
                      : 'border-dashboard-border bg-dashboard-bg text-dashboard-muted hover:text-dashboard-text hover:border-dashboard-border-hover'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {map.shareRole !== 'none' ? (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Board invite link"
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-dashboard-bg border border-dashboard-border rounded-xl text-dashboard-text select-all"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-dashboard-primary text-white text-xs font-semibold rounded-xl hover:bg-dashboard-primary-hover transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => void handleRotateCode()}
                    disabled={saving}
                    title="Generate a new invite code (invalidates previous link)"
                    className="p-2 border border-dashboard-border bg-dashboard-bg text-dashboard-muted hover:text-dashboard-text hover:border-dashboard-border-hover rounded-xl transition-colors cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <p className="text-xs text-dashboard-muted flex items-center gap-1.5 pt-0.5">
                <Shield className="w-3.5 h-3.5 shrink-0" />
                Only the members listed below can open this board.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-dashboard-border">
            <h3 className="text-xs font-semibold text-dashboard-muted mb-3 tabular-nums">
              Members ({map.memberIds.length}/25)
            </h3>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {map.memberIds.map((uid) => {
                const name = map.memberNames?.[uid] || 'Collaborator';
                const role = map.roles?.[uid] || 'viewer';
                const isMapOwner = uid === map.ownerId;
                const isSelf = uid === currentUid;

                return (
                  <div
                    key={uid}
                    className="flex items-center justify-between gap-3 py-2 px-3 bg-dashboard-bg rounded-xl border border-dashboard-border"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-dashboard-text truncate">
                        {name}
                        {isSelf && (
                          <span className="text-xs text-dashboard-muted font-normal ml-1.5">
                            (you)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isMapOwner ? (
                        <span className="text-xs font-medium text-dashboard-muted">
                          Owner
                        </span>
                      ) : isOwner ? (
                        <>
                          <select
                            value={role}
                            disabled={saving}
                            aria-label={`Role for ${name}`}
                            onChange={(e) =>
                              void handleRoleUpdate(
                                uid,
                                e.target.value as 'editor' | 'viewer'
                              )
                            }
                            className="text-xs bg-dashboard-surface border border-dashboard-border rounded-lg px-2 py-1 text-dashboard-text focus:outline-none focus:border-dashboard-focus"
                          >
                            <option value="editor">Editor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleRemove(uid)}
                            title="Remove access"
                            className="p-1 text-dashboard-muted hover:text-dashboard-danger-text rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : isSelf ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleRemove(uid)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-dashboard-danger-text hover:underline cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Leave</span>
                        </button>
                      ) : (
                        <span className="text-xs text-dashboard-muted">
                          {role === 'editor' ? 'Editor' : 'Viewer'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isOwner && hasActiveSharing && (
            <div className="pt-4 border-t border-dashboard-border">
              {!confirmRevokeAll ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-dashboard-border bg-dashboard-bg/70 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-dashboard-text">
                      Stop sharing this board
                    </p>
                    <p className="text-[11px] text-dashboard-muted mt-0.5">
                      Disables the invite link
                      {nonOwnerCount > 0
                        ? ` and removes ${nonOwnerCount} ${
                            nonOwnerCount === 1 ? 'collaborator' : 'collaborators'
                          }`
                        : ''}
                      .
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmRevokeAll(true)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-dashboard-danger-text/30 bg-dashboard-danger-text/10 px-3 py-1.5 text-xs font-semibold text-dashboard-danger-text transition-colors hover:bg-dashboard-danger-text/15 disabled:opacity-60 whitespace-nowrap"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>Remove sharing</span>
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-dashboard-danger-text/35 bg-dashboard-danger-text/8 p-3.5">
                  <p className="text-xs font-semibold text-dashboard-danger-text">
                    Remove all sharing & make board private?
                  </p>
                  <p className="mt-1 text-[11px] text-dashboard-muted">
                    The current invite link will stop working immediately
                    {nonOwnerCount > 0
                      ? ` and ${nonOwnerCount} ${
                          nonOwnerCount === 1 ? 'member' : 'members'
                        } will lose access and be notified`
                      : ''}
                    .
                  </p>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmRevokeAll(false)}
                      className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium text-dashboard-muted hover:text-dashboard-text"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRevokeAllSharing()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-dashboard-danger px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-dashboard-danger-hover disabled:opacity-60"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      <span>{saving ? 'Removing...' : 'Confirm remove sharing'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

