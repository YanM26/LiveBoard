import { useEffect, useState, type MouseEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Check,
  Command,
  Download,
  Keyboard,
  Layers,
  MonitorDown,
  RefreshCw,
  X,
} from 'lucide-react';
import { getDesktopBridge, useWindowsReleaseMetadata } from '../hooks/useDesktopBridge';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { DesktopUpdateState } from '../types/desktop';
import { Tooltip } from './Tooltip';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'sidebar-icon' | 'compact';
  openExternalModal?: boolean;
  onExternalModalClose?: () => void;
}

export function PWAInstallButton({
  variant = 'sidebar',
  openExternalModal = false,
  onExternalModalClose,
}: PWAInstallButtonProps) {
  const { isInstalled, isNativeDesktop, isMac } = usePWAInstall();
  const release = useWindowsReleaseMetadata();
  const [showGuide, setShowGuide] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<DesktopUpdateState | null>(null);
  const [downloadedNotice, setDownloadedNotice] = useState<'started' | 'pending-release' | null>(
    null
  );

  const modalOpen = showGuide || openExternalModal;

  const closeModal = () => {
    setShowGuide(false);
    onExternalModalClose?.();
  };

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  // Hide the install trigger automatically once running in native desktop or standalone mode
  if (isInstalled && !openExternalModal) {
    return null;
  }

  const handleCheckUpdates = async () => {
    const bridge = getDesktopBridge();
    if (!bridge) return;
    setCheckingUpdate(true);
    try {
      const result = await bridge.checkForUpdates();
      setUpdateStatus(result);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleInstallNativeUpdate = async () => {
    const bridge = getDesktopBridge();
    if (!bridge) return;
    await bridge.installUpdateNow();
  };

  const modKey = isMac ? '⌘' : 'Ctrl';
  const releaseVersion = release?.version || '1.1.0';
  const downloadFilename = release?.filename || `FlexgeLiveBoard-Setup-${releaseVersion}.exe`;
  const isExeReady =
    release?.installerMode === 'exe-direct' || release?.installerMode === 'exe-remote';

  const handleDownloadClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (release && !isExeReady) {
      event.preventDefault();
      setDownloadedNotice('pending-release');
      return;
    }
    setDownloadedNotice('started');
  };

  return (
    <>
      {!isInstalled &&
        (variant === 'compact' ? (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-dashboard-border bg-dashboard-surface px-3 text-xs font-semibold text-dashboard-text transition-colors hover:border-dashboard-border-hover hover:bg-dashboard-raised"
          >
            <MonitorDown className="size-3.5 shrink-0 text-dashboard-accent" />
            <span>Windows App</span>
          </button>
        ) : variant === 'sidebar-icon' ? (
          <Tooltip
            content="Flexge Live Board for Windows"
            side="right"
            wrapperClassName="flex justify-center"
          >
            <button
              type="button"
              onClick={() => setShowGuide(true)}
              aria-label="Flexge Live Board for Windows"
              className="grid size-10 cursor-pointer place-items-center rounded-xl bg-dashboard-surface/75 text-dashboard-accent transition-colors hover:bg-dashboard-surface"
            >
              <MonitorDown className="size-4" />
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl bg-dashboard-surface/75 px-3 py-2 text-left text-xs font-semibold text-dashboard-text transition-colors hover:bg-dashboard-surface"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <MonitorDown className="size-4 shrink-0 text-dashboard-accent" />
              <span className="truncate">Windows Native App</span>
            </span>
            <span className="shrink-0 font-mono text-[10px] font-medium text-dashboard-muted">
              v{releaseVersion}
            </span>
          </button>
        ))}

      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={closeModal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-dashboard-overlay p-4 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="desktop-app-modal-title"
              className="w-full max-w-md overflow-hidden rounded-2xl border border-dashboard-border bg-dashboard-surface text-dashboard-text shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-dashboard-border px-5 py-4">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="Flexge Live Board desktop app icon"
                    width={42}
                    height={42}
                    className="size-10.5 shrink-0 rounded-xl shadow-sm"
                  />
                  <div>
                    <h2
                      id="desktop-app-modal-title"
                      className="text-base font-semibold text-dashboard-text"
                    >
                      Flexge Live Board for Windows
                    </h2>
                    <p className="text-xs text-dashboard-muted">
                      Native Electron app · v{releaseVersion} · Windows 10/11 (64-bit)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Close desktop app modal"
                  className="grid size-8 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-4 px-5 py-4">
                {/* Native Windows capabilities */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-dashboard-border bg-dashboard-bg/60 p-3">
                    <Bell className="size-4 text-dashboard-accent" />
                    <p className="mt-1.5 font-semibold text-dashboard-text">Windows notifications</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-dashboard-muted">
                      Native Action Center alerts that pause automatically in Focus Mode.
                    </p>
                  </div>
                  <div className="rounded-xl border border-dashboard-border bg-dashboard-bg/60 p-3">
                    <Layers className="size-4 text-dashboard-accent" />
                    <p className="mt-1.5 font-semibold text-dashboard-text">System tray icon</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-dashboard-muted">
                      Create boards, toggle Focus Mode, and track unread count from the tray.
                    </p>
                  </div>
                  <div className="rounded-xl border border-dashboard-border bg-dashboard-bg/60 p-3">
                    <RefreshCw className="size-4 text-dashboard-accent" />
                    <p className="mt-1.5 font-semibold text-dashboard-text">Auto-synced releases</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-dashboard-muted">
                      Syncs with every publication automatically plus native .exe updates.
                    </p>
                  </div>
                  <div className="rounded-xl border border-dashboard-border bg-dashboard-bg/60 p-3">
                    <Command className="size-4 text-dashboard-accent" />
                    <p className="mt-1.5 font-semibold text-dashboard-text">Dedicated window</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-dashboard-muted">
                      Runs natively without browser tabs, with fast {modKey}+K navigation.
                    </p>
                  </div>
                </div>

                {isNativeDesktop ? (
                  <div className="space-y-2.5 rounded-xl border border-dashboard-border bg-dashboard-bg/60 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-dashboard-text">
                          Native Windows App Active
                        </p>
                        <p className="mt-0.5 text-[11px] text-dashboard-muted">
                          {updateStatus?.message || 'Synced with the latest Flexge Live Board release.'}
                        </p>
                      </div>
                      {updateStatus?.status === 'downloaded' ? (
                        <button
                          type="button"
                          onClick={() => void handleInstallNativeUpdate()}
                          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-dashboard-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-dashboard-primary-hover"
                        >
                          <RefreshCw className="size-3.5" />
                          <span>Restart</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCheckUpdates()}
                          disabled={checkingUpdate}
                          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-dashboard-border bg-dashboard-surface px-3 text-xs font-semibold text-dashboard-text transition-colors hover:bg-dashboard-raised disabled:opacity-60"
                        >
                          <RefreshCw className={`size-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                          <span>{checkingUpdate ? 'Checking...' : 'Check updates'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <a
                      href="/api/desktop/download/windows"
                      download={downloadFilename}
                      onClick={handleDownloadClick}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-dashboard-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-dashboard-primary-hover"
                    >
                      <Download className="size-4 shrink-0" />
                      <span>Download Windows Installer (.exe) · v{releaseVersion}</span>
                    </a>

                    {downloadedNotice && (
                      <div
                        role="status"
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed ${
                          downloadedNotice === 'started'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-dashboard-border bg-dashboard-bg/70 text-dashboard-muted'
                        }`}
                      >
                        <Check className="mt-0.5 size-4 shrink-0 text-dashboard-accent" />
                        <span>
                          {downloadedNotice === 'started'
                            ? `Downloading ${downloadFilename}. Run the installer to set up Flexge Live Board on Windows with automatic updates.`
                            : 'The Windows .exe installer will be available automatically as soon as the GitHub Release URL is configured in the environment.'}
                        </span>
                      </div>
                    )}

                    <p className="text-[11px] leading-relaxed text-dashboard-muted">
                      Prefer working online? Keep using Flexge Live Board right here in your browser — lessons and updates stay synced across both.
                    </p>
                  </div>
                )}

                {/* Desktop Shortcuts Cheat Sheet */}
                <div className="flex items-center justify-between gap-2 border-t border-dashboard-border pt-3 text-[11px] text-dashboard-muted">
                  <span className="inline-flex items-center gap-1.5 font-medium text-dashboard-text">
                    <Keyboard className="size-3.5 text-dashboard-accent" />
                    <span>Shortcuts</span>
                  </span>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    <span>{modKey}+K Switch</span>
                    <span>{modKey}+\ Sidebar</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
