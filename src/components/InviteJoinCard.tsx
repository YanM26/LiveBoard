import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { motion } from 'motion/react';
import { ArrowLeft, Folder, ShieldCheck } from 'lucide-react';
import {
  fetchInvitePreview,
  fetchWorkspaceInvitePreview,
  joinMapViaInvite,
  joinWorkspaceViaInvite,
} from '../lib/firestoreSync';
import type { InvitePreview, WorkspaceInvitePreview } from '../types/mindmap';
import { FlexgeBrandLockup } from './BrandLogo';

interface InviteJoinCardProps {
  user: User;
  kind: 'map' | 'workspace';
  targetId: string;
  code: string;
  onJoined: (targetId: string) => void;
  onCancel: () => void;
}

export function InviteJoinCard({
  user,
  kind,
  targetId,
  code,
  onJoined,
  onCancel,
}: InviteJoinCardProps) {
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [mapInvite, setMapInvite] = useState<InvitePreview | null>(null);
  const [workspaceInvite, setWorkspaceInvite] = useState<WorkspaceInvitePreview | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setMapInvite(null);
    setWorkspaceInvite(null);

    const req =
      kind === 'workspace'
        ? fetchWorkspaceInvitePreview(targetId, code).then((res) => {
            if (!active) return;
            if (!res) {
              setErrorMsg('This workspace invite link is invalid or was disabled by the owner.');
            } else {
              setWorkspaceInvite(res);
            }
          })
        : fetchInvitePreview(targetId, code).then((res) => {
            if (!active) return;
            if (!res) {
              setErrorMsg('This invite link is invalid or was disabled by the owner.');
            } else {
              setMapInvite(res);
            }
          });

    req
      .catch(() => {
        if (!active) return;
        setErrorMsg('Unable to validate this invite right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [kind, targetId, code]);

  const activeInvite = kind === 'workspace' ? workspaceInvite : mapInvite;

  const handleJoin = async () => {
    if (!activeInvite || joining) return;
    setJoining(true);
    setErrorMsg(null);
    try {
      if (kind === 'workspace' && workspaceInvite) {
        await joinWorkspaceViaInvite(targetId, code, user, workspaceInvite.role, {
          ownerId: workspaceInvite.ownerId,
          name: workspaceInvite.name,
        });
      } else if (mapInvite) {
        await joinMapViaInvite(targetId, code, user, mapInvite.role, {
          ownerId: mapInvite.ownerId,
          title: mapInvite.title,
        });
      }
      onJoined(targetId);
    } catch {
      setErrorMsg(
        kind === 'workspace'
          ? 'Could not join the workspace. Check whether the link is still active.'
          : 'Could not join the board. Check whether the link is still active.'
      );
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-dashboard-bg font-dashboard text-dashboard-text flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="max-w-md w-full bg-dashboard-surface border border-dashboard-border rounded-2xl p-6 shadow-2xl"
      >
        <div className="mb-5">
          <FlexgeBrandLockup size="sm" />
        </div>

        {loading ? (
          <div className="py-6 space-y-3">
            <div className="h-5 bg-dashboard-raised rounded w-3/4 animate-pulse" />
            <div className="h-4 bg-dashboard-raised rounded w-1/2 animate-pulse" />
          </div>
        ) : activeInvite ? (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-dashboard-muted">
                {kind === 'workspace' ? 'Workspace invite' : 'Board invite'}
              </p>
              <div className="flex items-center gap-2.5 mt-1.5">
                {kind === 'workspace' && workspaceInvite && (
                  <span
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-dashboard-raised border border-dashboard-border"
                    style={{ color: workspaceInvite.color }}
                  >
                    <Folder className="size-4" />
                  </span>
                )}
                <h1 className="font-display text-xl font-bold text-dashboard-text truncate">
                  {kind === 'workspace' && workspaceInvite
                    ? workspaceInvite.name
                    : mapInvite?.title}
                </h1>
              </div>
              {kind === 'workspace' && (
                <p className="text-xs text-dashboard-muted mt-1.5">
                  Joining gives you access to all boards organized inside this workspace.
                </p>
              )}
            </div>

            <div className="p-3.5 bg-dashboard-bg border border-dashboard-border rounded-xl flex items-center gap-3 text-sm text-dashboard-text">
              <ShieldCheck className="w-4 h-4 text-dashboard-accent shrink-0" />
              <span>
                Granted access:{' '}
                <strong>
                  {activeInvite.role === 'editor' ? 'Collaborative editing' : 'Read-only'}
                </strong>
              </span>
            </div>

            {errorMsg && <p className="text-sm text-dashboard-danger-text">{errorMsg}</p>}

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-dashboard-muted hover:text-dashboard-text cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => void handleJoin()}
                disabled={joining}
                className="px-5 py-2.5 bg-dashboard-primary text-white text-sm font-semibold rounded-xl hover:bg-dashboard-primary-hover transition-colors cursor-pointer disabled:opacity-60"
              >
                {joining
                  ? 'Joining...'
                  : kind === 'workspace'
                  ? 'Join Workspace'
                  : 'Join Board'}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <h1 className="font-display text-lg font-semibold text-dashboard-text">
              Invite unavailable
            </h1>
            <p className="text-sm text-dashboard-muted">{errorMsg}</p>
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-dashboard-primary text-white text-sm font-medium rounded-lg hover:bg-dashboard-primary-hover cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Go to my boards</span>
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
