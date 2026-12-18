import { assertSafeExternalUrl, safeFetchExternal } from './importMap.ts';

export interface LinkPreviewMetadata {
  url: string;
  hostname: string;
  title: string;
  description?: string;
  siteName?: string;
  thumbnailUrl?: string;
  faviconUrl: string;
}

const MAX_PREVIEW_HTML_BYTES = 512 * 1024;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function getAttributeValue(tag: string, attrName: string): string | null {
  const regex = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + '`' + `]+))`, 'i');
  const match = tag.match(regex);
  if (!match) return null;
  const raw = match[1] ?? match[2] ?? match[3] ?? '';
  return decodeHtmlEntities(raw);
}

function extractMetaMap(headHtml: string): Map<string, string> {
  const map = new Map<string, string>();
  const metaTags = headHtml.match(/<meta\b[^>]*>/gi) || [];

  for (const tag of metaTags) {
    const key = (getAttributeValue(tag, 'property') || getAttributeValue(tag, 'name') || '').toLowerCase();
    const content = getAttributeValue(tag, 'content');
    if (key && content && !map.has(key)) {
      map.set(key, content);
    }
  }
  return map;
}

function extractIconHref(headHtml: string): string | null {
  const linkTags = headHtml.match(/<link\b[^>]*>/gi) || [];
  let fallbackHref: string | null = null;

  for (const tag of linkTags) {
    const rel = (getAttributeValue(tag, 'rel') || '').toLowerCase();
    const href = getAttributeValue(tag, 'href');
    if (!href) continue;

    if (rel.includes('apple-touch-icon')) {
      return href;
    }
    if (!fallbackHref && (rel.includes('icon') || rel.includes('shortcut'))) {
      fallbackHref = href;
    }
  }
  return fallbackHref;
}

async function resolveSafeExternalAsset(rawHref: string | null | undefined, baseUrl: URL): Promise<string | undefined> {
  if (!rawHref || !rawHref.trim()) return undefined;
  try {
    const resolved = new URL(rawHref.trim(), baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return undefined;
    }
    await assertSafeExternalUrl(resolved.toString());
    return resolved.toString().slice(0, 1000);
  } catch {
    return undefined;
  }
}

function buildFaviconServiceUrl(hostname: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=128`;
}

export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreviewMetadata> {
  const safeUrl = await assertSafeExternalUrl(rawUrl);
  const cleanHost = safeUrl.hostname.replace(/^www\./i, '');
  const fallbackFavicon = buildFaviconServiceUrl(safeUrl.hostname);

  const fallback: LinkPreviewMetadata = {
    url: safeUrl.toString().slice(0, 1000),
    hostname: cleanHost,
    title: cleanHost,
    siteName: cleanHost,
    faviconUrl: fallbackFavicon,
  };

  try {
    const fetched = await safeFetchExternal(
      safeUrl.toString(),
      {
        Accept: 'text/html,application/xhtml+xml,image/*;q=0.5,*/*;q=0.2',
      },
      MAX_PREVIEW_HTML_BYTES
    );

    const finalHost = fetched.finalUrl.hostname.replace(/^www\./i, '');
    const finalFaviconFallback = buildFaviconServiceUrl(fetched.finalUrl.hostname);

    if (fetched.status >= 400) {
      return {
        ...fallback,
        url: fetched.finalUrl.toString().slice(0, 1000),
        hostname: finalHost,
        title: finalHost,
        siteName: finalHost,
        faviconUrl: finalFaviconFallback,
      };
    }

    // If the link itself is an image, use it directly as thumbnail
    if (fetched.contentType.startsWith('image/')) {
      const imgUrl = fetched.finalUrl.toString().slice(0, 1000);
      return {
        url: imgUrl,
        hostname: finalHost,
        title: decodeURIComponent(fetched.finalUrl.pathname.split('/').filter(Boolean).pop() || finalHost).slice(0, 160),
        siteName: finalHost,
        thumbnailUrl: imgUrl,
        faviconUrl: finalFaviconFallback,
      };
    }

    if (!fetched.contentType.includes('text/html') && !fetched.contentType.includes('application/xhtml')) {
      return {
        ...fallback,
        url: fetched.finalUrl.toString().slice(0, 1000),
        hostname: finalHost,
        title: finalHost,
        siteName: finalHost,
        faviconUrl: finalFaviconFallback,
      };
    }

    const html = fetched.body.toString('utf8');
    // Only inspect up to </head> (or first 96KB) to stay fast and safe
    const headEndIdx = html.search(/<\/head>/i);
    const headSlice = headEndIdx > 0 ? html.slice(0, Math.min(headEndIdx + 7, 96_000)) : html.slice(0, 96_000);

    const meta = extractMetaMap(headSlice);
    const titleMatch = headSlice.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const htmlTitle = titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, '')) : '';

    const title = (
      meta.get('og:title') ||
      meta.get('twitter:title') ||
      htmlTitle ||
      finalHost
    ).slice(0, 160);

    const description = (
      meta.get('og:description') ||
      meta.get('twitter:description') ||
      meta.get('description') ||
      ''
    ).slice(0, 280);

    const siteName = (meta.get('og:site_name') || finalHost).slice(0, 80);

    const rawThumb =
      meta.get('og:image:secure_url') ||
      meta.get('og:image') ||
      meta.get('twitter:image:src') ||
      meta.get('twitter:image');

    const [thumbnailUrl, pageIconUrl] = await Promise.all([
      resolveSafeExternalAsset(rawThumb, fetched.finalUrl),
      resolveSafeExternalAsset(extractIconHref(headSlice), fetched.finalUrl),
    ]);

    return {
      url: fetched.finalUrl.toString().slice(0, 1000),
      hostname: finalHost,
      title: title || finalHost,
      ...(description ? { description } : {}),
      siteName: siteName || finalHost,
      ...(thumbnailUrl ? { thumbnailUrl } : {}),
      faviconUrl: pageIconUrl || finalFaviconFallback,
    };
  } catch {
    return fallback;
  }
}
