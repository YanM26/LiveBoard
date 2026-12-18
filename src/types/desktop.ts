export type DesktopUpdateStatusKind =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'up-to-date'
  | 'error';

export interface DesktopUpdateState {
  status: DesktopUpdateStatusKind;
  version: string;
  progress: number;
  message: string;
}

export interface DesktopAppInfo {
  version: string;
  platform: string;
  appUrl: string;
  updateFeedUrl: string;
  isPackaged: boolean;
  updateState?: DesktopUpdateState;
}

export interface DesktopNotificationPayload {
  id: string;
  title: string;
  body: string;
  targetKind?: 'map' | 'workspace' | 'achievement';
  targetId?: string;
  achievementId?: string;
}

export interface DesktopNotificationClickPayload {
  id: string;
  targetKind?: 'map' | 'workspace' | 'achievement';
  targetId?: string;
  achievementId?: string;
}

export interface DesktopTrayActionPayload {
  action: 'new-mindmap' | 'new-whiteboard' | 'toggle-focus-mode' | 'check-updates';
  enabled?: boolean;
}

export interface PublicationVersionInfo {
  publicationId: string;
  desktopVersion: string;
  publishedAt: string;
  channel: 'stable';
}

export interface WindowsReleaseMetadata {
  platform: 'windows';
  version: string;
  publicationId: string;
  publishedAt: string;
  installerMode: 'exe-direct' | 'exe-remote' | 'unavailable';
  filename: string;
  sizeBytes: number | null;
  downloadUrl: string;
  updateFeedUrl: string;
  arch: 'x64';
  requirements: string;
}

export interface MindWeaveDesktopBridge {
  isElectron: boolean;
  platform: string;
  getInfo: () => Promise<DesktopAppInfo>;
  setUnreadCount: (count: number) => void;
  setFocusMode: (enabled: boolean) => void;
  showNativeNotification: (payload: DesktopNotificationPayload) => void;
  checkForUpdates: () => Promise<DesktopUpdateState>;
  installUpdateNow: () => Promise<boolean>;
  reloadPublishedApp: () => Promise<boolean>;
  onUpdateStatus: (callback: (state: DesktopUpdateState) => void) => () => void;
  onTrayAction: (callback: (payload: DesktopTrayActionPayload) => void) => () => void;
  onNotificationClick: (
    callback: (payload: DesktopNotificationClickPayload) => void
  ) => () => void;
}

declare global {
  interface Window {
    mindweaveDesktop?: MindWeaveDesktopBridge;
  }
}
