import { memo, useMemo } from 'react';
import { useViewport } from '@xyflow/react';
import { useStore, type StoreApi } from 'zustand';
import type { RemoteCursorPositions } from '../hooks/useCollaboration';
import { getAvatarDisplacements } from '../lib/avatarCollision';
import { defaultPixelAvatar } from '../lib/pixelAvatar';
import type { CollaboratorPresence } from '../types/mindmap';
import { PixelAvatar } from './PixelAvatar';

interface LiveCursorsOverlayProps {
  remoteUsers: CollaboratorPresence[];
  cursorStore: StoreApi<RemoteCursorPositions>;
}

function RemoteAvatar({ user }: { user: CollaboratorPresence }) {
  const fallback = useMemo(() => defaultPixelAvatar(user.uid), [user.uid]);
  return <PixelAvatar avatar={user.avatar ?? fallback} size={34} circular trackPointer={false} />;
}

export const LiveCursorsOverlay = memo(function LiveCursorsOverlay({
  remoteUsers,
  cursorStore,
}: LiveCursorsOverlayProps) {
  const { x: vpX, y: vpY, zoom } = useViewport();
  const remoteCursors = useStore(cursorStore);

  if (!remoteUsers.length) return null;

  const peers = remoteUsers.flatMap((user) => {
    const cursor = remoteCursors.get(user.clientId);
    return cursor
      ? [
          {
            id: user.clientId,
            x: cursor.x * zoom + vpX,
            y: cursor.y * zoom + vpY,
            user,
          },
        ]
      : [];
  });

  if (!peers.length) return null;

  const offsets = getAvatarDisplacements(peers);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden="true">
      {peers.map(({ id, x, y, user }) => {
        const offset = offsets.get(id);
        return (
          <div
            key={id}
            className="absolute left-0 top-0 transition-transform duration-75 ease-out motion-reduce:transition-none"
            style={{ transform: `translate3d(${x}px, ${y}px, 0)` }}
          >
            <svg
              width="17"
              height="20"
              viewBox="0 0 17 20"
              fill="none"
              className="absolute -left-px -top-px drop-shadow-sm"
            >
              <path
                d="M1 1L15.5 8L8.5 10L5.5 17.5Z"
                fill={user.color}
                stroke="#fff"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <div
              className="absolute left-3 top-3 transition-transform duration-150 ease-out motion-reduce:transition-none"
              style={{ transform: `translate3d(${offset?.x ?? 0}px, ${offset?.y ?? 0}px, 0)` }}
            >
              <div
                className="flex w-fit items-center justify-center overflow-hidden rounded-full border-2 bg-slate-100/95 shadow-md dark:bg-slate-900/95"
                style={{ borderColor: user.color }}
              >
                <RemoteAvatar user={user} />
              </div>
              <span className="block w-max max-w-40 truncate rounded-md bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold leading-tight text-white shadow-sm">
                {user.displayName}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
});
