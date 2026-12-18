const { app, BrowserWindow, Menu, Notification, Tray, ipcMain, nativeImage, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

const DEFAULT_APP_URL =
  'https://ais-pre-tsbczolpoboj4x5e5jt2zy-64793905690.us-west2.run.app';
const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

function resolveSafeHttpsOrLocalUrl(rawUrl, fallbackUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return fallbackUrl;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    const isLocalhost =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol === 'https:' || isLocalhost) {
      return parsed.toString().replace(/\/+$/, '');
    }
  } catch {
    // Fall back to default URL
  }
  return fallbackUrl;
}

const APP_URL = resolveSafeHttpsOrLocalUrl(process.env.MINDWEAVE_APP_URL, DEFAULT_APP_URL);
const UPDATE_FEED_URL = resolveSafeHttpsOrLocalUrl(
  process.env.MINDWEAVE_UPDATE_URL,
  `${APP_URL}/api/desktop/updates/win`
);

// Required on Windows 10/11 so native notifications show the MindWeave identity in Action Center
app.setAppUserModelId('app.mindweave.desktop');

let mainWindow = null;
let tray = null;
let isQuitting = false;
let unreadCount = 0;
let focusModeEnabled = false;
let shownTrayHint = false;
let updateCheckTimer = null;
let lastUpdateState = {
  status: 'idle',
  version: app.getVersion(),
  progress: 0,
  message: '',
};

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

function resolveAppIconPath() {
  const candidates = [
    path.join(process.resourcesPath || '', 'tray-icon.png'),
    path.join(__dirname, 'tray-icon.png'),
    path.join(__dirname, '..', 'public', 'pwa-192x192.png'),
    path.join(__dirname, '..', 'public', 'pwa-512x512.png'),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function createAppIcon(size) {
  const iconPath = resolveAppIconPath();
  if (!iconPath) {
    return nativeImage.createEmpty();
  }
  const image = nativeImage.createFromPath(iconPath);
  if (image.isEmpty()) {
    return image;
  }
  return size ? image.resize({ width: size, height: size, quality: 'best' }) : image;
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isAllowedAuthPopup(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'accounts.google.com' ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.web.app') ||
      host === 'apis.google.com'
    );
  } catch {
    return false;
  }
}

function showAndFocusWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function emitToRenderer(channel, payload) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send(channel, payload);
}

function setUpdateState(nextState) {
  lastUpdateState = {
    ...lastUpdateState,
    ...nextState,
  };
  emitToRenderer('desktop:update-status', lastUpdateState);
  updateTrayMenu();
}

function getTrayTooltip() {
  if (focusModeEnabled) {
    return unreadCount > 0
      ? `MindWeave — Focus Mode (${unreadCount} unread)`
      : 'MindWeave — Focus Mode active';
  }
  if (unreadCount > 0) {
    return unreadCount === 1
      ? 'MindWeave — 1 unread notification'
      : `MindWeave — ${unreadCount} unread notifications`;
  }
  return 'MindWeave Desktop';
}

