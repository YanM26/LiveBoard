import { useEffect, useState } from 'react';
import { ExternalLink, Globe, Link2, Loader2 } from 'lucide-react';
import type { CanvasThemePreset } from '../lib/canvasThemes';
import { getHostnameLabel } from '../lib/whiteboardStickers';
import type { WhiteboardItemRecord } from '../types/mindmap';

interface WhiteboardLinkCardProps {
  item: WhiteboardItemRecord;
  isLoading?: boolean;
  themePreset: CanvasThemePreset;
}

export function WhiteboardLinkCard({
  item,
  isLoading = false,
  themePreset,
}: WhiteboardLinkCardProps) {
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    setThumbFailed(false);
  }, [item.thumbnailUrl, item.url]);

  const isDarkCanvas = themePreset.mode === 'dark';
  const hostname = getHostnameLabel(item.url);
  const displaySite = item.siteName || hostname;
  const displayTitle = item.title || hostname;
  const showThumbnail = Boolean(item.thumbnailUrl && !thumbFailed);

  const cardSurface = themePreset.cardSurfaceClass;

  const iconTileClass = `${themePreset.activeClass} border ${themePreset.borderClass}`;

  const openBtnClass = `${themePreset.subSurfaceClass} border hover:bg-indigo-600 hover:text-white hover:border-indigo-600`;

  // COMPACT LINK MODE (or very short card height)
  if (item.compact || item.height < 138) {
    return (
      <div
        className={`flex h-full w-full items-center gap-3 overflow-hidden rounded-xl border px-3.5 py-2.5 transition-colors ${cardSurface}`}
      >
        <div
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconTileClass}`}
        >
          <Link2 className="size-4.5" strokeWidth={2} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate font-display text-[13px] font-semibold leading-snug">
              {displayTitle}
            </p>
            {isLoading && <Loader2 className="size-3 shrink-0 animate-spin text-indigo-500" />}
          </div>
          <p className={`mt-0.5 flex items-center gap-1 truncate text-[11px] ${themePreset.mutedTextClass}`}>
            <Globe className="size-3 shrink-0 opacity-75" />
            <span className="truncate">{hostname}</span>
          </p>
        </div>

        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={`Open ${displayTitle}`}
            title="Open link in new tab"
            className={`grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors ${openBtnClass}`}
          >
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>
    );
  }

  // THUMBNAIL / RICH LINK CARD MODE
  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-xl border transition-colors ${cardSurface}`}
    >
      {/* Visual Hero: Crisp OG Thumbnail or Vector Web Link Showcase */}
      <div
        className={`relative min-h-[96px] flex-1 overflow-hidden ${
          themePreset.id === 'sand'
            ? 'bg-gradient-to-br from-[#F7F1E4] via-[#FAF6EE] to-amber-50/70'
            : themePreset.id === 'ice'
            ? 'bg-gradient-to-br from-[#EAF2FF] via-[#F5F9FF] to-blue-50/80'
            : themePreset.id === 'midnight'
            ? 'bg-gradient-to-br from-[#0F1B36] via-[#0B1224] to-blue-950/70'
            : themePreset.id === 'charcoal'
            ? 'bg-gradient-to-br from-zinc-800/90 via-zinc-900 to-zinc-950'
            : isDarkCanvas
            ? 'bg-gradient-to-br from-slate-800/95 via-slate-900 to-indigo-950/75'
            : 'bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/80'
        }`}
      >
        {showThumbnail ? (
          <img
            src={item.thumbnailUrl}
            alt={displayTitle}
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setThumbFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4">
            <div
              className={`grid size-13 place-items-center rounded-2xl shadow-xs ${iconTileClass}`}
            >
              <Globe className="size-6" strokeWidth={1.9} />
            </div>
            <span className={`max-w-[85%] truncate text-[11px] font-medium tracking-wide ${themePreset.mutedTextClass}`}>
              {hostname}
            </span>
          </div>
        )}

        {/* Loading indicator while fetching OG thumbnail & title */}
        {isLoading && (
          <div className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-950/75 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-xs">
            <Loader2 className="size-3 animate-spin" />
            <span>Loading preview…</span>
          </div>
        )}

        {/* Direct Open Link Action */}
        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={`Open ${displayTitle}`}
            title="Open link in new tab"
            className={`absolute right-2.5 top-2.5 inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold shadow-sm backdrop-blur-md transition-colors ${openBtnClass}`}
          >
            <span>Open</span>
            <ExternalLink className="size-3" />
          </a>
        )}
      </div>

      {/* Metadata Footer */}
      <div className={`shrink-0 border-t px-3.5 py-2.5 ${themePreset.borderClass}`}>
        <div className="flex items-center gap-1.5">
          <Link2 className="size-3.5 shrink-0 text-indigo-500" strokeWidth={2.2} />
          <span className={`truncate text-[11px] font-medium ${themePreset.mutedTextClass}`}>{displaySite}</span>
        </div>

        <p className="mt-1 line-clamp-2 font-display text-[13px] font-semibold leading-snug">
          {displayTitle}
        </p>

        {item.text && item.height >= 230 && (
          <p className={`mt-1 line-clamp-2 text-[11px] leading-relaxed ${themePreset.mutedTextClass}`}>
            {item.text}
          </p>
        )}
      </div>
    </div>
  );
}
