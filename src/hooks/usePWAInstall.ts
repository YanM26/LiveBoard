import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type DesktopPlatform = 'macos' | 'windows' | 'linux' | 'ios' | 'android';

// Module-level singleton capture so we never miss `beforeinstallprompt` before components mount
let capturedPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

function notifyPromptListeners() {
  for (const listener of promptListeners) {
    listener();
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    capturedPrompt = event as BeforeInstallPromptEvent;
    notifyPromptListeners();
  });

  window.addEventListener('appinstalled', () => {
    capturedPrompt = null;
    notifyPromptListeners();
  });
}

function detectNativeDesktop(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.mindweaveDesktop?.isElectron);
}

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    detectNativeDesktop() ||
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectPlatform(): DesktopPlatform {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'ios';
  if (/android/.test(ua)) return 'android';
  if (/mac os x|macintosh/.test(ua)) return 'macos';
  if (/linux/.test(ua)) return 'linux';
  return 'windows';
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => capturedPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => detectStandalone());
  const [platform] = useState<DesktopPlatform>(() => detectPlatform());
  const [isEmbedded] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const syncPrompt = () => {
      setDeferredPrompt(capturedPrompt);
      if (!capturedPrompt && detectStandalone()) {
        setIsInstalled(true);
      }
    };

    promptListeners.add(syncPrompt);

    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const overlayMedia = window.matchMedia('(display-mode: window-controls-overlay)');
    const handleDisplayModeChange = () => {
      setIsInstalled(detectStandalone());
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    standaloneMedia.addEventListener('change', handleDisplayModeChange);
    overlayMedia.addEventListener('change', handleDisplayModeChange);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      promptListeners.delete(syncPrompt);
      standaloneMedia.removeEventListener('change', handleDisplayModeChange);
      overlayMedia.removeEventListener('change', handleDisplayModeChange);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    const promptEvent = deferredPrompt || capturedPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      capturedPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      notifyPromptListeners();
      return true;
    }
    return false;
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isNativeDesktop: detectNativeDesktop(),
    isIOS: platform === 'ios',
    isMac: platform === 'macos',
    platform,
    isEmbedded,
    install,
  };
}