function updateTrayMenu() {
  if (!tray) return;
  tray.setToolTip(getTrayTooltip());

  const updateMenuLabel =
    lastUpdateState.status === 'downloaded'
      ? `Restart to install v${lastUpdateState.version}`
      : lastUpdateState.status === 'downloading'
      ? `Downloading update (${Math.round(lastUpdateState.progress || 0)}%)...`
      : 'Check for updates';

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open MindWeave',
      click: () => showAndFocusWindow(),
    },
    { type: 'separator' },
    {
      label: 'New Mind Map',
      click: () => {
        showAndFocusWindow();
        emitToRenderer('desktop:tray-action', { action: 'new-mindmap' });
      },
    },
    {
      label: 'New Whiteboard',
      click: () => {
        showAndFocusWindow();
        emitToRenderer('desktop:tray-action', { action: 'new-whiteboard' });
      },
    },
    { type: 'separator' },
    {
      label: 'Focus Mode (silence alerts)',
      type: 'checkbox',
      checked: focusModeEnabled,
      click: () => {
        focusModeEnabled = !focusModeEnabled;
        updateTrayMenu();
        emitToRenderer('desktop:tray-action', {
          action: 'toggle-focus-mode',
          enabled: focusModeEnabled,
        });
      },
    },
    {
      label: updateMenuLabel,
      enabled: lastUpdateState.status !== 'downloading',
      click: () => {
        if (lastUpdateState.status === 'downloaded' && autoUpdater) {
          isQuitting = true;
          autoUpdater.quitAndInstall(false, true);
          return;
        }
        void checkForNativeUpdates(true);
      },
    },
    { type: 'separator' },
    {
      label: 'Quit MindWeave',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function createSystemTray() {
  if (tray) return;
  const trayIcon = createAppIcon(process.platform === 'win32' ? 16 : 22);
  tray = new Tray(trayIcon);
  updateTrayMenu();

  tray.on('click', () => {
    showAndFocusWindow();
  });
  tray.on('double-click', () => {
    showAndFocusWindow();
  });
}

function showWindowsNativeNotification(payload) {
  if (!Notification.isSupported()) return;
  if (focusModeEnabled) return;

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim().slice(0, 120)
      : 'MindWeave';
  const body =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body.trim().slice(0, 240)
      : '';

  const notification = new Notification({
    title,
    body,
    icon: resolveAppIconPath() || undefined,
    silent: false,
  });

  notification.on('click', () => {
    showAndFocusWindow();
    emitToRenderer('desktop:notification-click', {
      id: typeof payload.id === 'string' ? payload.id.slice(0, 128) : '',
      targetKind:
        payload.targetKind === 'map' ||
        payload.targetKind === 'workspace' ||
        payload.targetKind === 'achievement'
          ? payload.targetKind
          : undefined,
      targetId:
        typeof payload.targetId === 'string' && VALID_ID_REGEX.test(payload.targetId)
          ? payload.targetId
          : undefined,
      achievementId:
        typeof payload.achievementId === 'string' && VALID_ID_REGEX.test(payload.achievementId)
          ? payload.achievementId
          : undefined,
    });
  });

  notification.show();
}

function setupAutoUpdater() {
  if (!autoUpdater || !app.isPackaged) {
    return;
  }

  try {
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.setFeedURL({
      provider: 'generic',
      url: UPDATE_FEED_URL,
      channel: 'latest',
    });

    autoUpdater.on('checking-for-update', () => {
      setUpdateState({ status: 'checking', message: 'Checking for desktop updates...' });
    });

    autoUpdater.on('update-available', (info) => {
      setUpdateState({
        status: 'available',
        version: info?.version || app.getVersion(),
        progress: 0,
        message: `Downloading MindWeave v${info?.version || ''}...`,
      });
    });

    autoUpdater.on('update-not-available', () => {
      setUpdateState({
        status: 'up-to-date',
        version: app.getVersion(),
        progress: 0,
        message: 'MindWeave Desktop is up to date.',
      });
    });

    autoUpdater.on('download-progress', (progressObj) => {
      setUpdateState({
        status: 'downloading',
        progress: Math.max(0, Math.min(100, Number(progressObj?.percent) || 0)),
        message: 'Downloading Windows update in background...',
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      const nextVersion = info?.version || app.getVersion();
      setUpdateState({
        status: 'downloaded',
        version: nextVersion,
        progress: 100,
        message: `MindWeave v${nextVersion} is ready to install.`,
      });

      if (!focusModeEnabled && Notification.isSupported()) {
        const notice = new Notification({
          title: 'MindWeave update ready',
          body: `Version ${nextVersion} downloaded. Click to restart and apply.`,
          icon: resolveAppIconPath() || undefined,
        });
        notice.on('click', () => {
          isQuitting = true;
          autoUpdater.quitAndInstall(false, true);
        });
        notice.show();
      }
    });

    autoUpdater.on('error', (err) => {
      setUpdateState({
        status: 'error',
        message: err instanceof Error ? err.message.slice(0, 180) : 'Update check failed.',
      });
    });
  } catch (err) {
    console.error('Failed to configure autoUpdater:', err);
  }
}

async function checkForNativeUpdates(manual = false) {
  if (!autoUpdater || !app.isPackaged) {
    const devState = {
      status: 'up-to-date',
      version: app.getVersion(),
      progress: 0,
      message: manual
        ? 'Connected to live MindWeave publication.'
        : '',
    };
    setUpdateState(devState);
    return devState;
  }

  try {
    await autoUpdater.checkForUpdates();
    return lastUpdateState;
  } catch (err) {
    const errState = {
      status: 'error',
      version: app.getVersion(),
      progress: 0,
      message: err instanceof Error ? err.message.slice(0, 180) : 'Unable to check updates.',
    };
    setUpdateState(errState);
    return errState;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: 'MindWeave',
    icon: resolveAppIconPath() || undefined,
    backgroundColor: '#090d16',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.loadURL(APP_URL);

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (validatedURL && validatedURL.startsWith('file://')) return;
    mainWindow.loadFile(path.join(__dirname, 'offline.html'));
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedAuthPopup(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (isSafeExternalUrl(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      event.preventDefault();
      mainWindow.hide();

      if (!shownTrayHint && !focusModeEnabled && Notification.isSupported()) {
        shownTrayHint = true;
        const trayNotice = new Notification({
          title: 'MindWeave is running in the tray',
          body: 'You will keep receiving board notifications and automatic updates.',
          icon: resolveAppIconPath() || undefined,
          silent: true,
        });
        trayNotice.show();
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers() {
  ipcMain.handle('desktop:get-info', () => ({
    version: app.getVersion(),
    platform: process.platform,
    appUrl: APP_URL,
    updateFeedUrl: UPDATE_FEED_URL,
    isPackaged: app.isPackaged,
    updateState: lastUpdateState,
  }));

  ipcMain.on('desktop:set-unread-count', (_event, count) => {
    if (typeof count !== 'number' || !Number.isFinite(count)) return;
    unreadCount = Math.max(0, Math.min(999, Math.floor(count)));
    updateTrayMenu();
  });

  ipcMain.on('desktop:set-focus-mode', (_event, enabled) => {
    focusModeEnabled = Boolean(enabled);
    updateTrayMenu();
  });

  ipcMain.on('desktop:notify', (_event, payload) => {
    if (!payload || typeof payload !== 'object') return;
    const isWindowFocused = Boolean(
      mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && mainWindow.isFocused()
    );
    if (!isWindowFocused) {
      showWindowsNativeNotification(payload);
    }
  });

  ipcMain.handle('desktop:check-updates', async () => {
    return checkForNativeUpdates(true);
  });

  ipcMain.handle('desktop:install-update', () => {
    if (autoUpdater && lastUpdateState.status === 'downloaded') {
      isQuitting = true;
      autoUpdater.quitAndInstall(false, true);
      return true;
    }
    return false;
  });

  ipcMain.handle('desktop:reload-app', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    await mainWindow.loadURL(APP_URL);
    return true;
  });
}

app.on('second-instance', () => {
  showAndFocusWindow();
});

app.whenReady().then(() => {
  registerIpcHandlers();
  createSystemTray();
  createWindow();
  setupAutoUpdater();

  if (app.isPackaged) {
    setTimeout(() => {
      void checkForNativeUpdates(false);
    }, 10_000);
    updateCheckTimer = setInterval(() => {
      void checkForNativeUpdates(false);
    }, UPDATE_CHECK_INTERVAL_MS);
  }

  app.on('activate', () => {
    showAndFocusWindow();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  if (updateCheckTimer) {
    clearInterval(updateCheckTimer);
    updateCheckTimer = null;
  }
});

app.on('window-all-closed', () => {
  if (isQuitting && process.platform !== 'darwin') {
    app.quit();
  }
});
