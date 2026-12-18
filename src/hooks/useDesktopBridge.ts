import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  DesktopAppInfo,
  DesktopNotificationClickPayload,
  DesktopNotificationPayload,
  DesktopTrayActionPayload,
  DesktopUpdateState,
  PublicationVersionInfo,
  WindowsReleaseMetadata,
} from '../types/desktop';

const PUBLICATION_POLL_INTERVAL_MS = 3 * 60 * 1000;

export function getDesktopBridge() {
  if (typeof window === 'undefined') return null;
  return window.mindweaveDesktop?.isElectron ? window.mindweaveDesktop : null;
}

interface UseDesktopBridgeOptions {
  unreadCount: number;
  focusMode: boolean;
  onTrayAction?: (payload: DesktopTrayActionPayload) => void;
  onNotificationClick?: (payload: DesktopNotificationClickPayload) => void;
}

export function useDesktopBridge({
  unreadCount,
  focusMode,
  onTrayAction,
  onNotificationClick,
}: UseDesktopBridgeOptions) {
  const bridge = getDesktopBridge();
  const isNativeDesktop = Boolean(bridge);
  const isWindowsDesktop = Boolean(bridge && bridge.platform === 'win32');

  const [desktopInfo, setDesktopInfo] = useState<DesktopAppInfo | null>(null);
  const [nativeUpdateState, setNativeUpdateState] = useState<DesktopUpdateState>({
    status: 'idle',
    version: '1.1.0',
    progress: 0,
    message: '',
  });
  const [activePublicationId, setActivePublicationId] = useState<string | null>(null);
  const [latestPublication, setLatestPublication] = useState<PublicationVersionInfo | null>(null);
  const [publicationUpdateDismissed, setPublicationUpdateDismissed] = useState(false);

  const initialPublicationIdRef = useRef<string | null>(null);
  const onTrayActionRef = useRef(onTrayAction);
  const onNotificationClickRef = useRef(onNotificationClick);
  onTrayActionRef.current = onTrayAction;
  onNotificationClickRef.current = onNotificationClick;

  // Hydrate native Electron metadata & subscribe to IPC events
  useEffect(() => {
    if (!bridge) return;
    let active = true;

    void bridge
      .getInfo()
      .then((info) => {
        if (!active) return;
        setDesktopInfo(info);
        if (info.updateState) {
          setNativeUpdateState(info.updateState);
        } else {
          setNativeUpdateState((prev) => ({ ...prev, version: info.version }));
        }
      })
      .catch(() => {
        // Ignore bridge init errors
      });

    const unsubUpdate = bridge.onUpdateStatus((state) => {
      setNativeUpdateState(state);
    });
    const unsubTray = bridge.onTrayAction((payload) => {
      onTrayActionRef.current?.(payload);
    });
    const unsubNotifyClick = bridge.onNotificationClick((payload) => {
      onNotificationClickRef.current?.(payload);
    });

    return () => {
      active = false;
      unsubUpdate();
      unsubTray();
      unsubNotifyClick();
    };
  }, [bridge]);

  // Sync unread notification count and Focus Mode with Windows System Tray
  useEffect(() => {
    if (!bridge) return;
    bridge.setUnreadCount(unreadCount);
  }, [bridge, unreadCount]);

  useEffect(() => {
    if (!bridge) return;
    bridge.setFocusMode(focusMode);
  }, [bridge, focusMode]);

  // Check active publication version so native Windows app & open tabs sync with every publication
  const checkPublicationVersion = useCallback(async () => {
    try {
      const response = await fetch('/api/desktop/publication-version', {
        cache: 'no-store',
      });
      if (!response.ok) return null;
      const data = (await response.json()) as PublicationVersionInfo;
      if (!data || typeof data.publicationId !== 'string') return null;

      if (!initialPublicationIdRef.current) {
        initialPublicationIdRef.current = data.publicationId;
        setActivePublicationId(data.publicationId);
        setLatestPublication(data);
        return data;
      }

      setLatestPublication(data);
      if (data.publicationId !== initialPublicationIdRef.current) {
        setPublicationUpdateDismissed(false);
      }
      return data;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    void checkPublicationVersion();

    const interval = window.setInterval(() => {
      void checkPublicationVersion();
    }, PUBLICATION_POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkPublicationVersion();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [checkPublicationVersion]);

  const sendNativeNotification = useCallback(
    (payload: DesktopNotificationPayload) => {
      if (!bridge) return;
      bridge.showNativeNotification(payload);
    },
    [bridge]
  );

  const checkForUpdates = useCallback(async () => {
    await checkPublicationVersion();
    if (!bridge) return null;
    try {
      const state = await bridge.checkForUpdates();
      setNativeUpdateState(state);
      return state;
    } catch {
      return null;
    }
  }, [bridge, checkPublicationVersion]);

  const installNativeUpdate = useCallback(async () => {
    if (!bridge) return false;
    return bridge.installUpdateNow();
  }, [bridge]);

  const applyPublicationUpdate = useCallback(async () => {
    if (bridge) {
      await bridge.reloadPublishedApp();
      return;
    }
    window.location.reload();
  }, [bridge]);

  const publicationUpdateAvailable = Boolean(
    activePublicationId &&
      latestPublication &&
      latestPublication.publicationId !== activePublicationId &&
      !publicationUpdateDismissed
  );

  return {
    isNativeDesktop,
    isWindowsDesktop,
    desktopInfo,
    nativeUpdateState,
    publicationUpdateAvailable,
    latestPublication,
    dismissPublicationUpdate: () => setPublicationUpdateDismissed(true),
    sendNativeNotification,
    checkForUpdates,
    installNativeUpdate,
    applyPublicationUpdate,
  };
}

export function useWindowsReleaseMetadata(): WindowsReleaseMetadata | null {
  const [release, setRelease] = useState<WindowsReleaseMetadata | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/desktop/release', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WindowsReleaseMetadata | null) => {
        if (active && data && typeof data.version === 'string') {
          setRelease(data);
        }
      })
      .catch(() => {
        // Ignore release metadata fetch failures
      });
    return () => {
      active = false;
    };
  }, []);

  return release;
}
