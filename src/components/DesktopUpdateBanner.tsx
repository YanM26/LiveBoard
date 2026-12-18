import { AnimatePresence, motion } from 'motion/react';
import { Download, RefreshCw, X } from 'lucide-react';
import type { DesktopUpdateState } from '../types/desktop';

interface DesktopUpdateBannerProps {
  focusMode: boolean;
  nativeUpdateState: DesktopUpdateState;
  publicationUpdateAvailable: boolean;
  onInstallNativeUpdate: () => void;
  onApplyPublicationUpdate: () => void;
  onDismissPublicationUpdate: () => void;
}

export function DesktopUpdateBanner({
  focusMode,
  nativeUpdateState,
  publicationUpdateAvailable,
  onInstallNativeUpdate,
  onApplyPublicationUpdate,
  onDismissPublicationUpdate,
}: DesktopUpdateBannerProps) {
  // Never interrupt the user while Focus Mode is active
  if (focusMode) {
    return null;
  }

  const showNativeDownloaded = nativeUpdateState.status === 'downloaded';
  const showNativeDownloading = nativeUpdateState.status === 'downloading';
  const showPublicationUpdate = !showNativeDownloaded && !showNativeDownloading && publicationUpdateAvailable;

  const isVisible = showNativeDownloaded || showNativeDownloading || showPublicationUpdate;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.aside
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.16 }}
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-40 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-dashboard-border bg-dashboard-surface text-dashboard-text shadow-2xl"
        >
          <div className="flex items-start gap-3 p-3.5">
            <div className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-dashboard-active text-dashboard-accent">
              {showNativeDownloaded || showNativeDownloading ? (
                <Download className="size-4" aria-hidden="true" />
              ) : (
                <RefreshCw className="size-4" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              {showNativeDownloaded ? (
                <>
                  <p className="text-xs font-semibold text-dashboard-text">
                    Flexge Live Board v{nativeUpdateState.version} ready
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-dashboard-muted">
                    Restart the Windows app to apply the latest native desktop update.
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onInstallNativeUpdate}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-dashboard-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-dashboard-primary-hover"
                    >
                      <RefreshCw className="size-3.5" aria-hidden="true" />
                      <span>Restart &amp; Update</span>
                    </button>
                  </div>
                </>
              ) : showNativeDownloading ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-dashboard-text">
                      Downloading Windows update
                    </p>
                    <span className="font-mono text-[11px] font-medium tabular-nums text-dashboard-muted">
                      {Math.round(nativeUpdateState.progress)}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-dashboard-bg">
                    <div
                      className="h-full rounded-full bg-dashboard-primary transition-all duration-200"
                      style={{ width: `${Math.max(4, Math.min(100, nativeUpdateState.progress))}%` }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold text-dashboard-text">
                    New Flexge Live Board update available
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-dashboard-muted">
                    A new version was just published. Refresh to sync the latest updates.
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onApplyPublicationUpdate}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-dashboard-primary px-3 text-xs font-semibold text-white transition-colors hover:bg-dashboard-primary-hover"
                    >
                      <RefreshCw className="size-3.5" aria-hidden="true" />
                      <span>Sync now</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDismissPublicationUpdate}
                      className="inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
                    >
                      Later
                    </button>
                  </div>
                </>
              )}
            </div>

            {showPublicationUpdate && (
              <button
                type="button"
                onClick={onDismissPublicationUpdate}
                aria-label="Dismiss update notification"
                className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-dashboard-muted transition-colors hover:bg-dashboard-raised hover:text-dashboard-text"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
