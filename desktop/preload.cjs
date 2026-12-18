const { contextBridge, ipcRenderer } = require('electron');

function subscribeChannel(channel, callback) {
  if (typeof callback !== 'function') {
    return () => {};
  }
  const listener = (_event, payload) => {
    callback(payload);
  };
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

contextBridge.exposeInMainWorld('mindweaveDesktop', {
  isElectron: true,
  platform: process.platform,
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  setUnreadCount: (count) => {
    if (typeof count === 'number' && Number.isFinite(count)) {
      ipcRenderer.send('desktop:set-unread-count', Math.max(0, Math.min(999, Math.floor(count))));
    }
  },
  setFocusMode: (enabled) => {
    ipcRenderer.send('desktop:set-focus-mode', Boolean(enabled));
  },
  showNativeNotification: (payload) => {
    if (!payload || typeof payload !== 'object') return;
    ipcRenderer.send('desktop:notify', {
      id: typeof payload.id === 'string' ? payload.id.slice(0, 128) : '',
      title: typeof payload.title === 'string' ? payload.title.slice(0, 120) : 'MindWeave',
      body: typeof payload.body === 'string' ? payload.body.slice(0, 240) : '',
      targetKind: typeof payload.targetKind === 'string' ? payload.targetKind.slice(0, 32) : undefined,
      targetId: typeof payload.targetId === 'string' ? payload.targetId.slice(0, 128) : undefined,
      achievementId: typeof payload.achievementId === 'string' ? payload.achievementId.slice(0, 64) : undefined,
    });
  },
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-updates'),
  installUpdateNow: () => ipcRenderer.invoke('desktop:install-update'),
  reloadPublishedApp: () => ipcRenderer.invoke('desktop:reload-app'),
  onUpdateStatus: (callback) => subscribeChannel('desktop:update-status', callback),
  onTrayAction: (callback) => subscribeChannel('desktop:tray-action', callback),
  onNotificationClick: (callback) => subscribeChannel('desktop:notification-click', callback),
});
